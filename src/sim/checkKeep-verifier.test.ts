import { describe, expect, it } from 'vitest';
import { botPerson, runBot } from './bots';
import { checkKeep } from './checkKeep';
import { createGame } from './game';
import { LEVELS } from './levels';

/**
 * W17: the only expected-miss list. W8 is locked by the public parity tests.
 *
 * W2, W3 and W9 were measured misses on the Old Keep. W1, W5 and W7 are new
 * misses from citadel step C1: level 31 moved to the citadel with today's
 * numbers (295 gold, gate 9,580, repair 2,600 for 90) and nothing was retuned,
 * because no setting of start gold, gate HP, repair and wave makeup passed every
 * check (see DEVLOG.md, 2026-12-08). On the citadel the Good bot loses the gate
 * in wave 2 (gate low 0) so W1 and W5 fail, and the Person bot keeps 16 lives,
 * so Act Four's mean no longer drops enough for W7. Retuning is Kyle's decision (C2).
 */
const MISSES = ['W1', 'W2', 'W3', 'W5', 'W7', 'W9'];

describe('Act Three targets (W17)', () => {
  it('matches the measured misses and pins the bot scores on all five levels', () => {
    const actTwo = LEVELS.slice(10);
    const previousMean = actTwo.reduce((sum, level) => sum + runBot(createGame({ level }), botPerson).state.lives, 0) / actTwo.length;
    const report = checkKeep(previousMean);
    expect(report.targets.map(target => target.label)).toEqual(
      ['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7', 'W9', 'W10', 'W11', 'W12', 'W13', 'W14', 'W15', 'W16']);
    const details = report.targets.map(target => `${target.label} ${target.detail}`).join('\n');
    expect.soft(report.targets.filter(target => !target.ok).map(target => target.label), details).toEqual(MISSES);
    // Level, Good stars/lives and gate low, Person stars/lives, Beginner stars.
    expect(report.rows.map(({ level, good, person, beginner }) =>
      [level.id, good.stars, good.lives, good.lowestHp, person.stars, person.lives, beginner.stars])).toEqual([
      // On the Old Keep this row was [31, 3, 20, 1969, 2, 12, 0].
      [31, 2, 18, 0, 2, 16, 0],
      [32, 2, 13, 437, 2, 17, 0],
      [33, 2, 20, 0, 2, 14, 0],
      [34, 2, 19, 4539, 1, 8, 0],
      [35, 3, 20, 1406, 1, 10, 0],
    ]);
    expect(report.ok).toBe(MISSES.length === 0);
  }, 240_000);
});
