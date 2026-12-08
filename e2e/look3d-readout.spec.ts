import { expect, test } from '@playwright/test';
import { fastFrames, stepDownBySlowFrames } from './look3d';

// Milestone 70 (from the verifier's check, milestone 70b): the ?perf=1 readout gains one "stepped:" line per automatic
// step down (look3d/view.ts), with when it happened and what the gauge and the board held then.
test('?perf=1 readout shows a stepped: line for each step down, and none before', async ({ page }) => {
  await page.setViewportSize({ width: 782, height: 360 });
  await page.goto('/?look=3d&ui=new&layout=a&perf=1');
  await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 60_000 });
  await fastFrames(page);
  const read = () => page.evaluate(() => document.querySelector<HTMLElement>('[data-look3d-perf] span')!.textContent!);
  // The readout is rewritten every 30 frames: wait for two rewrites, then for two more after the steps.
  const rewrites = async () => {
    const from = await page.evaluate(() => window.__tarpit!.look3d!()!.frames);
    await page.waitForFunction((from) => window.__tarpit!.look3d!()!.frames > from + 60, from, { timeout: 60_000 });
  };
  await rewrites();
  expect(await read()).not.toContain('stepped:');
  // The gauge fed slow frames (look3d.ts), so the two steps are the same on any renderer.
  expect(await stepDownBySlowFrames(page)).toEqual(['full graded', 'full', 'light']);
  await rewrites();
  const text = await read();
  const lines = text.split('\n').filter((l) => l.startsWith('stepped:'));
  expect(lines).toHaveLength(2);
  expect(lines[0]).toMatch(/^stepped: grade off at \d+ s: median [\d.]+ 95th [\d.]+, \d+ enemies \d+ towers \d+ shots$/);
  expect(lines[lines.length - 1]).toMatch(/^stepped: light at \d+ s: median [\d.]+ 95th [\d.]+, \d+ enemies \d+ towers \d+ shots$/);
});
