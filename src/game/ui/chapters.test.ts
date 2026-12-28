import { expect, it } from 'vitest';
import { type CampaignProgress, serializeProgress } from '../../sim';
import { chapterBoard, chapterStars } from '../../sim/chapters';
import { CampaignProgressStore } from '../campaignProgress';
import { LEVEL_NAMES, levelTips } from '../names';
import { tipsFor } from '../seenTips';
import { actText, campaignActs, campaignOpen, campaignStops, cardLevels, levelAct, mapTabs, nextLevelId, openingAct, ROAD_CHAPTERS, WOOD_ACT, type CampaignAct } from './campaignMap';

const through = (last: number): CampaignProgress =>
  Object.fromEntries(Array.from({ length: last }, (_, i) => [i + 1, 1 as const]));

it('keeps the three routes separate, even with a completed save or owner bests', () => {
  const done = through(65);
  expect(openingAct(done, false)).toBe(3);
  expect(openingAct(done, true)).toBe(4);
  expect(openingAct(done, 'preview')).toBe(WOOD_ACT);
  expect(openingAct(through(LAST_ON_ROAD), 'preview')).toBe(ROAD_CHAPTERS.at(-1)!.act);
  expect(nextLevelId(30, false)).toBeUndefined();
  expect(nextLevelId(35, true)).toBeUndefined();
  expect(nextLevelId(65, 'preview')).toBe(66);
  expect(nextLevelId(66, 'preview')).toBe(67);
  expect(nextLevelId(75, 'preview')).toBe(76);
  expect(nextLevelId(LAST_ON_ROAD, 'preview')).toBeUndefined();
  expect(campaignStops(false, done, 5, true, done)).toEqual([]);
  expect(campaignOpen({}, LAST_ON_ROAD + 1, 'preview', true)).toBe(false);
});

it('adds the wood (act 8, level 66) after 65 on the private road only', () => {
  expect(campaignActs('preview').slice(0, 8)).toEqual([1, 2, 3, 4, 5, 6, 7, WOOD_ACT]);
  expect(campaignActs(true)).toEqual([1, 2, 3, 4]);
  expect(levelAct(66)).toBe(WOOD_ACT);
  expect(levelAct(65)).toBe(7);
  // Locked until 65 is passed; the owner may open it.
  const gap = through(65);
  delete gap[65];
  expect(campaignOpen(gap, 66, 'preview')).toBe(false);
  expect(campaignOpen({}, 66, 'preview', true)).toBe(true);
  expect(campaignOpen(through(65), 66, 'preview')).toBe(true);
  for (const access of [false, true] as const) {
    expect(campaignOpen(through(65), 66, access)).toBe(false);
    expect(campaignOpen(through(65), 66, access, true)).toBe(false);
    expect(cardLevels(access).some(level => level.id > 35)).toBe(false);
    expect(campaignStops(true, through(65), 4, access, through(65)).every(stop => stop.id <= 35)).toBe(true);
  }
  const wood = [66, 67, 68, 69, 70, 71, 72, 73, 74, 75];
  expect(cardLevels('preview').map(level => level.id).filter(id => id > 35 && id <= 75)).toEqual(wood);
  const stops = campaignStops(true, through(65), WOOD_ACT, 'preview');
  expect(stops.map(stop => [stop.id, stop.open, stop.next])).toEqual(wood.map(id => [id, id === 66, id === 66]));
  // Step W2: each level of the wood opens on a pass of the one before it, and not before.
  for (const id of wood.slice(1)) {
    const gapped = through(id - 1);
    delete gapped[id - 1];
    expect(campaignOpen(gapped, id, 'preview')).toBe(false);
    expect(campaignOpen(through(id - 1), id, 'preview')).toBe(true);
    expect(campaignOpen(through(id - 1), id + 1, 'preview')).toBe(false);
    expect(levelAct(id)).toBe(WOOD_ACT);
  }
  expect(campaignStops(true, through(75), WOOD_ACT, 'preview').map(stop => [stop.id, stop.open])).toEqual(wood.map(id => [id, true]));
  expect(openingAct(through(66), 'preview')).toBe(WOOD_ACT);
  expect(actText(WOOD_ACT)).toMatchObject({ name: "The King's Wood", tab: 'Act VIII' });
  const tabs = mapTabs(Array(8).fill(true), WOOD_ACT, true).map(tab => tab.target);
  expect(tabs).toEqual([5, 6, 7, WOOD_ACT]);
});

