import { readdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { press } from './campaign';
import { keepLook, waitForFirstScreen } from './title';

test('a returning Citadel player can enter the Market offline without ever opening it online', async ({ page, context }) => {
  await keepLook(page, 'classic');
  await page.addInitScript(() => {
    const stars = Object.fromEntries(Array.from({ length: 35 }, (_, i) => [i + 1, 1 + i % 3]));
    localStorage.setItem('tarpit.campaign', JSON.stringify({ v: 2, keepFrom: 31, stars }));
    localStorage.setItem('tarpit.seenSiegeBroadsides', '["thirdAct","fourthAct","siegeEnding"]');
  });
  await page.goto('/');
  await waitForFirstScreen(page);
  const sheets = readdirSync('dist/assets/painted').filter(name =>
    /^(cannon|cave|musketeer|shieldbearer|tar-pit|town|wolf|longbow|fire-pot|goblin|harpy|harpy-shadow|guard|arrow|flame)-2x-.*\.png$/.test(name));
  expect(sheets.length).toBeGreaterThan(0);
  await expect.poll(() => page.evaluate(async names => {
    if (!navigator.serviceWorker.controller) return false;
    const entries = await Promise.all(names.map(name => caches.match('/assets/painted/' + name)));
    return entries.every(response => response?.ok);
  }, sheets)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await waitForFirstScreen(page);
  await press(page, 'title:campaign');
  await page.waitForFunction(() => window.__tarpit?.titleReady() && !!window.__tarpit.uiRects()['title:stop:36']);
  await press(page, 'title:stop:36');
  const chapter = page.frameLocator('iframe#chapter');
  await expect(chapter.locator('#act')).toHaveText('Level 36');
  await expect(chapter.locator('#status')).not.toBeEmpty();
});
