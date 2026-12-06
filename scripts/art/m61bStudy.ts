// Milestone 61b, the figure study: the stylised and the realistic Longbow
// archer side by side, at life size and at 1.4, at play distance and close
// up; each shooting; and what a frame costs with 40 Goblins and 18 Longbows.
// Run after `npm run build`:
//
//   PW_PORT=4173 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m61bStudy.ts
//
// Headless Chromium on this Mac's GPU (ANGLE on Metal). M61B_ONLY=stills|videos|frames limits the run.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Browser, type Page } from '@playwright/test';
import { preview } from 'vite';
import { sizeLines } from '../size-budget.ts';
import { FFMPEG } from './m60Tools.ts';

const port = Number(process.env.PW_PORT);
assert.ok(Number.isInteger(port) && port > 0, 'Set PW_PORT to a dedicated preview port.');
const origin = `http://127.0.0.1:${port}`;
const output = 'docs/review/m61b-study';
const only = process.env.M61B_ONLY;
const CELLS = [{ col: 3, row: 5 }, { col: 6, row: 4 }, { col: 11, row: 5 }, { col: 14, row: 9 }, { col: 19, row: 10 }, { col: 22, row: 8 }];
const SIZES = [{ width: 1280, height: 800, dpr: 2 }, { width: 390, height: 844, dpr: 3 }, { width: 844, height: 390, dpr: 3 }];
const FIGURES = ['stylised', 'realistic'] as const;
const SCALES = [1, 1.4] as const;
const GPU = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'];
type Figure = typeof FIGURES[number];

const study = (figure: Figure, scale: number) => `&figure=${figure}&scale=${scale}`;
const ffmpeg = (...args: string[]) => execFileSync(FFMPEG, ['-y', '-loglevel', 'error', ...args]);

async function withPage<T>(browser: Browser, viewport: { width: number; height: number }, dpr: number, work: (page: Page) => Promise<T>): Promise<T> {
  const context = await browser.newContext({ viewport, deviceScaleFactor: dpr });
  try {
    return await work(await context.newPage());
  } finally {
    await context.close();
  }
}

/** Test mode: the same sim tick in every picture, Goblins under the first two archers. */
async function staged(page: Page, figure: Figure, scale: number, cells = CELLS): Promise<void> {
  await page.goto(`${origin}/?test=1&look=3d${study(figure, scale)}`);
  await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 60_000 });
  await page.evaluate((cells) => {
    const api = window.__tarpit!;
    for (const cell of cells) api.buildAt!(cell.col, cell.row, 'longbow');
    api.startWave!();
    (api.game.scene.getScene('game') as unknown as { advance(n: number, redraw: boolean): void }).advance(336, false);
    api.step!(1);
  }, cells);
  await page.waitForTimeout(400);
}

/** Play distance (the whole screen) and close up (the first two archers, at the device's own pixels), stylised on the left. */
async function stills(browser: Browser): Promise<void> {
  const scratch = await mkdtemp(join(tmpdir(), 'tarpit-m61b-'));
  for (const size of SIZES) {
    const name = `${size.width}x${size.height}`;
    for (const scale of SCALES) {
      for (const figure of FIGURES) {
        await withPage(browser, size, size.dpr, async (page) => {
          await staged(page, figure, scale);
          await page.screenshot({ path: join(scratch, `play-${figure}.png`), scale: 'css' });
          const a = await page.evaluate(() => window.__tarpit!.cellToPage(3, 5));
          const b = await page.evaluate(() => window.__tarpit!.cellToPage(6, 4));
          const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
          const half = Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) / 2 + 46;
          const clip = { x: Math.max(0, Math.round(cx - half)), y: Math.max(0, Math.round(cy - half - 18)), width: Math.round(half * 2), height: Math.round(half * 2) };
          await page.screenshot({ path: join(scratch, `close-${figure}.png`), clip });
        });
      }
      for (const kind of ['play', 'close']) {
        ffmpeg('-i', join(scratch, `${kind}-stylised.png`), '-i', join(scratch, `${kind}-realistic.png`), '-filter_complex', 'hstack=inputs=2', join(output, `${kind}-${name}-scale${scale}.png`));
      }
    }
  }
  await rm(scratch, { recursive: true, force: true });
}

/** Each archer shooting at 1.4, one picture for every sim tick: 60 a second is game speed, 15 a second quarter speed. */
async function videos(browser: Browser): Promise<void> {
  const encode = ['-c:v', 'libx264', '-crf', '20', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];
  for (const figure of FIGURES) {
    const scratch = await mkdtemp(join(tmpdir(), 'tarpit-m61b-video-'));
    await withPage(browser, { width: 1280, height: 800 }, 2, async (page) => {
      await staged(page, figure, 1.4, CELLS.slice(0, 2));
      const centre = await page.evaluate(() => window.__tarpit!.cellToPage(5, 5));
      const clip = { x: Math.round(centre.x - 240), y: Math.round(centre.y - 200), width: 480, height: 300 };
      for (let i = 0; i < 192; i++) {
        await page.evaluate(() => window.__tarpit!.step!(1));
        await page.screenshot({ path: join(scratch, `f${String(i).padStart(4, '0')}.png`), clip });
      }
    });
    ffmpeg('-framerate', '60', '-i', join(scratch, 'f%04d.png'), ...encode, join(output, `shooting-${figure}-scale1.4-real-time.mp4`));
    ffmpeg('-framerate', '15', '-i', join(scratch, 'f%04d.png'), ...encode, join(output, `shooting-${figure}-scale1.4-quarter-speed.mp4`));
    ffmpeg('-start_number', '48', '-i', join(scratch, 'f%04d.png'), '-vf', "select='not(mod(n\\,3))',scale=240:-1,tile=8x1", '-frames:v', '1', join(output, `shooting-${figure}-scale1.4-one-cycle.png`));
    await rm(scratch, { recursive: true, force: true });
  }
}

