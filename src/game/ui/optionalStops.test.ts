// Optional stops on the road (docs/SCOPE-v5.md, step S): never in the main
// road's lock chain, never the target of Next, ignored by "first unpassed
// stop", saved under their own IDs with the best-star and owner rules, and
// kept by a build that does not know them. No side level is built: the
// sample stops exist only here.
import { describe, expect, it } from 'vitest';
import { createGame, LEVELS, OPTIONAL_STOPS, type CampaignProgress, type OptionalStop } from '../../sim';
import { CAMPAIGN_PROGRESS_KEY, CampaignProgressStore } from '../campaignProgress';
import { actLevels, campaignOpen, campaignStops, mainRoad, nextLevelId, openingAct, ROAD_CHAPTERS, type CampaignAccess, type CampaignAct } from './campaignMap';
import { campaignResultText } from './endText';

const SAMPLE: readonly OptionalStop[] = [{ id: 1001, openedBy: 5 }, { id: 1066, openedBy: 66 }];
const passed = (last: number, stars: 0 | 1 | 2 | 3 = 3): CampaignProgress => Object.fromEntries(Array.from({ length: last }, (_, i) => [i + 1, stars]));
/** The private road with an optional ID between 65 and 66, as a list a future build could hold. */
const WITH_STOP = [...Array.from({ length: 65 }, (_, i) => ({ id: i + 1 })), { id: 1001 }, { id: 66 }];
const ACCESSES: readonly CampaignAccess[] = [false, true, 'preview'];
/** The private road ends with the last chapter joined to it (docs/SCOPE-v5.md, "Joining the chapters to the road"). */
const LAST_CHAPTER = ROAD_CHAPTERS.at(-1)!;
const PREVIEW_LAST = LAST_CHAPTER.levels.at(-1)!.id;
const ROAD_LAST: Record<string, number> = { false: 30, true: 35, preview: PREVIEW_LAST };
const mainIds = (access: CampaignAccess) => Array.from({ length: ROAD_LAST[String(access)] }, (_, i) => i + 1);

function storage(initial: string | null = null) {
  let value = initial;
  return {
    get json() { return JSON.parse(value ?? 'null'); },
    storage: { getItem: (key: string) => (expect(key).toBe(CAMPAIGN_PROGRESS_KEY), value), setItem: (_key: string, next: string) => { value = next; } },
  };
}

describe('optional stops and the locks', () => {
  it('opens a known stop on a pass of the level that opens it, on a road that has that level', () => {
    expect(campaignOpen({}, 1001, false, false, SAMPLE)).toBe(false);
    expect(campaignOpen(passed(4), 1001, false, false, SAMPLE)).toBe(false);
    expect(campaignOpen(passed(5, 0), 1001, false, false, SAMPLE)).toBe(true);
    expect(campaignOpen(passed(5), 1001, 'preview', false, SAMPLE)).toBe(true);
    // 66 is only on the private road.
    const all = passed(66);
    expect(ACCESSES.map(access => campaignOpen(all, 1066, access, false, SAMPLE))).toEqual([false, false, true]);
    // The owner opens a stop whose opener is on the road, and no other.
    expect(ACCESSES.map(access => campaignOpen({}, 1066, access, true, SAMPLE))).toEqual([false, false, true]);
    expect(campaignOpen({}, 1001, false, true, SAMPLE)).toBe(true);
  });

  it('keeps a stop this build does not know shut, even with its opener passed', () => {
    expect(OPTIONAL_STOPS).toEqual([]);
    expect(campaignOpen(passed(66), 1001, 'preview')).toBe(false);
    expect(campaignOpen(passed(66), 1001, 'preview', true)).toBe(false);
    expect(campaignOpen(passed(66), 1500, 'preview', true, SAMPLE)).toBe(false);
  });

  it('never enters the main lock chain: its stars neither open nor shut a main stop', () => {
    for (const access of ACCESSES) {
      for (const progress of [{}, passed(4), passed(5), passed(12), passed(ROAD_LAST[String(access)])]) {
        const opens = (table: CampaignProgress) => mainIds(access).map(id => campaignOpen(table, id, access, false, SAMPLE));
        const without = opens(progress);
        // An optional pass or its absence changes nothing on the main road.
        expect(opens({ ...progress, 1001: 3, 1066: 0, 1500: 2 })).toEqual(without);
        expect(mainIds(access).map(id => campaignOpen(progress, id, access))).toEqual(without);
      }
    }
    // Level 6 opens on a pass of 5 with the stop 5 opens unplayed.
    expect(campaignOpen(passed(5), 6, false, false, SAMPLE)).toBe(true);
    expect(campaignOpen({ ...passed(4), 1001: 3 }, 6, false, false, SAMPLE)).toBe(false);
  });
});

