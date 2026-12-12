import { expect, test, type Page } from '@playwright/test';
import type { CameraSpec } from '../src/game/look3d/camera';
import { TIER_LANDSCAPE, TIER_UPRIGHT } from '../src/game/look3d/citadel/tierCameras';
import { api } from './campaign';
import { watch } from './actThreePass';
import { buildOnShapedGround, expectControlsClear, expectTaxChipReach, expectTaxPriceShown, expectWallSpotTax, expectWhichRoadShown, openTierTwo, shakeAPillowWindow, stillTwo, TIERS, type TierCase } from './citadelTwo';

// Step T1 of the citadel's tiers: level 32 played in grey in the 3D look, through the shared board cameras,
// on the desktop (mouse), on a phone upright and on its side (touch, and Safari's short page); from step F1 through the
// tiers' own cameras (look3d/citadel/tierCameras.ts). Each builds
// by click or tap on open ground and on a wall spot where the picture shows them, is refused on the bank,
// the ravine and the castle, keeps the pillow windows, the gate plate and Repair off every open cell, and
// feathers a walker with a pillow window. With CITADEL_REVIEW=1 it writes the stills to
// docs/review/citadel-tiers/t1/.

/** Open the level in 3D: the stored look is 3D. */
async function openTierTwo3d(page: Page, touch: boolean, tier: TierCase): Promise<void> {
  await page.addInitScript(() => localStorage.setItem('tarpit.look', '3d'));
  await openTierTwo(page, touch, '', tier);
  await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 90_000 });
  expect(await page.evaluate(() => ({ map: window.__tarpit!.state!().map.id, look3d: !!window.__tarpit!.look3d?.(), canvas: !!document.querySelector('canvas[data-look="3d"]') })))
    .toEqual({ map: tier.map.id, look3d: true, canvas: true });
}

/** The camera the running game sees the board through: its place and aim. */
const cameraPlace = (page: Page) => page.evaluate(() => {
  const scene = window.__tarpit!.game.scene.getScene('game') as unknown as { boardLayout: { camera: { spec: { position: unknown; target: unknown; fov: number } } } };
  const { position, target, fov } = scene.boardLayout.camera.spec;
  return JSON.parse(JSON.stringify({ position, target, fov })) as Record<string, unknown>;
});
const placeOf = (spec: CameraSpec) => ({ position: spec.position, target: spec.target, fov: spec.fov });

async function play(page: Page, touch: boolean, landscape: boolean, tier: TierCase = TIERS[32]): Promise<void> {
  const errors = watch(page);
  await openTierTwo3d(page, touch, tier);
  // Step F1: the tiers' own cameras (tierCameras.ts).
  expect(await cameraPlace(page)).toEqual(placeOf(landscape ? TIER_LANDSCAPE : TIER_UPRIGHT));
  await expectControlsClear(page, '3d', tier);
  await expectWhichRoadShown(page, tier);
  await expectTaxPriceShown(page, tier);
  await stillTwo(page, '3d-setup', tier);
  await buildOnShapedGround(page, touch, true, tier);
  await expectWallSpotTax(page, tier, touch);
  await api(page, t => t.step(1));
  const built = await api(page, t => t.state().towers.length);
  expect(await page.evaluate(() => (window.__tarpit!.look3d!() as unknown as { towers: number }).towers)).toBe(built);
  await stillTwo(page, '3d-built', tier);
  await shakeAPillowWindow(page, touch, tier);
  await api(page, t => t.step(60 * 8));
  await stillTwo(page, '3d-wave', tier);
  expect(errors).toEqual([]);
}

