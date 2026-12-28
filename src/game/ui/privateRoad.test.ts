import { CampaignProgressStore } from '../campaignProgress';
import { expect, it } from 'vitest';
import { actLevels, campaignActs, campaignOpen, nextLevelId, openingAct } from './campaignMap';

it('keeps all 205 private stops in order across the 21 acts', () => {
  const acts = campaignActs('preview');
  expect(acts).toHaveLength(21);
  const road = acts.flatMap(act => actLevels(act).map(level => level.id));
  expect(road).toEqual(Array.from({ length: 205 }, (_, index) => index + 1));
  for (const [index, id] of road.entries()) {
    expect(nextLevelId(id, 'preview'), String(id)).toBe(road[index + 1]);
  }
});

it('keeps the private road out of both shorter routes', () => {
  expect(nextLevelId(30, false)).toBeUndefined();
  expect(nextLevelId(35, true)).toBeUndefined();
  expect(nextLevelId(35, 'preview')).toBe(36);
});

it('carries a mixed save through every release, reload and rollback without owner unlocks', () => {
  const stars: Record<number, number> = { 1001: 2 };
  const ownerStars = { 36: 3, 66: 3, 125: 3, 135: 3, 145: 3, 155: 3, 165: 3, 175: 3, 185: 3, 195: 3, 205: 3 };
  let raw = JSON.stringify({ v: 2, keepFrom: 31, stars, ownerStars });
  const load = () => new CampaignProgressStore(() => ({
    getItem: () => raw, setItem: (_key, value) => { raw = value; },
  }));
  for (let id = 1; id <= 205; id++) {
    const store = load();
    const table = store.table();
    expect(campaignOpen(table, id, 'preview')).toBe(true);
    expect(campaignOpen(table, id + 1, 'preview')).toBe(false);
    expect(openingAct(table, 'preview')).toBe(id <= 30 ? Math.ceil(id / 10) : 4 + Math.ceil((id - 35) / 10));
    const earned = id % 3 + 1;
    expect(store.record(id, earned)).toBe(true);
    stars[id] = earned;
    expect(JSON.parse(raw)).toEqual({ v: 2, keepFrom: 31, stars, ownerStars });
    expect(load().record(id, 0)).toBe(false);
  }
  const older = load();
  expect(openingAct(older.table(), false)).toBe(3);
  expect(openingAct(older.table(), true)).toBe(4);
  expect(older.record(30, 3)).toBe(true);
  expect(JSON.parse(raw)).toEqual({ v: 2, keepFrom: 31, stars: { ...stars, 30: 3 }, ownerStars });
  expect(campaignOpen(load().table(), 206, 'preview', true)).toBe(false);
});
