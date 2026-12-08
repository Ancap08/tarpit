// Milestone 63, the landscape-phone layout study: two ways to give the
// board more of a phone held on its side, as MOCK-UPS composed from real
// captures of the game, beside the game as it stands and with ?bleed=2 (the
// scene behind the whole page, which is real). New interface only. Run
// after `npm run build`:
//
//   PW_PORT=4174 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m63Landscape.ts
//
// A mock-up is made of two real pictures: the 3D scene alone, photographed
// from the game at a larger window and cropped so the board is the size the
// option would give it; and the interface's own controls, cut from the game
// at the phone's size and laid where the option would put them. Nothing in
// a mock-up can be tapped and no layout code is changed.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, type Browser, type Page } from '@playwright/test';
import { preview } from 'vite';

const port = Number(process.env.PW_PORT);
assert.ok(Number.isInteger(port) && port > 0, 'Set PW_PORT to a dedicated preview port.');
const origin = `http://127.0.0.1:${port}`;
const output = process.env.M63_OUT ?? 'docs/review/m63-landscape';
const BOARDS = ['meadow', 'riverbend', 'switchback'] as const;
type Board = (typeof BOARDS)[number];
const CELLS: Record<Board, { col: number; row: number }[]> = {
  meadow: [{ col: 3, row: 5 }, { col: 6, row: 4 }, { col: 11, row: 5 }, { col: 14, row: 9 }, { col: 19, row: 10 }, { col: 22, row: 8 }],
  riverbend: [{ col: 3, row: 10 }, { col: 10, row: 6 }, { col: 12, row: 4 }, { col: 17, row: 4 }, { col: 19, row: 7 }, { col: 24, row: 10 }],
  switchback: [{ col: 4, row: 4 }, { col: 12, row: 4 }, { col: 12, row: 7 }, { col: 15, row: 7 }, { col: 14, row: 10 }, { col: 22, row: 10 }],
};
const TOWERS = ['longbow', 'musketeer', 'cannon', 'tarpit', 'mortar', 'firepot'];
/**
 * The two screens. `safe` is what the phone keeps clear, in CSS px: at
 * 844 x 390 (an iPhone 14 on its side with no browser bars, as from the Home
 * Screen) the notch side and its mirror, and the home bar; 782 x 360 is the
 * page Safari leaves with its bars showing, already inside them.
 */
const SCREENS = [
  { name: '844x390', width: 844, height: 390, safe: { left: 47, right: 47, bottom: 21 }, label: '844 x 390 (no browser bars; 47 px kept clear each side, 21 px below)' },
  { name: '782x360', width: 782, height: 360, safe: { left: 0, right: 0, bottom: 0 }, label: '782 x 360 (Safari with its bars)' },
];
const GPU = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'];
/**
 * The scene alone is photographed in a large window with the game held in
 * the middle of it (by the page's own safe-area rule), so there is scenery
 * to spare on every side of the board whatever the option crops.
 */
const BIG = { width: 1800, height: 1100, safe: { left: 400, right: 400, top: 100, bottom: 300 } };
const PAD = 6;

interface Box { x: number; y: number; width: number; height: number }

async function click(page: Page, key: string): Promise<void> {
  const p = await page.evaluate((key) => {
    const api = window.__tarpit!, r = api.uiRects()[key];
    return api.canvasToPage(r.x + r.width / 2, r.y + r.height / 2);
  }, key);
  await page.mouse.click(p.x, p.y);
}

/** Open a board in the new interface with one of each tower, ten seconds into wave 1. */
async function play(page: Page, board: Board, query: string): Promise<void> {
  await page.goto(`${origin}/?look=3d&ui=new&board=${board}&towers=all${query}`);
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
  await click(page, 'startWave');
  await page.mouse.move(2, 2);
  await page.waitForTimeout(10_000);
}

