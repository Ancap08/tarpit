// Milestone 65: the 3D look as the default. Stills of the title and of a
// level as a fresh player sees them (no stored look, no switches in the
// address): at 844 x 390 (a phone on its side, layout A), 390 x 844 (a
// phone upright) and 1280 x 800. Run after `npm run build`:
//
//   PW_PORT=4174 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m65Stills.ts
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, type Page } from '@playwright/test';
import { preview } from 'vite';

const port = Number(process.env.PW_PORT);
assert.ok(Number.isInteger(port) && port > 0, 'Set PW_PORT to a dedicated preview port.');
const origin = `http://localhost:${port}`;
const output = process.env.M65_OUT ?? 'docs/review/m65';
const GPU = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'];
const SCREENS = [
  { name: '844x390', width: 844, height: 390, scale: 3, mobile: true },
  { name: '390x844', width: 390, height: 844, scale: 3, mobile: true },
  { name: '1280x800', width: 1280, height: 800, scale: 2, mobile: false },
];

async function press(page: Page, key: string): Promise<void> {
  await page.waitForFunction((key) => !!window.__tarpit?.uiRects()[key], key, { timeout: 30_000 });
  const p = await page.evaluate((key) => {
    const api = window.__tarpit!, r = api.uiRects()[key];
    return api.canvasToPage(r.x + r.width / 2, r.y + r.height / 2);
  }, key);
  await page.mouse.click(p.x, p.y);
}

await mkdir(output, { recursive: true });
const server = await preview({ preview: { port, strictPort: true } });
const browser = await chromium.launch({ args: GPU });
try {
  for (const screen of SCREENS) {
    const context = await browser.newContext({ viewport: { width: screen.width, height: screen.height }, deviceScaleFactor: screen.scale, isMobile: screen.mobile, hasTouch: screen.mobile });
    const page = await context.newPage();
    await page.goto(`${origin}/`);
    await page.waitForFunction(() => window.__tarpit?.titleReady?.() && !!window.__tarpit.uiRects()['title:campaign'], undefined, { timeout: 60_000 });
    await page.evaluate(() => window.__tarpit!.setMuted(true));
    await page.waitForTimeout(800);
    await page.screenshot({ path: join(output, `m65-title-${screen.name}.jpg`), quality: 88 });
    // Level 1 from the campaign, its tips read.
    await press(page, 'title:campaign');
    await page.waitForFunction(() => !!window.__tarpit!.uiRects()['title:continue'] || !!window.__tarpit!.uiRects()['title:stop:1']);
    if (await page.evaluate(() => !!window.__tarpit!.uiRects()['title:continue'])) await press(page, 'title:continue');
    await press(page, 'title:stop:1');
    await press(page, 'title:play');
    await press(page, 'title:gotIt');
    await page.waitForFunction(() => (window.__tarpit!.look3d?.()?.frames ?? 0) > 30, undefined, { timeout: 90_000 });
    await page.mouse.move(2, 2);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: join(output, `m65-level1-${screen.name}.jpg`), quality: 88 });
    console.log(`${screen.name}: done`);
    await context.close();
  }
} finally {
  await browser.close();
  await server.close();
}