// The chapters joined after the wood (docs/SCOPE-v5.md, "Joining the chapters to the road"), in order.
const JOINED = [
  { act: 9, set: 'winter', name: 'Hard Winter', tab: 'Act IX', first: 76 },
  { act: 10, set: 'marsh', name: 'The Marsh Causeway', tab: 'Act X', first: 86 },
  { act: 11, set: 'mud', name: 'Mud Season', tab: 'Act XI', first: 96 },
  { act: 12, set: 'bridge', name: 'The Toll-Bridge Town', tab: 'Act XII', first: 106 },
  { act: 13, set: 'harvest', name: 'Harvest Fires', tab: 'Act XIII', first: 116 },
  { act: 14, set: 'salt', name: 'The Drowned Toll', tab: 'Act XIV', first: 126 },
  { act: 15, set: 'wreck', name: 'Wreckers’ Bay', tab: 'Act XV', first: 136 },
  { act: 16, set: 'beacon', name: 'The Last Beacon', tab: 'Act XVI', first: 146 },
  { act: 17, set: 'powder', name: 'The Powder Line', tab: 'Act XVII', first: 156 },
  { act: 18, set: 'cart', name: 'Counterweight', tab: 'Act XVIII', first: 166 },
  { act: 19, set: 'foundry', name: 'The Royal Foundry', tab: 'Act XIX', first: 176 },
  { act: 20, set: 'kite', name: 'The Kite Tax', tab: 'Act XX', first: 186 },
  { act: 21, set: 'bell', name: 'Bell Towers', tab: 'Act XXI', first: 196 },
  { act: 22, set: 'palace', name: 'The Walking Palace', tab: 'Act XXII', first: 206 },
] as const;
const LAST_ON_ROAD = JOINED.at(-1)!.first + 9;

it('puts the joined chapters on the private road after the wood, each its own act', () => {
  expect(ROAD_CHAPTERS.map(({ act, set }) => [act, set])).toEqual([[WOOD_ACT, 'wood'], ...JOINED.map(({ act, set }) => [act, set])]);
  expect(campaignActs('preview')).toEqual([1, 2, 3, 4, 5, 6, 7, WOOD_ACT, ...JOINED.map(chapter => chapter.act)]);
  expect(cardLevels('preview').map(level => level.id).filter(id => id > 75)).toEqual(
    Array.from({ length: LAST_ON_ROAD - 75 }, (_, i) => 76 + i));
});

it.each(JOINED)('opens act $act ($set) after the chapter before it, one level at a time, on the private road only', ({ act, set, name, tab, first }) => {
  const ids = Array.from({ length: 10 }, (_, i) => first + i);
  const chapter = ROAD_CHAPTERS.find(entry => entry.act === act)!;
  expect(chapter.set).toBe(set);
  expect(chapter.levels.map(level => level.id)).toEqual(ids);
  // Next leads in from the last level of the chapter before, and the sheet opens on its first level.
  expect(nextLevelId(first - 1, 'preview')).toBe(first);
  expect(levelAct(first - 1)).toBe(act - 1);
  expect(openingAct(through(first - 1), 'preview')).toBe(act);
  const sheet = campaignStops(true, through(first - 1), act, 'preview');
  expect(sheet.map(stop => [stop.id, stop.open, stop.next])).toEqual(ids.map(id => [id, id === first, id === first]));
  for (const id of ids) {
    expect(levelAct(id)).toBe(act);
    const gapped = through(id - 1);
    delete gapped[id - 1];
    expect(campaignOpen(gapped, id, 'preview')).toBe(false);
    expect(campaignOpen(through(id - 1), id, 'preview')).toBe(true);
    expect(campaignOpen(through(id - 1), id + 1, 'preview')).toBe(false);
    expect(campaignOpen({}, id, 'preview', true)).toBe(true);
    if (id > first) expect(nextLevelId(id - 1, 'preview')).toBe(id);
    // The release roads never reach it, even with every earlier level passed or as the owner.
    for (const access of [false, true] as const) {
      expect(campaignOpen(through(id - 1), id, access)).toBe(false);
      expect(campaignOpen(through(id - 1), id, access, true)).toBe(false);
      expect(nextLevelId(id - 1, access)).toBeUndefined();
      expect(cardLevels(access).some(level => level.id === id)).toBe(false);
    }
    // Its words: a name, a twist and tips, and a tips record of its own.
    expect(LEVEL_NAMES[id].name.length).toBeGreaterThan(0);
    expect(LEVEL_NAMES[id].twist.length).toBeGreaterThan(0);
    expect(levelTips(id, true).length).toBeGreaterThan(0);
    expect(tipsFor(id)).toBe(tipsFor(first));
    expect(tipsFor(id)).not.toBe(tipsFor(first - 1));
  }
  expect(campaignStops(true, through(first + 9), act, 'preview').map(stop => [stop.id, stop.open, stop.stars])).toEqual(ids.map(id => [id, true, 1]));
  expect(actText(act)).toEqual({ name, tab, goal: 'Three stars for 18 lives' });
  for (const access of [false, true] as const) expect(campaignActs(access)).not.toContain(act);
  const tabs = mapTabs(Array(act).fill(true), act, true).map(tab => tab.target);
  expect(tabs).toEqual([act - 3, act - 2, act - 1, act]);
});

