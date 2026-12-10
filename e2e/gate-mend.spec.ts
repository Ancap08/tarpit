import { expect, test, type Page } from '@playwright/test';
import { watch } from './actThreePass';
import { expectMending, openMend, type Interface } from './gateMend';

// The gate mends itself between waves, on level 31's gate plate in the Classic
// drawing (desktop project, 960 x 580, mouse), in the old and the new
// interface. With GATE_MEND_REVIEW=1 it writes the stills in docs/review/gate-mend/.

function stills(page: Page, prefix: string) {
  return async (name: string) => {
    if (!process.env.GATE_MEND_REVIEW) return;
    await page.evaluate(() => window.__tarpit!.step!(0));
    await page.screenshot({ path: `docs/review/gate-mend/${prefix}-${name}.png` });
  };
}

for (const ui of ['old', 'new'] as Interface[]) {
  test(`Classic, ${ui} interface: the gate plate shows the gate mending after a wave`, async ({ page }) => {
    const errors = watch(page);
    await openMend(page, 'classic', ui);
    await expectMending(page, ui, stills(page, `classic-${ui}`));
    expect(errors).toEqual([]);
  });
}
