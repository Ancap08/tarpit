import { expect, test, type Page } from '@playwright/test';
import { watch } from './actThreePass';
import { expectMending, expectMendingLabelShown, openMend, phoneStill, PHONE_SIZES, type Interface } from './gateMend';
import { finishDrawing } from './look3d';

// The gate mends itself between waves, on level 31's gate plate in the 3D look
// (desktop, 960 x 580), in the new interface (3D's own) and the old one. With
// GATE_MEND_REVIEW=1 it writes the stills in docs/review/gate-mend/.

function stills(page: Page, prefix: string) {
  return async (name: string) => {
    if (!process.env.GATE_MEND_REVIEW) return;
    await page.evaluate(() => window.__tarpit!.step!(0));
    await finishDrawing(page);
    await page.screenshot({ path: `docs/review/gate-mend/${prefix}-${name}.png` });
  };
}

for (const ui of ['new', 'old'] as Interface[]) {
  test(`3D, ${ui} interface: the gate plate shows the gate mending after a wave`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors = watch(page);
    await openMend(page, '3d', ui);
    await expectMending(page, ui, stills(page, `3d-${ui}`));
    expect(errors).toEqual([]);
    await finishDrawing(page);
  });
}

// The mending sign on phones in 3D (touch): upright and on its side, in both interfaces.
test.describe('on phones', () => {
  test.use({ deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  for (const [width, height] of PHONE_SIZES) {
    for (const ui of ['new', 'old'] as Interface[]) {
      test(`3D, ${ui} interface, ${width} x ${height}: the mending sign shows on the plate`, async ({ page }) => {
        test.setTimeout(180_000);
        const errors = watch(page);
        await page.setViewportSize({ width, height });
        await openMend(page, '3d', ui, true);
        console.log(`${ui} ${width}x${height}: ${(await expectMendingLabelShown(page, ui, true, phoneStill(page, `3d-${ui}-${width}x${height}`))).join(' | ')}`);
        expect(errors).toEqual([]);
        await finishDrawing(page);
      });
    }
  }
});
