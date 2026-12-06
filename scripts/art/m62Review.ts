// Milestone 62 evidence: Riverbend and Switchback in the 3D look beside
// Painted at 1280 x 800, 390 x 844 and 844 x 390, and frame times at both
// quality settings on this Mac with 40 enemies and 18 towers. Run after
// `npm run build`:
//
//   PW_PORT=4174 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m62Review.ts
//
// Headless Chromium on this Mac's GPU (ANGLE on Metal). M62_ONLY=stills|frames
// limits the run; M62_OUT sends the files somewhere other than docs/review/m62.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readdir, rm, stat, writeFile } from 'node:fs/promises';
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
const output = process.env.M62_OUT ?? 'docs/review/m62';
const only = process.env.M62_ONLY;
const BOARDS = ['riverbend', 'switchback'] as const;
type Board = (typeof BOARDS)[number];
/** Six build cells beside each board's road (the boards' own `cells`, src/game/look3d/boards). */
const CELLS: Record<Board, { col: number; row: number }[]> = {
  riverbend: [{ col: 3, row: 10 }, { col: 10, row: 6 }, { col: 12, row: 4 }, { col: 17, row: 4 }, { col: 19, row: 7 }, { col: 24, row: 10 }],
  switchback: [{ col: 4, row: 4 }, { col: 12, row: 4 }, { col: 12, row: 7 }, { col: 15, row: 7 }, { col: 14, row: 10 }, { col: 22, row: 10 }],
};
/** A build cell the exit cottage stands in front of, from the landscape camera. */
const BEHIND_THE_COTTAGE: Record<Board, { col: number; row: number }> = { riverbend: { col: 29, row: 9 }, switchback: { col: 29, row: 9 } };
const TOWERS = 18;
const HORDE = 40;
const SIZES = [{ width: 1280, height: 800 }, { width: 390, height: 844 }, { width: 844, height: 390 }];
const GPU = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'];
type Look = '3d' | 'painted';

