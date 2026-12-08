// Milestone 71: the two hidden helps (docs/SCOPE-v5.md "two hidden helps").
// Once per level, the order rule, campaign only, feats judged on what
// happened, and no change to a game that does not use them.
import { describe, expect, it } from 'vitest';
import { useSpecial } from './actions';
import { botGood, runBot } from './bots';
import { earnedFeat, levelStars } from './campaignProgress';
import { createGame, startWave, tick } from './game';
import { findPurse, helpsUsed, PURSE_GOLD, quickHandsRefusal, useQuickHandsHelp } from './helps';
import { ACT_THREE_LEVELS } from './actThreeLevels';
import { KEEP_LEVELS } from './keepLevels';
import { LEVELS } from './levels';
import { createKeep } from './oldKeep';
import { BARREL_RECHARGE_TICKS, SPECIAL_RECHARGE_TICKS } from './specials';
import type { LevelDef } from './levelTypes';
import type { GameState } from './types';

const CAMPAIGN: readonly LevelDef[] = [...LEVELS, ...ACT_THREE_LEVELS, ...KEEP_LEVELS];
const level = (id: number) => CAMPAIGN.find((l) => l.id === id)!;

/** Level 1 in wave 1 with its keg cast, so the special is recharging. */
function recharging(id = 1): GameState {
  const s = createGame({ level: level(id) });
  startWave(s);
  tick(s);
  const type = s.level!.allowedSpecials[0];
  const point = type === 'keg' ? { x: 100, y: 100 } : s.map.path[1];
  expect(useSpecial(s, type, point)).toMatchObject({ ok: true });
  tick(s);
  return s;
}

describe('the coin purse (findPurse)', () => {
  it('adds 50 gold once in a campaign level, records the tick and emits purse; never marks the game cheated', () => {
    const s = createGame({ level: level(1) });
    tick(s);
    const gold = s.gold;
    expect(findPurse(s)).toEqual({ ok: true, gold: gold + PURSE_GOLD });
    expect([s.gold, s.purseTick, s.cheated, s.events.at(-1)]).toEqual([gold + 50, s.tick, false, { kind: 'purse', gold: 50 }]);
    expect(findPurse(s)).toEqual({ ok: false, reason: 'already-found' });
    expect(s.gold).toBe(gold + 50);
  });

  it('works on every campaign level, 1 to 35, in setup and in a wave', () => {
    expect(CAMPAIGN.map((l) => l.id)).toEqual(Array.from({ length: 35 }, (_, i) => i + 1));
    for (const l of CAMPAIGN) {
      const s = createGame({ level: l });
      expect(findPurse(s).ok).toBe(true);
      const w = createGame({ level: l });
      startWave(w);
      expect(findPurse(w).ok).toBe(true);
    }
  });

  it('is refused in Free play and the Keep exhibition, and once the game is over, changing nothing', () => {
    for (const s of [createGame(), createGame({ map: 'switchback', difficulty: 'hard' }), createKeep()]) {
      const before = structuredClone(s);
      expect(findPurse(s)).toEqual({ ok: false, reason: 'not-campaign' });
      expect(s).toEqual(before);
    }
    for (const phase of ['won', 'lost'] as const) {
      const s = createGame({ level: level(1) });
      s.phase = phase;
      expect(findPurse(s)).toEqual({ ok: false, reason: 'game-over' });
      expect(s.purseTick).toBeUndefined();
    }
  });
});

describe('quick hands (useQuickHandsHelp)', () => {
  it('does nothing before the purse is found', () => {
    const s = recharging();
    const before = structuredClone(s);
    expect(useQuickHandsHelp(s)).toEqual({ ok: false, reason: 'no-purse' });
    expect(s).toEqual(before);
  });

  it('after the purse, makes the recharging special ready at once, one time in the level', () => {
    const s = recharging();
    expect(s.specialRechargeTicks).toBe(SPECIAL_RECHARGE_TICKS - 1);
    findPurse(s);
    expect(useQuickHandsHelp(s)).toEqual({ ok: true });
    expect([s.specialCharges, s.specialRechargeTicks, s.quickHandsTick, s.cheated, s.events.at(-1)])
      .toEqual([1, 0, s.tick, false, { kind: 'quickHandsHelp' }]);
    // The ready charge can be cast, and the next recharge cannot be skipped again.
    expect(useSpecial(s, 'keg', { x: 100, y: 100 }).ok).toBe(true);
    tick(s);
    expect(useQuickHandsHelp(s)).toEqual({ ok: false, reason: 'already-used' });
    expect(s.specialCharges).toBe(0);
  });

  it('is refused while the special is ready, outside a wave, outside a campaign level and once the game is over', () => {
    const ready = createGame({ level: level(1) });
    findPurse(ready);
    expect(useQuickHandsHelp(ready)).toEqual({ ok: false, reason: 'not-in-wave' });
    startWave(ready);
    expect(ready.specialCharges).toBe(1);
    expect(useQuickHandsHelp(ready)).toEqual({ ok: false, reason: 'not-recharging' });

    const free = createGame();
    startWave(free);
    useSpecial(free, 'keg', { x: 100, y: 100 });
    free.purseTick = 0; // even a forged purse does not open it outside the campaign
    expect(useQuickHandsHelp(free)).toEqual({ ok: false, reason: 'not-campaign' });

    const over = recharging();
    findPurse(over);
    over.phase = 'won';
    expect(quickHandsRefusal(over)).toBe('game-over');
  });

  it('ends a feather-barrel wait as its natural end would', () => {
    const barrelLevel = CAMPAIGN.find((l) => l.featherBarrels && l.allowedSpecials.includes('tarBarrel'))!;
    const s = createGame({ level: barrelLevel });
    startWave(s);
    tick(s);
    expect(useSpecial(s, 'tarBarrel', s.map.path[1]).ok).toBe(true);
    expect(s.barrelRecharge).toEqual({ totalTicks: BARREL_RECHARGE_TICKS });
    findPurse(s);
    expect(useQuickHandsHelp(s)).toEqual({ ok: true });
    expect(s.barrelRecharge).toEqual({ totalTicks: BARREL_RECHARGE_TICKS, readyTick: s.tick });
    expect([s.specialCharges, s.specialRechargeTicks]).toEqual([1, 0]);
  });
});

