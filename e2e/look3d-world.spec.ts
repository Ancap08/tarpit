import { expect, test } from '@playwright/test';
import { openLook3d } from './look3d';

// Milestone 63, the world half: the light, the ground, the wind and the
// grade each have a review switch (src/game/look3d/world.ts). No pixel
// baselines: these checks prove each step is drawn, can be turned back, and
// that the grade is on only on the full setting.

const view = (page: import('@playwright/test').Page) => page.evaluate(() => window.__tarpit!.look3d!()!);

test('the world as it stands: tufts on the ground, smoke over the town, bloom and the grade', async ({ page }) => {
  // Slow in software: 1.8 min of the project's 2 on CI in both runs of 2026-12-08.
  test.setTimeout(240_000);
  await openLook3d(page);
  const now = await view(page);
  expect(now.tufts).toBeGreaterThan(300);
  expect(now.smoke).toBe(true);
  expect(now.graded).toBe(true);
  expect(now.colours).toBeGreaterThan(8);
});

test('?was= turns the ground and the motion back, and the light with them', async ({ page }) => {
  await openLook3d(page);
  const now = await view(page);
  await openLook3d(page, 'test=1&was=lighting,ground,motion');
  const was = await view(page);
  expect(was.tufts).toBe(0);
  expect(was.smoke).toBe(false);
  // The contact shadows under the scenery, the tufts and the smoke are three draws that are gone.
  expect(was.drawCalls).toBeLessThan(now.drawCalls);
  // The lower sun leaves more of the picture in shadow.
  expect(was.brightness).not.toBe(now.brightness);
});

test('night is darker than day and lighter than it was', async ({ page }) => {
  await openLook3d(page);
  const day = await view(page);
  await openLook3d(page, 'test=1&sky=night');
  const night = await view(page);
  await openLook3d(page, 'test=1&sky=night&was=lighting');
  const was = await view(page);
  expect(night.sky).toBe('night');
  expect(night.brightness).toBeLessThan(day.brightness);
  expect(night.brightness).toBeGreaterThan(was.brightness);
});

test('the grade is drawn on the full setting only, and ?grade=0 turns it off', async ({ page }) => {
  await openLook3d(page, 'test=1&grade=0');
  const plain = await view(page);
  expect(plain.graded).toBe(false);
  expect(plain.colours).toBeGreaterThan(8);
  await openLook3d(page);
  const full = await view(page);
  expect(full.quality).toBe('full');
  expect(full.graded).toBe(true);
  expect(full.colours).toBeGreaterThan(8);
  await page.evaluate(() => window.__tarpit!.look3dQuality!('light'));
  const light = await view(page);
  expect(light.graded).toBe(false);
  expect(light.colours).toBeGreaterThan(8);
  // Thinned with the trees on the light setting.
  expect(light.tufts).toBeLessThan(full.tufts);
});
