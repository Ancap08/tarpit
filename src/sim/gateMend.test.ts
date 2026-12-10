// The gate mends itself between waves (docs/SCOPE-v5.md, "The gate mends
// itself between waves"; DESIGN.md "Siege gate"). Exact values throughout.
import { describe, expect, it } from 'vitest';
import { botGood, botPerson, runBot, type BotPolicy } from './bots';
import { callNextWave, createGame, startWave, tick } from './game';
import { GATE_MEND_TICKS, isMending, mendGate, repairGate, repairStatus } from './gate';
import { KEEP_LEVELS } from './keepLevels';
import { ACT_THREE_LEVELS } from './actThreeLevels';
import { LEVELS } from './levels';
import { moveEnemies } from './movement';
import type { Enemy, GameState, MapDef } from './types';
import { gameWaveDef } from './waves';

const LINE: MapDef = { id: 'gate-mend', width: 960, height: 480, path: [{ x: 0, y: 256 }, { x: 960, y: 256 }] };
// Share 0.25 of 480 HP: 120 HP a break, 0.5 HP a setup tick over 240 ticks.
const GATE = { maxHp: 480, repairCost: 30, repairHp: 160, yardLength: 360, mendShare: 0.25 };
const WAVE = { groups: [{ type: 'goblin', count: 1, delay: 0, interval: 1 }] } as const;

function arena(gate: typeof GATE | Omit<typeof GATE, 'mendShare'> = GATE): GameState & { gate: NonNullable<GameState['gate']> } {
  const state = createGame({ map: LINE, gate });
  return { ...state, gate: state.gate!, fixedWaves: [WAVE, WAVE, WAVE, WAVE, WAVE] };
}

/** Play a wave whose enemies are all gone, so its first tick clears it into setup with the gate at `hp`. */
function clearWave(state: GameState, hp: number, fallen = false) {
  expect(startWave(state).ok).toBe(true);
  state.spawnedPerGroup = gameWaveDef(state, state.wave).groups.map(group => group.count);
  state.waveTick = 1;
  state.enemies = [];
  state.gate!.hp = hp;
  state.gate!.fallen = fallen;
  tick(state);
  expect(state.phase).toBe('setup');
}

function ticks(state: GameState, n: number) {
  for (let i = 0; i < n; i++) tick(state);
}

