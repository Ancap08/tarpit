// Milestone 61a evidence: the 3D look beside Painted at 1280 x 800,
// 390 x 844 and 844 x 390, night, the re-timed archer tick by tick, and
// frame times at both quality settings on this Mac. Run after `npm run build`:
//
//   PW_PORT=4173 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m61aReview.ts
//
// Headless Chromium on this Mac's GPU (ANGLE on Metal). M61A_ONLY=stills|archer|frames limits the run.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Browser, type Page } from '@playwright/test';
import { preview } from 'vite';
import { SPIKE_LEVEL } from '../../src/game/look3d/scenario.ts';
import { sizeLines } from '../size-budget.ts';
import { FFMPEG } from './m60Tools.ts';

const port = Number(process.env.PW_PORT);
assert.ok(Number.isInteger(port) && port > 0, 'Set PW_PORT to a dedicated preview port.');
const origin = `http://127.0.0.1:${port}`;
const output = 'docs/review/m61a';
const only = process.env.M61A_ONLY;
const CELLS = [{ col: 3, row: 5 }, { col: 6, row: 4 }, { col: 11, row: 5 }, { col: 14, row: 9 }, { col: 19, row: 10 }, { col: 22, row: 8 }];
const SIZES = [{ width: 1280, height: 800 }, { width: 390, height: 844 }, { width: 844, height: 390 }];
const GPU = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'];
type Look = '3d' | 'painted';

/** Open the spike's scenario in a look. `query` starts with & when given. */
async function open(page: Page, look: Look, query = ''): Promise<void> {
  await page.goto(`${origin}/?look=${look}${query}`);
  if (look === 'painted') {
    await page.waitForFunction(() => window.__tarpit?.titleReady?.());
    // Painted has no URL for the scenario: start it with the fixture, through the title's own loader.
    await page.evaluate((level) => {
      const title = window.__tarpit!.game.scene.getScene('title') as unknown as { startGame(data: unknown): void };
      title.startGame({ difficulty: 'normal', map: 'meadow', level });
    }, SPIKE_LEVEL as unknown as Record<string, unknown>);
  }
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

async function build(page: Page, cells = CELLS): Promise<void> {
  await click(page, 'bar:longbow');
  for (const cell of cells) {
    const p = await page.evaluate(({ col, row }) => window.__tarpit!.cellToPage(col, row), cell);
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(60);
  }
  // Put the pick down and move the pointer off the board.
  await page.keyboard.press('Escape');
  await page.mouse.move(2, 2);
}

async function withPage<T>(browser: Browser, viewport: { width: number; height: number }, scale: number, work: (page: Page) => Promise<T>): Promise<T> {
  const context = await browser.newContext({ viewport, deviceScaleFactor: scale });
  try {
    return await work(await context.newPage());
  } finally {
    await context.close();
  }
}

const ffmpeg = (...args: string[]) => execFileSync(FFMPEG, ['-y', '-loglevel', 'error', ...args]);

/** Each look ten seconds into wave 1 with six Longbows, then the pair side by side (3D on the left). */
async function stills(browser: Browser): Promise<void> {
  const scratch = await mkdtemp(join(tmpdir(), 'tarpit-m61a-'));
  for (const size of SIZES) {
    const name = `${size.width}x${size.height}`;
    for (const [look, query, file] of [['3d', '', '3d'], ['painted', '', 'painted'], ['3d', '&ui=new', '3d-new-interface'], ['3d', '&sky=night', '3d-night']] as const) {
      await withPage(browser, size, 2, async (page) => {
        await open(page, look, query);
        await build(page);
        await click(page, 'startWave');
        await page.mouse.move(2, 2);
        await page.waitForTimeout(10_000);
        const path = file === '3d' || file === 'painted' ? join(scratch, `${file}-${name}.png`) : join(output, `${file}-${name}.png`);
        await page.screenshot({ path, scale: 'css' });
      });
    }
    ffmpeg('-i', join(scratch, `3d-${name}.png`), '-i', join(scratch, `painted-${name}.png`), '-filter_complex', 'hstack=inputs=2', join(output, `3d-beside-painted-${name}.png`));
  }
  await rm(scratch, { recursive: true, force: true });
}

/**
 * The re-timed archer, one picture for every sim tick (test mode), so the
 * video shows each clip at exactly the speed the game plays it: 60 pictures
 * a second is real time, 15 a second is quarter speed.
 */
async function archer(browser: Browser): Promise<void> {
  const scratch = await mkdtemp(join(tmpdir(), 'tarpit-m61a-archer-'));
  await withPage(browser, { width: 1280, height: 800 }, 2, async (page) => {
    await page.goto(`${origin}/?test=1&look=3d`);
    await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 60_000 });
    await page.evaluate((cells) => {
      const api = window.__tarpit!;
      for (const cell of cells) api.buildAt!(cell.col, cell.row, 'longbow');
      api.startWave!();
      // Until Goblins are under the first two archers.
      (api.game.scene.getScene('game') as unknown as { advance(n: number, redraw: boolean): void }).advance(330, false);
      api.step!(1);
    }, CELLS.slice(0, 2));
    const centre = await page.evaluate(() => window.__tarpit!.cellToPage(5, 5));
    const clip = { x: Math.round(centre.x - 240), y: Math.round(centre.y - 190), width: 480, height: 300 };
    for (let i = 0; i < 192; i++) {
      await page.evaluate(() => window.__tarpit!.step!(1));
      await page.screenshot({ path: join(scratch, `f${String(i).padStart(4, '0')}.png`), clip });
    }
  });
  const encode = ['-c:v', 'libx264', '-crf', '20', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];
  ffmpeg('-framerate', '60', '-i', join(scratch, 'f%04d.png'), ...encode, join(output, 'archer-retimed-real-time.mp4'));
  ffmpeg('-framerate', '15', '-i', join(scratch, 'f%04d.png'), ...encode, join(output, 'archer-retimed-quarter-speed.mp4'));
  // One firing cycle as a strip: every third tick of 24.
  ffmpeg('-start_number', '48', '-i', join(scratch, 'f%04d.png'), '-vf', "select='not(mod(n\\,3))',scale=240:-1,tile=8x1", '-frames:v', '1', join(output, 'archer-retimed-one-cycle.png'));
  await rm(scratch, { recursive: true, force: true });
}

