import { expect, it } from 'vitest';
import { createGame, parseProgress, serializeProgress, type CampaignProgress } from '../../sim';
import { CampaignProgressStore } from '../campaignProgress';
import { PUBLIC_ACT_FOUR } from '../keep/switch';
import { campaignLevels, campaignOpen, campaignStops, nextLevelId, openingAct } from './campaignMap';
import { campaignResultText } from './endText';

const through = (n: number): CampaignProgress =>
  Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, 2 as const]));

it('opens each Citadel tier in order for regular saves and stops at 35', () => {
  const access = PUBLIC_ACT_FOUR;
  const levels = campaignLevels(access);
  expect(levels.map(level => level.id)).toEqual(Array.from({ length: 35 }, (_, i) => i + 1));
  expect(campaignOpen(through(29), 31, access)).toBe(false);
  for (let id = 30; id <= 35; id++) {
    const progress = parseProgress(serializeProgress({ ...through(id), 10: 0 }));
    const next = id === 35 ? undefined : id + 1;
    expect(openingAct(progress, access)).toBe(4);
    expect(nextLevelId(id, access)).toBe(next);
    expect(campaignOpen(progress, id + 1, access)).toBe(id < 35);
    expect(campaignOpen(progress, id + 2, access)).toBe(false);
    const state = createGame({ level: levels[id - 1] });
    state.phase = 'won';
    expect(campaignResultText(state, progress, access)).toMatchObject({
      levelId: id, nextId: next ?? null, complete: id === 35 ? 'Campaign complete!' : '',
    });
    for (const portrait of [true, false]) {
      const stops = campaignStops(portrait, progress, 4, access);
      expect(stops.map(stop => stop.id)).toEqual([31, 32, 33, 34, 35]);
      expect(stops.find(stop => stop.next)?.id).toBe(next);
    }
  }
});

it('keeps owner stars from unlocking a shortcut through the Citadel after reload', () => {
  let raw = serializeProgress(through(30), { 31: 3, 35: 3 });
  const storage = { getItem: () => raw, setItem: (_key: string, data: string) => { raw = data; } };
  const save = new CampaignProgressStore(() => storage);
  expect(save.table(true)[35]).toBe(3);
  expect(campaignOpen(save.table(), 32, PUBLIC_ACT_FOUR)).toBe(false);
  expect(save.record(31, 1)).toBe(true);
  const reloaded = new CampaignProgressStore(() => storage);
  expect(reloaded.table()[31]).toBe(3);
  expect(campaignOpen(reloaded.table(), 32, PUBLIC_ACT_FOUR)).toBe(true);
  expect(reloaded.table()[35]).toBeUndefined();
  expect(campaignOpen(reloaded.table(), 36, PUBLIC_ACT_FOUR, true)).toBe(false);
});