describe('the gate mends itself between waves', () => {
  it('mends 4 s at an even rate', () => {
    expect(GATE_MEND_TICKS).toBe(240);
  });

  it('starts when a wave ends, rises evenly and stops at the break\'s share however long the break lasts', () => {
    const state = arena();
    clearWave(state, 300);
    expect(state.gate.hp).toBe(300);
    expect(state.gate.mendLeft).toBe(120);
    expect(isMending(state)).toBe(true);
    ticks(state, 1);
    expect(state.gate.hp).toBe(300.5);
    expect(state.gate.mendLeft).toBe(119.5);
    ticks(state, 119);
    expect(state.gate.hp).toBe(360);
    ticks(state, 120);
    expect(state.gate.hp).toBe(420);
    expect(state.gate.mendLeft).toBe(0);
    expect(isMending(state)).toBe(false);
    ticks(state, 3600);
    expect(state.gate.hp).toBe(420);
  });

  it('ends on exactly the 240th tick for a share that does not divide into 240 equal steps', () => {
    for (const mendShare of [0.123, 0.07]) {
      const state = arena({ ...GATE, maxHp: 4800, mendShare });
      clearWave(state, 1000);
      const share = mendShare * 4800;
      expect(state.gate.mendLeft).toBe(share);
      expect(state.gate.mendTicksLeft).toBe(240);
      ticks(state, 239);
      expect(isMending(state)).toBe(true);
      expect(state.gate.mendTicksLeft).toBe(1);
      ticks(state, 1);
      expect(isMending(state)).toBe(false);
      expect([state.gate.mendLeft, state.gate.mendTicksLeft]).toEqual([0, 0]);
      expect(state.gate.hp).toBeCloseTo(1000 + share, 9);
      const after = state.gate.hp;
      ticks(state, 60);
      expect(state.gate.hp).toBe(after);
    }
  });

  it('never mends more in a tick than is left of the share', () => {
    const state = arena();
    clearWave(state, 300);
    // A tick's step is 0.5 HP; with 0.3 HP left (and ticks to spare) only 0.3 mends.
    state.gate.mendLeft = 0.3;
    mendGate(state.gate);
    expect(state.gate.hp).toBe(300.3);
    expect([state.gate.mendLeft, state.gate.mendTicksLeft]).toEqual([0, 0]);
  });

  it('does not mend during a wave', () => {
    const state = arena();
    expect(startWave(state).ok).toBe(true);
    state.gate.hp = 300;
    ticks(state, 30);
    expect(state.gate.hp).toBe(300);
    expect(state.gate.mendLeft).toBe(0);
  });

  it('stops for good when the gate is full', () => {
    const state = arena();
    clearWave(state, 450);
    ticks(state, 59);
    expect(state.gate.hp).toBe(479.5);
    ticks(state, 1);
    expect(state.gate.hp).toBe(480);
    expect(state.gate.mendLeft).toBe(0);
    ticks(state, 300);
    expect(state.gate.hp).toBe(480);
  });

  it('gives a full gate nothing to mend', () => {
    const state = arena();
    clearWave(state, 480);
    expect(state.gate.mendLeft).toBe(0);
    expect(isMending(state)).toBe(false);
  });

  it('never mends a fallen gate', () => {
    const state = arena();
    clearWave(state, 0, true);
    expect(state.gate.mendLeft).toBe(0);
    ticks(state, 300);
    expect(state.gate.hp).toBe(0);
    expect(repairStatus(state)).toEqual({ ok: false, reason: 'gate-fallen' });
    // Even with share left over, a gate that has fallen stops mending at once.
    state.gate.mendLeft = 50;
    mendGate(state.gate);
    expect(state.gate.hp).toBe(0);
    expect(state.gate.mendLeft).toBe(0);
  });

  it('stops for the rest of the break when the gate takes damage', () => {
    const state = arena();
    clearWave(state, 300);
    ticks(state, 10);
    expect(state.gate.hp).toBe(305);
    expect(state.gate.mendLeft).toBe(115);
    // No enemy moves in a break, so damage comes only through the movement
    // step; a goblin (6 gate damage per second) at the gate strikes once.
    const goblin: Enemy = { id: 1, type: 'goblin', distance: state.gate.distance, hp: 1e6, slow: 0, slowTicksLeft: 0 };
    moveEnemies([goblin], [], [state.gate]);
    expect(state.gate.hp).toBe(305 - 6 / 60);
    expect(state.gate.mendLeft).toBe(0);
    ticks(state, 240);
    expect(state.gate.hp).toBe(305 - 6 / 60);
  });

  it('loses the unused share when the next wave starts, and a later break gets a fresh share', () => {
    const state = arena();
    clearWave(state, 300);
    ticks(state, 100);
    expect(state.gate.hp).toBe(350);
    expect(startWave(state).ok).toBe(true);
    expect(state.gate.mendLeft).toBe(0);
    state.spawnedPerGroup = gameWaveDef(state, state.wave).groups.map(group => group.count);
    state.waveTick = 1;
    tick(state);
    expect(state.phase).toBe('setup');
    expect(state.gate.hp).toBe(350);
    expect(state.gate.mendLeft).toBe(120);
  });

  it('does not mend across an early call, which has no break', () => {
    const state = createGame({ level: KEEP_LEVELS[0] });
    state.gate!.hp = 4000;
    expect(startWave(state).ok).toBe(true);
    while (state.phase === 'wave' && !callNextWave(state).ok) tick(state);
    expect(state.phase).toBe('wave');
    expect(state.gate!.mendLeft).toBe(0);
    for (let i = 0; i < 600; i++) {
      const before = state.gate!.hp;
      tick(state);
      expect(state.gate!.hp).toBeLessThanOrEqual(before);
    }
  });

  it('leaves a gate with a share of 0 as it was', () => {
    const state = arena({ maxHp: 480, repairCost: 30, repairHp: 160, yardLength: 360 });
    clearWave(state, 300);
    expect(state.gate.mendLeft).toBe(0);
    ticks(state, 600);
    expect(state.gate.hp).toBe(300);
    // Level 31's share, 32's from its tier two (step T1), 33's and 34's from theirs (step T2); 35 stays at 0 until its tier.
    expect(KEEP_LEVELS.map(level => level.gate.mendShare)).toEqual([0.1, 0.1, 0.1, 0.1, 0]);
    // Levels 1 to 30 have no gate at all.
    expect([...LEVELS, ...ACT_THREE_LEVELS].map(level => level.id)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
    expect([...LEVELS, ...ACT_THREE_LEVELS].some(level => level.gate)).toBe(false);
  });
});

describe('mending and the paid Repair', () => {
  it('a Repair bought before the mending leaves the share to mend on top', () => {
    const state = arena();
    clearWave(state, 150);
    expect(repairGate(state)).toEqual({ ok: true, cost: 30, hp: 310, gold: state.gold });
    expect(state.gate.mendLeft).toBe(120);
    ticks(state, 240);
    expect(state.gate.hp).toBe(430);
  });

  it('a Repair bought during the mending changes neither its price nor the share', () => {
    const state = arena();
    clearWave(state, 150);
    ticks(state, 100);
    expect(state.gate.hp).toBe(200);
    expect(repairGate(state)).toMatchObject({ ok: true, cost: 30, hp: 360 });
    expect(state.gate.mendLeft).toBe(70);
    ticks(state, 140);
    expect(state.gate.hp).toBe(430);
    expect(state.gate.mendLeft).toBe(0);
  });

  it('a Repair bought after the mending costs the same and adds the same', () => {
    const state = arena();
    clearWave(state, 150);
    ticks(state, 240);
    expect(state.gate.hp).toBe(270);
    expect(repairGate(state)).toMatchObject({ ok: true, cost: 30, hp: 430 });
  });

  it('a Repair that fills the gate ends the break\'s mending, at the usual part price', () => {
    const state = arena();
    clearWave(state, 400);
    expect(repairGate(state)).toMatchObject({ ok: true, cost: 15, hp: 480 });
    expect(state.gate.mendLeft).toBe(0);
    expect(isMending(state)).toBe(false);
  });

  it('mending is not a bought repair, so Not a nail is kept', () => {
    const state = arena();
    clearWave(state, 300);
    ticks(state, 240);
    expect(state.boughtRepair).toBeUndefined();
  });
});

describe('level 31 with mending', () => {
  const level = KEEP_LEVELS[0];

  /** The gate's HP each time the bot considers a Repair, with R when it buys one. */
  function repairLog(bot: BotPolicy) {
    const seen: string[] = [];
    const state = createGame({ level });
    const run = runBot(state, { ...bot, repair: s => {
      const buy = bot.repair!(s);
      seen.push(`${s.wave}:${Math.round(s.gate!.hp)}${buy ? 'R' : ''}`);
      return buy;
    } });
    return { seen, state, run };
  }

  it('Good watches the gate mend before deciding on a Repair, and still buys one after wave 2', () => {
    const { seen, state, run } = repairLog(botGood);
    // Without the rule: 2:2397R, then 3697 to the end.
    expect(seen).toEqual(['0:4800', '1:4800', '2:2877R', '3:4657', '4:4800', '5:4800']);
    expect(state.gate!.hp).toBe(4800);
    expect(Math.ceil(run.siege!.lowestHp)).toBe(2397);
    expect([state.phase, state.lives]).toEqual(['won', 20]);
  });

  it('Person loses the gate in wave 2 with or without the rule', () => {
    const { seen, state } = repairLog(botPerson);
    expect(seen).toEqual(['0:4800', '1:4800', '2:0', '3:0', '4:0', '5:0']);
    expect([state.phase, state.lives]).toEqual(['won', 17]);
  });

  it('replays exactly, and a copy taken mid-break goes on exactly as the original', () => {
    const a = runBot(createGame({ level }), botGood).state;
    const b = runBot(createGame({ level }), botGood).state;
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));

    const state = createGame({ level });
    runBot(state, botGood, 2);
    expect(state.phase).toBe('setup');
    expect(isMending(state)).toBe(true);
    const copy = structuredClone(state);
    ticks(state, 120);
    ticks(copy, 120);
    expect(copy.gate!.hp).toBe(state.gate!.hp);
    expect(JSON.stringify(copy)).toBe(JSON.stringify(state));
  });
});
