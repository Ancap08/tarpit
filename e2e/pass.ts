import { expect, type Page } from '@playwright/test';
import type { TitleScene } from '../src/game/TitleScene';
import { LEVELS, type LevelDef } from '../src/sim';
import { api } from './campaign';
import { waitForFirstScreen } from './title';

// Milestone 67: the Mountain Pass has no level of its own until milestone 68.
// These checks play a stand-in: level 10's kit and words on the Pass, with
// short waves that put walkers on the coil and flyers over it.
const wave = { groups: [
  { type: 'wolf', count: 24, interval: 0.5, delay: 0 },
  { type: 'goblin', count: 30, interval: 0.6, delay: 0.3 },
  { type: 'shieldbearer', count: 10, interval: 1.5, delay: 1 },
  { type: 'harpy', count: 8, interval: 1.5, delay: 2 },
  { type: 'troll', count: 3, interval: 5, delay: 4 },
] } as const;
export const PASS_LEVEL: LevelDef = { ...LEVELS[9], map: 'pass', startGold: 300, hpScale: 1.35, hpGrowthStart: null,
  taxes: undefined, feat: undefined, rewardWaves: [], waves: [wave, wave, wave, wave, wave] };

/** A crag, the tarn, the road and the middle of the coil: none takes a tower. */
export const CLOSED = [{ col: 3, row: 3 }, { col: 15, row: 9 }, { col: 4, row: 12 }, { col: 12, row: 11 }, { col: 27, row: 5 }] as const;
/** The shelf above the coil, the crest's high ground and its south side, the gorge's west bank, the last stretch. */
export const SITES = [
  ['longbow', 3, 7], ['cannon', 6, 7], ['tarpit', 8, 6], ['musketeer', 1, 6],
  ['longbow', 14, 1], ['mortar', 18, 1], ['firepot', 12, 4], ['musketeer', 17, 4],
  ['cannon', 21, 6], ['tarpit', 21, 8], ['longbow', 25, 11], ['musketeer', 24, 8],
] as const;

export async function openPass(page: Page, query = ''): Promise<void> {
  await page.goto(`/?test=1${query}`);
  await waitForFirstScreen(page);
  await page.evaluate(level => {
    const t = window.__tarpit!;
    const game = t.game.scene.getScene('game');
    return new Promise<void>(resolve => {
      game.events.once('create', resolve);
      (t.game.scene.getScene('title') as TitleScene)['startGame']({ level, map: 'pass', difficulty: 'normal' });
    });
  }, PASS_LEVEL);
  expect(await api(page, t => t.state().map.id)).toBe('pass');
}

/** Towers on every part of the board and a wave on the road, stopped at a fixed tick. */
export async function stagePass(page: Page): Promise<void> {
  await page.evaluate(sites => {
    const t = window.__tarpit!;
    t.state!().gold = 2000;
    for (const [type, col, row] of sites) t.buildAt!(col, row, type);
    t.startWave!();
    t.step!(60 * 27);
  }, SITES);
  const state = await api(page, t => ({ towers: t.state().towers.length, enemies: t.state().enemies.length }));
  expect(state.towers).toBe(SITES.length);
  expect(state.enemies).toBeGreaterThan(10);
}

export async function still(page: Page, name: string): Promise<void> {
  if (!process.env.M67_REVIEW) return;
  const { width, height } = page.viewportSize()!;
  await page.waitForTimeout(300);
  await page.screenshot({ path: `docs/review/m67/classic-${width}x${height}-${name}.png` });
}
