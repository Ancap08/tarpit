// Milestone 63, the cast: pictures of the gun crews, the Guards and the
// Barricade with the six towers, landscape and portrait, by day and at
// night, and a clip. Run after `npm run build`:
//
//   PW_PORT=4173 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m63CastReview.ts
//
// Headless Chromium on this Mac's GPU (ANGLE on Metal).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Browser, type Page } from '@playwright/test';
import { preview } from 'vite';
import { FFMPEG } from './m60Tools.ts';

const port = Number(process.env.PW_PORT);
assert.ok(Number.isInteger(port) && port > 0, 'Set PW_PORT to a dedicated preview port.');
const origin = `http://127.0.0.1:${port}`;
const output = 'docs/review/m63-cast';
const CELLS = [{ col: 3, row: 5 }, { col: 6, row: 4 }, { col: 11, row: 5 }, { col: 14, row: 9 }, { col: 19, row: 10 }, { col: 22, row: 8 }];
const CAST = ['cannon', 'mortar', 'longbow', 'musketeer', 'tarpit', 'firepot'] as const;
const SIZES = [{ width: 1280, height: 800, dpr: 2 }, { width: 844, height: 390, dpr: 3 }, { width: 390, height: 844, dpr: 3 }];
const GPU = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'];
type Size = typeof SIZES[number];
type Sky = 'day' | 'night';
type Box = { x: number; y: number; width: number; height: number };

const ffmpeg = (...args: string[]) => execFileSync(FFMPEG, ['-y', '-loglevel', 'error', ...args]);
const name = (size: Size) => `${size.width}x${size.height}`;

async function withPage<T>(browser: Browser, size: Size, work: (page: Page) => Promise<T>): Promise<T> {
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.dpr });
  try {
    return await work(await context.newPage());
  } finally {
    await context.close();
  }
}

/**
 * Test mode, one of each tower with the Cannon and the Mortar first on the
 * road, the wave under way and one special used on the road's third
 * stretch (a wave gives one charge). Returns where it is.
 */
async function staged(page: Page, sky: Sky, ticks: number, special: 'guards' | 'barricade'): Promise<{ x: number; y: number }> {
  await page.goto(`${origin}/?test=1&look=3d&towers=all${sky === 'night' ? '&sky=night' : ''}`);
  await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 60_000 });
  const spot = await page.evaluate(({ cells, cast, ticks, special }) => {
    const api = window.__tarpit!;
    const scene = api.game.scene.getScene('game') as unknown as { advance(n: number, redraw: boolean): void };
    cells.forEach((cell, i) => {
      if (!api.buildAt!(cell.col, cell.row, cast[i]).ok) throw new Error(`${cast[i]} was refused`);
    });
    api.startWave!();
    scene.advance(ticks - 260, false);
    const path = api.state!().map.path;
    const at = { x: (path[2].x + path[3].x) / 2, y: (path[2].y + path[3].y) / 2 };
    const used = api.useSpecialAt!(special, at.x, at.y);
    if (!used.ok) throw new Error(`${special} was refused: ${JSON.stringify(used)}`);
    scene.advance(260, false);
    api.step!(1);
    return at;
  }, { cells: CELLS, cast: CAST, ticks, special });
  await page.waitForTimeout(250);
  return spot;
}

/** A box of the page round a point of the board (sim px). */
async function around(page: Page, at: { x: number; y: number }, half: number): Promise<Box> {
  const p = await page.evaluate(({ x, y }) => window.__tarpit!.cellToPage(Math.floor(x / 32), Math.floor(y / 32)), at);
  const size = page.viewportSize()!;
  const x = Math.max(0, Math.min(size.width - half * 2, Math.round(p.x - half)));
  const y = Math.max(0, Math.min(size.height - half * 2, Math.round(p.y - half * 1.25)));
  return { x, y, width: half * 2, height: half * 2 };
}

const centre = (cell: { col: number; row: number }) => ({ x: cell.col * 32 + 16, y: cell.row * 32 + 16 });

async function stills(browser: Browser, dir: string): Promise<void> {
  for (const sky of ['day', 'night'] as const) {
    for (const size of SIZES) {
      const half = size.width > 1000 ? 90 : 55;
      await withPage(browser, size, async (page) => {
        const guards = await staged(page, sky, 700, 'guards');
        await page.screenshot({ path: join(dir, `play-${sky}-${name(size)}.png`), scale: 'css' });
        await page.screenshot({ path: join(dir, `guards-${sky}-${name(size)}.png`), clip: await around(page, guards, half) });
        await page.screenshot({ path: join(dir, `cannon-${sky}-${name(size)}.png`), clip: await around(page, centre(CELLS[0]), half) });
        await page.screenshot({ path: join(dir, `mortar-${sky}-${name(size)}.png`), clip: await around(page, centre(CELLS[1]), half) });
      });
      await withPage(browser, size, async (page) => {
        const wall = await staged(page, sky, 700, 'barricade');
        await page.screenshot({ path: join(dir, `barricade-${sky}-${name(size)}.png`), clip: await around(page, wall, half) });
      });
    }
  }
}

/** Four seconds round `at`, a frame a tick. */
async function clip(browser: Browser, dir: string, tag: string, ticks: number, special: 'guards' | 'barricade', pick: (spot: { x: number; y: number }) => { x: number; y: number }): Promise<string> {
  const frames = join(dir, `frames-${tag}`);
  await mkdir(frames, { recursive: true });
  await withPage(browser, SIZES[0], async (page) => {
    const box = await around(page, pick(await staged(page, 'day', ticks, special)), 160);
    for (let i = 0; i < 240; i++) {
      await page.evaluate(() => window.__tarpit!.step!(1));
      await page.screenshot({ path: join(frames, `f${String(i).padStart(4, '0')}.png`), clip: box });
    }
  });
  return frames;
}

const dir = await mkdtemp(join(tmpdir(), 'm63-cast-'));
await mkdir(output, { recursive: true });
// Another run's preview on this port (a test run of this checkout) serves the same dist/: use it.
const running = await fetch(origin).then((reply) => reply.ok, () => false);
const server = running ? null : await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port, strictPort: true } });
try {
  const browser = await chromium.launch({ args: GPU });
  try {
    await stills(browser, dir);
    for (const size of SIZES) {
      const n = name(size);
      for (const sky of ['day', 'night']) {
        ffmpeg('-i', join(dir, `play-${sky}-${n}.png`), '-q:v', '3', join(output, `play-${sky}-${n}.jpg`));
        ffmpeg(...['cannon', 'mortar', 'guards', 'barricade'].flatMap((what) => ['-i', join(dir, `${what}-${sky}-${n}.png`)]),
          '-filter_complex', 'hstack=inputs=4', join(output, `close-${sky}-${n}-cannon-mortar-guards-barricade.png`));
      }
    }
    const encode = ['-c:v', 'libx264', '-crf', '22', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];
    const guns = await clip(browser, dir, 'guns', 500, 'barricade', () => centre({ col: 5, row: 5 }));
    const road = await clip(browser, dir, 'road', 620, 'guards', (spot) => spot);
    for (const [rate, speed] of [['60', 'real-time'], ['15', 'quarter-speed']]) {
      ffmpeg('-framerate', rate, '-i', join(guns, 'f%04d.png'), '-framerate', rate, '-i', join(road, 'f%04d.png'),
        '-filter_complex', 'hstack=inputs=2,scale=1280:-2', ...encode, join(output, `guns-and-guards-${speed}.mp4`));
    }
  } finally {
    await browser.close();
  }
} finally {
  await server?.close();
  await rm(dir, { recursive: true, force: true });
}
