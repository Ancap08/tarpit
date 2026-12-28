import { expect, it } from 'vitest';
import { chapterBoard, CHAPTERS } from '../../sim/chapters';
import { parseProgress, serializeProgress, type CampaignProgress } from '../../sim';
import { actLevels, campaignActs, campaignOpen, nextLevelId, openingAct } from './campaignMap';

const through = (n: number): CampaignProgress => Object.fromEntries(
  Array.from({ length: n }, (_, index) => [index + 1, 1 as const]));
const last = 215;

it('ends the review at the signed-off cut even for owner or future saves', () => {
  const all = through(215);
  const acts = campaignActs('preview');
  expect(acts.flatMap(act => actLevels(act).map(level => level.id))).toEqual(
    Array.from({ length: last }, (_, index) => index + 1));
  expect(CHAPTERS).toHaveLength(3);
  expect(acts).toHaveLength(22);
  expect(nextLevelId(last, 'preview')).toBeUndefined();
  expect(chapterBoard(last + 1)).toBeUndefined();
  expect(campaignOpen(all, last + 1, 'preview', true)).toBe(false);
  expect(openingAct(all, 'preview')).toBe(acts.at(-1));
  expect(nextLevelId(35, true)).toBeUndefined();
});

it.each(CHAPTERS)('preserves the save across the $set handoff and requires every prior pass', ({ first, act, set }) => {
  for (let id = first; id < first + 10; id++) {
    const previous = through(id - 1);
    const reloaded = parseProgress(serializeProgress(previous, { [id]: 3 }));
    expect(openingAct(reloaded, 'preview')).toBe(act);
    expect(chapterBoard(id)).toEqual({ act, set, id, board: id - first + 1 });
    expect(nextLevelId(id - 1, 'preview')).toBe(id);
    expect(campaignOpen(reloaded, id, 'preview')).toBe(true);
    expect(campaignOpen(reloaded, id + 1, 'preview')).toBe(false);
    const gap = through(last);
    delete gap[first - 1];
    expect(campaignOpen(gap, id, 'preview')).toBe(false);
  }
});
