import { expect, test, type Page } from '@playwright/test';
import { FIGURE_SIZE } from '../src/game/look3d/tables';
import { openLook3d, placeLongbow, SPIKE_CELLS } from './look3d';
import { tap, tapCell } from './phone';

// Milestone 61b: figures are drawn 1.4 times life size (Kyle's pick after the
// figure study). Only the picture is larger: a figure stands over the cell
// behind it on the screen, and a tap there must still reach that cell.

type Cell = { col: number; row: number };

/**
 * A point on the body of the figure standing on `cell`, as drawn on the
 * page, and the cell of the ground at that point: the cell the figure hides.
 */
async function cellBehind(page: Page, cell: Cell): Promise<{ behind: Cell; point: { x: number; y: number } }> {
  const found = await page.evaluate(({ col, row, size }) => {
    const api = window.__tarpit!;
    const layout = (api.game.scene.getScene('game') as unknown as {
      boardLayout: { camera: { projectInto(x: number, y: number, h: number, out: { x: number; y: number }): unknown }; cellAt(x: number, y: number): { col: number; row: number } | null };
    }).boardLayout;
    // The stand is 8 px high and the archer 1.75 units at 32 px a unit, drawn `size` times that: from the head down.
    const tall = 1.75 * 32 * size;
    for (const share of [0.9, 0.8, 0.7, 0.6, 0.5]) {
      const at = { x: 0, y: 0 };
      layout.camera.projectInto((col + 0.5) * 32, (row + 0.5) * 32, 8 + tall * share, at);
      const under = layout.cellAt(at.x, at.y);
      if (under && (under.col !== col || under.row !== row)) return { behind: under, point: api.canvasToPage(at.x, at.y) };
    }
    return null;
  }, { ...cell, size: FIGURE_SIZE });
  // The figure does stand over another cell.
  expect(found).not.toBeNull();
  return found!;
}

const towerCells = (page: Page) => page.evaluate(() => window.__tarpit!.state!().towers.map((tower) => tower.cell));

for (const [name, query] of [['the old interface', 'test=1'], ['the new interface', 'test=1&ui=new']] as const) {
  test(`landscape, ${name}: a tap on the body of a figure reaches the cell behind it`, async ({ page }) => {
    await openLook3d(page, query);
    const cell = SPIKE_CELLS[0];
    await placeLongbow(page, cell);
    const { behind, point } = await cellBehind(page, cell);
    // The Longbow is still picked: a click on the figure's body builds on the cell behind it.
    expect(await page.evaluate(() => window.__tarpit!.ui!().pick)).toBe('longbow');
    await page.mouse.click(point.x, point.y);
    expect(await towerCells(page)).toEqual(expect.arrayContaining([cell, behind]));
    expect((await page.evaluate(() => window.__tarpit!.look3d!()!)).towers).toBe(2);
  });

  test.describe(`portrait, ${name}`, () => {
    test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    test('a tap on the body of a figure reaches the cell behind it', async ({ page }) => {
      await openLook3d(page, query);
      const cell = SPIKE_CELLS[0];
      await tap(page, 'bar:longbow');
      await tapCell(page, cell);
      await tapCell(page, cell);
      const { behind, point } = await cellBehind(page, cell);
      // The Longbow is still picked. The first tap shows the tower on the cell behind; the second places it.
      await page.touchscreen.tap(point.x, point.y);
      await page.touchscreen.tap(point.x, point.y);
      expect(await towerCells(page)).toEqual(expect.arrayContaining([cell, behind]));
    });
  });
}
