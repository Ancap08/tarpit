import { expect, test } from '@playwright/test';
import { api } from './campaign';
import { watch } from './actThreePass';
import { buildAndStart, expectGateClear, openCitadel, still } from './citadel';

// Step C1 of the citadel (desktop project: 960 x 580, mouse). Level 31 opens on
// the citadel in Classic behind the Act Four switch; one build and one wave start.

test('level 31 opens on the citadel in Classic, takes towers on its cells and starts a wave', async ({ page }) => {
  const errors = watch(page);
  await openCitadel(page);
  expect(await api(page, t => t.painted().active)).toBe(false);
  await expectGateClear(page);
  await still(page, 'classic-setup');
  await buildAndStart(page);
  await still(page, 'classic-wave');
  expect(errors).toEqual([]);
});

test('a Painted player sees level 31 in the Classic drawing', async ({ page }) => {
  const errors = watch(page);
  await openCitadel(page, false, '&look=painted');
  expect(await api(page, t => ({ painted: t.painted().active, map: t.state().map.id }))).toEqual({ painted: false, map: 'citadel' });
  expect(errors).toEqual([]);
});

test('a player on the default look (3D, new interface) gets level 31 in Classic without a crash', async ({ page }) => {
  const errors = watch(page);
  await openCitadel(page, false, '&ui=new');
  expect(await api(page, t => ({ painted: t.painted().active, map: t.state().map.id }))).toEqual({ painted: false, map: 'citadel' });
  await expectGateClear(page);
  await buildAndStart(page);
  expect(errors).toEqual([]);
});

test('desktop stills at 1280 x 800', async ({ page }) => {
  test.skip(!process.env.CITADEL_REVIEW, 'review stills only');
  await page.setViewportSize({ width: 1280, height: 800 });
  await openCitadel(page);
  await still(page, 'classic-setup');
  await buildAndStart(page);
  await still(page, 'classic-wave');
});