describe('optional stops, Next and the resume', () => {
  it('Next never leads into an optional stop, and an optional stop has no Next', () => {
    for (const access of ACCESSES) {
      const ids = mainIds(access);
      expect(ids.map(id => nextLevelId(id, access))).toEqual([...ids.slice(1), undefined]);
    }
    expect(nextLevelId(5, false)).toBe(6);
    expect(nextLevelId(66, 'preview')).toBe(67);
    expect(nextLevelId(75, 'preview')).toBe(76);
    expect(nextLevelId(PREVIEW_LAST, 'preview')).toBeUndefined();
    expect(nextLevelId(1001, false)).toBeUndefined();
    expect(nextLevelId(1066, 'preview')).toBeUndefined();
    // The win on the stop's opener offers the next main level.
    const state = createGame({ level: LEVELS[4] });
    state.phase = 'won';
    state.lives = 20;
    expect(campaignResultText(state, passed(5))?.nextId).toBe(6);
  });

  it('resumes at the first unpassed main stop, never at an optional one', () => {
    // Act 1 passed, the stop 5 opens unplayed: the map opens on act 2 at 11.
    expect(openingAct(passed(10), false)).toBe(2);
    expect(openingAct({ ...passed(10), 1001: 3 }, false)).toBe(2);
    expect(campaignStops(true, passed(10), 2).filter(stop => stop.next).map(stop => stop.id)).toEqual([11]);
    // A pass of the optional stop alone does not move the resume past level 5.
    expect(openingAct({ ...passed(4), 1001: 3 }, false)).toBe(1);
    expect(campaignStops(true, { ...passed(4), 1001: 3 }, 1).filter(stop => stop.next).map(stop => stop.id)).toEqual([5]);
    // Every main stop passed and the optional ones not: the last sheet, with no next stop.
    expect(openingAct(passed(PREVIEW_LAST), 'preview')).toBe(LAST_CHAPTER.act);
    expect(campaignStops(true, passed(PREVIEW_LAST), LAST_CHAPTER.act, 'preview').filter(stop => stop.next)).toEqual([]);
  });

  it('puts nothing new on any map sheet', () => {
    const acts: readonly CampaignAct[] = [1, 2, 3, 4, 5, 6, 7, 8];
    for (const act of acts) {
      const ids = campaignStops(false, { ...passed(66), 1001: 3, 1066: 3 }, act, 'preview').map(stop => stop.id);
      expect(ids).toEqual(actLevels(act).map(level => level.id));
      expect(ids.every(id => id < 1001)).toBe(true);
    }
  });
});

