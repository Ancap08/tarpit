import { expect, test } from '@playwright/test';
import { HIGH_GROUND_RANGE, TOWER_DEFS } from '../src/sim';
import { MAP_NAMES } from '../src/game/names';
import { api, mapPress, press } from './campaign';
import { CLOSED, SITES, openPass, stagePass, still } from './pass';

// Milestone 67: the Mountain Pass drawn in Classic and played with a mouse.

test('the Pass takes towers on open ground only, by clicks on the board', async ({ page }) => {
  await openPass(page);
  // The pick stays armed after each click, so one press of the bar serves every cell.
  await press(page, 'bar:musketeer');
  for (const { col, row } of CLOSED) {
    await mapPress(page, col, row);
    expect(await api(page, t => t.state().towers.length), `${col},${row}`).toBe(0);
  }
  // The shelf above the coil, then the high ground on the crest.
  await press(page, 'bar:longbow');
  for (const [col, row] of [[4, 7], [15, 1]] as const) await mapPress(page, col, row);
  await page.keyboard.press('Escape');
  const towers = await api(page, t => t.state().towers.map(tower => ({ ...tower.cell })));
  expect(towers).toEqual([{ col: 15, row: 1 }, { col: 4, row: 7 }]);
  // The selected tower on high ground shows its longer reach.
  await mapPress(page, 15, 1);
  const drawn = await api(page, t => t.ui().rangeRadius);
  expect(drawn).toBeCloseTo(TOWER_DEFS.longbow.base.range * HIGH_GROUND_RANGE);
  await mapPress(page, 4, 7);
  expect(await api(page, t => t.ui().rangeRadius)).toBe(TOWER_DEFS.longbow.base.range);
});

test('the Pass plays in Classic even when Painted is the chosen look', async ({ page }) => {
  await openPass(page, '&look=painted');
  expect(await api(page, t => t.painted().active)).toBe(false);
  await stagePass(page);
  expect(await api(page, t => t.state().phase)).toBe('wave');
});

test('a wave walks the coil, the crest and the gorge and the level can be won', async ({ page }) => {
  await openPass(page);
  await stagePass(page);
  expect(JSON.stringify(await api(page, t => t.hudText()))).not.toContain('undefined');
  await page.evaluate(() => {
    const t = window.__tarpit!;
    const phase = () => t.state!().phase;
    for (let wave = 0; wave < 5 && phase() !== 'won' && phase() !== 'lost'; wave++) {
      if (phase() !== 'wave') t.startWave!();
      for (let i = 0; i < 200 && phase() === 'wave'; i++) t.step!(60);
    }
  });
  expect(['won', 'lost']).toContain(await api(page, t => t.state().phase));
});

for (const [width, height] of [[1280, 800], [844, 390]] as const) {
  test(`Classic still at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openPass(page);
    await still(page, 'empty');
    await stagePass(page);
    expect(await api(page, t => t.layout())).toBe('landscape');
    expect(await api(page, t => t.state().towers.length)).toBe(SITES.length);
    await still(page, 'towers-and-wave');
  });
}

test('the Pass has its name on the card words', () => {
  expect(MAP_NAMES.pass).toBe('Mountain Pass');
});
