import { expect, test } from '@playwright/test';
import { audio } from './sound';
import { openLook3d, SPIKE_CELLS } from './look3d';

// Milestone 64 (interface feel) in the 3D look, real play: a placed tower
// thuds there too. The 3D look draws its own build effect, so the Phaser
// dust is not made. Runs in the look3d project (one worker).
test('a tower placed in the 3D look with the new interface thuds, with no Phaser dust', async ({ page }) => {
  await openLook3d(page, 'ui=new');
  const built = await page.evaluate((cell) => {
    const scene = window.__tarpit!.game.scene.getScene('game') as unknown as {
      state: { gold: number }; build(c: object, t: string): { ok: boolean }; placeDust?: object;
    };
    scene.state.gold = 1000;
    return { ok: scene.build(cell, 'longbow').ok, dust: scene.placeDust === undefined };
  }, SPIKE_CELLS[0]);
  expect(built).toEqual({ ok: true, dust: true });
  const a = await audio(page);
  expect(a.requested.place).toBe(1);
  expect(a.requested.build).toBeUndefined();
});

// The fault from part 61a: the build-site markers are Phaser pictures drawn
// over the 3D picture, so one stayed in view on top of a tower built on its
// cell. It now goes when the tower is built and comes back when it is sold.
test('in the 3D look a build-site marker is hidden while a tower stands on its cell', async ({ page }) => {
  await openLook3d(page, 'ui=new');
  type Marks = { siteMarks: { cell: { col: number; row: number }; image: { visible: boolean; alpha: number } }[] };
  const result = await page.evaluate(() => {
    const scene = window.__tarpit!.game.scene.getScene('game') as unknown as Marks & {
      state: { gold: number }; build(c: object, t: string): { ok: boolean }; sell(c: object): { ok: boolean };
    };
    scene.state.gold = 1000;
    const marks = scene.siteMarks;
    return { count: marks.length, shown: marks.every(mark => mark.image.visible && mark.image.alpha === 1), built: scene.build(marks[0].cell, 'longbow').ok };
  });
  expect(result.count).toBeGreaterThan(0);
  expect(result).toMatchObject({ shown: true, built: true });
  await page.waitForFunction(() => !(window.__tarpit!.game.scene.getScene('game') as unknown as Marks).siteMarks[0].image.visible, undefined, { timeout: 10_000 });
  // Only that one: every other marker is as it was.
  expect(await page.evaluate(() => (window.__tarpit!.game.scene.getScene('game') as unknown as Marks).siteMarks.slice(1).every(mark => mark.image.visible && mark.image.alpha === 1))).toBe(true);
  expect(await page.evaluate(() => {
    const scene = window.__tarpit!.game.scene.getScene('game') as unknown as Marks & { sell(c: object): { ok: boolean } };
    return scene.sell(scene.siteMarks[0].cell).ok;
  })).toBe(true);
  await page.waitForFunction(() => (window.__tarpit!.game.scene.getScene('game') as unknown as Marks).siteMarks[0].image.alpha === 1, undefined, { timeout: 10_000 });
});
