import { expect, test } from '@playwright/test';
import { BEHIND_THE_COTTAGE, BOARD_CELLS, BOARDS_3D, openLook3d, placeLongbow } from './look3d';

// Milestone 62: Riverbend and Switchback in the 3D look, by URL
// (?look=3d&board=riverbend). No pixel baselines: each board must load, draw,
// tick and take Longbows through its own camera's cellToPage, in both
// interfaces. The portrait half is look3d-boards-phone.spec.ts; that nothing
// buildable is drawn as water or road, and that no scenery hides a cell or
// the road, is src/game/look3d/boards/boards.test.ts.

const order = (a: { col: number }, b: { col: number }) => a.col - b.col;

for (const board of ['riverbend', 'switchback'] as const) {
  const cells = BOARD_CELLS[board];

  test(`${board} loads in the 3D look with its own kit, draws, takes Longbows and ticks`, async ({ page }) => {
    const fetched: string[] = [];
    page.on('request', (request) => fetched.push(new URL(request.url()).pathname));
    await openLook3d(page, `test=1&board=${board}`);
    const opened = await page.evaluate(() => ({ view: window.__tarpit!.look3d!()!, state: window.__tarpit!.state!() }));
    expect(opened.state.map.id).toBe(board);
    expect(opened.state.level?.allowedTowers).toEqual(['longbow']);
    expect(opened.view.webgl2).toBe(true);
    expect(opened.view.colours).toBeGreaterThan(8);
    expect(opened.view.size).toEqual({ width: 960, height: 480 });
    expect(opened.view.modelBytes).toBeGreaterThan(100_000);
    // Only this board's kit is fetched.
    const kits = fetched.filter((path) => /-kit-[^/]*\.glb$/.test(path)).map((path) => path.split('/').pop()!.replace(/-kit-.*$/, ''));
    expect(kits).toEqual([board]);
    // Riverbend has water and Switchback has none.
    expect(opened.view.water === null).toBe(board !== 'riverbend');

    for (const cell of cells.slice(0, 3)) await placeLongbow(page, cell);
    const built = await page.evaluate(() => window.__tarpit!.state!().towers.map((tower) => tower.cell));
    expect(built.sort(order)).toEqual(cells.slice(0, 3).sort(order));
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
    // The water moves with the game's ticks, and only with them.
    if (board === 'riverbend') {
      expect(after.view.water).toBeGreaterThan(before.water!);
      const held = await page.evaluate(() => window.__tarpit!.look3d!()!.water);
      expect(held).toBe(after.view.water);
    }
  });

  test(`${board}: clicks reach their cells under the new interface`, async ({ page }) => {
    await openLook3d(page, `test=1&ui=new&board=${board}`);
    for (const cell of cells) await placeLongbow(page, cell);
    const built = await page.evaluate(() => window.__tarpit!.state!().towers.map((tower) => tower.cell));
    expect(built.sort(order)).toEqual([...cells].sort(order));
    const view = await page.evaluate(() => {
      window.__tarpit!.step!(1);
      return window.__tarpit!.look3d!()!;
    });
    expect(view.towers).toBe(cells.length);
    expect(view.colours).toBeGreaterThan(8);
  });

  test(`${board}: a click on the far row and on the near row reaches the cell under it`, async ({ page }) => {
    await openLook3d(page, `test=1&board=${board}`);
    const corners = await page.evaluate(() => {
      const api = window.__tarpit!;
      const layout = (api.game.scene.getScene('game') as unknown as { boardLayout: { cellAt(x: number, y: number): unknown; cellCenter(c: unknown): { x: number; y: number } } }).boardLayout;
      return [{ col: 0, row: 0 }, { col: 29, row: 0 }, { col: 0, row: 14 }, { col: 29, row: 14 }, { col: 15, row: 7 }].map((cell) => {
        const c = layout.cellCenter(cell);
        return { cell, back: layout.cellAt(c.x, c.y), page: api.cellToPage(cell.col, cell.row), canvas: c };
      });
    });
    for (const { cell, back, page: point, canvas } of corners) {
      expect(back).toEqual(cell);
      expect(point.x).toBeCloseTo(canvas.x, 3);
      expect(point.y).toBeCloseTo(canvas.y, 3);
    }
  });
}

// The exit cottage stands on the map's landmark, in front of build cells from the landscape
// camera. It is not moved or shrunk: it goes mostly see-through while the player builds or
// has a tower selected there, and comes back after.
const solid = (page: import('@playwright/test').Page) => page.evaluate(() => window.__tarpit!.look3d!()!.solid);

for (const board of BOARDS_3D) {
  for (const [name, query] of [['the old interface', 'test=1'], ['the new interface', 'test=1&ui=new']] as const) {
    test(`${board}: the cottage steps aside for the cells behind it, and a click on each builds there, in ${name}`, async ({ page }) => {
      const cells = BEHIND_THE_COTTAGE[board];
      await openLook3d(page, `${query}&board=${board}`);
      const idle = await page.evaluate(() => window.__tarpit!.look3d!()!);
      expect(idle.hiders).toBe(1);
      expect(idle.hiddenCells).toBe(cells.length);
      expect(idle.solid).toBe(1);

      // With a tower chosen for placement it fades, before any cell is hovered.
      await placeLongbow(page, cells[0]);
      await expect.poll(() => solid(page), { timeout: 20_000 }).toBeLessThanOrEqual(0.3);
      for (const cell of cells.slice(1)) await placeLongbow(page, cell);
      const built = await page.evaluate(() => window.__tarpit!.state!().towers.map((tower) => tower.cell));
      expect(built.sort(order)).toEqual([...cells].sort(order));
      const fading = await page.evaluate(() => window.__tarpit!.look3d!()!);
      expect(fading.towers).toBe(cells.length);
      // Fading splits nothing and adds nothing: the same one piece, where it stood.
      expect(fading.hiders).toBe(1);

      // The pick put down, it is solid again.
      await page.keyboard.press('Escape');
      await page.mouse.move(2, 2);
      await expect.poll(() => solid(page), { timeout: 20_000 }).toBe(1);

      // A tower selected on a cell behind it: see-through again; selected elsewhere or not at all: solid. The same on the light setting.
      await page.evaluate(() => window.__tarpit!.look3dQuality!('light'));
      expect(await page.evaluate(() => window.__tarpit!.look3d!()!.quality)).toBe('light');
      const at = await page.evaluate(({ col, row }) => window.__tarpit!.cellToPage(col, row), cells[0]);
      await page.mouse.click(at.x, at.y);
      await expect.poll(() => solid(page), { timeout: 20_000 }).toBeLessThanOrEqual(0.3);
      await page.keyboard.press('Escape');
      await page.mouse.move(2, 2);
      await expect.poll(() => solid(page), { timeout: 20_000 }).toBe(1);
    });
  }
}

test('a board the 3D look does not have is Meadow', async ({ page }) => {
  await openLook3d(page, 'test=1&board=keep');
  expect(await page.evaluate(() => window.__tarpit!.state!().map.id)).toBe('meadow');
});
