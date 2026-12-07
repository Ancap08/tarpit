// Act Three, levels 21 to 30 (milestones 66 and 68): the level gate on each
// new level, the campaign-order rules across all thirty, and the act's step.
import { describe, expect, it } from 'vitest';
import { ACT_THREE_LEVELS } from './actThreeLevels';
import { botGood, botPerson, runBot } from './bots';
import { ACT_THREE_CONTEXTS, CAMPAIGN_CONTEXTS } from './campaignContexts';
import { GATE_LIMITS, checkCampaign, checkLevel } from './checkLevel';
import { createGame } from './game';
import { KEEP_LEVELS } from './keepLevels';
import { PASS_GOAT_ROAD } from './map';
import { LEVELS, allSpecials, allTowers } from './levels';
import type { LevelDef } from './levelTypes';

const bossesIn = (level: (typeof ACT_THREE_LEVELS)[number], type: 'boss' | 'grumblemaw') =>
  level.waves.flatMap((wave, index) => wave.groups.some(group => group.type === type) ? [index + 1] : []);
const count = (level: (typeof ACT_THREE_LEVELS)[number], types: readonly string[]) =>
  level.waves.reduce((sum, wave) => sum + wave.groups.reduce((n, group) => n + (types.includes(group.type) ? group.count : 0), 0), 0);