/** Where the page shows the board's map box, the board's four corners and the interface's controls. */
async function measure(page: Page) {
  return page.evaluate(() => {
    const api = window.__tarpit!;
    const scene = api.game.scene.getScene('game') as unknown as { boardLayout: { map: { x: number; y: number; width: number; height: number } } };
    const map = scene.boardLayout.map, a = api.canvasToPage(map.x, map.y), b = api.canvasToPage(map.x + map.width, map.y + map.height);
    const quad = [api.worldToPage(0, 0), api.worldToPage(960, 0), api.worldToPage(960, 480), api.worldToPage(0, 480)];
    const rects: Record<string, { x: number; y: number; width: number; height: number }> = {};
    for (const [key, r] of Object.entries(api.uiRects())) {
      const p = api.canvasToPage(r.x, r.y), q = api.canvasToPage(r.x + r.width, r.y + r.height);
      rects[key] = { x: p.x, y: p.y, width: q.x - p.x, height: q.y - p.y };
    }
    const canvas = api.game.canvas.getBoundingClientRect();
    return { box: { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y }, quad, rects, canvas: { x: canvas.left, y: canvas.top, width: canvas.width, height: canvas.height } };
  });
}

/** The board's size from its four corners: its near edge, its far edge, its depth on the screen and its area. */
function boardSize(quad: { x: number; y: number }[], scale = 1) {
  const near = (quad[2].x - quad[3].x) * scale, far = (quad[1].x - quad[0].x) * scale, deep = (quad[3].y - quad[0].y) * scale;
  return { near: Math.round(near), far: Math.round(far), deep: Math.round(deep), area: ((near + far) / 2) * deep };
}

async function withPage<T>(browser: Browser, screen: { width: number; height: number; safe?: { left: number; right: number; bottom: number; top?: number } }, work: (page: Page) => Promise<T>): Promise<T> {
  const context = await browser.newContext({ viewport: { width: screen.width, height: screen.height }, deviceScaleFactor: 2 });
  try {
    const page = await context.newPage();
    // Headless Chromium has no notch: the page's own safe-area rule (index.html, #game) is given the phone's figures.
    const safe = screen.safe;
    if (safe && (safe.left || safe.right || safe.bottom || safe.top)) {
      await page.addInitScript((safe) => {
        const style = document.createElement('style');
        style.textContent = `#game{left:${safe.left}px !important;right:${safe.right}px !important;bottom:${safe.bottom}px !important;top:${safe.top ?? 0}px !important}`;
        document.addEventListener('DOMContentLoaded', () => document.head.append(style));
      }, safe);
    }
    return await work(page);
  } finally {
    await context.close();
  }
}

const png = (bytes: Buffer): string => `data:image/png;base64,${bytes.toString('base64')}`;

interface Row { screen: string; board: Board; option: string; mockUp: boolean; nearEdgePx: number; farEdgePx: number; depthPx: number; shareOfScreen: number; timesToday: number; note: string }

