import { expect, test } from '@playwright/test';
import { api } from './campaign';
import { watch } from './actThreePass';
import { buildAndStart, expectGateClear, openCitadel, still } from './citadel';

// Step C1 of the citadel on a phone (touch), upright and sideways: level 31
// opens on the citadel in Classic, takes a tower on a cell by a tap and starts a wave.

for (const [width, height] of [[390, 844], [844, 390]] as const) {
  test(`level 31 on the citadel by touch at ${width} x ${height}`, async ({ page }) => {
    const errors = watch(page);
    await page.setViewportSize({ width, height });
    await openCitadel(page, true);
    expect(await api(page, t => t.layout())).toBe(width < height ? 'portrait' : 'landscape');
    await expectGateClear(page);
    await still(page, 'classic-setup');
    await buildAndStart(page, true);
    await still(page, 'classic-wave');
    expect(errors).toEqual([]);
  });
}