/** Open the scenario on a board in a look. `query` starts with & when given. */
async function open(page: Page, look: Look, board: Board, query = ''): Promise<void> {
  await page.goto(`${origin}/?look=${look}&board=${board}${query}`);
  if (look === 'painted') {
    await page.waitForFunction(() => window.__tarpit?.titleReady?.());
    // Painted has no URL for the scenario: start it with the fixture, through the title's own loader.
    await page.evaluate(({ level, board }) => {
      const title = window.__tarpit!.game.scene.getScene('title') as unknown as { startGame(data: unknown): void };
      title.startGame({ difficulty: 'normal', map: board, level: { ...level, map: board } });
    }, { level: SPIKE_LEVEL as unknown as Record<string, unknown>, board });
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

async function build(page: Page, cells: { col: number; row: number }[]): Promise<void> {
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

/** Free build cells nearest the road, spread along it: the towers of the frame-time load. Grants their cost. */
async function moreCells(page: Page, count: number): Promise<{ col: number; row: number }[]> {
  return page.evaluate((count) => {
    const scene = window.__tarpit!.game.scene.getScene('game') as unknown as {
      state: { gold: number; towers: { cell: { col: number; row: number } }[]; map: { path: { x: number; y: number }[]; water?: { x: number; y: number; width: number; height: number }[]; landmarks?: { x: number; y: number; width: number; height: number }[] } };
    };
    const { path, water = [], landmarks = [] } = scene.state.map;
    const toRoad = (x: number, y: number) => Math.min(...path.slice(1).map((b, i) => {
      const a = path[i], length = Math.hypot(b.x - a.x, b.y - a.y);
      const t = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / (length * length)));
      return Math.hypot(x - (a.x + (b.x - a.x) * t), y - (a.y + (b.y - a.y) * t));
    }));
    const free: { col: number; row: number }[] = [];
    for (let col = 1; col < 29; col++) {
      for (let row = 0; row < 15; row++) {
        const x = col * 32 + 16, y = row * 32 + 16, d = toRoad(x, y);
        const blocked = [...water, ...landmarks].some((r) => col * 32 < r.x + r.width && r.x < col * 32 + 32 && row * 32 < r.y + r.height && r.y < row * 32 + 32);
        if (d >= 36 && d < 60 && !blocked && !scene.state.towers.some((tower) => tower.cell.col === col && tower.cell.row === row)) free.push({ col, row });
      }
    }
    const step = free.length / count;
    const picked = Array.from({ length: count }, (_, i) => free[Math.floor(i * step)]);
    scene.state.gold += count * 40;
    return picked;
  }, count);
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

/** Each board in each look ten seconds into wave 1 with six Longbows, then the pair side by side (3D on the left). */
async function stills(browser: Browser): Promise<void> {
  const scratch = await mkdtemp(join(tmpdir(), 'tarpit-m62-'));
  for (const board of BOARDS) {
    for (const size of SIZES) {
      const name = `${size.width}x${size.height}`;
      for (const [look, query, file] of [['3d', '', '3d'], ['painted', '', 'painted'], ['3d', '&ui=new', '3d-new-interface']] as const) {
        await withPage(browser, size, 2, async (page) => {
          await open(page, look, board, query);
          await build(page, CELLS[board]);
          assert.equal(await page.evaluate(() => window.__tarpit!.game.scene.getScene('game') && (window.__tarpit!.game.scene.getScene('game') as unknown as { state: { towers: unknown[] } }).state.towers.length), 6, `${board} ${look} ${name}: six Longbows`);
          await click(page, 'startWave');
          await page.mouse.move(2, 2);
          await page.waitForTimeout(10_000);
          const path = file === '3d-new-interface' ? join(output, `${board}-${file}-${name}.png`) : join(scratch, `${board}-${file}-${name}.png`);
          await page.screenshot({ path, scale: 'css' });
        });
      }
      // The exit cottage stepping aside: a Longbow chosen and held over a cell behind it (landscape only; nothing hides a cell in portrait).
      if (size.width > size.height) {
        await withPage(browser, size, 2, async (page) => {
          await open(page, '3d', board);
          await click(page, 'bar:longbow');
          const p = await page.evaluate(({ col, row }) => window.__tarpit!.cellToPage(col, row), BEHIND_THE_COTTAGE[board]);
          await page.mouse.move(p.x, p.y);
          await page.waitForTimeout(1500);
          await page.screenshot({ path: join(output, `${board}-3d-cottage-steps-aside-${name}.png`), scale: 'css' });
        });
      }
      ffmpeg('-i', join(scratch, `${board}-3d-${name}.png`), '-i', join(scratch, `${board}-painted-${name}.png`), '-filter_complex', 'hstack=inputs=2', join(output, `${board}-3d-beside-painted-${name}.png`));
    }
  }
  await rm(scratch, { recursive: true, force: true });
}

interface FrameReport {
  board: Board;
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

/** 40 Goblins kept on the road and 18 Longbows shooting, on the live loop, for 12 seconds. */
async function frames(browser: Browser, board: Board, look: Look, quality: 'full' | 'light' | null, viewport: { width: number; height: number }, scale: number, vsync: boolean): Promise<FrameReport> {
  return withPage(browser, viewport, scale, async (page) => {
    await open(page, look, board, '&perf=1');
    if (look === '3d') {
      await page.evaluate((quality) => window.__tarpit!.look3dQuality!(quality!), quality);
      // The readout's own load: six Longbows on the board's cells and 40 Goblins kept on the road.
      await page.click('[data-look3d-load]');
      await build(page, await moreCells(page, TOWERS - 6));
    } else await build(page, await moreCells(page, TOWERS));
    const result = await page.evaluate(async ({ seconds, own, horde }) => {
      const api = window.__tarpit!;
      const scene = api.game.scene.getScene('game') as unknown as {
        state: { enemies: unknown[]; lives: number; tick: number; towers: unknown[] };
        spawnHorde(n: number): boolean;
      };
      if (!own) scene.spawnHorde(horde);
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
            const missing = horde - scene.state.enemies.length;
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
    }, { seconds: 12, own: look === '3d', horde: HORDE });
    if (look === '3d') assert.equal(result.quality, quality);
    assert.equal(result.towers, TOWERS, `${board} ${look}: ${TOWERS} towers`);
    const round = (n: number) => Math.round(n * 100) / 100;
    return {
      board, look: look === '3d' ? `3d ${quality}` : look, viewport: `${viewport.width} x ${viewport.height} at ${scale}x`, vsync, renderer: result.renderer,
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

await mkdir(output, { recursive: true });
const server = await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port, strictPort: true } });
try {
  if (!only || only === 'stills') {
    const browser = await chromium.launch({ args: GPU });
    try {
      await stills(browser);
    } finally {
      await browser.close();
    }
  }
  if (!only || only === 'frames') {
    const reports: FrameReport[] = [];
    // With the display's 60 Hz limit, as a player sees it; then without it, which shows what a frame costs.
    for (const vsync of [true, false]) {
      const runner = await chromium.launch({ args: vsync ? GPU : [...GPU, '--disable-frame-rate-limit', '--disable-gpu-vsync'] });
      try {
        for (const board of BOARDS) {
          for (const [viewport, scale] of [[SIZES[0], 2], [SIZES[1], 3]] as const) {
            reports.push(await frames(runner, board, '3d', 'full', viewport, scale, vsync));
            reports.push(await frames(runner, board, '3d', 'light', viewport, scale, vsync));
            reports.push(await frames(runner, board, 'painted', null, viewport, scale, vsync));
          }
        }
      } finally {
        await runner.close();
      }
    }
    for (const report of reports) assert.ok(report.ticks > 500, `${report.board} ${report.look} stalled: ${report.ticks} ticks in 12 s`);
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
