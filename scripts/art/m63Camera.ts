// Milestone 63 camera study: the present landscape angle and each angle under
// review (src/game/look3d/candidates.ts), on all three boards, with one of
// each tower at 1.4x and a wave on the road, as one contact sheet a board; the town
// corner with a Longbow held over a cell behind the cottage; and the figures
// for each (measurements.json). Run after `npm run build`:
//
//   PW_PORT=4174 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m63Camera.ts
//
// Headless Chromium on this Mac's GPU (ANGLE on Metal).
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Browser, type Page } from '@playwright/test';
import { preview } from 'vite';

const port = Number(process.env.PW_PORT);
assert.ok(Number.isInteger(port) && port > 0, 'Set PW_PORT to a dedicated preview port.');
const origin = `http://127.0.0.1:${port}`;
const output = process.env.M63_OUT ?? 'docs/review/m63-camera';
const BOARDS = ['meadow', 'riverbend', 'switchback'] as const;
type Board = (typeof BOARDS)[number];
/** Each board's six build cells beside its road (the boards' own `cells`, src/game/look3d/boards). */
const CELLS: Record<Board, { col: number; row: number }[]> = {
  meadow: [{ col: 3, row: 5 }, { col: 6, row: 4 }, { col: 11, row: 5 }, { col: 14, row: 9 }, { col: 19, row: 10 }, { col: 22, row: 8 }],
  riverbend: [{ col: 3, row: 10 }, { col: 10, row: 6 }, { col: 12, row: 4 }, { col: 17, row: 4 }, { col: 19, row: 7 }, { col: 24, row: 10 }],
  switchback: [{ col: 4, row: 4 }, { col: 12, row: 4 }, { col: 12, row: 7 }, { col: 15, row: 7 }, { col: 14, row: 10 }, { col: 22, row: 10 }],
};
/** One of each tower, in the order of the cells, drawn at 1.4 times life (the size Kyle chose; the cast track's review switch until it is the default). */
const TOWERS = ['longbow', 'musketeer', 'cannon', 'tarpit', 'mortar', 'firepot'];
const CAST = '&towers=all&scale=1.4';
/** A build cell the exit cottage stands in front of at every angle. */
const BEHIND_THE_COTTAGE: Record<Board, { col: number; row: number }> = { meadow: { col: 29, row: 3 }, riverbend: { col: 29, row: 9 }, switchback: { col: 29, row: 9 } };
/** The cameras: the one in use, then candidates.ts's, with what each is (pitch above the horizon, camera to the point it looks at, vertical field of view). */
const CAMERAS = [
  { name: 'present', query: '', label: 'Present: 45° up, 1215 px away, 28° lens' },
  { name: 'a', query: '&camera=a', label: 'A, a little lower and closer: 40° up, 1132 px away, 32° lens' },
  { name: 'b', query: '&camera=b', label: 'B, lower and closer still: 35° up, 1087 px away, 36° lens' },
  { name: 'c', query: '&camera=c', label: 'C, higher: 55° up, 1146 px away, 28° lens' },
] as const;
const VIEWS = [
  { name: '1280x800', width: 1280, height: 800, query: '', label: 'Mac, 1280 x 800' },
  { name: '844x390', width: 844, height: 390, query: '', label: 'iPhone on its side, 844 x 390' },
  { name: '844x390-new-interface', width: 844, height: 390, query: '&ui=new', label: 'iPhone on its side, new interface' },
] as const;
const GPU = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'];

async function open(page: Page, board: Board, query: string): Promise<void> {
  await page.goto(`${origin}/?look=3d&board=${board}${CAST}${query}`);
  await page.waitForFunction(() => window.__tarpit?.game.scene.isActive('game') && !!window.__tarpit.uiRects().startWave, undefined, { timeout: 60_000 });
  await page.evaluate(() => window.__tarpit!.setMuted(true));
  await page.waitForTimeout(600);
}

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

interface Figures {
  board: Board;
  camera: string;
  view: string;
  /** The board's share of the whole screen, and of the picture's own box (the part of the screen the 3D picture is framed in). */
  boardShareOfScreen: number;
  /** Every build cell and the road tested by the unit test; this is what the running view found hiding cells (it fades them). */
  piecesHidingCells: number;
  cellsHidden: number;
  /** The smallest build cell as drawn, in CSS px: across and front to back. */
  smallestCell: { across: number; deep: number };
  /** The largest, for the spread between near and far rows. */
  largestCell: { across: number; deep: number };
}

/** The board's outline and its cells as the page shows them. */
async function measure(page: Page): Promise<Omit<Figures, 'board' | 'camera' | 'view'>> {
  return page.evaluate(() => {
    const api = window.__tarpit!, at = (x: number, y: number) => api.worldToPage(x, y);
    const quad = [at(0, 0), at(960, 0), at(960, 480), at(0, 480)];
    let area = 0;
    quad.forEach((p, i) => {
      const q = quad[(i + 1) % 4];
      area += p.x * q.y - q.x * p.y;
    });
    const inside = quad.every((p) => p.x >= 0 && p.x <= innerWidth && p.y >= 0 && p.y <= innerHeight);
    if (!inside) throw new Error('the board runs off the screen');
    let small = { across: Infinity, deep: Infinity }, large = { across: 0, deep: 0 };
    for (let col = 0; col < 30; col++) {
      for (let row = 0; row < 15; row++) {
        const x = col * 32, y = row * 32;
        const across = at(x + 32, y + 16).x - at(x, y + 16).x, deep = at(x + 16, y + 32).y - at(x + 16, y).y;
        if (across * deep < small.across * small.deep) small = { across, deep };
        if (across * deep > large.across * large.deep) large = { across, deep };
      }
    }
    const view = api.look3d!()!;
    const round = (n: number) => Math.round(n * 10) / 10;
    return {
      boardShareOfScreen: round((Math.abs(area) / 2 / (innerWidth * innerHeight)) * 100),
      piecesHidingCells: view.hiders, cellsHidden: view.hiddenCells,
      smallestCell: { across: round(small.across), deep: round(small.deep) },
      largestCell: { across: round(large.across), deep: round(large.deep) },
    };
  });
}

