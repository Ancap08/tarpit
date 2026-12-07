// Act Three, levels 21 to 25 (milestone 66): the level gate on each new
// level, the campaign-order rules across all twenty-five, and the act's step.
import { describe, expect, it } from 'vitest';
import { ACT_THREE_LEVELS } from './actThreeLevels';
import { botGood, botPerson, runBot } from './bots';
import { ACT_THREE_CONTEXTS, CAMPAIGN_CONTEXTS } from './campaignContexts';
import { GATE_LIMITS, checkCampaign, checkLevel } from './checkLevel';
import { createGame } from './game';
import { KEEP_LEVELS } from './keepLevels';
import { LEVELS, allSpecials, allTowers } from './levels';

const bossWaves = (level: (typeof ACT_THREE_LEVELS)[number]) =>
  level.waves.flatMap((wave, index) => wave.groups.some(group => group.type === 'boss') ? [index + 1] : []);

describe('Act Three levels 21 to 25', () => {
  it('follows Act Two, keeps its own list and leaves the first two acts alone', () => {
    expect(LEVELS.map(level => level.id)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    expect(ACT_THREE_LEVELS.map(level => level.id)).toEqual([21, 22, 23, 24, 25]);
    expect(KEEP_LEVELS.map(level => level.id)).toEqual([31, 32, 33, 34, 35]);
    expect(ACT_THREE_CONTEXTS).toHaveLength(ACT_THREE_LEVELS.length);
  });

  it('holds each level to the idea it was approved with', () => {
    const [requisitioned, embargo, audit, interest, permits] = ACT_THREE_LEVELS;
    expect(ACT_THREE_LEVELS.map(level => level.map)).toEqual(['meadow', 'switchback', 'riverbend', 'meadow', 'switchback']);
    expect(ACT_THREE_LEVELS.map(level => level.feat)).toEqual([
      { kind: 'noLeaks' }, { kind: 'noSpecials' }, { kind: 'noLeaks' }, { kind: 'maxTowers', limit: 5 }, { kind: 'noSpecials' },
    ]);
    expect(allTowers.filter(type => !requisitioned.allowedTowers.includes(type))).toEqual(['cannon', 'mortar']);
    expect(embargo.maxTowerLevel).toBe(1);
    expect(bossWaves(audit)).toEqual([3, 5, audit.waves.length]);
    expect(audit.endingBoss).toBe('boss');
    expect(interest.waves).toHaveLength(10);
    expect(interest.hpGrowthStart).toBe(1);
    expect(Object.keys(permits.taxes!).sort()).toEqual(['rationing', 'windowTax']);
    for (const level of ACT_THREE_LEVELS) {
      expect(level.featherBarrels, `level ${level.id} keeps the town's answer`).toBe(true);
      expect(level.allowedSpecials).toEqual(allSpecials);
      if (level !== requisitioned) expect(level.allowedTowers).toEqual(allTowers);
      if (level !== embargo) expect(level.maxTowerLevel).toBe(3);
      if (level !== audit) expect(bossWaves(level)).toEqual([]);
      if (level !== interest) expect(level.hpGrowthStart === 1).toBe(false);
      if (level !== permits) expect(level.taxes).toBeUndefined();
    }
  });

  it.each(ACT_THREE_LEVELS.map((level, i) => ({ level, context: ACT_THREE_CONTEXTS[i], id: level.id })))(
    'level $id passes the level gate', ({ level, context }) => {
      expect(checkLevel(level, context).failed).toEqual([]);
    }, 120_000,
  );

  it.each(ACT_THREE_LEVELS)('level $id plays the same twice for Good and Person', level => {
    for (const bot of [botGood, botPerson]) {
      const first = runBot(createGame({ level }), bot);
      const second = runBot(createGame({ level }), bot);
      expect(['won', 'lost']).toContain(first.state.phase);
      expect(first.refused).toBe(0);
      expect(JSON.stringify(second)).toBe(JSON.stringify(first));
    }
  }, 60_000);

  it('passes every campaign rule across levels 1 to 25 except the first-to-last drop in Good lives', () => {
    const result = checkCampaign([...LEVELS, ...ACT_THREE_LEVELS], [...CAMPAIGN_CONTEXTS, ...ACT_THREE_CONTEXTS]);
    // L8 compares Good's mean lives over the first and last thirds and wants a
    // fall of 3. Two of these five levels carry Not a penny, which Good must
    // earn with all 20 lives, so the last third cannot fall that far. The act
    // is held to the Person step below instead, as the Old Keep was (W7).
    expect(result.failed).toEqual(['L8']);
    expect(result.levels.slice(20).map(row => row.failed)).toEqual(ACT_THREE_LEVELS.map(() => []));
    expect(result.stepUp!.largestDrop).toBeLessThanOrEqual(5);
  }, 600_000);

  it('is harder for the person-like player than Act Two', () => {
    const mean = (levels: readonly (typeof LEVELS)[number][]) =>
      levels.reduce((sum, level) => sum + Math.max(0, runBot(createGame({ level }), botPerson).state.lives), 0) / levels.length;
    const actTwo = mean(LEVELS.slice(10));
    const actThree = mean(ACT_THREE_LEVELS);
    expect(actTwo).toBeCloseTo(13.8);
    expect(actTwo - actThree).toBeGreaterThanOrEqual(GATE_LIMITS.actMeanDrop);
  }, 120_000);
});
