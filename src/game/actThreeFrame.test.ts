// Milestone 66: the four-act frame. Which act a level belongs to, the order
// the campaign is played in, the words on the new levels and which seen-tips
// record a level uses.
import { describe, expect, it } from 'vitest';
import { ACT_THREE_LEVELS, LEVELS, allTowers, createGame, type CampaignProgress } from '../sim';
import { KEEP_LEVELS } from '../sim/keepLevels';
import {
  BOSS_NAME, CAMPAIGN_TEXT, ENEMY_NAMES, LEVEL_NAMES, LEVEL_NEW, LEVEL_STORY, STORY_TEXT, TOWER_NAMES, levelRuleLines, levelRuleRows, levelTips,
} from './names';
import { seenTips, tipsFor } from './seenTips';
import {
  CAMPAIGN_ACTS, actLevels, campaignLevels, campaignOpen, campaignStops, levelAct, nextLevelId, openingAct,
} from './ui/campaignMap';
import { campaignResultText } from './ui/endText';

const ordered = [...LEVELS, ...ACT_THREE_LEVELS, ...KEEP_LEVELS];
const through = (last: number): CampaignProgress =>
  Object.fromEntries(ordered.filter(level => level.id <= last).map(level => [level.id, 2 as const]));

function won(id: number) {
  const level = ordered.find(entry => entry.id === id)!;
  return { ...createGame({ level }), phase: 'won' as const, wave: level.waves.length, lives: 15 };
}

describe('the four acts', () => {
  it('puts every level in one act, in campaign order', () => {
    expect(CAMPAIGN_ACTS).toEqual([1, 2, 3, 4]);
    expect(CAMPAIGN_TEXT.actTabs).toHaveLength(CAMPAIGN_ACTS.length);
    expect(actLevels(1).map(level => level.id)).toEqual(LEVELS.slice(0, 10).map(level => level.id));
    expect(actLevels(2).map(level => level.id)).toEqual(LEVELS.slice(10).map(level => level.id));
    expect(actLevels(3)).toEqual(ACT_THREE_LEVELS);
    expect(actLevels(4)).toEqual(KEEP_LEVELS);
    expect(CAMPAIGN_ACTS.flatMap(act => actLevels(act))).toEqual(campaignLevels(true));
    expect(campaignLevels(false)).toEqual([...LEVELS, ...ACT_THREE_LEVELS]);
    for (const level of ordered) expect(actLevels(levelAct(level.id))).toContain(level);
  });

  it('plays Act Three after level 20 and the Old Keep after Act Three', () => {
    expect(nextLevelId(20, true)).toBe(21);
    expect(nextLevelId(ACT_THREE_LEVELS.at(-1)!.id, true)).toBe(KEEP_LEVELS[0].id);
    expect(nextLevelId(KEEP_LEVELS.at(-1)!.id, true)).toBeUndefined();
    // Milestone 73: Act Three is open to everyone; the Old Keep waits behind the switch.
    expect(nextLevelId(20, false)).toBe(21);
    expect(nextLevelId(ACT_THREE_LEVELS.at(-1)!.id, false)).toBeUndefined();
    expect(openingAct(through(20), true)).toBe(3);
    expect(openingAct(through(ACT_THREE_LEVELS.at(-1)!.id), true)).toBe(4);
    expect(openingAct(through(35), true)).toBe(4);
    expect(openingAct(through(35), false)).toBe(3);
    expect(openingAct(through(20), false)).toBe(3);
    // An old save that holds only Keep stars does not open the Keep past an unplayed Act Three.
    expect(campaignOpen({ ...through(20), 31: 3 }, 32, true)).toBe(false);
    expect(campaignOpen({ ...through(20), 31: 3 }, 21, true)).toBe(true);
  });

  it('lays out a stop for every level of the act, inside the screen, in both layouts', () => {
    for (const portrait of [true, false]) {
      const [width, height] = portrait ? [480, 960] : [960, 540];
      for (const act of CAMPAIGN_ACTS) {
        const stops = campaignStops(portrait, through(35), act, true);
        expect(stops.map(stop => stop.id)).toEqual(actLevels(act).map(level => level.id));
        for (const { rect } of stops) {
          expect(rect.x).toBeGreaterThanOrEqual(0);
          expect(rect.y).toBeGreaterThanOrEqual(0);
          expect(rect.x + rect.width).toBeLessThanOrEqual(width);
          expect(rect.y + rect.height).toBeLessThanOrEqual(height);
        }
      }
    }
  });

  it('closes Act Three after its last level and sends the player on to the Keep', () => {
    const last = ACT_THREE_LEVELS.at(-1)!.id;
    const result = campaignResultText(won(last), through(last), true)!;
    expect(result.actClose).toBe(STORY_TEXT.thirdActClose);
    expect(result.nextId).toBe(KEEP_LEVELS[0].id);
    expect(result.complete).toBe('');
    expect(campaignResultText(won(21), through(21), true)!.actClose).toBe('');
    expect(campaignResultText(won(20), through(20), true)!.nextId).toBe(21);
  });
});

