import { describe, expect, it } from 'vitest';
import { buildTower, createGame, startWave, tick, TOWER_DEFS, TOWER_PATHS, type GameState, type TowerType } from '../../sim';
import { CAST_LEVEL } from './castScenario';
import { Lookahead } from './lookahead';
import { modelsFor } from './needs';
import { SPIKE_LEVEL } from './scenario';
import { leadTicks, LOOK_AHEAD_TICKS, MIN_PACE, paceFor, TOWER_KINDS } from './tables';

const CELLS = [{ col: 3, row: 5 }, { col: 6, row: 4 }, { col: 11, row: 5 }, { col: 14, row: 9 }, { col: 19, row: 10 }, { col: 22, row: 8 }];
const CAST: TowerType[] = ['musketeer', 'cannon', 'tarpit', 'longbow', 'mortar', 'firepot'];

function begin(towers: readonly TowerType[]): GameState {
  const state = createGame({ level: CAST_LEVEL });
  towers.forEach((type, i) => expect(buildTower(state, CELLS[i], type).ok).toBe(true));
  expect(startWave(state).ok).toBe(true);
  return state;
}

const reachOf = (state: GameState) => Math.max(0, ...state.towers.map((tower) => leadTicks(tower.type)));

describe('how far the view looks ahead (verifier finding 1, milestone 61a)', () => {
  it('is what the towers on the board need: a board without a Mortar does not pay for its shell', () => {
    expect(reachOf(begin(['longbow', 'longbow']))).toBe(leadTicks('longbow'));
    expect(leadTicks('longbow')).toBeLessThan(leadTicks('mortar'));
    expect(reachOf(begin(CAST))).toBe(leadTicks('mortar'));
    expect(LOOK_AHEAD_TICKS).toBe(leadTicks('mortar'));
    expect(reachOf(createGame({ level: CAST_LEVEL }))).toBe(0);
  });

  it('with a reach of 0 it sees nothing and copies nothing', () => {
    const state = begin([]);
    const lookahead = new Lookahead(0);
    for (let i = 0; i < 200; i++) {
      tick(state);
      expect(lookahead.afterTick(state)).toEqual([]);
    }
  });

  it('after its reach grows (a Mortar is built) every later shot is still foreseen, each once', () => {
    const state = begin(['longbow', 'cannon']);
    const lookahead = new Lookahead(reachOf(state));
    const coming = new Set<string>();
    let fired = 0, foreseen = 0, grownAt = -1;
    for (let i = 0; i < 1500 && state.phase === 'wave'; i++) {
      if (i === 400) {
        state.gold += 200;
        expect(buildTower(state, CELLS[4], 'mortar').ok).toBe(true);
        lookahead.onEvents(state.events);
        grownAt = state.tick;
      }
      tick(state);
      lookahead.see(reachOf(state));
      for (const shot of lookahead.afterTick(state)) {
        const key = `${shot.tick}:${shot.tower}:${shot.cell.col}`;
        expect(coming.has(key)).toBe(false);
        coming.add(key);
      }
      // Shots late enough for the wider view to have seen them coming.
      if (grownAt >= 0 && state.tick > grownAt + LOOK_AHEAD_TICKS) {
        for (const shot of state.shots) {
          fired++;
          if (coming.has(`${state.tick}:${shot.tower}:${shot.cell.col}`)) foreseen++;
        }
      }
    }
    expect(fired).toBeGreaterThan(30);
    expect(foreseen).toBe(fired);
    expect(lookahead.reach).toBe(leadTicks('mortar'));
  });

  it('costs little: the time of a tick with and without a Mortar in play (printed for the review notes)', () => {
    const time = (towers: readonly TowerType[]) => {
      const state = begin(towers);
      const lookahead = new Lookahead(reachOf(state));
      // Into the third wave's crowd.
      for (let wave = 0; wave < 3; wave++) {
        if (wave) startWave(state);
        for (let i = 0; i < 20_000 && state.phase === 'wave' && (wave < 2 || i < 500); i++) {
          tick(state);
          lookahead.afterTick(state);
        }
      }
      const enemies = state.enemies.length;
      let steady = 0, rebuild = 0;
      const rounds = 300;
      for (let i = 0; i < rounds; i++) {
        tick(state);
        const a = performance.now();
        lookahead.afterTick(state);
        steady += performance.now() - a;
      }
      for (let i = 0; i < 50; i++) {
        tick(state);
        // The player acted: the future is thrown away and made again.
        lookahead.onEvents([{ kind: 'targeting', cell: CELLS[0], mode: 'first' }]);
        const a = performance.now();
        lookahead.afterTick(state);
        rebuild += performance.now() - a;
      }
      return { reach: lookahead.reach, enemies, steadyMs: steady / rounds, rebuildMs: rebuild / 50 };
    };
    const bows = time(['longbow', 'longbow', 'longbow', 'longbow', 'longbow', 'longbow']);
    const cast = time(CAST);
    console.log(`look-ahead cost: six Longbows reach ${bows.reach}, ${bows.enemies} enemies: ${bows.steadyMs.toFixed(3)} ms a tick, ${bows.rebuildMs.toFixed(2)} ms to remake; `
      + `all six towers reach ${cast.reach}, ${cast.enemies} enemies: ${cast.steadyMs.toFixed(3)} ms a tick, ${cast.rebuildMs.toFixed(2)} ms to remake`);
    // A tick is 16.7 ms: the steady cost must be a small part of it, and a remake (once per player action) under a frame.
    expect(cast.steadyMs).toBeLessThan(2);
    expect(cast.rebuildMs).toBeLessThan(16);
  });
});