describe('optional stops in the save', () => {
  it('keeps the best stars under the stop ID, in the same version 2 save', () => {
    const box = storage();
    const store = new CampaignProgressStore(() => box.storage);
    expect(store.record(5, 3)).toBe(true);
    expect(store.record(1001, 2)).toBe(true);
    expect(store.record(1001, 1)).toBe(false);
    expect(store.record(1001, 3)).toBe(true);
    expect(box.json).toEqual({ v: 2, stars: { 5: 3, 1001: 3 }, keepFrom: 31 });
    expect(new CampaignProgressStore(() => box.storage).table()).toEqual({ 5: 3, 1001: 3 });
  });

  it('keeps owner stars on a stop apart, as on a main level', () => {
    const box = storage();
    const store = new CampaignProgressStore(() => box.storage);
    store.record(5, 3);
    expect(store.record(1001, 3, true)).toBe(true);
    expect(box.json).toEqual({ v: 2, stars: { 5: 3 }, keepFrom: 31, ownerStars: { 1001: 3 } });
    // Owner stars count toward the shown best only once there is a regular pass.
    expect(store.table()).toEqual({ 5: 3 });
    expect(store.table(true)).toEqual({ 5: 3, 1001: 3 });
    expect(store.record(1001, 1)).toBe(true);
    expect(store.table()).toEqual({ 5: 3, 1001: 3 });
    expect(box.json.stars).toEqual({ 5: 3, 1001: 1 });
    // An owner result no better than the regular one is not kept.
    expect(store.record(1001, 1, true)).toBe(false);
  });

  it('survives a rewrite by a build that does not know the stop', () => {
    // A save written by a build that knows 1001 and 1002 (regular and owner stars).
    const box = storage(JSON.stringify({ v: 2, stars: { ...passed(5), 1001: 2, 1500: 1 }, keepFrom: 31, ownerStars: { 1002: 3 } }));
    // This build knows no optional stop (OPTIONAL_STOPS is empty); it records level 6 and writes the whole save.
    const older = new CampaignProgressStore(() => box.storage);
    expect(older.record(6, 2)).toBe(true);
    expect(box.json).toEqual({ v: 2, stars: { ...passed(5), 6: 2, 1001: 2, 1500: 1 }, keepFrom: 31, ownerStars: { 1002: 3 } });
    expect(older.record(7, 1, true)).toBe(true);
    expect(box.json.ownerStars).toEqual({ 7: 1, 1002: 3 });
    expect(box.json.stars[1001]).toBe(2);
    // The build that knows them reads them back.
    expect(campaignOpen(new CampaignProgressStore(() => box.storage).table(), 1001, false, false, SAMPLE)).toBe(true);
    expect(new CampaignProgressStore(() => box.storage).table()[1001]).toBe(2);
  });
});

// The production stop list is empty, so these pass a level list that holds a real optional ID.
describe('optional stops inside a level list', () => {
  it('locks level 66 on a pass of 1 to 65 only, not on the stop between 65 and 66', () => {
    const open = (progress: CampaignProgress, id: number) => campaignOpen(progress, id, 'preview', false, [], WITH_STOP);
    expect(open(passed(65), 66)).toBe(true);
    expect(open(passed(64), 66)).toBe(false);
    expect(open({ ...passed(65), 1001: 3 }, 66)).toBe(true);
    expect(open(passed(65), 1001)).toBe(false);
    expect(campaignOpen(passed(65), 1001, 'preview', true, [{ id: 1001, openedBy: 65 }], WITH_STOP)).toBe(true);
  });

  it('leads Next from 65 to 66, and from no stop into 1001', () => {
    expect(nextLevelId(65, 'preview', WITH_STOP)).toBe(66);
    expect(nextLevelId(66, 'preview', WITH_STOP)).toBeUndefined();
    expect(nextLevelId(1001, 'preview', WITH_STOP)).toBeUndefined();
    expect(nextLevelId(64, 'preview', WITH_STOP)).toBe(65);
  });

  it('never makes 1001 the first unpassed stop', () => {
    expect(openingAct(passed(65), 'preview', WITH_STOP)).toBe(8);
    const stops = campaignStops(false, passed(65), 8, 'preview', undefined, WITH_STOP);
    expect(stops.map(stop => stop.id)).toEqual([66]);
    expect(stops.filter(stop => stop.next).map(stop => stop.id)).toEqual([66]);
    expect(campaignStops(false, passed(65), 8, 'preview', undefined, WITH_STOP).some(stop => stop.id === 1001)).toBe(false);
    expect(campaignStops(false, passed(66), 8, 'preview', undefined, WITH_STOP).filter(stop => stop.next)).toEqual([]);
  });

  it('keeps 1001 off every map sheet', () => {
    expect(actLevels(8, WITH_STOP).map(level => level.id)).toEqual([66]);
    const sheets = ([1, 2, 3, 4, 5, 6, 7, 8] as const).flatMap(act => actLevels(act, WITH_STOP).map(level => level.id));
    expect(sheets).toEqual(Array.from({ length: 66 }, (_, i) => i + 1));
    expect(mainRoad(WITH_STOP).map(level => level.id)).toEqual(sheets);
  });
});
