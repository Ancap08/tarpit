import { expect, test } from '@playwright/test';
import { openLook3d, SPIKE_CELLS } from './look3d';
import { tap, tapCell } from './phone';

// Milestone 61a, on the phone (390 x 844, touch): the 3D look in
// portrait, seen through the portrait camera. A tap on a cell's drawn centre
// must reach that cell in both interfaces. That the drawn centre is where
// cellToPage says is held by src/game/look3d/lens.test.ts.
// This file runs in the look3d project (one worker, see playwright.config.ts),
// so it sets the phone project's device itself.
test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });

for (const [name, query] of [['the old interface', 'test=1'], ['the new interface', 'test=1&ui=new']] as const) {
  test(`portrait taps reach their cells in ${name}`, name === 'the new interface' ? { tag: '@smoke3d' } : {}, async ({ page }) => {
    // Slow in software (each tap a frame or two at 780 x 1688 device px): 1.2 to 1.7 min on CI (2026-12-08).
    test.setTimeout(240_000);
    await openLook3d(page, query);
    const layout = await page.evaluate(() => {
      const scene = window.__tarpit!.game.scene.getScene('game') as unknown as { boardLayout: { kind: string; map: { width: number; height: number } } };
      return { kind: scene.boardLayout.kind, map: scene.boardLayout.map };
    });
    expect(layout.kind).toBe('portrait');
    expect(layout.map).toMatchObject({ width: 480, height: 960 });
    // Far cells (by the cave, at the top of the screen) and near ones (by the town, at the bottom).
    await tap(page, 'bar:longbow');
    for (const cell of SPIKE_CELLS) {
      // The first tap shows the tower on the cell; the second places it.
      await tapCell(page, cell);
      await tapCell(page, cell);
    }
    const order = (a: { col: number }, b: { col: number }) => a.col - b.col;
    const built = await page.evaluate(() => window.__tarpit!.state!().towers.map((tower) => tower.cell));
    expect(built.sort(order)).toEqual([...SPIKE_CELLS].sort(order));
    const view = await page.evaluate(() => {
      window.__tarpit!.step!(1);
      return window.__tarpit!.look3d!()!;
    });
    expect(view.towers).toBe(SPIKE_CELLS.length);
    expect(view.colours).toBeGreaterThan(8);
    // The picture is upright: taller than it is wide.
    expect(view.size.height).toBeGreaterThan(view.size.width);
  });

  test(`in portrait the cave is at the top and the town at the bottom in ${name}`, async ({ page }) => {
    await openLook3d(page, query);
    const points = await page.evaluate(() => {
      const api = window.__tarpit!;
      return { start: api.cellToPage(0, 8), end: api.cellToPage(29, 8), left: api.cellToPage(15, 14), right: api.cellToPage(15, 0) };
    });
    expect(points.start.y).toBeLessThan(points.end.y - 300);
    // Sim y runs right to left, as in the flat portrait layout.
    expect(points.left.x).toBeLessThan(points.right.x - 150);
    // The far end is drawn smaller: a far cell's neighbours are closer together on the page than a near cell's.
    const gaps = await page.evaluate(() => {
      const api = window.__tarpit!;
      return { far: api.cellToPage(1, 6).x - api.cellToPage(1, 7).x, near: api.cellToPage(28, 6).x - api.cellToPage(28, 7).x };
    });
    expect(gaps.near).toBeGreaterThan(gaps.far * 1.1);
  });
}

test('turning the phone rebuilds the 3D look for the new orientation and keeps the game', async ({ page }) => {
  await openLook3d(page);
  await tap(page, 'bar:longbow');
  await tapCell(page, SPIKE_CELLS[0]);
  await tapCell(page, SPIKE_CELLS[0]);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForFunction(() => {
    const scene = window.__tarpit!.game.scene.getScene('game') as unknown as { boardLayout?: { kind: string } };
    return scene.boardLayout?.kind === 'landscape' && (window.__tarpit!.look3d?.()?.frames ?? 0) > 0;
  });
  const turned = await page.evaluate(() => ({ view: window.__tarpit!.look3d!()!, towers: window.__tarpit!.state!().towers.length, canvases: document.querySelectorAll('canvas[data-look="3d"]').length }));
  expect(turned.towers).toBe(1);
  expect(turned.view.towers).toBe(1);
  expect(turned.canvases).toBe(1);
  expect(turned.view.size.width).toBeGreaterThan(turned.view.size.height);
});
