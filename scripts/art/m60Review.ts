// Milestone 60 evidence: stills, a 20 second capture beside Painted, frame
// times with 40 Goblins and 6 Longbows, memory and bytes. Run after
// `npm run build`:
//
//   PW_PORT=4173 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m60Review.ts
//
// It runs headless Chromium on this Mac's GPU (ANGLE on Metal; by default
// headless Chromium draws WebGL in software, which measures nothing) and
// writes docs/review/m60. M60_ONLY=stills|video|frames limits the run.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from '@playwright/test';
import { SPIKE_LEVEL } from '../../src/game/look3d/scenario.ts';
import { origin, run } from './m47Browser.ts';
import { FFMPEG } from './m60Tools.ts';

const output = 'docs/review/m60';
const only = process.env.M60_ONLY;
const CELLS = [{ col: 3, row: 5 }, { col: 6, row: 4 }, { col: 11, row: 5 }, { col: 14, row: 9 }, { col: 19, row: 10 }, { col: 22, row: 8 }];
const wide = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 };
const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true };
type Look = '3d' | 'painted';

/** Open the spike's scenario in a look, in live play (real time, sound muted). */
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
  await page.mouse.move(8, 8);
}

async function withPage<T>(browser: Browser, profile: object, work: (page: Page) => Promise<T>, video?: string): Promise<T> {
  const context = await browser.newContext({ ...profile, ...(video ? { recordVideo: { dir: video, size: (profile as typeof wide).viewport } } : {}) });
  try {
    return await work(await context.newPage());
  } finally {
    await context.close();
  }
}

async function stills(browser: Browser): Promise<void> {
  for (const [look, name] of [['3d', '3d'], ['painted', 'painted']] as const) {
    await withPage(browser, wide, async (page) => {
      await open(page, look);
      await build(page);
      await page.screenshot({ path: join(output, `${name}-1280x800-setup.png`), scale: 'css' });
      await click(page, 'startWave');
      await page.waitForTimeout(9000);
      await page.screenshot({ path: join(output, `${name}-1280x800-wave.png`), scale: 'css' });
      if (look === '3d') {
        // A closer look at the figures: the device pixels around the first archers.
        const p = await page.evaluate(() => window.__tarpit!.cellToPage(5, 5));
        await page.screenshot({ path: join(output, '3d-1280x800-figures.png'), clip: { x: Math.max(0, p.x - 210), y: Math.max(0, p.y - 150), width: 420, height: 300 } });
      }
    });
    await withPage(browser, phone, async (page) => {
      await open(page, look);
      if (look === '3d') await build(page, CELLS.slice(0, 4));
      await page.screenshot({ path: join(output, `${name}-390x844-setup.png`), scale: 'css' });
    });
  }
}

async function capture(browser: Browser): Promise<void> {
  const scratch = await mkdtemp(join(tmpdir(), 'tarpit-m60-'));
  const clips: Record<string, { file: string; lead: number }> = {};
  for (const look of ['3d', 'painted'] as const) {
    const dir = join(scratch, look);
    const started = Date.now();
    let lead = 0;
    await withPage(browser, { ...wide, deviceScaleFactor: 1 }, async (page) => {
      await open(page, look);
      await build(page);
      await click(page, 'startWave');
      await page.mouse.move(8, 8);
      lead = (Date.now() - started) / 1000;
      await page.waitForTimeout(21_500);
    }, dir);
    const [file] = await readdir(dir);
    clips[look] = { file: join(dir, file), lead };
  }
  // The same 20 seconds of both: from Start Wave. The 3D look is on the left.
  // No labels are drawn on the video: this Mac's ffmpeg is built without drawtext.
  execFileSync(FFMPEG, ['-y', '-loglevel', 'error',
    '-ss', clips['3d'].lead.toFixed(2), '-t', '20', '-i', clips['3d'].file,
    '-ss', clips.painted.lead.toFixed(2), '-t', '20', '-i', clips.painted.file,
    '-filter_complex', '[0:v][1:v]hstack=inputs=2,fps=30[v]',
    '-map', '[v]', '-c:v', 'libx264', '-crf', '24', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
    join(output, '3d-beside-painted-20s-1280x800.mp4')]);
  execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-ss', clips['3d'].lead.toFixed(2), '-t', '20', '-i', clips['3d'].file,
    '-c:v', 'libx264', '-crf', '22', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(output, '3d-20s-1280x800.mp4')]);
  await rm(scratch, { recursive: true, force: true });
}

