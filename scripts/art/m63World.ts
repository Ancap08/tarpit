// Milestone 63, the world half: pictures of a step on all three boards at
// 1280 x 800, 844 x 390 and 390 x 844, one sheet a step, with the look
// before it beside the look after it where the step has a switch. Run after
// `npm run build`:
//
//   PW_PORT=4174 M63_STEP=camera node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m63World.ts
//
// M63_STEP names the files. M63_BEFORE and M63_AFTER are the query each
// column is opened with (each starts with & or is empty); with no M63_BEFORE
// there is one column. M63_SKY=night photographs the night light.
// Headless Chromium on this Mac's GPU (ANGLE on Metal).
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, type Browser, type Page } from '@playwright/test';
import { preview } from 'vite';

const port = Number(process.env.PW_PORT);
assert.ok(Number.isInteger(port) && port > 0, 'Set PW_PORT to a dedicated preview port.');
const step = process.env.M63_STEP;
assert.ok(step, 'Set M63_STEP to the name of the step photographed.');
const origin = `http://127.0.0.1:${port}`;
const output = process.env.M63_OUT ?? 'docs/review/m63-world';
const night = process.env.M63_SKY === 'night' ? '&sky=night' : '';
const columns = process.env.M63_BEFORE === undefined
  ? [{ name: 'after', label: step, query: process.env.M63_AFTER ?? '' }]
  : [{ name: 'before', label: 'Before', query: process.env.M63_BEFORE }, { name: 'after', label: 'After', query: process.env.M63_AFTER ?? '' }];
const BOARDS = ['meadow', 'riverbend', 'switchback'] as const;
type Board = (typeof BOARDS)[number];
/** Each board's six build cells beside its road (the boards' own `cells`, src/game/look3d/boards). */
const CELLS: Record<Board, { col: number; row: number }[]> = {
  meadow: [{ col: 3, row: 5 }, { col: 6, row: 4 }, { col: 11, row: 5 }, { col: 14, row: 9 }, { col: 19, row: 10 }, { col: 22, row: 8 }],
  riverbend: [{ col: 3, row: 10 }, { col: 10, row: 6 }, { col: 12, row: 4 }, { col: 17, row: 4 }, { col: 19, row: 7 }, { col: 24, row: 10 }],
  switchback: [{ col: 4, row: 4 }, { col: 12, row: 4 }, { col: 12, row: 7 }, { col: 15, row: 7 }, { col: 14, row: 10 }, { col: 22, row: 10 }],
};
/** One of each tower, in the order of the cells, drawn at 1.4 times life (the cast track's review switch until that is the default). */
const TOWERS = ['longbow', 'musketeer', 'cannon', 'tarpit', 'mortar', 'firepot'];
const CAST = '&towers=all&scale=1.4';
const SIZES = [{ width: 1280, height: 800 }, { width: 844, height: 390 }, { width: 390, height: 844 }];
const GPU = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'];

async function click(page: Page, key: string): Promise<void> {
  const p = await page.evaluate((key) => {
    const api = window.__tarpit!, r = api.uiRects()[key];
    return api.canvasToPage(r.x + r.width / 2, r.y + r.height / 2);
  }, key);
  await page.mouse.click(p.x, p.y);
}

async function withPage<T>(browser: Browser, viewport: { width: number; height: number }, work: (page: Page) => Promise<T>): Promise<T> {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2 });
  try {
    return await work(await context.newPage());
  } finally {
    await context.close();
  }
}

/** The board with one of each tower, ten seconds into wave 1. */
async function photograph(browser: Browser, board: Board, size: { width: number; height: number }, query: string, path: string): Promise<void> {
  await withPage(browser, size, async (page) => {
    await page.goto(`${origin}/?look=3d&board=${board}${CAST}${night}${query}`);
    await page.waitForFunction(() => window.__tarpit?.game.scene.isActive('game') && !!window.__tarpit.uiRects().startWave, undefined, { timeout: 60_000 });
    await page.evaluate(() => window.__tarpit!.setMuted(true));
    await page.waitForTimeout(600);
    for (const [i, cell] of CELLS[board].entries()) {
      await click(page, `bar:${TOWERS[i]}`);
      const p = await page.evaluate(({ col, row }) => window.__tarpit!.cellToPage(col, row), cell);
      await page.mouse.click(p.x, p.y);
      await page.waitForTimeout(60);
      await page.keyboard.press('Escape');
    }
    const towers = await page.evaluate(() => (window.__tarpit!.game.scene.getScene('game') as unknown as { state: { towers: unknown[] } }).state.towers.length);
    assert.equal(towers, 6, `${board} ${size.width} x ${size.height}: a tap on each of the six cells built its tower`);
    await click(page, 'startWave');
    await page.mouse.move(2, 2);
    await page.waitForTimeout(10_000);
    await page.screenshot({ path, type: 'jpeg', quality: 90, scale: 'css' });
  });
}

await mkdir(output, { recursive: true });
const server = await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port, strictPort: true } });
const browser = await chromium.launch({ args: GPU });
try {
  const name = `${step}${night ? '-night' : ''}`;
  let html = `<style>body{margin:0;padding:24px;background:#1c1d1f;color:#eee;font:15px -apple-system,Helvetica,sans-serif}h1{font-size:22px;margin:0 0 6px}h2{font-size:17px;margin:22px 0 8px}
.row{display:flex;gap:12px;align-items:flex-start}figure{margin:0}figcaption{font-size:12px;color:#bbb;margin-top:3px}img{display:block;height:auto}</style>
<h1>${name}: one of each tower at 1.4x, ten seconds into wave 1${night ? ', night' : ''}</h1>`;
  // M63_ONLY=meadow:1280x800 photographs one board at one size (a quick look while a step is being tuned).
  const only = process.env.M63_ONLY;
  for (const board of BOARDS) {
    for (const size of SIZES) {
      if (only && only !== `${board}:${size.width}x${size.height}`) continue;
      // M63_SIZES=844x390 keeps one size on every board.
      if (process.env.M63_SIZES && process.env.M63_SIZES !== `${size.width}x${size.height}`) continue;
      html += `<h2>${board[0].toUpperCase() + board.slice(1)}, ${size.width} x ${size.height}</h2><div class="row">`;
      for (const column of columns) {
        const file = join(output, `${name}-${board}-${size.width}x${size.height}${columns.length > 1 ? `-${column.name}` : ''}.jpg`);
        await photograph(browser, board, size, column.query, file);
        const shown = size.width === 390 ? 390 : columns.length > 1 ? 880 : 1100;
        html += `<figure><img width="${shown}" src="data:image/jpeg;base64,${(await readFile(file)).toString('base64')}"><figcaption>${column.label}</figcaption></figure>`;
      }
      html += '</div>';
    }
  }
  await withPage(browser, { width: columns.length > 1 ? 1830 : 1150, height: 1000 }, async (page) => {
    await page.setContent(html);
    await page.screenshot({ path: join(output, `${name}-sheet.jpg`), fullPage: true, type: 'jpeg', quality: 86, scale: 'css' });
  });
} finally {
  await browser.close();
  await server.close();
}