const dataUrl = async (path: string): Promise<string> => `data:image/png;base64,${(await readFile(path)).toString('base64')}`;

/** A page of captioned pictures, photographed. `rows` are rows of [caption, file]. */
async function sheet(browser: Browser, title: string, rows: { label: string; cells: { caption: string; file: string; width: number }[] }[], path: string): Promise<void> {
  let html = `<style>body{margin:0;padding:24px;background:#1c1d1f;color:#eee;font:15px -apple-system,Helvetica,sans-serif}h1{font-size:22px;margin:0 0 6px}h2{font-size:17px;margin:22px 0 8px}
.row{display:flex;gap:12px;align-items:flex-start}figure{margin:0}figcaption{font-size:12px;color:#bbb;margin-top:3px}img{display:block;height:auto}</style><h1>${title}</h1>`;
  for (const row of rows) {
    html += `<h2>${row.label}</h2><div class="row">`;
    for (const cell of row.cells) html += `<figure><img width="${cell.width}" src="${await dataUrl(cell.file)}"><figcaption>${cell.caption}</figcaption></figure>`;
    html += '</div>';
  }
  await withPage(browser, { width: 2140, height: 1000 }, async (page) => {
    await page.setContent(html);
    await page.screenshot({ path, fullPage: true, type: 'jpeg', quality: 88, scale: 'css' });
  });
}

await mkdir(output, { recursive: true });
const scratch = await mkdtemp(join(tmpdir(), 'tarpit-m63-'));
const server = await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port, strictPort: true } });
const browser = await chromium.launch({ args: GPU });
const figures: Figures[] = [];
try {
  for (const board of BOARDS) {
    const rows: Parameters<typeof sheet>[2] = [];
    const town: Parameters<typeof sheet>[2] = [{ label: 'A Longbow chosen and held over a cell behind the cottage (1280 x 800, the town corner)', cells: [] }];
    for (const camera of CAMERAS) {
      const cells: { caption: string; file: string; width: number }[] = [];
      for (const view of VIEWS) {
        await withPage(browser, view, async (page) => {
          await open(page, board, camera.query + view.query);
          const found = await measure(page);
          figures.push({ board, camera: camera.name, view: view.name, ...found });
          for (const [i, cell] of CELLS[board].entries()) {
            await click(page, `bar:${TOWERS[i]}`);
            const p = await page.evaluate(({ col, row }) => window.__tarpit!.cellToPage(col, row), cell);
            await page.mouse.click(p.x, p.y);
            await page.waitForTimeout(60);
            await page.keyboard.press('Escape');
          }
          await page.mouse.move(2, 2);
          const towers = await page.evaluate(() => (window.__tarpit!.game.scene.getScene('game') as unknown as { state: { towers: unknown[] } }).state.towers.length);
          assert.equal(towers, 6, `${board} camera ${camera.name} ${view.name}: a tap on each of the six cells built its tower`);
          await click(page, 'startWave');
          await page.mouse.move(2, 2);
          await page.waitForTimeout(10_000);
          const file = join(scratch, `${board}-${camera.name}-${view.name}.png`);
          await page.screenshot({ path: file, scale: 'css' });
          await page.screenshot({ path: join(output, `${board}-camera-${camera.name}-${view.name}.jpg`), type: 'jpeg', quality: 90 });
          cells.push({
            caption: `${view.label}. Board: ${found.boardShareOfScreen}% of the screen. Smallest cell ${found.smallestCell.across} x ${found.smallestCell.deep} CSS px. Cells behind scenery: ${found.cellsHidden}.`,
            file, width: view.width === 1280 ? 640 : 700,
          });
        });
      }
      rows.push({ label: camera.label, cells });
      // The cottage stepping aside at this angle.
      await withPage(browser, VIEWS[0], async (page) => {
        await open(page, board, camera.query);
        await click(page, 'bar:longbow');
        const p = await page.evaluate(({ col, row }) => window.__tarpit!.cellToPage(col, row), BEHIND_THE_COTTAGE[board]);
        await page.mouse.move(p.x, p.y);
        await page.waitForTimeout(1500);
        const file = join(scratch, `${board}-${camera.name}-town.png`);
        const left = Math.max(0, Math.min(1280 - 420, p.x - 300)), top = Math.max(0, Math.min(800 - 300, p.y - 170));
        await page.screenshot({ path: file, clip: { x: left, y: top, width: 420, height: 300 } });
        town[0].cells.push({ caption: camera.label, file, width: 500 });
      });
    }
    const name = board[0].toUpperCase() + board.slice(1);
    await sheet(browser, `${name}: the landscape camera, present and three candidates. One of each tower at 1.4x, ten seconds into wave 1.`, [...rows, ...town], join(output, `${board}-cameras.jpg`));
  }
  await writeFile(join(output, 'measurements.json'), JSON.stringify({ measured: new Date().toISOString().slice(0, 10), figures }, null, 2) + '\n');
  console.table(figures.map(({ smallestCell, largestCell, ...rest }) => ({ ...rest, smallest: `${smallestCell.across} x ${smallestCell.deep}`, largest: `${largestCell.across} x ${largestCell.deep}` })));
} finally {
  await browser.close();
  await server.close();
  await rm(scratch, { recursive: true, force: true });
}
