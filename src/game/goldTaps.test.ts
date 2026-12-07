// Milestone 71, Kyle's ruling (DECISIONS.md, 2026-12-07): in a campaign level
// quick presses on Gold find only the purse; the gold cheat answers only in
// Free play and the Keep exhibition (and in test mode without &helps=1).
import { describe, expect, it } from 'vitest';
import { botGood, CHEAT_GOLD, createGame, findPurse, grantCheatGold, levelStars, LEVELS, PURSE_GOLD, runBot, type GameState } from '../sim';
import { createKeep } from '../sim/oldKeep';
import { goldTapsAnswer, helpsAnswerGestures } from './goldTaps';

/** hud.ts CHEAT_TAPS (hud.ts imports Phaser, so it is not imported here). */
const TAPS = 5;

/** `presses` quick presses on Gold, answered as GameScene.goldTap does. */
function pressGold(state: GameState, presses: number, testMode = false, search = ''): void {
  const gestures = helpsAnswerGestures(state, testMode, search);
  for (let i = 1; i <= presses; i++) {
    if (i % TAPS !== 0) continue;
    const answer = goldTapsAnswer(state, gestures);
    if (answer === 'purse') expect(findPurse(state).ok).toBe(true);
    else if (answer === 'cheat') expect(grantCheatGold(state).ok).toBe(true);
  }
}

const level1 = () => createGame({ level: LEVELS[0] });

describe('presses on the Gold readout', () => {
  it('campaign level: five presses find the purse only', () => {
    const s = level1();
    const gold = s.gold;
    pressGold(s, TAPS);
    expect([s.gold, s.purseTick, s.cheated]).toEqual([gold + PURSE_GOLD, 0, false]);
  });

  it('campaign level: ten presses still find only the purse, no cheat, and stars are earned', () => {
    const s = level1();
    const gold = s.gold;
    pressGold(s, 2 * TAPS);
    expect([s.gold, s.cheated]).toEqual([gold + PURSE_GOLD, false]);
    pressGold(s, 4 * TAPS);
    expect([s.gold, s.cheated]).toEqual([gold + PURSE_GOLD, false]);
    runBot(s, botGood);
    expect([s.phase, s.cheated]).toEqual(['won', false]);
    expect(levelStars(s)).toBe(3);
  });

  it('campaign level in test mode with &helps=1: the same as in play', () => {
    const s = level1();
    const gold = s.gold;
    pressGold(s, 2 * TAPS, true, '?test=1&helps=1');
    expect([s.gold, s.cheated]).toEqual([gold + PURSE_GOLD, false]);
  });

  it('campaign level in test mode without &helps=1: five presses are the old cheat, as before', () => {
    const s = level1();
    const gold = s.gold;
    pressGold(s, TAPS, true, '?test=1');
    expect([s.gold, s.cheated, s.purseTick]).toEqual([gold + CHEAT_GOLD, true, undefined]);
  });

  it('Free play: five presses are the cheat, as before, also with &helps=1 in test mode', () => {
    for (const [testMode, search] of [[false, ''], [true, '?test=1&helps=1']] as const) {
      const s = createGame();
      const gold = s.gold;
      pressGold(s, TAPS, testMode, search);
      expect([s.gold, s.cheated, s.purseTick]).toEqual([gold + CHEAT_GOLD, true, undefined]);
      pressGold(s, TAPS, testMode, search);
      expect(s.gold).toBe(gold + 2 * CHEAT_GOLD);
    }
  });

  it('Keep exhibition: five presses are the cheat, as before', () => {
    const s = createKeep();
    expect(s.level).toBeUndefined();
    const gold = s.gold;
    pressGold(s, TAPS);
    expect([s.gold, s.cheated, s.purseTick]).toEqual([gold + CHEAT_GOLD, true, undefined]);
  });
});
