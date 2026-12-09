import { expect, test } from '@playwright/test';
import { openLook3d, placeLongbow, SPIKE_CELLS } from './look3d';

// Milestone 60: the 3D look is a spike behind ?look=3d. A GPU does not draw
// the same pixels on every machine, so there are no pixel baselines: these
// checks prove it loads, draws, ticks and takes a tower through cellToPage.

test('the 3D look loads its own canvas under a transparent game canvas and draws a frame', { tag: '@smoke3d' }, async ({ page }) => {
  await openLook3d(page);
  const view = await page.evaluate(() => window.__tarpit!.look3d!()!);
  expect(view.webgl2).toBe(true);
  expect(view.colours).toBeGreaterThan(8);
  expect(view.size.width).toBe(960);
  expect(view.size.height).toBe(480);
  expect(view.modelBytes).toBeGreaterThan(100_000);
  const page3d = await page.evaluate(() => {
    const canvases = [...document.querySelectorAll('canvas')];
    const mine = canvases.find((canvas) => canvas.dataset.look === '3d')!;
    const game = window.__tarpit!.game.canvas;
    const a = mine.getBoundingClientRect(), b = game.getBoundingClientRect();
    return {
      count: canvases.length,
      below: !!(mine.compareDocumentPosition(game) & Node.DOCUMENT_POSITION_FOLLOWING),
      box: [a.left - b.left, a.top - b.top, a.width, a.height],
      state: window.__tarpit!.state!(),
    };
  });
  expect(page3d.below).toBe(true);
  expect(page3d.box).toEqual([0, 0, 960, 480]);
  expect(page3d.state.map.id).toBe('meadow');
  expect(page3d.state.level?.allowedTowers).toEqual(['longbow']);
});

test('a Longbow placed through cellToPage stands on that cell, and the game ticks', async ({ page }) => {
  await openLook3d(page);
  for (const cell of SPIKE_CELLS.slice(0, 3)) await placeLongbow(page, cell);
  const built = await page.evaluate(() => window.__tarpit!.state!().towers.map((tower) => ({ cell: tower.cell, type: tower.type })));
  const order = (a: { cell: { col: number } }, b: { cell: { col: number } }) => a.cell.col - b.cell.col;
  expect(built.sort(order)).toEqual(SPIKE_CELLS.slice(0, 3).map((cell) => ({ cell, type: 'longbow' })).sort(order));
  const before = await page.evaluate(() => window.__tarpit!.look3d!()!);
  expect(before.towers).toBe(3);
  const after = await page.evaluate(() => {
    const api = window.__tarpit!;
    api.startWave!();
    api.step!(420);
    return { view: api.look3d!()!, state: api.state!() };
  });
  expect(after.state.tick).toBe(420);
  expect(after.state.phase).toBe('wave');
  expect(after.view.frames).toBeGreaterThan(before.frames);
  expect(after.view.enemies).toBe(after.state.enemies.length);
  expect(after.view.enemies).toBeGreaterThan(0);
  expect(after.view.triangles).toBeGreaterThan(before.triangles);
});

test('a tap on the far row and on the near row reaches the cell under it', { tag: '@smoke3d' }, async ({ page }) => {
  await openLook3d(page);
  const cells = await page.evaluate(() => {
    const api = window.__tarpit!;
    const layout = (api.game.scene.getScene('game') as unknown as { boardLayout: { cellAt(x: number, y: number): unknown; cellCenter(c: unknown): { x: number; y: number } } }).boardLayout;
    return [{ col: 0, row: 0 }, { col: 29, row: 0 }, { col: 0, row: 14 }, { col: 29, row: 14 }, { col: 15, row: 7 }].map((cell) => {
      const c = layout.cellCenter(cell);
      return { cell, back: layout.cellAt(c.x, c.y), page: api.cellToPage(cell.col, cell.row), canvas: c };
    });
  });
  for (const { cell, back, page: point, canvas } of cells) {
    expect(back).toEqual(cell);
    // The chromium project's canvas is the page: cellToPage is the camera's projection.
    expect(point.x).toBeCloseTo(canvas.x, 3);
    expect(point.y).toBeCloseTo(canvas.y, 3);
  }
  // The far row is drawn smaller and higher than a flat board would put it.
  expect(cells[0].canvas.x).toBeGreaterThan(100);
  expect(cells[0].canvas.y).toBeGreaterThan(150);
});

test('without ?look=3d nothing of the 3D look is fetched or stored', async ({ page }) => {
  const fetched: string[] = [];
  page.on('request', (request) => fetched.push(new URL(request.url()).pathname));
  await page.goto('/?test=1');
  await page.waitForFunction(() => window.__tarpit?.titleReady?.());
  await page.evaluate(() => window.__tarpit!.startGame!());
  await page.evaluate(() => window.__tarpit!.step!(30));
  expect(fetched.filter((path) => path.includes('look3d') || path.endsWith('.glb'))).toEqual([]);
  expect(await page.evaluate(() => ({
    canvases: document.querySelectorAll('canvas').length,
    hook: 'look3d' in window.__tarpit!,
  }))).toEqual({ canvases: 1, hook: false });
});

test('the 3D look stores nothing: no look preference, no progress', async ({ page }) => {
  await openLook3d(page);
  await placeLongbow(page, SPIKE_CELLS[0]);
  await page.evaluate(() => {
    window.__tarpit!.startWave!();
    window.__tarpit!.step!(600);
  });
  const stored = await page.evaluate(() => Object.keys(localStorage));
  expect(stored.filter((key) => key === 'tarpit.look' || /progress|score/i.test(key))).toEqual([]);
});
