import { expect, test } from '@playwright/test';
import { api } from './campaign';
import { watch } from './actThreePass';
import { buildOnShapedGround, expectControlsClear, expectWallSpotTax, expectTaxPriceShown, expectWhichRoadShown, openTierTwo, shakeAPillowWindow, stillTwo, TIERS } from './citadelTwo';

// Step T1 of the citadel's tiers on a phone (touch), upright and on its side, in Classic: level 32 takes
// towers by tap on open ground and on a wall spot, refuses the bank, the ravine and the castle, and its
// pillow windows feather walkers.

// Step T2: levels 33 and 34 the same, with the which-road notice and the wall spots' tax.
for (const tier of Object.values(TIERS)) for (const [width, height] of [[390, 844], [844, 390], [667, 375]] as const) {
  test(`level ${tier.id} on ${tier.id === 32 ? 'tier two' : 'its tier'} in Classic by touch at ${width} x ${height}`, async ({ page }) => {
    const errors = watch(page);
    await page.setViewportSize({ width, height });
    await openTierTwo(page, true, '&look=classic', tier);
    expect(await api(page, t => t.layout())).toBe(width < height ? 'portrait' : 'landscape');
    // No control covers an open cell (citadelTwo.ts STILL_COVERED is empty after the reshape).
    await expectControlsClear(page, 'classic', tier);
    await expectWhichRoadShown(page, tier);
    await expectTaxPriceShown(page, tier);
    await stillTwo(page, 'classic-setup', tier);
    await buildOnShapedGround(page, true, false, tier);
    await expectWallSpotTax(page, tier, true);
    await stillTwo(page, 'classic-built', tier);
    await shakeAPillowWindow(page, true, tier);
    expect(errors).toEqual([]);
  });
}