describe('Act Three levels 21 to 30', () => {
  it('follows Act Two, keeps its own list and leaves the first two acts alone', () => {
    expect(LEVELS.map(level => level.id)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    expect(ACT_THREE_LEVELS.map(level => level.id)).toEqual([21, 22, 23, 24, 25, 26, 27, 28, 29, 30]);
    expect(KEEP_LEVELS.map(level => level.id)).toEqual([31, 32, 33, 34, 35]);
    expect(ACT_THREE_CONTEXTS).toHaveLength(ACT_THREE_LEVELS.length);
    expect(ACT_THREE_CONTEXTS.map(context => context.band)).toEqual([...Array.from({ length: 9 }, () => 'late'), 'finale']);
  });

  it('holds each level to the idea it was approved with', () => {
    const [requisitioned, embargo, audit, interest, permits, climb, crest, narrows, goatTrack, summit] = ACT_THREE_LEVELS;
    expect(ACT_THREE_LEVELS.map(level => level.map)).toEqual(
      ['meadow', 'switchback', 'riverbend', 'meadow', 'switchback', 'pass', 'pass', 'pass', 'pass', 'pass']);
    expect(ACT_THREE_LEVELS.map(level => level.feat)).toEqual([
      { kind: 'noLeaks' }, { kind: 'noSpecials' }, { kind: 'noLeaks' }, { kind: 'maxTowers', limit: 5 }, { kind: 'noSpecials' },
      { kind: 'maxTowers', limit: 4 }, { kind: 'noLeaks' }, { kind: 'noSpecials' }, { kind: 'noLeaks' }, { kind: 'noSpecials' },
    ]);
    expect(allTowers.filter(type => !requisitioned.allowedTowers.includes(type))).toEqual(['cannon', 'mortar']);
    expect(embargo.maxTowerLevel).toBe(1);
    expect(bossesIn(audit, 'boss')).toEqual([3, 5, audit.waves.length]);
    expect(audit.endingBoss).toBe('boss');
    expect(interest.waves).toHaveLength(10);
    expect(interest.hpGrowthStart).toBe(1);
    expect(Object.keys(permits.taxes!).sort()).toEqual(['rationing', 'windowTax']);
    // The Climb: packs of Wolves and Goblins are most of what walks the coil.
    expect(count(climb, ['wolf', 'goblin']) / count(climb, ['wolf', 'goblin', 'shieldbearer', 'troll', 'harpy'])).toBeGreaterThan(0.9);
    // The Crest: Harpies in every wave.
    expect(crest.waves.every(wave => wave.groups.some(group => group.type === 'harpy'))).toBe(true);
    expect(narrows.taxes).toEqual({ curfew: 0.19 });
    // The Goat Track: every Wolf, and nothing else, comes by the second road, from wave 2 on.
    const groups = goatTrack.waves.flatMap(wave => wave.groups);
    expect(groups.filter(group => group.type === 'wolf').every(group => group.road === PASS_GOAT_ROAD)).toBe(true);
    expect(groups.filter(group => group.type !== 'wolf').every(group => group.road === undefined)).toBe(true);
    expect(goatTrack.waves.map(wave => wave.groups.some(group => group.road === PASS_GOAT_ROAD)))
      .toEqual([false, true, true, true, true, true]);
    // The Summit: Grumblefoot halfway, Grumblemaw at the end.
    expect(bossesIn(summit, 'boss')).toEqual([5]);
    expect(bossesIn(summit, 'grumblemaw')).toEqual([summit.waves.length]);
    expect(summit.waves).toHaveLength(8);
    expect(summit.endingBoss).toBe('grumblemaw');
    for (const level of ACT_THREE_LEVELS) {
      expect(level.featherBarrels, `level ${level.id} keeps the town's answer`).toBe(true);
      expect(level.allowedSpecials).toEqual(allSpecials);
      if (level !== requisitioned) expect(level.allowedTowers).toEqual(allTowers);
      if (level !== embargo) expect(level.maxTowerLevel).toBe(3);
      if (level !== audit && level !== summit) expect(bossesIn(level, 'boss')).toEqual([]);
      if (level !== summit) expect(bossesIn(level, 'grumblemaw')).toEqual([]);
      if (level !== interest) expect(level.hpGrowthStart === 1).toBe(false);
      if (level !== permits && level !== narrows) expect(level.taxes).toBeUndefined();
      if (level !== goatTrack) expect(level.waves.every(wave => wave.groups.every(group => group.road === undefined))).toBe(true);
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

  it('passes every campaign rule across levels 1 to 30', () => {
    const result = checkCampaign([...LEVELS, ...ACT_THREE_LEVELS], [...CAMPAIGN_CONTEXTS, ...ACT_THREE_CONTEXTS]);
    expect(result.failed).toEqual([]);
    expect(result.ok).toBe(true);
    // L8's mean drop is a rule for levels 1 to 20; the act's own measure is the Person step below.
    expect(result.meanLivesDrop).toBe(checkCampaign(LEVELS, CAMPAIGN_CONTEXTS).meanLivesDrop);
    expect(result.stepUp!.largestDrop).toBeLessThanOrEqual(GATE_LIMITS.maxPersonCliff);
  }, 900_000);

  it('is harder for the person-like player than Act Two', () => {
    const lives = (levels: readonly LevelDef[]) =>
      levels.reduce((sum, level) => sum + Math.max(0, runBot(createGame({ level }), botPerson).state.lives), 0);
    const actTwo = lives(LEVELS.slice(10)) / 10;
    const actThree = lives(ACT_THREE_LEVELS) / ACT_THREE_LEVELS.length;
    expect(actTwo).toBeCloseTo(13.8);
    expect(actTwo - actThree).toBeGreaterThanOrEqual(GATE_LIMITS.actMeanDrop);
  }, 120_000);

  it('opens the goat track when wolves leave it undefended on level 29', () => {
    // The same waves with the wolves sent round by the coil are easier for the person-like player.
    const goatTrack = ACT_THREE_LEVELS[8];
    const byTheCoil = { ...goatTrack, waves: goatTrack.waves.map(wave => ({ groups: wave.groups.map(group => ({ ...group, road: undefined })) })) };
    const lives = (level: typeof goatTrack) => runBot(createGame({ level }), botPerson).state.lives;
    expect(lives(byTheCoil) - lives(goatTrack)).toBeGreaterThanOrEqual(3);
  }, 60_000);
});
