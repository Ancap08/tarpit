import { expect, test } from '@playwright/test';
import { watch } from './actThreePass';
import { expectMendingLabelShown, openMend, phoneStill, PHONE_SIZES, type Interface } from './gateMend';

// The gate's mending sign on phones (phone project, touch), Classic: the label shows while the gate mends,
// upright and on its side, in both interfaces. The verifier found it hidden upright in the new interface.

for (const [width, height] of PHONE_SIZES) {
  for (const ui of ['new', 'old'] as Interface[]) {
    test(`Classic, ${ui} interface, ${width} x ${height}: the mending sign shows on the plate`, async ({ page }) => {
      const errors = watch(page);
      await page.setViewportSize({ width, height });
      await openMend(page, 'classic', ui, true);
      console.log(`${ui} ${width}x${height}: ${(await expectMendingLabelShown(page, ui, true, phoneStill(page, `classic-${ui}-${width}x${height}`))).join(' | ')}`);
      expect(errors).toEqual([]);
    });
  }
}
