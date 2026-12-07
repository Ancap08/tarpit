// Milestone 63: the Guards standing on the road, one close picture a board,
// by day, placed at the road's second corner so the file stands round a
// bend. Run after `npm run build`:
//
//   PW_PORT=4173 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m63GuardsReview.ts
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { preview } from 'vite';

const port = Number(process.env.PW_PORT);
assert.ok(Number.isInteger(port) && port > 0, 'Set PW_PORT to a dedicated preview port.');
const output = 'docs/review/m63-specials', half = 150;
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const server = await preview({ preview: { port, strictPort: true, host: '127.0.0.1' }, logLevel: 'silent' });
await mkdir(output, { recursive: true });
try {
  for (const board of ['meadow', 'riverbend', 'switchback']) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
    await page.goto(`http://127.0.0.1:${port}/?test=1&look=3d&towers=all&board=${board}`);
    await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 60_000 });
    const at = await page.evaluate(() => {
      const api = window.__tarpit!;
      const scene = api.game.scene.getScene('game') as unknown as { advance(n: number, redraw: boolean): void };
      api.startWave!();
      scene.advance(30, false);
      const corner = api.state!().map.path[2];
      const used = api.useSpecialAt!('guards', corner.x, corner.y);
      if (!used.ok) throw new Error(`the Guards were refused: ${JSON.stringify(used)}`);
      // Past the march in, so they stand at their places.
      for (let i = 0; i < 30; i++) api.step!(1);
      return api.cellToPage(Math.floor(corner.x / 32), Math.floor(corner.y / 32));
    });
    await page.waitForTimeout(200);
    const clip = { x: Math.max(0, Math.min(1280 - half * 2, Math.round(at.x - half))), y: Math.max(0, Math.min(800 - half * 2, Math.round(at.y - half * 1.1))), width: half * 2, height: half * 2 };
    await page.screenshot({ path: join(output, `guards-on-the-road-${board}.jpg`), clip, quality: 88 });
    await page.close();
    console.log(board);
  }
} finally {
  await server.close();
  await browser.close();
}