describe('words for levels 21 to 30', () => {
  it.each(ACT_THREE_LEVELS)('level $id has a name, a twist, a notice, a reply and bounded tips', level => {
    expect(LEVEL_NAMES[level.id].name.length).toBeGreaterThan(3);
    expect(LEVEL_NAMES[level.id].twist.length).toBeGreaterThan(10);
    expect(LEVEL_STORY[level.id].notice.length).toBeGreaterThan(10);
    expect(LEVEL_STORY[level.id].reply.length).toBeGreaterThan(5);
    expect(LEVEL_NEW[level.id].length).toBeGreaterThan(3);
    for (const touch of [false, true]) {
      const tips = levelTips(level.id, touch);
      expect(tips.length).toBeGreaterThan(0);
      expect(tips.length).toBeLessThanOrEqual(3);
      expect(Math.max(...tips.map(tip => tip.length))).toBeLessThanOrEqual(61);
    }
  });

  it('uses the names the levels were approved with', () => {
    expect(ACT_THREE_LEVELS.map(level => LEVEL_NAMES[level.id].name)).toEqual(
      ['Requisitioned', 'The Embargo', 'Audit Season', 'Compound Interest', 'Permits in Triplicate',
        'The Climb', 'The Crest', 'The Narrows', 'The Goat Track', 'The Summit']);
    expect(new Set(Object.values(LEVEL_NAMES).map(entry => entry.name)).size).toBe(Object.keys(LEVEL_NAMES).length);
  });

  it('reads each rule on the card from the level itself', () => {
    const [requisitioned, embargo, audit, interest, permits] = ACT_THREE_LEVELS;
    const taken = allTowers.filter(type => !requisitioned.allowedTowers.includes(type)).map(type => TOWER_NAMES[type]);
    expect(levelRuleLines(requisitioned)).toEqual([`Requisition: no ${taken.join(' or ')}`]);
    expect(levelRuleLines(embargo)).toEqual(['Embargo: no tower can be upgraded']);
    expect(levelRuleLines(audit)).toEqual([`Audit: ${BOSS_NAME} comes in waves 3, 5 and ${audit.waves.length}`]);
    expect(levelRuleLines(interest)).toEqual(['Interest: collectors grow tougher every wave']);
    expect(levelRuleRows(permits).map(row => row.kind).sort()).toEqual(Object.keys(permits.taxes!).sort());
    const [climb, crest, narrows, goatTrack, summit] = ACT_THREE_LEVELS.slice(5);
    expect(levelRuleLines(climb)).toEqual([]);
    expect(levelRuleLines(crest)).toEqual([]);
    expect(levelRuleRows(narrows).map(row => row.kind)).toEqual(['curfew']);
    expect(levelRuleLines(goatTrack)).toEqual([`Goat track: ${ENEMY_NAMES.wolf}s take a second road past the coil`]);
    expect(levelRuleLines(summit)).toEqual([]);
    expect(LEVEL_STORY[narrows.id].notice).toContain('19%');
    expect(levelTips(summit.id, false)[0]).toContain('wave five');
  });

  it('adds no rule row to any level of the first two acts', () => {
    for (const level of LEVELS) {
      expect(levelRuleRows(level).length, `level ${level.id}`).toBe(Object.keys(level.taxes ?? {}).length);
    }
  });
});

describe('which seen-tips record a level uses', () => {
  it('is chosen by the list the level is in, not by its number', () => {
    for (const level of LEVELS) expect(tipsFor(level.id)).toBe(seenTips);
    const actThree = tipsFor(ACT_THREE_LEVELS[0].id);
    const keep = tipsFor(KEEP_LEVELS[0].id);
    expect(new Set([seenTips, actThree, keep]).size).toBe(3);
    for (const level of ACT_THREE_LEVELS) expect(tipsFor(level.id)).toBe(actThree);
    for (const level of KEEP_LEVELS) expect(tipsFor(level.id)).toBe(keep);
  });
});
