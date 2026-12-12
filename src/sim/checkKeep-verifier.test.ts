import { describe, expect, it } from 'vitest';
import { botPerson, runBot } from './bots';
import { checkKeep } from './checkKeep';
import { createGame } from './game';
import { LEVELS } from './levels';

/**
 * W17: the only expected-miss list. W8 is locked by the public parity tests.
 *
 * W2, W3 and W9 are the Old Keep's measured misses. W7 is new with the
 * citadel: level 31 there takes the retune Kyle chose on 2026-12-09
 * (DECISIONS.md; 290 gold, gate 4,800, repair 1,300 for 45, trolls 4/8/10),
 * and the Person bot keeps 17 lives, so Act Four's mean drops from 13.80
 * only to 13.20 (W7 needs 12.30). The across-level checks are re-set when
 * all five tiers exist. Before and after: docs/review/citadel-c1/balance.md.
 * Since 2026-12-10 level 31's gate mends a share of 0.1 in each break; the
 * misses and every row below are unchanged by it (docs/review/gate-mend/).
 * Since step T1 of the citadel's tiers (docs/review/citadel-tiers/t1/) level
 * 32 is on tier two with a first-pass tune: W7 now passes (the Person's mean
 * falls to 11.60) and W10 and W16 miss on level 32 (its windows and its
 * Repair change no score for the bots yet). Full tuning is step T4; rows 31
 * and 33 to 35 are unchanged.
 * Since step T2 (docs/review/citadel-tiers/t2/) levels 33 and 34 are on tiers
 * three and four with a first-pass tune: W3 now passes; W6 misses on 33 and
 * 34 (Good defending one road's own stretch still wins: the roads share their
 * last stretch, the wall spots and the yard) and W12 misses on 33 and 34 (the
 * Survey's and Quartering's wall spots change no score for the Good bot yet).
 * Rows 31, 32 and 35 are unchanged.
 * Since step T3 (docs/review/citadel-tiers/t3/) level 35 is on tier five with a first-pass tune (enemy health 1.1,
 * gate mending 0.1, the ram 400 a second at the gate): W3 misses again, as before T2 (the Person bot no longer wins
 * level 35 after a breach: on tier five it takes less gate damage than the Good bot, low 11,865 of 16,900); W6 also
 * misses on 35. Rows 31 to 34 are unchanged.
 * Step T4 (docs/review/citadel-tiers/t4/): 32 to 35 tuned (tune A, the coordinator's option 1). W10 passes; W6 passes
 * on 33 and 34 and misses on 35; W7 misses (the Person's mean 12.80 against 12.30), and the coordinator accepted it,
 * W3 on 34 (the Good bot's gate falls; it wins), the W9 margins on 34 and 35, and W2 and W16 (the bots' repair
 * thresholds) as misses. Row 31 is unchanged.
 * Step T4, level 34's Quartering on (19, 6), the wall spot the Good bot builds first (it was on 16, 6, which no bot
 * took): W12 passes on 34 (unpaid, the Good bot needs a Repair and loses the feat star), and with 34 retuned for it
 * W3 and W7 pass again (the Person's mean 12.20). W12 misses on 33 (the Survey changes no score with tune A's waves).
 * Step T4, last round: level 35's roads join at the siege ramp's foot (368 px before the gate, 688 before), 35 is
 * retuned and its ram does 240 a second on its 9,500 gate: W6 passes on 35, and W7 misses by 0.10 (the Person's mean
 * 12.40 against 12.30: 35's Person row is 12 lives; it holds the gate, at 327 HP, with wave 6's 34+13 shieldbearers that keep
 * the wave preview on one line). W12 still misses on 33 (moving the Survey there costs W6 or the
 * reach test: docs/review/citadel-tiers/t4/).
 * Finishing batch F4: wave 6 on 35 is the harder 35+12 again (its preview names the lone Ram and King without a "1",
 * so it fits): the Person bot breaches and keeps 2 stars (12 lives). W3 now counts 35 among the Person's rescues; W7
 * is unchanged (same lives). Rows 31 to 34 are unchanged.
 */
const MISSES = ['W2', 'W7', 'W9', 'W12', 'W16'];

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
      // On the Old Keep this row was [31, 3, 20, 1969, 2, 12, 0]; on the citadel with the old numbers [31, 2, 18, 0, 2, 16, 0].
      [31, 3, 20, 2397, 2, 17, 0],
      // On the Old Keep this row was [32, 2, 13, 437, 2, 17, 0]; on tier two's first shape [32, 3, 20, 1382, 1, 9, 0];
      // reshaped (T1 fix round) with those numbers [32, 3, 20, 5567, 3, 16, 0].
      // Before step T4 [32, 3, 20, 3688, 1, 10, 0].
      [32, 3, 20, 2888, 2, 14, 0],
      // On the Old Keep these rows were [33, 2, 20, 0, 2, 14, 0] and [34, 2, 19, 4539, 1, 8, 0] (step T2); before
      // step T4 [33, 3, 15, 2405, 1, 6, 0] and [34, 2, 20, 1999, 2, 17, 0]; tune A [34, 2, 14, 0, 1, 10, 0].
      [33, 3, 20, 1965, 2, 12, 0],
      [34, 2, 18, 500, 1, 7, 0],
      // On the Old Keep this row was [35, 3, 20, 1406, 1, 10, 0] (step T3); before step T4 [35, 3, 19, 6250, 1, 10, 0].
      // Before F4 (wave 6's 34+13 shieldbearers) [35, 3, 20, 309, 3, 12, 0]; tune A [35, 3, 20, 831, 1, 11, 0].
      [35, 3, 20, 309, 2, 12, 0],
    ]);
    expect(report.ok).toBe(MISSES.length === 0);
  }, 240_000);
});
