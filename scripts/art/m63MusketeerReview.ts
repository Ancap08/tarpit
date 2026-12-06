// Milestone 63, the Musketeer's figure: pictures of it beside the archer,
// landscape and portrait, by day and at night, and a clip of it firing.
// Run after `npm run build`:
//
//   PW_PORT=4173 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m63MusketeerReview.ts
//
// The landscape pictures use the camera picked in the camera study
// (&camera=b). Headless Chromium on this Mac's GPU (ANGLE on Metal).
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
const output = 'docs/review/m63-musketeer';
/** Build cells beside the Meadow's road: an archer on each, and a Musketeer on the first free cell next to it. */
const ANCHORS = [{ col: 6, row: 4 }, { col: 11, row: 5 }, { col: 19, row: 10 }];
type Cell = { col: number; row: number };
type Pair = [Cell, Cell];
const SIZES = [{ width: 1280, height: 800, dpr: 2 }, { width: 844, height: 390, dpr: 3 }, { width: 390, height: 844, dpr: 3 }];
const GPU = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'];
/** The tick of wave 1 every still is of: Goblins along the road, both towers at work. */
const TICK = 520;
type Size = typeof SIZES[number];
type Sky = 'day' | 'night';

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

/** Test mode, all six towers offered, an archer and a Musketeer side by side at each anchor. Returns the pairs. */
async function staged(page: Page, sky: Sky): Promise<Pair[]> {
  await page.goto(`${origin}/?test=1&look=3d&towers=all&camera=b${sky === 'night' ? '&sky=night' : ''}`);
  await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 60_000 });
  return page.evaluate((anchors) => anchors.map((archer): [Cell, Cell] => {
    const api = window.__tarpit!;
    if (!api.buildAt!(archer.col, archer.row, 'longbow').ok) throw new Error('the archer was refused');
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, -1], [0, 1]]) {
      const cell = { col: archer.col + dc, row: archer.row + dr };
      if (api.buildAt!(cell.col, cell.row, 'musketeer').ok) return [archer, cell];
    }
    throw new Error(`no free cell beside ${archer.col},${archer.row}`);
  }), ANCHORS);
}

async function play(page: Page, ticks: number): Promise<void> {
  await page.evaluate((ticks) => {
    const api = window.__tarpit!;
    api.startWave!();
    (api.game.scene.getScene('game') as unknown as { advance(n: number, redraw: boolean): void }).advance(ticks, false);
    api.step!(1);
  }, ticks);
  await page.waitForTimeout(250);
}

/** A box of the page round the middle of a pair of cells. */
async function around(page: Page, pair: Pair, half: number): Promise<{ x: number; y: number; width: number; height: number }> {
  const [a, b] = await page.evaluate((pair) => pair.map(({ col, row }) => window.__tarpit!.cellToPage(col, row)), pair);
  const size = page.viewportSize()!;
  const x = Math.max(0, Math.min(size.width - half * 2, Math.round((a.x + b.x) / 2 - half)));
  const y = Math.max(0, Math.min(size.height - half * 2, Math.round((a.y + b.y) / 2 - half * 1.25)));
  return { x, y, width: half * 2, height: half * 2 };
}

/** The tick, at or after `from`, on which the Musketeer of the first pair has just fired: its flash and smoke are showing. */
async function toMusketShot(page: Page, cell: Cell): Promise<void> {
  await page.evaluate((cell) => {
    const api = window.__tarpit!;
    const scene = api.game.scene.getScene('game') as unknown as { advance(n: number, redraw: boolean): void };
    // The shot leaves six ticks before the sim fires it: stop three ticks before, with the ball in the air.
    for (let i = 0; i < 400; i++) {
      scene.advance(1, false);
      if (api.state!().shots.some((shot) => shot.tower === 'musketeer' && shot.cell.col === cell.col && shot.cell.row === cell.row)) break;
    }
    // One firing interval later, less three ticks.
    scene.advance(57, false);
    api.step!(1);
  }, cell);
  await page.waitForTimeout(250);
}

async function stills(browser: Browser, dir: string): Promise<void> {
  for (const sky of ['day', 'night'] as const) {
    for (const size of SIZES) {
      await withPage(browser, size, async (page) => {
        const pairs = await staged(page, sky);
        await play(page, TICK);
        await toMusketShot(page, pairs[0][1]);
        await page.screenshot({ path: join(dir, `play-${sky}-${name(size)}.png`), scale: 'css' });
        // The first pair close, at the device's own pixels.
        await page.screenshot({ path: join(dir, `close-${sky}-${name(size)}.png`), clip: await around(page, pairs[0], size.width > 1000 ? 90 : 55) });
      });
    }
  }
}

/** Four seconds of wave 1 round the first pair, a frame a tick. */
async function clip(browser: Browser, dir: string, sky: Sky): Promise<string> {
  const frames = join(dir, `frames-${sky}`);
  await rm(frames, { recursive: true, force: true });
  await mkdir(frames, { recursive: true });
  await withPage(browser, SIZES[0], async (page) => {
    const pairs = await staged(page, sky);
    await play(page, TICK - 120);
    const box = await around(page, pairs[0], 160);
    for (let i = 0; i < 240; i++) {
      await page.evaluate(() => window.__tarpit!.step!(1));
      await page.screenshot({ path: join(frames, `f${String(i).padStart(4, '0')}.png`), clip: box });
    }
  });
  return frames;
}

const dir = await mkdtemp(join(tmpdir(), 'm63-musketeer-'));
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
      for (const sky of ['day', 'night']) ffmpeg('-i', join(dir, `play-${sky}-${n}.png`), '-q:v', '3', join(output, `play-${sky}-${n}.jpg`));
      ffmpeg('-i', join(dir, `close-day-${n}.png`), '-i', join(dir, `close-night-${n}.png`), '-filter_complex', 'hstack=inputs=2', join(output, `close-${n}-day-night.png`));
    }
    const encode = ['-c:v', 'libx264', '-crf', '22', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];
    const day = await clip(browser, dir, 'day'), night = await clip(browser, dir, 'night');
    for (const [rate, speed] of [['60', 'real-time'], ['15', 'quarter-speed']]) {
      ffmpeg('-framerate', rate, '-i', join(day, 'f%04d.png'), '-framerate', rate, '-i', join(night, 'f%04d.png'),
        '-filter_complex', 'hstack=inputs=2,scale=1280:-2', ...encode, join(output, `firing-day-night-${speed}.mp4`));
    }
  } finally {
    await browser.close();
  }
} finally {
  await server?.close();
  await rm(dir, { recursive: true, force: true });
}
