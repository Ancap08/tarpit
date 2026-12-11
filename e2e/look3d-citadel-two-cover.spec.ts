import { test } from '@playwright/test';
import { openTierTwo, expectControlsClear, TIERS } from './citadelTwo';

// Step T1 fix round (2026-12-10): which of level 32's open cells the controls cover, by footprint (a cell counts
// when its centre or any point 10% in from a corner lies under the control), in every layout and look. No pillow
// window button and no Repair may cover any part of an open cell; the gate plate covers as few as its corners allow
// (gatePlace.ts). After the reshape none covers any, in every layout (citadelTwo.ts STILL_COVERED is empty).
// Step T2: levels 33 and 34 the same, and the tax's buttons and the road signs cover no open cell but their own.

const SIZES = [[960, 580], [390, 844], [844, 390], [667, 375], [390, 656], [870, 300]] as const;
const LOOKS = [['classic', '&look=classic'], ['classic-new', '&look=classic&ui=new'], ['3d', '']] as const;
for (const tier of Object.values(TIERS)) for (const [look, query] of LOOKS) for (const [width, height] of SIZES) {
  const key = `${look} ${width}x${height}`;
  test.describe(`level ${tier.id}'s controls, ${key}`, () => {
    const phone = width !== 960;
    test.use({ viewport: { width, height }, hasTouch: phone, isMobile: phone, deviceScaleFactor: phone ? 3 : 1 });
    test('cover no part of an open cell but where pinned', async ({ page }) => {
      if (look === '3d') await page.addInitScript(() => localStorage.setItem('tarpit.look', '3d'));
      await openTierTwo(page, phone, query, tier);
      if (look === '3d') await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 90_000 });
      await expectControlsClear(page, look, tier);
    });
  });
}
