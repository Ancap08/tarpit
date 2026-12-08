import { expect, test } from '@playwright/test';

// Milestone 70 (from the verifier's check, milestone 70b): the ?perf=1 readout gains one "stepped:" line per automatic
// step down (look3d/view.ts), with when it happened and what the gauge and the board held then.
test('?perf=1 readout shows a stepped: line for each step down, and none before', async ({ page }) => {
  test.setTimeout(180_000);
  const client = await page.context().newCDPSession(page);
  await page.setViewportSize({ width: 782, height: 360 });
  await page.goto('/?look=3d&ui=new&layout=a&perf=1');
  await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 60_000 });
  const read = () => page.evaluate(() => document.querySelector<HTMLElement>('[data-look3d-perf] span')!.textContent!);
  await page.waitForTimeout(2500);
  expect(await read()).not.toContain('stepped:');
  await client.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  await page.waitForFunction(() => window.__tarpit!.look3d!()!.quality === 'light', undefined, { timeout: 150_000, polling: 1000 });
  await client.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await page.waitForTimeout(1500);
  const text = await read();
  const lines = text.split('\n').filter((l) => l.startsWith('stepped:'));
  expect(lines.length).toBeGreaterThanOrEqual(1);
  expect(lines.length).toBeLessThanOrEqual(2);
  expect(lines[lines.length - 1]).toMatch(/^stepped: light at \d+ s: median [\d.]+ 95th [\d.]+, \d+ enemies \d+ towers \d+ shots$/);
});
