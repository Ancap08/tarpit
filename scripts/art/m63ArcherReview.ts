// Milestone 63, the bolder archer: pictures for Kyle's approval. The archer
// before and after and Painted, at one sim tick, at three screen sizes, by
// day and at night, a short clip, and the six towers at 1.4. Run after
// `npm run build`:
//
//   PW_PORT=4173 M63_TAKE=bold node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m63ArcherReview.ts
//
// A take is the build being served: `old` was taken at commit 26525ac plus
// the 1.4 size (the spike's archer), `bold` with the new model. Each take is
// kept in M63_SCRATCH; M63_TAKE=join lays the takes side by side into
// docs/review/m63-archer. Headless Chromium on this Mac's GPU (ANGLE on Metal).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, type Browser, type Page } from '@playwright/test';
import { preview } from 'vite';
import { CAST_LEVEL } from '../../src/game/look3d/castScenario.ts';
import { SPIKE_LEVEL } from '../../src/game/look3d/scenario.ts';
import { FFMPEG } from './m60Tools.ts';

const port = Number(process.env.PW_PORT);
assert.ok(Number.isInteger(port) && port > 0, 'Set PW_PORT to a dedicated preview port.');
const take = process.env.M63_TAKE;
assert.ok(take === 'old' || take === 'bold' || take === 'join', 'Set M63_TAKE to old, bold or join.');
const scratch = process.env.M63_SCRATCH;
assert.ok(scratch, 'Set M63_SCRATCH to a folder that outlives the takes.');
const origin = `http://127.0.0.1:${port}`;
const output = 'docs/review/m63-archer';
const CELLS = [{ col: 3, row: 5 }, { col: 6, row: 4 }, { col: 11, row: 5 }, { col: 14, row: 9 }, { col: 19, row: 10 }, { col: 22, row: 8 }];
const CAST = ['tarpit', 'firepot', 'longbow', 'musketeer', 'cannon', 'mortar'] as const;
const SIZES = [{ width: 1280, height: 800, dpr: 2 }, { width: 844, height: 390, dpr: 3 }, { width: 390, height: 844, dpr: 3 }];
const GPU = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'];
/** The tick of wave 1 every still is of: Goblins along the road, bows at work. */
const TICK = 520;
type Size = typeof SIZES[number];
type Look = '3d' | '3d-night' | 'painted';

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

/** Test mode, the scenario open and its towers built: six Longbows, or one of each tower. */
async function staged(page: Page, look: Look, six: boolean): Promise<void> {
  if (look === 'painted') {
    await page.goto(`${origin}/?test=1&look=painted`);
    await page.waitForFunction(() => window.__tarpit?.titleReady?.());
    await page.evaluate((level) => {
      const title = window.__tarpit!.game.scene.getScene('title') as unknown as { startGame(data: unknown): void };
      title.startGame({ difficulty: 'normal', map: 'meadow', level });
    }, (six ? CAST_LEVEL : SPIKE_LEVEL) as unknown as Record<string, unknown>);
    await page.waitForFunction(() => window.__tarpit?.game.scene.isActive('game') && !!window.__tarpit.uiRects().startWave, undefined, { timeout: 60_000 });
  } else {
    await page.goto(`${origin}/?test=1&look=3d${six ? '&towers=all' : ''}${look === '3d-night' ? '&sky=night' : ''}`);
    await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 60_000 });
  }
  await page.evaluate(({ cells, cast }) => {
    cells.forEach((cell, i) => {
      if (!window.__tarpit!.buildAt!(cell.col, cell.row, cast ? cast[i] : 'longbow').ok) throw new Error('a tower was refused');
    });
  }, { cells: CELLS, cast: six ? CAST : null });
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

/** A box of the page round one cell. */
async function around(page: Page, cell: { col: number; row: number }, half: number): Promise<{ x: number; y: number; width: number; height: number }> {
  const at = await page.evaluate(({ col, row }) => window.__tarpit!.cellToPage(col, row), cell);
  const size = page.viewportSize()!;
  const x = Math.max(0, Math.min(size.width - half * 2, Math.round(at.x - half)));
  const y = Math.max(0, Math.min(size.height - half * 2, Math.round(at.y - half * 1.25)));
  return { x, y, width: half * 2, height: half * 2 };
}

async function capture(browser: Browser, dir: string, looks: readonly Look[], six: boolean): Promise<void> {
  const tag = six ? 'six' : 'bows';
  for (const look of looks) {
    for (const size of SIZES) {
      await withPage(browser, size, async (page) => {
        await staged(page, look, six);
        await play(page, TICK);
        await page.screenshot({ path: join(dir, `${tag}-${look}-${name(size)}.png`), scale: 'css' });
        // The second cell's tower close, at the device's own pixels.
        if (!six) await page.screenshot({ path: join(dir, `close-${look}-${name(size)}.png`), clip: await around(page, CELLS[1], size.width > 1000 ? 80 : 50) });
      });
    }
  }
}