interface FrameReport {
  look: string;
  viewport: string;
  vsync: boolean;
  renderer: string;
  enemies: number;
  towers: number;
  frames: number;
  medianMs: number;
  p95Ms: number;
  maxMs: number;
  ticks: number;
  jsHeapMB: number;
  drawCalls?: number;
  triangles?: number;
  drawn?: string;
}

/** 40 Goblins kept on the trail and 6 Longbows shooting, on the live loop, for 12 seconds. */
async function frames(browser: Browser, look: Look, quality: 'full' | 'light' | null, viewport: { width: number; height: number }, scale: number, vsync: boolean): Promise<FrameReport> {
  return withPage(browser, viewport, scale, async (page) => {
    await open(page, look, '&perf=1');
    if (look === '3d') {
      await page.evaluate((quality) => window.__tarpit!.look3dQuality!(quality!), quality);
      await page.click('[data-look3d-load]');
    } else await build(page);
    const result = await page.evaluate(async ({ seconds, own }) => {
      const api = window.__tarpit!;
      const scene = api.game.scene.getScene('game') as unknown as {
        state: { enemies: unknown[]; lives: number; tick: number; towers: unknown[] };
        spawnHorde(n: number): boolean;
      };
      if (!own) scene.spawnHorde(40);
      await new Promise((resolve) => setTimeout(resolve, 2500));
      const times: number[] = [];
      const tick0 = scene.state.tick;
      await new Promise<void>((resolve) => {
        let last = performance.now();
        const begin = last;
        const frame = (now: number) => {
          times.push(now - last);
          last = now;
          if (!own) {
            scene.state.lives = 20;
            const missing = 40 - scene.state.enemies.length;
            if (missing > 0) scene.spawnHorde(missing);
          }
          if (now - begin < seconds * 1000) requestAnimationFrame(frame);
          else resolve();
        };
        requestAnimationFrame(frame);
      });
      times.shift();
      const sorted = [...times].sort((a, b) => a - b);
      const gl = document.createElement('canvas').getContext('webgl2');
      const info = gl?.getExtension('WEBGL_debug_renderer_info');
      const view = api.look3d?.() ?? null;
      return {
        frames: times.length, medianMs: sorted[Math.floor(sorted.length / 2)], p95Ms: sorted[Math.floor(sorted.length * 0.95)],
        maxMs: sorted[sorted.length - 1], ticks: scene.state.tick - tick0, towers: scene.state.towers.length, enemies: scene.state.enemies.length,
        renderer: info && gl ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : 'unknown',
        jsHeapMB: ((performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0) / 1048576,
        drawCalls: view?.drawCalls, triangles: view?.triangles, drawn: view ? `${view.size.width} x ${view.size.height}` : undefined, quality: view?.quality,
      };
    }, { seconds: 12, own: look === '3d' });
    if (look === '3d') assert.equal(result.quality, quality);
    const round = (n: number) => Math.round(n * 100) / 100;
    return {
      look: look === '3d' ? `3d ${quality}` : look, viewport: `${viewport.width} x ${viewport.height} at ${scale}x`, vsync, renderer: result.renderer,
      enemies: result.enemies, towers: result.towers, frames: result.frames,
      medianMs: round(result.medianMs), p95Ms: round(result.p95Ms), maxMs: round(result.maxMs), ticks: result.ticks,
      jsHeapMB: round(result.jsHeapMB), drawCalls: result.drawCalls, triangles: result.triangles, drawn: result.drawn,
    };
  });
}

async function distFiles(dir = 'dist'): Promise<{ path: string; bytes: number }[]> {
  const files: { path: string; bytes: number }[] = [];
  const walk = async (folder: string): Promise<void> => {
    for (const entry of await readdir(folder, { withFileTypes: true })) {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) await walk(path);
      else files.push({ path: path.slice(dir.length + 1), bytes: (await stat(path)).size });
    }
  };
  await walk(dir);
  return files;
}