describe('the Longbow at every level and choice (verifier finding 2, milestone 61a)', () => {
  const kind = TOWER_KINDS.longbow!;
  const cycle = kind.drawTicks + kind.looseTicks + kind.reloadTicks;
  const rows = [['base', TOWER_DEFS.longbow.base], ['upgraded', TOWER_DEFS.longbow.upgraded], ['War Bow (A)', TOWER_PATHS.longbow.A], ['Quick Draw (B)', TOWER_PATHS.longbow.B]] as const;

  it.each(rows)('%s: one draw, loose and reload fits its firing interval, at no more than twice the clips\' own speed', (_name, stats) => {
    const interval = Math.round(60 / stats.fireRate);
    const pace = paceFor(kind, stats.fireRate);
    expect(pace).toBeGreaterThanOrEqual(MIN_PACE);
    expect(pace).toBeLessThanOrEqual(1);
    expect(cycle * pace).toBeLessThanOrEqual(interval + 1e-9);
  });

  it('plays at the clips\' own speed until Quick Draw, which plays them 1.85 times faster', () => {
    expect(paceFor(kind, TOWER_DEFS.longbow.base.fireRate)).toBe(1);
    expect(paceFor(kind, TOWER_PATHS.longbow.A.fireRate)).toBe(1);
    expect(1 / paceFor(kind, TOWER_PATHS.longbow.B.fireRate)).toBeCloseTo(24 / 13, 2);
  });

  it('with the Veteran Crews boon on Quick Draw the limit holds and the cycle still fits', () => {
    const fireRate = TOWER_PATHS.longbow.B.fireRate * 1.11;
    expect(paceFor(kind, fireRate)).toBe(MIN_PACE);
    expect(cycle * MIN_PACE).toBeLessThanOrEqual(Math.round(60 / fireRate));
  });
});

describe('the models a visit fetches (verifier finding 3, milestone 61a)', () => {
  it('the Longbow-only scenario fetches no machine', () => {
    expect(modelsFor(SPIKE_LEVEL)).toEqual(['archer', 'goblin', 'meadowKit', 'towerPots']);
    expect(modelsFor({ ...SPIKE_LEVEL, maxTowerLevel: 1 })).toEqual(['archer', 'goblin', 'meadowKit']);
  });

  it('the six-tower scenario fetches every tower\'s model and its shot\'s', () => {
    expect(modelsFor(CAST_LEVEL)).toEqual(['archer', 'goblin', 'meadowKit', 'towerGuns', 'towerPots']);
  });

  it('a level with only the Cannon fetches the guns, and the pots only for the upgrade marks', () => {
    expect(modelsFor({ ...CAST_LEVEL, allowedTowers: ['cannon'], maxTowerLevel: 1 })).toEqual(['goblin', 'meadowKit', 'towerGuns']);
  });

  it('never fetches both archers', () => {
    for (const level of [SPIKE_LEVEL, CAST_LEVEL]) expect(modelsFor(level)).not.toContain('archerRealistic');
  });
});