/** Four seconds of wave 1 round two of the Longbows, a frame a tick. */
async function clip(browser: Browser, dir: string, look: Look): Promise<void> {
  const frames = join(dir, `frames-${look}`);
  await rm(frames, { recursive: true, force: true });
  await mkdir(frames, { recursive: true });
  await withPage(browser, { ...SIZES[0], dpr: 2 }, async (page) => {
    await staged(page, look, false);
    await play(page, TICK - 120);
    const box = await around(page, { col: 5, row: 5 }, 150);
    for (let i = 0; i < 240; i++) {
      await page.evaluate(() => window.__tarpit!.step!(1));
      await page.screenshot({ path: join(frames, `f${String(i).padStart(4, '0')}.png`), clip: box });
    }
  });
}

const beside = (out: string, ...inputs: string[]) =>
  ffmpeg(...inputs.flatMap((input) => ['-i', input]), '-filter_complex', `hstack=inputs=${inputs.length}`, '-q:v', '3', out);

async function joinTakes(): Promise<void> {
  await mkdir(output, { recursive: true });
  const old = join(scratch!, 'old'), bold = join(scratch!, 'bold');
  for (const size of SIZES) {
    const n = name(size);
    // Whole screens: the old archer, the bolder one, Painted. Portrait fits three across; the wide ones are stacked.
    const three = [join(old, `bows-3d-${n}.png`), join(bold, `bows-3d-${n}.png`), join(bold, `bows-painted-${n}.png`)];
    if (size.height > size.width) beside(join(output, `bows-${n}-old-bold-painted.jpg`), ...three);
    else ffmpeg(...three.flatMap((input) => ['-i', input]), '-filter_complex', 'vstack=inputs=3', '-q:v', '3', join(output, `bows-${n}-old-bold-painted.jpg`));
    beside(join(output, `bows-night-${n}-old-bold.jpg`), join(old, `bows-3d-night-${n}.png`), join(bold, `bows-3d-night-${n}.png`));
    beside(join(output, `close-${n}-old-bold-painted.png`), join(old, `close-3d-${n}.png`), join(bold, `close-3d-${n}.png`), join(bold, `close-painted-${n}.png`));
    beside(join(output, `close-night-${n}-old-bold.png`), join(old, `close-3d-night-${n}.png`), join(bold, `close-3d-night-${n}.png`));
    beside(join(output, `six-towers-${n}-3d-painted.jpg`), join(bold, `six-3d-${n}.png`), join(bold, `six-painted-${n}.png`));
    ffmpeg('-i', join(bold, `six-3d-night-${n}.png`), '-q:v', '3', join(output, `six-towers-night-${n}.jpg`));
  }
  const encode = ['-c:v', 'libx264', '-crf', '22', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];
  const inputs = [join(old, 'frames-3d'), join(bold, 'frames-3d'), join(bold, 'frames-painted')].flatMap((dir) => ['-framerate', '60', '-i', join(dir, 'f%04d.png')]);
  ffmpeg(...inputs, '-filter_complex', 'hstack=inputs=3,scale=1350:-2', ...encode, join(output, 'archer-old-bold-painted-real-time.mp4'));
  const slow = [join(old, 'frames-3d'), join(bold, 'frames-3d'), join(bold, 'frames-painted')].flatMap((dir) => ['-framerate', '15', '-i', join(dir, 'f%04d.png')]);
  ffmpeg(...slow, '-filter_complex', 'hstack=inputs=3,scale=1350:-2', ...encode, join(output, 'archer-old-bold-painted-quarter-speed.mp4'));
}

if (take === 'join') await joinTakes();
else {
  const dir = join(scratch, take);
  await mkdir(dir, { recursive: true });
  // Another run's preview on this port (a test run of this checkout) serves the same dist/: use it.
  const running = await fetch(origin).then((reply) => reply.ok, () => false);
  const server = running ? null : await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port, strictPort: true } });
  try {
    const browser = await chromium.launch({ args: GPU });
    try {
      await capture(browser, dir, take === 'old' ? ['3d', '3d-night'] : ['3d', '3d-night', 'painted'], false);
      await clip(browser, dir, '3d');
      if (take === 'bold') {
        await clip(browser, dir, 'painted');
        await capture(browser, dir, ['3d', '3d-night', 'painted'], true);
      }
    } finally {
      await browser.close();
    }
  } finally {
    await server?.close();
  }
}