interface FrameReport {
  figure: Figure;
  scale: number;
  viewport: string;
  enemies: number;
  towers: number;
  frames: number;
  medianMs: number;
  p95Ms: number;
  maxMs: number;
  ticks: number;
  drawCalls: number;
  triangles: number;
  drawn: string;
}

/** 40 Goblins kept on the trail and 18 Longbows shooting, on the live loop, full setting, display lock off, 12 seconds. */
async function frames(browser: Browser, figure: Figure, scale: number, size: typeof SIZES[number]): Promise<FrameReport> {
  return withPage(browser, size, size.dpr, async (page) => {
    await page.goto(`${origin}/?look=3d&perf=1${study(figure, scale)}`);
    await page.waitForFunction(() => window.__tarpit?.game.scene.isActive('game') && !!window.__tarpit.uiRects().startWave, undefined, { timeout: 60_000 });
    await page.evaluate(() => {
      window.__tarpit!.setMuted(true);
      window.__tarpit!.look3dQuality!('full');
    });
    // Load gives 6 Longbows and the horde; 12 more Longbows beside them make Kyle's 18.
    await page.click('[data-look3d-load]');
    const key = await page.evaluate(() => {
      const api = window.__tarpit!, r = api.uiRects()['bar:longbow'];
      return api.canvasToPage(r.x + r.width / 2, r.y + r.height / 2);
    });
    const count = () => page.evaluate(() => (window.__tarpit!.game.scene.getScene('game') as unknown as { state: { towers: unknown[] } }).state.towers.length);
    const around = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
    spots: for (const [dc, dr] of around) {
      for (const cell of CELLS) {
        if (await count() >= 18) break spots;
        await page.evaluate(() => {
          (window.__tarpit!.game.scene.getScene('game') as unknown as { state: { gold: number } }).state.gold += 40;
        });
        const p = await page.evaluate(({ col, row }) => window.__tarpit!.cellToPage(col, row), { col: cell.col + dc, row: cell.row + dr });
        await page.mouse.click(key.x, key.y);
        await page.mouse.click(p.x, p.y);
        if (size.dpr === 3) await page.mouse.click(p.x, p.y);
        await page.keyboard.press('Escape');
      }
    }
    await page.mouse.move(2, 2);
    const result = await page.evaluate(async (seconds) => {
      const api = window.__tarpit!;
      const scene = api.game.scene.getScene('game') as unknown as { state: { enemies: unknown[]; tick: number; towers: unknown[] } };
      await new Promise((resolve) => setTimeout(resolve, 2500));
      const times: number[] = [];
      const tick0 = scene.state.tick;
      await new Promise<void>((resolve) => {
        let last = performance.now();
        const begin = last;
        const frame = (now: number) => {
          times.push(now - last);
          last = now;
          if (now - begin < seconds * 1000) requestAnimationFrame(frame);
          else resolve();
        };
        requestAnimationFrame(frame);
      });
      times.shift();
      const sorted = [...times].sort((a, b) => a - b);
      const view = api.look3d!()!;
      return {
        frames: times.length, medianMs: sorted[Math.floor(sorted.length / 2)], p95Ms: sorted[Math.floor(sorted.length * 0.95)], maxMs: sorted[sorted.length - 1],
        ticks: scene.state.tick - tick0, towers: scene.state.towers.length, enemies: scene.state.enemies.length,
        drawCalls: view.drawCalls, triangles: view.triangles, drawn: `${view.size.width} x ${view.size.height}`, quality: view.quality,
      };
    }, 12);
    assert.equal(result.quality, 'full');
    assert.equal(result.towers, 18);
    const round = (n: number) => Math.round(n * 100) / 100;
    return {
      figure, scale, viewport: `${size.width} x ${size.height} at ${size.dpr}x`, enemies: result.enemies, towers: result.towers, frames: result.frames,
      medianMs: round(result.medianMs), p95Ms: round(result.p95Ms), maxMs: round(result.maxMs), ticks: result.ticks,
      drawCalls: result.drawCalls, triangles: result.triangles, drawn: result.drawn,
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
    if (!only || only === 'videos') await videos(browser);
  } finally {
    await browser.close();
  }
  if (!only || only === 'frames') {
    const reports: FrameReport[] = [];
    const runner = await chromium.launch({ args: [...GPU, '--disable-frame-rate-limit', '--disable-gpu-vsync'] });
    try {
      for (const size of SIZES.slice(0, 2)) {
        for (const scale of SCALES) {
          for (const figure of FIGURES) reports.push(await frames(runner, figure, scale, size));
        }
      }
    } finally {
      await runner.close();
    }
    for (const report of reports) assert.ok(report.ticks > 500, `${report.figure} stalled: ${report.ticks} ticks in 12 s`);
    const files = await distFiles();
    const lines = sizeLines(files);
    await writeFile(join(output, 'measurements.json'), JSON.stringify({
      measured: new Date().toISOString().slice(0, 10), frames: reports,
      bytes: { look3d: lines.look3d.bytes, look3dBudget: lines.look3d.budget, look3dFiles: files.filter((file) => file.path.startsWith('assets/look3d/')) },
    }, null, 2) + '\n');
    console.table(reports);
  }
} finally {
  await server.close();
}
