import { expect, test } from '@playwright/test';
import { BOARD_CELLS, openLook3d, PASS_TAPS } from './look3d';
import { tap, tapCell } from './phone';

// Milestone 62, on the phone (390 x 844, touch): Riverbend and Switchback in
// portrait, each through its own portrait camera, in both interfaces. This
// file runs in the look3d project (one worker), so it sets the phone's
// device itself, as look3d-phone.spec.ts does. Milestone 70: the Mountain
// Pass too, with a tap on each kind of its cells (the raised crest's steps
// and middle, the shelf, the tarn's shores, the gorge's bank).
test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });

const order = (a: { col: number; row: number }, b: { col: number; row: number }) => a.col - b.col || a.row - b.row;

for (const board of ['riverbend', 'switchback', 'pass'] as const) {
  for (const [name, query] of [['the old interface', 'test=1'], ['the new interface', 'test=1&ui=new']] as const) {
    test(`${board} in portrait: it draws, taps reach their cells and it ticks, in ${name}`, async ({ page }) => {
      // The Pass takes 28 taps (14 cells), the others 12, each a frame or two at 780 x 1688 device px in software:
      // 41 to 43 s on a Mac's software drawing against 23 to 30 s for the others, which took 57 to 84 s on CI
      // (2026-12-08). At CI's 2.5 to 3 times the Pass needs 100 to 130 s, over the project's 120.
      if (board === 'pass') test.setTimeout(240_000);
      await openLook3d(page, `${query}&board=${board}`);
      const opened = await page.evaluate(() => {
        const scene = window.__tarpit!.game.scene.getScene('game') as unknown as { boardLayout: { kind: string; map: { width: number; height: number } } };
        return { kind: scene.boardLayout.kind, map: scene.boardLayout.map, id: window.__tarpit!.state!().map.id };
      });
      expect(opened.id).toBe(board);
      // From the portrait camera nothing stands in front of a build cell.
      expect(await page.evaluate(() => window.__tarpit!.look3d!()!.hiders)).toBe(0);
      expect(opened.kind).toBe('portrait');
      expect(opened.map).toMatchObject({ width: 480, height: 960 });
      const cells = board === 'pass' ? [...BOARD_CELLS.pass, ...PASS_TAPS] : BOARD_CELLS[board];
      // Fourteen Longbows on the Pass: the gold cheat pays for those past the scenario's six.
      if (cells.length > 6) await page.evaluate(() => window.__tarpit!.cheatGold!());
      await tap(page, 'bar:longbow');
      for (const cell of cells) {
        // The first tap shows the tower on the cell; the second places it.
        await tapCell(page, cell);
        await tapCell(page, cell);
      }
      const built = await page.evaluate(() => window.__tarpit!.state!().towers.map((tower) => tower.cell));
      expect(built.sort(order)).toEqual([...cells].sort(order));
      const after = await page.evaluate(() => {
        const api = window.__tarpit!;
        api.startWave!();
        api.step!(240);
        return { view: api.look3d!()!, state: api.state!() };
      });
      expect(after.state.tick).toBe(240);
      expect(after.view.towers).toBe(cells.length);
      expect(after.view.enemies).toBe(after.state.enemies.length);
      expect(after.view.enemies).toBeGreaterThan(0);
      expect(after.view.colours).toBeGreaterThan(8);
      // The picture is upright: taller than it is wide.
      expect(after.view.size.height).toBeGreaterThan(after.view.size.width);
    });
  }
}

// Milestone 70: the Pass on a phone on its side (844 x 390, the letterboxed layout), each kind of cell tapped.
test('pass on its side: taps reach each kind of cell, the raised crest\'s included', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await openLook3d(page, 'test=1&ui=new&board=pass');
  expect(await page.evaluate(() => window.__tarpit!.layout())).toBe('landscape');
  expect(await page.evaluate(() => window.__tarpit!.look3d!()!.hiders)).toBe(0);
  const cells = [...BOARD_CELLS.pass, ...PASS_TAPS];
  await page.evaluate(() => window.__tarpit!.cheatGold!());
  await tap(page, 'bar:longbow');
  for (const cell of cells) {
    await tapCell(page, cell);
    await tapCell(page, cell);
  }
  const built = await page.evaluate(() => window.__tarpit!.state!().towers.map((tower) => tower.cell));
  expect(built.sort(order)).toEqual([...cells].sort(order));
});
