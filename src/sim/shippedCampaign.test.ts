// The shipped campaign through the acceptance gate (checkLevel.ts): every
// level of Acts One to Three alone, then the campaign rules across them.
// One file owns these runs: checkLevel.ts caches each level's bot scores per
// process, so here every shipped level is played by the gate's bots once and
// the campaign checks after the per-level ones reuse those scores. The tests
// came from checkLevel.test.ts, actThree.test.ts and gate-verifier.test.ts,
// where each file played levels 1 to 20 (or 1 to 10) again for itself.
import { describe, expect, it } from 'vitest';
import { ACT_THREE_LEVELS } from './actThreeLevels';
import { ACT_THREE_CONTEXTS, CAMPAIGN_CONTEXTS } from './campaignContexts';
import { GATE_LIMITS, checkCampaign, checkLevel, type LevelContext } from './checkLevel';
import type { LevelDef } from './levelTypes';
import { LEVELS } from './levels';

const late: LevelContext = { band: 'late', introduces: null };

describe('campaign acceptance gate', () => {
  it.each(LEVELS.map((level, i) => ({ level, context: CAMPAIGN_CONTEXTS[i], id: level.id })))(
    'accepts shipped level $id', ({ level, context }) => {
      expect(checkLevel(level, context).failed).toEqual([]);
    }, 60_000,
  );

  it('C5: accepts all twenty levels and the combined campaign checks', () => {
    const result = checkCampaign(LEVELS, CAMPAIGN_CONTEXTS);
    expect(result.failed).toEqual([]);
    const horde = result.levels[6].good!;
    for (const [i, row] of result.levels.slice(0, 10).entries()) {
      if (i !== 6) expect(horde.spawned).toBeGreaterThan(row.good!.spawned);
    }
  }, 480_000);

  it('uses the barrel where offered and feathers enemies with either source', () => {
    const result = checkCampaign(LEVELS, CAMPAIGN_CONTEXTS);
    for (const [i, row] of result.levels.entries()) {
      const level = LEVELS[i];
      const use = row.feathers!.featherUse!;
      const tower = level.maxTowerLevel === 3 && level.allowedTowers.includes('tarpit');
      const barrel = level.allowedSpecials.includes('tarBarrel');
      expect(use.pathBTowers > 0, `level ${level.id} path B`).toBe(tower);
      expect(use.barrelCasts > 0, `level ${level.id} barrel`).toBe(barrel);
      expect(use.feathered > 0, `level ${level.id} enemies feathered`).toBe(tower || (barrel && level.featherBarrels === true));
    }
  }, 480_000); // Running this assertion alone computes the same full campaign as C5.

  it('rechecks the historical twelve-level candidates against the new margins', () => {
    const standFast = LEVELS[7];
    const lastLight = LEVELS[9];
    function reinforce(wave: LevelDef['waves'][number], extra: number) {
      return { groups: wave.groups.map((g, i) => i === 0 ? { ...g, count: g.count + extra } : g) };
    }
    // The Switchback rematch adds a Shieldbearer to the second wave's formation.
    const extraLate = { ...standFast, id: 11, waves: standFast.waves.map((w, i) => i === 1 ? reinforce(w, 1) : w) };
    // The Meadow finale tightens the opening cadence and adds two mid-level Trolls with ten less starting gold.
    const extraFinale = { ...lastLight, id: 12, startGold: lastLight.startGold - 10, waves: lastLight.waves.map((w, i) => {
      if (i === 0) return { groups: w.groups.map(g => ({ ...g, interval: g.interval * 0.85 })) };
      return i === 3 ? reinforce(w, 2) : w;
    }) };
    const finale: LevelContext = { band: 'finale', introduces: null };
    expect(checkLevel(extraLate, late).failed).toEqual(['L1m']);
    expect(checkLevel(extraFinale, finale).failed).toEqual(['L1m']);
    const levels = [...LEVELS.slice(0, 10), extraLate, extraFinale];
    const contexts = [...CAMPAIGN_CONTEXTS.slice(0, 10), late, finale];
    expect(checkCampaign(levels, contexts).failed).toContain('L1m');
  }, 120_000);
});

describe('Act Three levels 21 to 30', () => {
  it.each(ACT_THREE_LEVELS.map((level, i) => ({ level, context: ACT_THREE_CONTEXTS[i], id: level.id })))(
    'level $id passes the level gate', ({ level, context }) => {
      expect(checkLevel(level, context).failed).toEqual([]);
    }, 120_000,
  );

  it('passes every campaign rule across levels 1 to 30', () => {
    const result = checkCampaign([...LEVELS, ...ACT_THREE_LEVELS], [...CAMPAIGN_CONTEXTS, ...ACT_THREE_CONTEXTS]);
    expect(result.failed).toEqual([]);
    expect(result.ok).toBe(true);
    // L8's mean drop is a rule for levels 1 to 20; the act's own measure is the Person step below.
    expect(result.meanLivesDrop).toBe(checkCampaign(LEVELS, CAMPAIGN_CONTEXTS).meanLivesDrop);
    expect(result.stepUp!.largestDrop).toBeLessThanOrEqual(GATE_LIMITS.maxPersonCliff);
  }, 900_000);

});

describe('recheck: L1m, undeclared first appearances, the changed fixture', () => {
  it('the ten levels pass every label, campaign and each level alone', () => {
    expect(checkCampaign(LEVELS.slice(0, 10), CAMPAIGN_CONTEXTS.slice(0, 10)).failed).toEqual([]);
  }, 180_000);

  it.each([
    [0, 'musketeer'], [0, 'keg'], [0, 2], [0, 'goblin'], [2, 'wolf'], [3, 'shieldbearer'], [4, 'tarBarrel'], [5, 'troll'], [8, 'boss'],
  ] as const)('rejects the ten levels when context %i leaves out %s', (index, missing) => {
    const contexts = CAMPAIGN_CONTEXTS.slice(0, 10).map((context, i) => i === index
      ? { ...context, alsoIntroduces: context.alsoIntroduces!.filter(key => key !== missing) } : context);
    expect(checkCampaign(LEVELS.slice(0, 10), contexts).failed).toContain('L3');
  });

});