interface FrameReport {
  look: Look;
  viewport: string;
  renderer: string;
  goblins: number;
  longbows: number;
  frames: number;
  seconds: number;
  medianMs: number;
  p95Ms: number;
  maxMs: number;
  ticks: number;
  jsHeapMB: number;
  drawCalls?: number;
  triangles?: number;
}

/** 40 Goblins kept on the trail and 6 Longbows shooting, on the live loop, for 12 seconds. */
async function frames(browser: Browser, look: Look, profile: typeof wide): Promise<FrameReport> {
  return withPage(browser, profile, async (page) => {
    await open(page, look, '&perf=1');
    await build(page);
    const result = await page.evaluate(async ({ goblins, seconds }) => {
      const api = window.__tarpit!;
      const scene = api.game.scene.getScene('game') as unknown as {
        state: { enemies: unknown[]; lives: number; tick: number; towers: unknown[] };
        spawnHorde(n: number): boolean;
      };
      const times: number[] = [];
      scene.spawnHorde(goblins);
      await new Promise((resolve) => setTimeout(resolve, 1500));
      const tick0 = scene.state.tick;
      await new Promise<void>((resolve) => {
        let last = performance.now();
        const begin = last;
        const frame = (now: number) => {
          times.push(now - last);
          last = now;
          scene.state.lives = 20;
          const missing = goblins - scene.state.enemies.length;
          if (missing > 0) scene.spawnHorde(missing);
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
        maxMs: sorted[sorted.length - 1], ticks: scene.state.tick - tick0, longbows: scene.state.towers.length, goblins: scene.state.enemies.length,
        renderer: info && gl ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : 'unknown',
        jsHeapMB: ((performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0) / 1048576,
        drawCalls: view?.drawCalls, triangles: view?.triangles,
      };
    }, { goblins: 40, seconds: 12 });
    const round = (n: number) => Math.round(n * 100) / 100;
    return {
      look, viewport: `${profile.viewport.width} x ${profile.viewport.height} at ${profile.deviceScaleFactor}x`, renderer: result.renderer,
      goblins: result.goblins, longbows: result.longbows, frames: result.frames, seconds: 12,
      medianMs: round(result.medianMs), p95Ms: round(result.p95Ms), maxMs: round(result.maxMs), ticks: result.ticks,
      jsHeapMB: round(result.jsHeapMB), drawCalls: result.drawCalls, triangles: result.triangles,
    };
  });
}

async function distBytes(dir = 'dist'): Promise<{ total: number; look3d: { path: string; bytes: number }[] }> {
  const files: { path: string; bytes: number }[] = [];
  const walk = async (folder: string): Promise<void> => {
    for (const entry of await readdir(folder, { withFileTypes: true })) {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) await walk(path);
      else files.push({ path, bytes: (await stat(path)).size });
    }
  };
  await walk(dir);
  return { total: files.reduce((sum, file) => sum + file.bytes, 0), look3d: files.filter((file) => file.path.includes('look3d')) };
}

await run(async (browser) => {
  if (!only || only === 'stills') await stills(browser);
  if (!only || only === 'video') await capture(browser);
  if (!only || only === 'frames') {
    const reports: FrameReport[] = [];
    for (const look of ['3d', 'painted'] as const) reports.push(await frames(browser, look, wide));
    reports.push(await frames(browser, '3d', { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 }));
    for (const report of reports) assert.ok(report.ticks > 500, `${report.look} stalled: ${report.ticks} ticks in 12 s`);
    const bytes = await distBytes();
    await writeFile(join(output, 'measurements.json'), JSON.stringify({ measured: new Date().toISOString().slice(0, 10), frames: reports, dist: bytes }, null, 2) + '\n');
    console.table(reports);
  }
}, { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
