import type { Page } from '@playwright/test';
import { SPIKE_LEVEL } from '../src/game/look3d/scenario';
import type { LevelDef } from '../src/sim';

/** The build cells both looks use: beside the trail, in range of it. */
export const SPIKE_CELLS = [{ col: 3, row: 5 }, { col: 6, row: 4 }, { col: 11, row: 5 }, { col: 14, row: 9 }, { col: 19, row: 10 }, { col: 22, row: 8 }];

/** Open the 3D look (?look=3d goes straight to the spike's scenario) and wait for its first frame. */
export async function openLook3d(page: Page, query = 'test=1'): Promise<void> {
  await page.goto(`/?${query}&look=3d`);
  await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 60_000 });
}

/** Open Classic on the same scenario (or `fixture`), started with the fixture itself. */
export async function openClassicSpike(page: Page, fixture: LevelDef = SPIKE_LEVEL): Promise<void> {
  await page.goto('/?test=1&look=classic');
  await page.waitForFunction(() => window.__tarpit?.titleReady?.());
  await page.evaluate((level) => new Promise<void>((resolve) => {
    const game = window.__tarpit!.game;
    game.scene.getScene('game').events.once('create', () => resolve());
    game.scene.getScene('title').scene.start('game', { difficulty: 'normal', level });
  }), fixture as unknown as Record<string, unknown>);
}

/** Pick the Longbow on the bar and click a cell, through the look's own cellToPage. */
export async function placeLongbow(page: Page, cell: { col: number; row: number }): Promise<void> {
  const points = await page.evaluate(({ col, row }) => {
    const api = window.__tarpit!;
    const bar = api.uiRects()['bar:longbow'];
    return { bar: api.canvasToPage(bar.x + bar.width / 2, bar.y + bar.height / 2), cell: api.cellToPage(col, row) };
  }, cell);
  const picked = await page.evaluate(() => window.__tarpit!.ui!().pick);
  if (picked !== 'longbow') await page.mouse.click(points.bar.x, points.bar.y);
  await page.mouse.click(points.cell.x, points.cell.y);
}