// Step T2: levels 33 and 34 on tiers three and four, the same in every view.
for (const tier of Object.values(TIERS)) test.describe(`level ${tier.id} in grey in the 3D look`, () => {
  test('on the desktop (mouse)', async ({ page }) => {
    await play(page, false, true, tier);
  });

  for (const viewport of [{ width: 844, height: 390 }, { width: 667, height: 375 }, { width: 870, height: 300 }]) {
    test.describe(`on a phone on its side, ${viewport.width} x ${viewport.height} (touch)`, () => {
      test.use({ viewport, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
      test('builds by tap where the picture shows', async ({ page }) => {
        await play(page, true, true, tier);
      });
    });
  }

  test.describe('on a phone upright, 390 x 844 (touch)', () => {
    test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    test('builds by tap where the picture shows', async ({ page }) => {
      await play(page, true, false, tier);
    });
  });
});

// Step T4 fix round: the tax chips in the 3D look take taps over at least 44 x 44 CSS px, on no open cell, the gate's
// passage or another control, and the Quartering's price shows, on a phone upright (664 and 844 tall) and on its side.
// Open finding, for the coordinator: level 34 upright. Its chip stands between the open spot (16, 6) and the gate's
// passage, 100 px of wall. Step F1's upright camera (tierCameras.ts) draws that wall 44.3 CSS px long at 390 x 844, so
// there it takes the plain 44; at 390 x 664 the portrait canvas is shown at half size and the same wall is 34.9 CSS px
// (31.3 before step F1), and at 360 x 640 33.6 (F4): no camera that keeps the whole board in the map box gives it 44
// on those short phones. Pinned at what it
// measures, so it cannot shrink unseen; and under a ceiling (F4), so that a change that gives it more room fails here
// until the pin is updated or removed.
const REACH_SHORT: Record<string, { height: number; below: number }> = {
  '34 390x664': { height: 34, below: 36 }, '34 360x640': { height: 33, below: 35 },
};
const TAX_VIEWPORTS = [
  { width: 390, height: 664 }, { width: 390, height: 844 }, { width: 844, height: 390 },
  // F4: the smallest and a large upright phone too.
  { width: 360, height: 640 }, { width: 414, height: 896 },
];
const taxClaim = (id: number) => id === 33 ? 'show no price on the Survey\'s marks' : 'show the price';
for (const tier of [TIERS[33], TIERS[34]]) for (const viewport of TAX_VIEWPORTS) {
  test.describe(`level ${tier.id}'s tax chips in the 3D look at ${viewport.width} x ${viewport.height}`, () => {
    test.use({ viewport, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    test(`take taps over 44 px, clear of open cells, the passage and the controls, and ${taxClaim(tier.id)}`, async ({ page }) => {
      await openTierTwo3d(page, true, tier);
      await expectTaxPriceShown(page, tier);
      const sizes = await expectTaxChipReach(page, tier, REACH_SHORT[`${tier.id} ${viewport.width}x${viewport.height}`]);
      console.log(`TAX REACH ${tier.id} ${viewport.width}x${viewport.height}: ${sizes.map(s => `${s.width.toFixed(1)} x ${s.height.toFixed(1)}`).join(', ')}`);
    });
  });
}

// F4: the tap areas follow a turn of the phone. Opened upright, turned on its side and back, the chips are measured
// again each time against the new picture (a stale tap area would hold open cells or fall under 44 px).
for (const tier of [TIERS[33], TIERS[34]]) {
  test.describe(`level ${tier.id}'s tax chips in the 3D look after the phone turns`, () => {
    test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    test('are rebuilt for each new size', async ({ page }) => {
      await openTierTwo3d(page, true, tier);
      const upright = await expectTaxChipReach(page, tier);
      for (const viewport of [{ width: 844, height: 390 }, { width: 390, height: 844 }]) {
        await page.setViewportSize(viewport);
        await page.waitForFunction(({ width, height }) => {
          const t = window.__tarpit!;
          t.step!(0);
          return (t.layout() === 'portrait') === (height > width);
        }, viewport, { timeout: 30_000 });
        await page.waitForTimeout(300);
        const sizes = await expectTaxChipReach(page, tier);
        if (viewport.width > viewport.height) expect(sizes, 'the chips changed with the picture').not.toEqual(upright);
      }
    });
  });
}
