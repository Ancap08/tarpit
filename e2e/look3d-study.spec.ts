import { expect, test, type Page } from '@playwright/test';
import { openLook3d, placeLongbow, SPIKE_CELLS } from './look3d';
import { tap, tapCell } from './phone';

// Milestone 61b, the figure study: ?figure= picks the archer and ?scale=
// draws figures larger than life. Only the picture changes. A figure drawn
// 1.6 times life size stands over the cell behind it on the screen; a tap
// there must still reach that cell.

type Cell = { col: number; row: number };

/**
 * A point on the body of the 1.6 figure standing on `cell`, as drawn on the
 * page, and the cell of the ground at that point: the cell the figure hides.
 */
async function cellBehind(page: Page, cell: Cell): Promise<{ behind: Cell; point: { x: number; y: number } }> {
  const found = await page.evaluate(({ col, row }) => {
    const api = window.__tarpit!;
    const layout = (api.game.scene.getScene('game') as unknown as {
      boardLayout: { camera: { projectInto(x: number, y: number, h: number, out: { x: number; y: number }): unknown }; cellAt(x: number, y: number): { col: number; row: number } | null };
    }).boardLayout;
    // The stand is 8 px high and the archer 1.75 units at 32 px a unit, drawn 1.6 times that: from the head down.
    const tall = 1.75 * 32 * 1.6;
    for (const share of [0.9, 0.8, 0.7, 0.6, 0.5]) {
      const at = { x: 0, y: 0 };
      layout.camera.projectInto((col + 0.5) * 32, (row + 0.5) * 32, 8 + tall * share, at);
      const under = layout.cellAt(at.x, at.y);
      if (under && (under.col !== col || under.row !== row)) return { behind: under, point: api.canvasToPage(at.x, at.y) };
    }
    return null;
  }, cell);
  // The figure does stand over another cell.
  expect(found).not.toBeNull();
  return found!;
}

const towerCells = (page: Page) => page.evaluate(() => window.__tarpit!.state!().towers.map((tower) => tower.cell));

for (const [name, query] of [['the old interface', 'test=1&scale=1.6'], ['the new interface', 'test=1&ui=new&scale=1.6']] as const) {
  test(`landscape, ${name}: a tap behind a figure drawn at 1.6 reaches the cell behind it`, async ({ page }) => {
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
    test('a tap behind a figure drawn at 1.6 reaches the cell behind it', async ({ page }) => {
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

test('the scale switch changes the picture and nothing in the game', async ({ page }) => {
  const played = async (query: string) => {
    await openLook3d(page, query);
    for (const cell of SPIKE_CELLS.slice(0, 2)) await placeLongbow(page, cell);
    return page.evaluate(() => {
      const api = window.__tarpit!;
      api.startWave!();
      api.step!(300);
      // The whole sim state, as the game holds it.
      return JSON.stringify(api.state!());
    });
  };
  const life = await played('test=1');
  const large = await played('test=1&scale=1.6&figure=realistic');
  expect(large).toEqual(life);
});

test('each visit fetches one archer: the stylised one unless figure=realistic', async ({ page }) => {
  const fetched: string[] = [];
  page.on('request', (request) => {
    if (/longbow-archer/.test(request.url())) fetched.push(request.url());
  });
  await openLook3d(page);
  expect(fetched).toHaveLength(1);
  expect(fetched[0]).not.toContain('realistic');
  await placeLongbow(page, SPIKE_CELLS[0]);
  const stylised = (await page.evaluate(() => window.__tarpit!.look3d!()!)).triangles;

  fetched.length = 0;
  await openLook3d(page, 'test=1&figure=realistic');
  expect(fetched).toHaveLength(1);
  expect(fetched[0]).toContain('realistic');
  await placeLongbow(page, SPIKE_CELLS[0]);
  const realistic = (await page.evaluate(() => window.__tarpit!.look3d!()!)).triangles;
  // More detail, within about three times the stylised figure (counted with its shadow pass).
  expect(realistic).toBeGreaterThan(stylised);
});
