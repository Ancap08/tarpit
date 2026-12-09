import { expect, type Page } from '@playwright/test';
import { CITADEL_GROUND_SITES, CITADEL_HIGH_SITES } from '../src/sim';
import { KEEP_LEVELS } from '../src/sim/keepLevels';
import { api, mapPress, press } from './campaign';
import { through } from './actThreePass';
import { onScreen } from './campaignScreens';
import { waitForFirstScreen } from './title';

// The citadel's first tier (docs/SCOPE-v5.md, "The citadel, tier one", step
// C1): level 31 on its own board, reached through the campaign with the Act
// Four switch on, drawn in Classic.

export const CITADEL_LEVEL = KEEP_LEVELS[0];
export const CITADEL_CELLS = [...CITADEL_HIGH_SITES, ...CITADEL_GROUND_SITES];

/** Level 31's card, then the board, from the campaign map with every earlier level won. */
export async function openCitadel(page: Page, touch = false, query = '&look=classic'): Promise<void> {
  await page.goto(`/?test=1&act3=1${query}`);
  await waitForFirstScreen(page, { showStory: true });
  await page.evaluate(progress => {
    localStorage.setItem('tarpit.seenBroadsides', '["opening","secondAct","ending"]');
    localStorage.setItem('tarpit.seenSiegeBroadsides', '["thirdAct","fourthAct"]');
    localStorage.setItem('tarpit.seenSiegeTips', '[31]');
    window.__tarpit!.setCampaignProgress!(progress);
  }, through(30));
  await press(page, 'title:campaign', touch);
  await onScreen(page, 'levelMap');
  await press(page, 'title:stop:31', touch);
  await onScreen(page, 'levelCard');
  await press(page, 'title:play', touch);
  await onScreen(page, 'game');
  expect(await api(page, t => {
    const s = t.state();
    return { id: s.level!.id, map: s.map.id, gate: !!s.gate, cells: s.map.buildSites!.length, gold: s.gold };
  })).toEqual({ id: 31, map: 'citadel', gate: true, cells: 10, gold: CITADEL_LEVEL.startGold });
}

/** Build on one ground cell and one high cell with the pointer, then start wave 1 and let it walk. */
export async function buildAndStart(page: Page, touch = false): Promise<void> {
  await press(page, 'bar:longbow', touch);
  // On touch the first tap on a cell arms it and the second builds; the pick stays.
  const build = async (col: number, row: number) => {
    await mapPress(page, col, row, touch);
    if (touch) await mapPress(page, col, row, touch);
  };
  await build(16, 2);
  await build(12, 6);
  // A cell off the ten takes nothing.
  await build(20, 13);
  if (!touch) await page.keyboard.press('Escape');
  expect(await api(page, t => t.state().towers.map(tower => ({ ...tower.cell })))).toEqual([{ col: 16, row: 2 }, { col: 12, row: 6 }]);
  await press(page, 'startWave', touch);
  expect(await api(page, t => t.state().phase)).toBe('wave');
  await page.evaluate(() => window.__tarpit!.step!(60 * 20));
  const enemies = await api(page, t => t.state().enemies.length);
  expect(enemies).toBeGreaterThan(0);
}

/** Review stills are written only when asked for; a plain run leaves the folder alone. */
export async function still(page: Page, name: string): Promise<void> {
  if (!process.env.CITADEL_REVIEW) return;
  const { width, height } = page.viewportSize()!;
  await page.waitForTimeout(300);
  await page.screenshot({ path: `docs/review/citadel-c1/${name}-${width}x${height}.png` });
}
