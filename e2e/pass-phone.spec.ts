import { expect, test } from '@playwright/test';
import { api, mapPress, press } from './campaign';
import { CLOSED, SITES, openPass, stagePass, still } from './pass';

// Milestone 67: the Mountain Pass on a 390 x 844 touch phone, turned to portrait.

test('a tap builds on the shelf and on the crest, and nothing lands on a crag, the tarn or the road', async ({ page }) => {
  await openPass(page);
  expect(await api(page, t => t.layout())).toBe('portrait');
  // On touch the first tap on a cell arms it and the second builds; the pick stays.
  await press(page, 'bar:longbow', true);
  for (const [col, row] of [[4, 7], [15, 1]] as const) {
    await mapPress(page, col, row, true);
    await mapPress(page, col, row, true);
  }
  expect(await api(page, t => t.state().towers.map(tower => ({ ...tower.cell })))).toEqual([{ col: 15, row: 1 }, { col: 4, row: 7 }]);
  await press(page, 'bar:musketeer', true);
  for (const { col, row } of CLOSED) {
    await mapPress(page, col, row, true);
    await mapPress(page, col, row, true);
  }
  expect(await api(page, t => t.state().towers.length)).toBe(2);
  const cells = await api(page, t => t.state().towers.map(tower => ({ ...tower.cell })));
  for (const closed of CLOSED) expect(cells).not.toContainEqual({ ...closed });
});

test('Classic still in portrait', async ({ page }) => {
  await openPass(page);
  await still(page, 'empty');
  await stagePass(page);
  expect(await api(page, t => t.state().towers.length)).toBe(SITES.length);
  await still(page, 'towers-and-wave');
});