await mkdir(output, { recursive: true });
const server = await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port, strictPort: true } });
const browser = await chromium.launch({ args: GPU });
const rows: Row[] = [];
try {
  for (const screen of SCREENS) {
    const area = screen.width * screen.height;
    let html = `<style>body{margin:0;padding:20px;background:#1c1d1f;color:#eee;font:14px -apple-system,Helvetica,sans-serif}h1{font-size:20px;margin:0 0 4px}h2{font-size:16px;margin:20px 0 8px}
.grid{display:grid;grid-template-columns:repeat(2,${screen.width}px);gap:14px}figure{margin:0}figcaption{font-size:12px;color:#bbb;margin-top:3px;max-width:${screen.width}px}
.phone{position:relative;width:${screen.width}px;height:${screen.height}px;overflow:hidden;background:#000}.phone img{position:absolute;display:block}
.plate{position:absolute;border-radius:10px;overflow:hidden;box-shadow:0 2px 10px rgba(0,0,0,.45);opacity:.9}.plate img{position:absolute}
.rail{position:absolute;top:8px;bottom:8px;display:flex;flex-direction:column;gap:5px;justify-content:center;align-items:center;background:rgba(14,30,34,.72);border-radius:12px;padding:6px;box-sizing:border-box}
.cut{position:relative;overflow:hidden;border-radius:7px;flex:none}.cut img{position:absolute}
.tag{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(-8deg);font:700 22px -apple-system,Helvetica,sans-serif;color:rgba(255,255,255,.34);letter-spacing:4px;pointer-events:none}</style>
<h1>A phone on its side, ${screen.label}: the board's size four ways</h1><div>New interface. One of each tower, ten seconds into wave 1. The two on the right of each board are MOCK-UPS made from real captures: nothing in them is built.</div>`;
    for (const board of BOARDS) {
      // The game as it stands, and with the scene behind the whole page (both real).
      const today = await withPage(browser, screen, async (page) => {
        await play(page, board, '');
        return { shot: await page.screenshot({ scale: 'css' }), ...(await measure(page)) };
      });
      const whole = await withPage(browser, screen, async (page) => {
        await play(page, board, '&bleed=2');
        return { shot: await page.screenshot({ scale: 'css' }) };
      });
      // The scene alone, large, to crop the mock-ups' boards from.
      const big = await withPage(browser, BIG, async (page) => {
        await play(page, board, '&bleed=2');
        const found = await measure(page);
        await page.addStyleTag({ content: 'canvas:not([data-look="3d"]){visibility:hidden !important}' });
        await page.waitForTimeout(200);
        return { shot: await page.screenshot({ scale: 'css' }), ...found, page: { width: BIG.width, height: BIG.height } };
      });
      const now = boardSize(today.quad);
      const share = (size: { area: number }) => Math.round((size.area / area) * 1000) / 10;
      rows.push({ screen: screen.name, board, option: 'as it stands', mockUp: false, nearEdgePx: now.near, farEdgePx: now.far, depthPx: now.deep, shareOfScreen: share(now), timesToday: 1, note: '' });
      rows.push({ screen: screen.name, board, option: 'bleed=2 (scene behind the whole page)', mockUp: false, nearEdgePx: now.near, farEdgePx: now.far, depthPx: now.deep, shareOfScreen: share(now), timesToday: 1, note: 'the board does not change size' });

      // The interface's own pieces, cut from the game as it stands.
      const header: Box = { x: today.canvas.x, y: today.canvas.y, width: today.canvas.width, height: today.box.y - today.canvas.y };
      const dock: Box = { x: today.canvas.x, y: today.box.y + today.box.height, width: today.canvas.width, height: today.canvas.y + today.canvas.height - today.box.y - today.box.height };
      const cut = (box: Box, style = '') => `<div class="cut" style="width:${box.width}px;height:${box.height}px;${style}"><img src="${png(today.shot)}" width="${screen.width}" style="left:${-box.x}px;top:${-box.y}px"></div>`;
      const plate = (box: Box, left: number, top: number) => `<div class="plate" style="left:${left}px;top:${top}px;width:${box.width}px;height:${box.height}px"><img src="${png(today.shot)}" width="${screen.width}" style="left:${-box.x}px;top:${-box.y}px"></div>`;
      /** The big scene shown so its map box is `width` px wide with its left edge at `left` and its bottom at `bottom`. */
      const scenery = (width: number, left: number, bottom: number) => {
        const f = width / big.box.width;
        return { f, img: `<img src="${png(big.shot)}" width="${big.page.width * f}" style="left:${left - big.box.x * f}px;top:${bottom - (big.box.y + big.box.height) * f}px">`,
          covers: left - big.box.x * f <= 0 && bottom - (big.box.y + big.box.height) * f <= 0 && left - big.box.x * f + big.page.width * f >= screen.width && bottom - (big.box.y + big.box.height) * f + big.page.height * f >= screen.height };
      };

      // A. Floating controls: the board as wide as the safe area allows, its near edge just above the build bar; the header over the wood.
      const aWidth = screen.width - screen.safe.left - screen.safe.right - PAD * 2;
      const aDockTop = screen.height - screen.safe.bottom - dock.height - 2;
      const a = scenery(aWidth, screen.safe.left + PAD, aDockTop - 2);
      const aSize = boardSize(big.quad, a.f);
      const aFarY = aDockTop - 2 - (big.box.y + big.box.height - big.quad[0].y) * a.f;
      const aHeaderBottom = 2 + header.height;
      rows.push({ screen: screen.name, board, option: 'A, floating controls', mockUp: true, nearEdgePx: aSize.near, farEdgePx: aSize.far, depthPx: aSize.deep, shareOfScreen: share(aSize), timesToday: Math.round((aSize.area / now.area) * 100) / 100,
        note: `far row ${Math.round(aFarY - aHeaderBottom)} px below the header; near row ${Math.round((big.box.y + big.box.height - big.quad[3].y) * a.f + 2)} px above the bar${a.covers ? '' : '; THE SCENE CAPTURE DOES NOT COVER THE SCREEN'}` });

      // B. Side rails: stats and the wave controls left, the tower cards right; the board between them, as wide as that leaves.
      const key = (name: string): Box | null => today.rects[name] ?? null;
      const controls = ['startWave', 'special', 'speed'].map(key).filter((r): r is Box => !!r);
      const cards = TOWERS.map((tower) => key(`bar:${tower}`)).filter((r): r is Box => !!r);
      // The stats: the header as far as the "Next" line begins (its left two fifths).
      const stats: Box = { x: header.x + 6, y: header.y + 2, width: Math.round(header.width * 0.4), height: header.height - 4 };
      const leftRail = Math.max(...controls.map((r) => r.width), 96) + 12, rightRail = Math.max(...cards.map((r) => r.width), 30) + 12;
      const statsScale = Math.min(1, (leftRail - 12) / stats.width);
      const bLeft = screen.safe.left + PAD + leftRail + PAD, bRight = screen.width - screen.safe.right - PAD - rightRail - PAD;
      const bWidth = bRight - bLeft;
      // Its board centred between the top of the screen and the home bar.
      const fB = bWidth / big.box.width, deepB = (big.quad[3].y - big.quad[0].y) * fB;
      const bNearY = (screen.height - screen.safe.bottom + deepB) / 2 + 6;
      const b = scenery(bWidth, bLeft, bNearY + (big.box.y + big.box.height - big.quad[3].y) * fB);
      const bSize = boardSize(big.quad, b.f);
      rows.push({ screen: screen.name, board, option: 'B, side rails', mockUp: true, nearEdgePx: bSize.near, farEdgePx: bSize.far, depthPx: bSize.deep, shareOfScreen: share(bSize), timesToday: Math.round((bSize.area / now.area) * 100) / 100,
        note: `rails ${Math.round(leftRail)} and ${Math.round(rightRail)} px wide${b.covers ? '' : '; THE SCENE CAPTURE DOES NOT COVER THE SCREEN'}` });

      const caption = (row: Row) => `${row.mockUp ? 'MOCK-UP. ' : ''}${row.option}: board ${row.nearEdgePx} px wide at the near edge, ${row.farEdgePx} at the far, ${row.depthPx} deep; ${row.shareOfScreen}% of the screen${row.timesToday === 1 ? '' : `, ${row.timesToday} times today's area`}.${row.note ? ` ${row.note[0].toUpperCase()}${row.note.slice(1)}.` : ''}`;
      const [r0, r1, r2, r3] = rows.slice(-4);
      html += `<h2>${board[0].toUpperCase() + board.slice(1)}</h2><div class="grid">
<figure><div class="phone"><img src="${png(today.shot)}" width="${screen.width}"></div><figcaption>${caption(r0)}</figcaption></figure>
<figure><div class="phone"><img src="${png(whole.shot)}" width="${screen.width}"></div><figcaption>${caption(r1)} A real link.</figcaption></figure>
<figure><div class="phone">${a.img}${plate(header, (screen.width - header.width) / 2, 2)}${plate(dock, (screen.width - dock.width) / 2, aDockTop)}<div class="tag">MOCK-UP</div></div><figcaption>${caption(r2)}</figcaption></figure>
<figure><div class="phone">${b.img}
<div class="rail" style="left:${screen.safe.left + PAD}px;width:${leftRail}px">${cut(stats, `transform:scale(${statsScale});transform-origin:center;margin:${-(stats.height * (1 - statsScale)) / 2}px ${-(stats.width * (1 - statsScale)) / 2}px`)}${controls.map((r) => cut(r)).join('')}</div>
<div class="rail" style="right:${screen.safe.right + PAD}px;width:${rightRail}px">${cards.map((r) => cut(r)).join('')}</div>
<div class="tag">MOCK-UP</div></div><figcaption>${caption(r3)}</figcaption></figure></div>`;
    }
    await withPage(browser, { width: screen.width * 2 + 54, height: 1000 }, async (page) => {
      await page.setContent(html);
      await page.screenshot({ path: join(output, `landscape-${screen.name}-sheet.jpg`), fullPage: true, type: 'jpeg', quality: 88, scale: 'device' });
    });
  }
  await writeFile(join(output, 'sizes.json'), JSON.stringify({ measured: new Date().toISOString().slice(0, 10), rows }, null, 2) + '\n');
  console.table(rows);
} finally {
  await browser.close();
  await server.close();
}