describe('stars and feats with the helps', () => {
  const won = (id: number, patch: Partial<GameState> = {}): GameState => ({
    ...createGame({ level: level(id) }), phase: 'won', lives: 20, ...patch,
  });

  it('stars are earned as usual: the helps never mark the game cheated', () => {
    expect(levelStars(won(1, { purseTick: 10, quickHandsTick: 900, lastSpecialTick: 800 }))).toBe(3);
    expect(levelStars(won(1, { purseTick: 10, lives: 12 }))).toBe(2);
  });

  it('Bare hands: a quick-hands special counts as a special used', () => {
    const bare = CAMPAIGN.find((l) => l.feat?.kind === 'noSpecials')!;
    expect(earnedFeat(won(bare.id, { purseTick: 0 }), bare.feat!)).toBe(true);
    expect(earnedFeat(won(bare.id, { purseTick: 0, quickHandsTick: 900 }), bare.feat!)).toBe(false);
    expect(levelStars(won(bare.id, { purseTick: 0, quickHandsTick: 900 }))).toBe(2);
  });

  it('Not a penny, Few hands, Not a nail and Unbroken are judged on what happened, purse or not', () => {
    const noLeaks = CAMPAIGN.find((l) => l.feat?.kind === 'noLeaks')!;
    expect(levelStars(won(noLeaks.id, { purseTick: 0, leaks: 0 }))).toBe(3);
    expect(levelStars(won(noLeaks.id, { purseTick: 0, leaks: 1 }))).toBe(2);
    const few = CAMPAIGN.find((l) => l.feat?.kind === 'maxTowers')!;
    const limit = few.feat!.kind === 'maxTowers' ? few.feat!.limit : 0;
    expect(levelStars(won(few.id, { purseTick: 0, towersBuilt: limit }))).toBe(3);
    expect(levelStars(won(few.id, { purseTick: 0, towersBuilt: limit + 1 }))).toBe(2);
    const nail = CAMPAIGN.find((l) => l.feat?.kind === 'noRepairs')!;
    expect(levelStars(won(nail.id, { purseTick: 0, boughtRepair: true }))).toBe(2);
    const unbroken = CAMPAIGN.find((l) => l.feat?.kind === 'unbroken')!;
    const gate = createGame({ level: unbroken }).gate!;
    expect(levelStars(won(unbroken.id, { purseTick: 0, gate: { ...gate, fallen: true } }))).toBe(2);
  });

  it('the level result records each help', () => {
    expect(helpsUsed(createGame({ level: level(1) }))).toEqual({ purse: false, quickHands: false });
    expect(helpsUsed({ purseTick: 3 })).toEqual({ purse: true, quickHands: false });
    expect(helpsUsed({ purseTick: 3, quickHandsTick: 700 })).toEqual({ purse: true, quickHands: true });
  });
});

describe('no change without use, and a replay holds', () => {
  it('a game that never uses them carries neither field, start to finish', () => {
    for (const l of CAMPAIGN) {
      const s = createGame({ level: l });
      expect('purseTick' in s || 'quickHandsTick' in s).toBe(false);
    }
    const s = createGame({ level: level(1) });
    runBot(s, botGood);
    expect(s.phase).toBe('won');
    expect('purseTick' in s || 'quickHandsTick' in s).toBe(false);
  });

  it('the same helps on the same ticks give the same game', () => {
    const play = (): GameState => {
      const s = createGame({ level: level(1) });
      runBot(s, botGood, 1);
      findPurse(s);
      startWave(s);
      for (let i = 0; i < 60; i++) tick(s);
      useSpecial(s, 'keg', s.map.path[1]);
      for (let i = 0; i < 60; i++) tick(s);
      useQuickHandsHelp(s);
      runBot(s, botGood);
      return s;
    };
    const a = play();
    expect(a.quickHandsTick).toBeDefined();
    expect(play()).toEqual(a);
  });
});
