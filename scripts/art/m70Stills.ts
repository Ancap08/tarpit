// Milestone 70: look stills of the Mountain Pass in the 3D look
// (?look=3d&board=pass), at 1280 x 800 and at 844 x 390 (the floating
// layout), each quiet and with a wave running past six towers, one at night
// and one on a portrait phone, and a close-up of the crest at three times
// the page's scale (pass-crest-844x390.jpg). (The blockout's stills,
// pass-blockout-*.jpg, were taken by this script's first version, commit
// fd93856.) Run after
// `npm run build`:
//
//   PW_PORT=4174 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m70Stills.ts
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, type Page } from '@playwright/test';
import { preview } from 'vite';

const port = Number(process.env.PW_PORT);
assert.ok(Number.isInteger(port) && port > 0, 'Set PW_PORT to a dedicated preview port.');
const origin = `http://127.0.0.1:${port}`;
const output = process.env.M70_OUT ?? 'docs/review/m70';
const GPU = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'];
/** Each still: its file name, the viewport, the query, and whether a wave runs past six towers in a second still. */
const SCREENS = [
  { name: 'pass-1280x800', width: 1280, height: 800, query: '', wave: true },
  { name: 'pass-844x390', width: 844, height: 390, query: '&layout=a', wave: true },
  { name: 'pass-night-844x390', width: 844, height: 390, query: '&layout=a&sky=night', wave: false },
  { name: 'pass-390x844', width: 390, height: 844, query: '', wave: false },
  { name: 'pass-crest-844x390', width: 844, height: 390, query: '&layout=a', wave: false, crest: true },
].filter((s) => !process.env.M70_ONLY || process.env.M70_ONLY.split(',').includes(s.name));
/** The board's review cells (boards/pass.ts) and a tower for each. */
const CELLS = [{ col: 4, row: 6 }, { col: 12, row: 4 }, { col: 15, row: 1 }, { col: 21, row: 6 }, { col: 20, row: 10 }, { col: 24, row: 11 }];
const TOWERS = ['longbow', 'musketeer', 'cannon', 'tarpit', 'mortar', 'firepot'];

async function click(page: Page, key: string): Promise<void> {
  const p = await page.evaluate((key) => {
    const api = window.__tarpit!, r = api.uiRects()[key];
    return api.canvasToPage(r.x + r.width / 2, r.y + r.height / 2);
  }, key);
  await page.mouse.click(p.x, p.y);
}

async function open(page: Page, query: string): Promise<void> {
  await page.goto(`${origin}/?look=3d&ui=new&towers=all&board=pass${query}`);
  await page.waitForFunction(() => window.__tarpit?.game.scene.isActive('game') && !!window.__tarpit.uiRects().startWave, undefined, { timeout: 60_000 });
  await page.evaluate(() => window.__tarpit!.setMuted(true));
  await page.mouse.move(2, 2);
  await page.waitForTimeout(2500);
}

await mkdir(output, { recursive: true });
const server = await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port, strictPort: true } });
const browser = await chromium.launch({ args: GPU });
try {
  for (const screen of SCREENS) {
    const crest = 'crest' in screen && screen.crest;
    const context = await browser.newContext({ viewport: { width: screen.width, height: screen.height }, deviceScaleFactor: crest ? 3 : 2 });
    try {
      const page = await context.newPage();
      page.on('pageerror', (error) => console.error(`${screen.name}: ${error.message}`));
      await open(page, screen.query);
      // The crest: from the cell west of it to the cell east of it, its row and the road below.
      const clip = crest ? await page.evaluate(() => {
        // Cell centres on the ground: the crest's top stands above them, so the frame reaches up past row 0.
        const api = window.__tarpit!, a = api.cellToPage(8, 0), b = api.cellToPage(24, 4), up = (b.y - a.y) * 0.9;
        return { x: a.x, y: Math.max(0, a.y - up), width: b.x - a.x, height: b.y - a.y + up };
      }) : undefined;
      await page.screenshot({ path: join(output, `${screen.name}.jpg`), type: 'jpeg', quality: 88, clip });
      if (!screen.wave) continue;
      for (const [i, cell] of CELLS.entries()) {
        await click(page, `bar:${TOWERS[i]}`);
        const p = await page.evaluate(({ col, row }) => window.__tarpit!.cellToPage(col, row), cell);
        await page.mouse.click(p.x, p.y);
        await page.waitForTimeout(60);
        await page.keyboard.press('Escape');
      }
      const built = await page.evaluate(() => (window.__tarpit!.game.scene.getScene('game') as unknown as { state: { towers: { type: string; cell: { col: number; row: number } }[] } }).state.towers.map((t) => `${t.type}@${t.cell.col},${t.cell.row}`));
      console.log(`${screen.name}: built ${built.join(' ')}`);
      await click(page, 'startWave');
      await page.mouse.move(2, 2);
      await page.waitForTimeout(9000);
      await page.screenshot({ path: join(output, `${screen.name.replace('pass-', 'pass-wave-')}.jpg`), type: 'jpeg', quality: 88 });
      console.log(`${screen.name}: done`);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
  await server.close();
}