const server = await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port, strictPort: true } });
try {
  const browser = await chromium.launch({ args: GPU });
  try {
    if (!only || only === 'stills') await stills(browser);
    if (!only || only === 'archer') await archer(browser);
  } finally {
    await browser.close();
  }
  if (!only || only === 'frames') {
    const reports: FrameReport[] = [];
    // With the display's 60 Hz limit, as a player sees it; then without it, which shows what a frame costs.
    for (const vsync of [true, false]) {
      const runner = await chromium.launch({ args: vsync ? GPU : [...GPU, '--disable-frame-rate-limit', '--disable-gpu-vsync'] });
      try {
        for (const [viewport, scale] of [[SIZES[0], 2], [SIZES[1], 3]] as const) {
          reports.push(await frames(runner, '3d', 'full', viewport, scale, vsync));
          reports.push(await frames(runner, '3d', 'light', viewport, scale, vsync));
          reports.push(await frames(runner, 'painted', null, viewport, scale, vsync));
        }
      } finally {
        await runner.close();
      }
    }
    for (const report of reports) assert.ok(report.ticks > 500, `${report.look} stalled: ${report.ticks} ticks in 12 s`);
    const files = await distFiles();
    const lines = sizeLines(files);
    await writeFile(join(output, 'measurements.json'), JSON.stringify({
      measured: new Date().toISOString().slice(0, 10), frames: reports,
      bytes: { look3d: lines.look3d.bytes, look3dBudget: lines.look3d.budget, site: lines.site.bytes, siteBudget: lines.site.budget, look3dFiles: files.filter((file) => file.path.startsWith('assets/look3d/')) },
    }, null, 2) + '\n');
    console.table(reports.map(({ renderer, ...rest }) => { void renderer; return rest; }));
  }
} finally {
  await server.close();
}
