import { expect, test } from '@playwright/test';
import { api } from './campaign';
import { watch } from './actThreePass';
import { buildOnShapedGround, expectControlsClear, openTierTwo, shakeAPillowWindow, stillTwo } from './citadelTwo';

// Step T1 of the citadel's tiers on a phone (touch), upright and on its side, in Classic: level 32 takes
// towers by tap on open ground and on a wall spot, refuses the bank, the ravine and the castle, and its
// pillow windows feather walkers.

for (const [width, height] of [[390, 844], [844, 390]] as const) {
  test(`level 32 on tier two in Classic by touch at ${width} x ${height}`, async ({ page }) => {
    const errors = watch(page);
    await page.setViewportSize({ width, height });
    await openTierTwo(page, true);
    expect(await api(page, t => t.layout())).toBe(width < height ? 'portrait' : 'landscape');
    // Upright, the gate pair cannot clear every open cell and the pillow windows: it takes 15 cells of the berm's west end.
    await expectControlsClear(page, width < height ? 15 : 0);
    await stillTwo(page, 'classic-setup');
    await buildOnShapedGround(page, true);
    await stillTwo(page, 'classic-built');
    await shakeAPillowWindow(page, true);
    expect(errors).toEqual([]);
  });
}
