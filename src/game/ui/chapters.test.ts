import { expect, it } from 'vitest';
import { type CampaignProgress, serializeProgress } from '../../sim';
import { chapterBoard, chapterStars } from '../../sim/chapters';
import { CampaignProgressStore } from '../campaignProgress';
import { campaignOpen, campaignStops, mapTabs, nextLevelId, openingAct } from './campaignMap';

const through = (last: number): CampaignProgress =>
  Object.fromEntries(Array.from({ length: last }, (_, i) => [i + 1, 1 as const]));

it('keeps the three routes separate, even with a completed save or owner bests', () => {
  const done = through(65);
  expect(openingAct(done, false)).toBe(3);
  expect(openingAct(done, true)).toBe(4);
  expect(openingAct(done, 'preview')).toBe(7);
  expect(nextLevelId(30, false)).toBeUndefined();
  expect(nextLevelId(35, true)).toBeUndefined();
  expect(nextLevelId(65, 'preview')).toBeUndefined();
  expect(campaignStops(false, done, 5, true, done)).toEqual([]);
  expect(campaignOpen({}, 66, 'preview', true)).toBe(false);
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