it('slides the landscape tabs past eight acts, keeping eight', () => {
  const acts = ROAD_CHAPTERS.at(-1)!.act;
  const shown = (act: number) => mapTabs(Array(acts).fill(true), act as CampaignAct, false).map(tab => tab.target);
  expect(acts).toBe(22);
  expect(shown(1)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  expect(shown(4)).toEqual([3, 4, 5, 6, 7, 8, 9, 10]);
  expect(shown(8)).toEqual([7, 8, 9, 10, 11, 12, 13, 14]);
  expect(shown(13)).toEqual([12, 13, 14, 15, 16, 17, 18, 19]);
  expect(shown(16)).toEqual([15, 16, 17, 18, 19, 20, 21, 22]);
  expect(shown(22)).toEqual([15, 16, 17, 18, 19, 20, 21, 22]);
  // Eight acts or fewer (the release's four, the wood's eight) show them all.
  expect(mapTabs(Array(8).fill(true), 8, false).map(tab => tab.target)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  expect(mapTabs(Array(4).fill(true), 1, false).map(tab => tab.target)).toEqual([1, 2, 3, 4]);
});

it.each([[5, 'market', 36], [6, 'bonfire', 46], [7, 'refund', 56]] as const)(
  'opens act %i in order with one star per prior win', (act, set, first) => {
    const progress = through(first - 1);
    expect(openingAct(progress, 'preview')).toBe(act);
    const stops = campaignStops(true, progress, act, 'preview');
    expect(stops.filter(stop => stop.open || stop.next).map(stop => stop.id)).toEqual([first]);
    expect(stops).toHaveLength(10);
    stops.forEach(({ id }, index) => {
      expect(chapterBoard(id)).toEqual({ id: first + index, act, set, board: index + 1 });
      expect(nextLevelId(id - 1, 'preview')).toBe(id);
      expect(campaignOpen(through(id - 1), id, 'preview')).toBe(true);
      const gap = through(65);
      delete gap[id - 1];
      expect(campaignOpen(gap, id, 'preview')).toBe(false);
    });
    const tabs = mapTabs(Array(7).fill(true), act, true).map(tab => tab.target);
    expect(tabs).toContain(act - 1);
    expect(tabs).toContain(act);
    if (act < 7) expect(tabs).toContain(act + 1);
  });

it('rewards surviving, then lives, crowns or a full delivery including the one-sack route', () => {
  expect([1, 2, 3, 4, 5].map(lives => chapterStars('market', lives, 0))).toEqual([1, 1, 2, 2, 3]);
  expect([0, 1, 2].map(crowns => chapterStars('bonfire', 1, crowns, 2))).toEqual([1, 2, 3]);
  expect(chapterStars('bonfire', 5, 2, 3)).toBe(2);
  expect(chapterStars('refund', 1, 1, 3)).toBe(1);
  expect(chapterStars('refund', 3, 1, 3)).toBe(2);
  for (const sacks of [1, 3]) {
    expect(chapterStars('refund', 2, sacks, sacks)).toBe(2);
    expect(chapterStars('refund', 3, sacks, sacks)).toBe(3);
  }
});

it('preserves zero-star passes and owner isolation across reload, replay and an older route', () => {
  const stars = { ...through(35), 35: 0 as const };
  let raw = serializeProgress(stars);
  const load = () => new CampaignProgressStore(() => ({
    getItem: () => raw, setItem: (_, next) => { raw = next; },
  }));
  load().record(36, 3, true);
  expect(campaignOpen(load().table(), 37, 'preview')).toBe(false);
  expect(load().table()[36]).toBeUndefined();
  load().record(36, 1);
  expect(campaignOpen(load().table(), 37, 'preview')).toBe(true);
  expect(load().table()[36]).toBe(3);
  load().record(37, 3);
  load().record(37, 1);
  load().record(1, 2);
  expect(JSON.parse(raw)).toEqual({ v: 2, keepFrom: 31, stars: { ...stars, 1: 2, 36: 1, 37: 3 }, ownerStars: { 36: 3 } });
});
