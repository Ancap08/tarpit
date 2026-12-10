import { expect, test } from '@playwright/test';
import { api } from './campaign';
import { watch } from './actThreePass';
import { buildOnShapedGround, expectControlsClear, openTierTwo, shakeAPillowWindow, stillTwo } from './citadelTwo';

// Step T1 of the citadel's tiers on the desktop, in Classic (Classic and Painted players see it): level 32
// opens on tier two's board, takes towers by click on open ground and on a wall spot and none on the bank,
// the ravine or the castle, and its pillow windows feather walkers.

test('level 32 on tier two in Classic, by mouse', async ({ page }) => {
  const errors = watch(page);
  await openTierTwo(page);
  expect(await api(page, t => t.layout())).toBe('landscape');
  await expectControlsClear(page);
  await stillTwo(page, 'classic-setup');
  await buildOnShapedGround(page);
  await stillTwo(page, 'classic-built');
  await shakeAPillowWindow(page);
  expect(errors).toEqual([]);
});
