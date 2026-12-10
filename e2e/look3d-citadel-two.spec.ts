import { expect, test, type Page } from '@playwright/test';
import { BOARD_CAMERA, PORTRAIT_CAMERA } from '../src/game/look3d/camera';
import { api } from './campaign';
import { watch } from './actThreePass';
import { buildOnShapedGround, expectControlsClear, openTierTwo, shakeAPillowWindow, stillTwo } from './citadelTwo';

// Step T1 of the citadel's tiers: level 32 played in grey in the 3D look, through the shared board cameras,
// on the desktop (mouse), on a phone upright and on its side (touch, and Safari's short page). Each builds
// by click or tap on open ground and on a wall spot where the picture shows them, is refused on the bank,
// the ravine and the castle, keeps the pillow windows, the gate plate and Repair off every open cell, and
// feathers a walker with a pillow window. With CITADEL_REVIEW=1 it writes the stills to
// docs/review/citadel-tiers/t1/.

/** Open level 32 in 3D: the stored look is 3D. */
async function openTierTwo3d(page: Page, touch: boolean): Promise<void> {
  await page.addInitScript(() => localStorage.setItem('tarpit.look', '3d'));
  await openTierTwo(page, touch, '');
  await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 90_000 });
  expect(await page.evaluate(() => ({ map: window.__tarpit!.state!().map.id, look3d: !!window.__tarpit!.look3d?.(), canvas: !!document.querySelector('canvas[data-look="3d"]') })))
    .toEqual({ map: 'citadel2', look3d: true, canvas: true });
}

/** The camera the running game sees the board through: its place and aim. */
const cameraPlace = (page: Page) => page.evaluate(() => {
  const scene = window.__tarpit!.game.scene.getScene('game') as unknown as { boardLayout: { camera: { spec: { position: unknown; target: unknown; fov: number } } } };
  const { position, target, fov } = scene.boardLayout.camera.spec;
  return JSON.parse(JSON.stringify({ position, target, fov })) as Record<string, unknown>;
});
const placeOf = (spec: typeof BOARD_CAMERA) => ({ position: spec.position, target: spec.target, fov: spec.fov });

async function play(page: Page, touch: boolean, landscape: boolean, gateCells = 0): Promise<void> {
  const errors = watch(page);
  await openTierTwo3d(page, touch);
  expect(await cameraPlace(page)).toEqual(placeOf(landscape ? BOARD_CAMERA : PORTRAIT_CAMERA));
  // At 844 x 390 the gate pair cannot clear every open cell: it takes six of the low ground's south-east corner.
  await expectControlsClear(page, gateCells);
  await stillTwo(page, '3d-setup');
  await buildOnShapedGround(page, touch, true);
  await api(page, t => t.step(1));
  const built = await api(page, t => t.state().towers.length);
  expect(await page.evaluate(() => (window.__tarpit!.look3d!() as unknown as { towers: number }).towers)).toBe(built);
  await stillTwo(page, '3d-built');
  await shakeAPillowWindow(page, touch);
  await api(page, t => t.step(60 * 8));
  await stillTwo(page, '3d-wave');
  expect(errors).toEqual([]);
}

test.describe('level 32 in grey in the 3D look', () => {
  test('on the desktop (mouse)', async ({ page }) => {
    await play(page, false, true);
  });

  for (const viewport of [{ width: 844, height: 390 }, { width: 870, height: 300 }]) {
    test.describe(`on a phone on its side, ${viewport.width} x ${viewport.height} (touch)`, () => {
      test.use({ viewport, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
      test('builds by tap where the picture shows', async ({ page }) => {
        await play(page, true, true, viewport.height === 390 ? 6 : 0);
      });
    });
  }

  test.describe('on a phone upright, 390 x 844 (touch)', () => {
    test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    test('builds by tap where the picture shows', async ({ page }) => {
      await play(page, true, false);
    });
  });
});
