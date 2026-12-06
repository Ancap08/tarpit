// Milestone 61b evidence: the six towers in the 3D look beside Painted (the
// machines, their shots, upgrades, previews, specials, selling), and what a
// frame costs with all six in play. Run after `npm run build`:
//
//   PW_PORT=4173 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m61bReview.ts
//
// Headless Chromium on this Mac's GPU (ANGLE on Metal). M61B_ONLY=stills|close|strips|videos|frames limits the run.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Browser, type Page } from '@playwright/test';
import { preview } from 'vite';
import { CAST_LEVEL } from '../../src/game/look3d/castScenario.ts';
import { sizeLines } from '../size-budget.ts';
import { FFMPEG } from './m60Tools.ts';

const port = Number(process.env.PW_PORT);
assert.ok(Number.isInteger(port) && port > 0, 'Set PW_PORT to a dedicated preview port.');
const origin = `http://127.0.0.1:${port}`;
const output = 'docs/review/m61b';
const only = process.env.M61B_ONLY;
const CELLS = [{ col: 3, row: 5 }, { col: 6, row: 4 }, { col: 11, row: 5 }, { col: 14, row: 9 }, { col: 19, row: 10 }, { col: 22, row: 8 }];
// Along the trail in this order every tower gets to fire (the e2e specs use the same).
const CAST = ['tarpit', 'firepot', 'longbow', 'musketeer', 'cannon', 'mortar'] as const;
const SIZES = [{ width: 1280, height: 800, dpr: 2 }, { width: 390, height: 844, dpr: 3 }, { width: 844, height: 390, dpr: 3 }];
const GPU = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'];
type Look = '3d' | 'painted';
type Size = typeof SIZES[number];

const ffmpeg = (...args: string[]) => execFileSync(FFMPEG, ['-y', '-loglevel', 'error', ...args]);
// Whole-screen pairs and the firing strips are kept as JPEG: as PNG they come to 30 MB.
const beside = (left: string, right: string, out: string) => ffmpeg('-i', left, '-i', right, '-filter_complex', 'hstack=inputs=2', '-q:v', '3', out);

async function withPage<T>(browser: Browser, size: Size, work: (page: Page) => Promise<T>): Promise<T> {
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.dpr });
  try {
    return await work(await context.newPage());
  } finally {
    await context.close();
  }
}

/** Test mode on the six-tower scenario, one of each tower built. Every picture is of a known sim tick. */
async function staged(page: Page, look: Look): Promise<void> {
  if (look === '3d') {
    await page.goto(`${origin}/?test=1&look=3d&towers=all`);
    await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 60_000 });
  } else {
    await page.goto(`${origin}/?test=1&look=painted`);
    await page.waitForFunction(() => window.__tarpit?.titleReady?.());
    // Painted has no URL for the scenario: start it with the fixture, through the title's own loader (it fetches the painted sheets).
    await page.evaluate((level) => {
      const title = window.__tarpit!.game.scene.getScene('title') as unknown as { startGame(data: unknown): void };
      title.startGame({ difficulty: 'normal', map: 'meadow', level });
    }, CAST_LEVEL as unknown as Record<string, unknown>);
    await page.waitForFunction(() => window.__tarpit?.game.scene.isActive('game') && !!window.__tarpit.uiRects().startWave, undefined, { timeout: 60_000 });
  }
  await page.evaluate(({ cells, cast }) => {
    cells.forEach((cell, i) => {
      if (!window.__tarpit!.buildAt!(cell.col, cell.row, cast[i]).ok) throw new Error(`${cast[i]} was refused`);
    });
  }, { cells: CELLS, cast: CAST });
}

/** Start the next wave and play `ticks` of it without drawing, then draw. */
async function wave(page: Page, ticks: number): Promise<void> {
  await page.evaluate((ticks) => {
    const api = window.__tarpit!;
    api.startWave!();
    (api.game.scene.getScene('game') as unknown as { advance(n: number, redraw: boolean): void }).advance(ticks, false);
    api.step!(1);
  }, ticks);
}

/** Play on without drawing until the wave is over. */
async function finishWave(page: Page): Promise<void> {
  await page.evaluate(() => {
    const api = window.__tarpit!;
    const scene = api.game.scene.getScene('game') as unknown as { advance(n: number, redraw: boolean): void };
    for (let i = 0; i < 30_000 && api.state!().phase === 'wave'; i++) scene.advance(1, false);
  });
}

const step = (page: Page, ticks = 1) => page.evaluate((ticks) => window.__tarpit!.step!(ticks), ticks);

async function upgrade(page: Page, level: 2 | 3): Promise<void> {
  await page.evaluate(({ cells, level }) => {
    cells.forEach((cell, i) => {
      if (!window.__tarpit!.upgradeAt!(cell.col, cell.row, level === 3 ? (i % 2 ? 'B' : 'A') : undefined).ok) throw new Error('upgrade refused');
    });
  }, { cells: CELLS, level });
}

/** Use a special at a point of the board, in the sim's own units. */
async function special(page: Page, type: 'keg' | 'tarBarrel' | 'fireArrows', x: number, y: number): Promise<void> {
  await page.evaluate(({ type, x, y }) => {
    if (!window.__tarpit!.useSpecialAt!(type, x, y).ok) throw new Error(`${type} was refused`);
  }, { type, x, y });
}

async function shoot(page: Page, path: string, clip?: { x: number; y: number; width: number; height: number }): Promise<void> {
  await page.waitForTimeout(250);
  await page.screenshot(clip ? { path, clip } : { path, scale: 'css' });
}

/** A box of the page round one cell. */
async function around(page: Page, cell: { col: number; row: number }, half: number, lift = 0.25): Promise<{ x: number; y: number; width: number; height: number }> {
  const at = await page.evaluate(({ col, row }) => window.__tarpit!.cellToPage(col, row), cell);
  const size = page.viewportSize()!;
  const x = Math.max(0, Math.min(size.width - half * 2, Math.round(at.x - half)));
  const y = Math.max(0, Math.min(size.height - half * 2, Math.round(at.y - half - half * lift)));
  return { x, y, width: half * 2, height: half * 2 };
}

/** Both looks at the same sim ticks, 3D on the left: all six in wave 1, at level 2, at level 3 with both choices, and the three specials. */
async function stills(browser: Browser): Promise<void> {
  const scratch = await mkdtemp(join(tmpdir(), 'tarpit-m61b-'));
  for (const size of SIZES) {
    const name = `${size.width}x${size.height}`;
    const wide = size.width === 1280;
    for (const look of ['3d', 'painted'] as const) {
      await withPage(browser, size, async (page) => {
        const file = (shot: string) => join(scratch, `${shot}-${look}.png`);
        await staged(page, look);
        await wave(page, 760);
        await shoot(page, file('six-towers'));
        if (!wide) return;
        // The Keg on the first stretch, then its scorch.
        await special(page, 'keg', 80, 272);
        await step(page, 6);
        await shoot(page, file('special-keg'));
        await upgrade(page, 2);
        await step(page, 40);
        await shoot(page, file('level-2'));
        await finishWave(page);
        await wave(page, 500);
        await upgrade(page, 3);
        await step(page, 60);
        await shoot(page, file('level-3'));
        for (let i = 0; i < 2; i++) {
          await finishWave(page);
          await wave(page, 1);
        }
        // Wave 4 opens the Tar Barrel, wave 7 the Fire Arrows.
        await finishWave(page);
        await wave(page, 300);
        await special(page, 'tarBarrel', 200, 160);
        await step(page, 90);
        await shoot(page, file('special-tar-barrel'));
        for (let i = 0; i < 2; i++) {
          await finishWave(page);
          await wave(page, 1);
        }
        await finishWave(page);
        await wave(page, 300);
        await special(page, 'fireArrows', 200, 160);
        await step(page, 90);
        await shoot(page, file('special-fire-arrows'));
      });
    }
    const shots = wide ? ['six-towers', 'special-keg', 'level-2', 'level-3', 'special-tar-barrel', 'special-fire-arrows'] : ['six-towers'];
    for (const shot of shots) beside(join(scratch, `${shot}-3d.png`), join(scratch, `${shot}-painted.png`), join(output, `${shot}-${name}.jpg`));
  }
  await rm(scratch, { recursive: true, force: true });
}

/** Each tower close, at the device's own pixels: level 1, 2 and 3 in a row, 3D above Painted; the placement ghost with its rings; a sale. */
async function close(browser: Browser): Promise<void> {
  const scratch = await mkdtemp(join(tmpdir(), 'tarpit-m61b-close-'));
  const size = SIZES[0];
  for (const look of ['3d', 'painted'] as const) {
    await withPage(browser, size, async (page) => {
      await staged(page, look);
      await wave(page, 760);
      for (const level of [1, 2, 3] as const) {
        if (level !== 1) {
          await upgrade(page, level);
          await step(page, 40);
        }
        for (const [i, type] of CAST.entries()) await shoot(page, join(scratch, `${type}-${level}-${look}.png`), await around(page, CELLS[i], 70));
      }
    });
  }
  for (const type of CAST) {
    for (const look of ['3d', 'painted']) {
      ffmpeg('-i', join(scratch, `${type}-1-${look}.png`), '-i', join(scratch, `${type}-2-${look}.png`), '-i', join(scratch, `${type}-3-${look}.png`), '-filter_complex', 'hstack=inputs=3', join(scratch, `${type}-${look}.png`));
    }
    ffmpeg('-i', join(scratch, `${type}-3d.png`), '-i', join(scratch, `${type}-painted.png`), '-filter_complex', 'vstack=inputs=2', join(output, `close-${type}-levels.png`));
  }
  // The placement ghost of each tower over a free cell, with its range (and the Mortar's least range).
  for (const look of ['3d', 'painted'] as const) {
    await withPage(browser, size, async (page) => {
      await staged(page, look);
      for (const type of ['mortar', 'cannon'] as const) {
        const points = await page.evaluate((type) => {
          const api = window.__tarpit!, bar = api.uiRects()[`bar:${type}`];
          return { bar: api.canvasToPage(bar.x + bar.width / 2, bar.y + bar.height / 2), cell: api.cellToPage(10, 9), blocked: api.cellToPage(11, 5) };
        }, type);
        await page.mouse.click(points.bar.x, points.bar.y);
        await page.mouse.move(points.cell.x, points.cell.y);
        await step(page);
        await shoot(page, join(scratch, `ghost-${type}-${look}.png`));
        await page.keyboard.press('Escape');
      }
      // A tower selected: its ring and its range.
      const at = await page.evaluate(({ col, row }) => window.__tarpit!.cellToPage(col, row), CELLS[4]);
      await page.mouse.click(at.x, at.y);
      await step(page);
      await shoot(page, join(scratch, `selected-${look}.png`));
    });
  }
  for (const shot of ['ghost-mortar', 'ghost-cannon', 'selected']) beside(join(scratch, `${shot}-3d.png`), join(scratch, `${shot}-painted.png`), join(output, `${shot}-1280x800.jpg`));
  await rm(scratch, { recursive: true, force: true });
}

/** Each tower firing once, every second sim tick over 48 ticks, and a sale tick by tick: 3D only, close. */
async function strips(browser: Browser): Promise<void> {
  const scratch = await mkdtemp(join(tmpdir(), 'tarpit-m61b-strip-'));
  const LEAD = 40, AFTER = 8, FROM = 420;
  // The sim is deterministic: play wave 1 once to learn the ticks each tower fires on.
  const fired = await withPage(browser, SIZES[0], async (page) => {
    await staged(page, '3d');
    return page.evaluate(() => {
      const api = window.__tarpit!;
      const scene = api.game.scene.getScene('game') as unknown as { advance(n: number, redraw: boolean): void };
      const fired: Record<string, number[]> = {};
      api.startWave!();
      for (let tick = 1; tick < 30_000 && api.state!().phase === 'wave'; tick++) {
        scene.advance(1, false);
        for (const shot of api.state!().shots) (fired[shot.tower] ??= []).push(tick);
      }
      return fired;
    });
  });
  // One window for each tower, in the order they come.
  const windows: { type: typeof CAST[number]; shot: number }[] = [];
  const free = FROM;
  for (const type of [...CAST].sort((a, b) => (fired[a]?.length ?? 0) - (fired[b]?.length ?? 0))) {
    const taken = (tick: number) => windows.some((window) => Math.abs(window.shot - tick) < LEAD + AFTER + 1);
    const shot = (fired[type] ?? []).find((tick) => tick - LEAD > free && !taken(tick));
    assert.ok(shot !== undefined, `${type} has no shot to show: fired on ${fired[type]}`);
    windows.push({ type, shot });
  }
  windows.sort((a, b) => a.shot - b.shot);
  await withPage(browser, SIZES[0], async (page) => {
    await staged(page, '3d');
    await wave(page, 1);
    let now = 2;
    const clips = await Promise.all(CELLS.map((cell) => around(page, cell, 80, 0.45)));
    for (const { type, shot } of windows) {
      await page.evaluate((ticks) => (window.__tarpit!.game.scene.getScene('game') as unknown as { advance(n: number, redraw: boolean): void }).advance(ticks, false), shot - LEAD - now);
      now = shot - LEAD;
      for (let i = 0; i < LEAD + AFTER; i++) {
        await step(page);
        now++;
        await page.waitForTimeout(40);
        await page.screenshot({ path: join(scratch, `${type}-${String(i).padStart(4, '0')}.png`), clip: clips[CAST.indexOf(type)] });
      }
      // Twenty-four pictures two ticks apart, in three rows: the shot lands on the sim's tick, the twentieth picture.
      ffmpeg('-i', join(scratch, `${type}-%04d.png`), '-vf', "select='not(mod(n\\,2))',scale=300:-1,tile=8x3", '-frames:v', '1', '-q:v', '3', join(output, `firing-${type}.jpg`));
    }
    // A sale: the Cannon shrinking away.
    await page.evaluate((cell) => window.__tarpit!.sellAt!(cell.col, cell.row), CELLS[4]);
    for (let tick = 0; tick < 16; tick++) {
      await step(page);
      await page.waitForTimeout(40);
      await page.screenshot({ path: join(scratch, `sell-${String(tick).padStart(4, '0')}.png`), clip: clips[4] });
    }
    ffmpeg('-i', join(scratch, 'sell-%04d.png'), '-vf', "select='not(mod(n\\,2))',scale=200:-1,tile=8x1", '-frames:v', '1', join(output, 'selling-cannon.png'));
  });
  await rm(scratch, { recursive: true, force: true });
}

/** The whole board with all six shooting, one picture for every sim tick: 60 a second is game speed, 15 a second quarter speed. */
async function videos(browser: Browser): Promise<void> {
  const encode = ['-c:v', 'libx264', '-crf', '22', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];
  for (const size of SIZES.slice(0, 2)) {
    const scratch = await mkdtemp(join(tmpdir(), 'tarpit-m61b-video-'));
    await withPage(browser, { ...size, dpr: 2 }, async (page) => {
      await staged(page, '3d');
      await wave(page, 640);
      for (let i = 0; i < 300; i++) {
        await step(page);
        await page.screenshot({ path: join(scratch, `f${String(i).padStart(4, '0')}.png`), scale: 'css' });
      }
    });
    const name = `${size.width}x${size.height}`;
    ffmpeg('-framerate', '60', '-i', join(scratch, 'f%04d.png'), ...encode, '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', join(output, `six-towers-${name}-real-time.mp4`));
    ffmpeg('-framerate', '15', '-i', join(scratch, 'f%04d.png'), ...encode, '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', join(output, `six-towers-${name}-quarter-speed.mp4`));
    await rm(scratch, { recursive: true, force: true });
  }
}

interface FrameReport {
  viewport: string;
  quality: string;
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

/** All six towers shooting into wave 1's hundred Goblins, on the live loop, display lock off, 12 seconds. */
async function frames(browser: Browser, size: Size, quality: 'full' | 'light'): Promise<FrameReport> {
  return withPage(browser, size, async (page) => {
    await page.goto(`${origin}/?look=3d&towers=all&perf=1`);
    await page.waitForFunction(() => window.__tarpit?.game.scene.isActive('game') && !!window.__tarpit.uiRects().startWave, undefined, { timeout: 60_000 });
    await page.evaluate((quality) => {
      window.__tarpit!.setMuted(true);
      window.__tarpit!.look3dQuality!(quality);
    }, quality);
    const centre = (key: string) => page.evaluate((key) => {
      const api = window.__tarpit!, r = api.uiRects()[key];
      return api.canvasToPage(r.x + r.width / 2, r.y + r.height / 2);
    }, key);
    for (const [i, type] of CAST.entries()) {
      const bar = await centre(`bar:${type}`);
      const cell = await page.evaluate(({ col, row }) => window.__tarpit!.cellToPage(col, row), CELLS[i]);
      await page.mouse.click(bar.x, bar.y);
      await page.mouse.click(cell.x, cell.y);
      if (size.dpr === 3) await page.mouse.click(cell.x, cell.y);
      await page.keyboard.press('Escape');
    }
    const start = await centre('startWave');
    await page.mouse.click(start.x, start.y);
    await page.mouse.move(2, 2);
    const result = await page.evaluate(async (seconds) => {
      const api = window.__tarpit!;
      const scene = api.game.scene.getScene('game') as unknown as { state: { enemies: unknown[]; tick: number; towers: unknown[] } };
      // Until the trail is full of Goblins and every tower is shooting.
      await new Promise((resolve) => setTimeout(resolve, 11_000));
      const times: number[] = [];
      const tick0 = scene.state.tick, enemies = scene.state.enemies.length;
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
        ticks: scene.state.tick - tick0, towers: scene.state.towers.length, enemies,
        drawCalls: view.drawCalls, triangles: view.triangles, drawn: `${view.size.width} x ${view.size.height}`, quality: view.quality,
      };
    }, 12);
    assert.equal(result.quality, quality);
    assert.equal(result.towers, CAST.length);
    const round = (n: number) => Math.round(n * 100) / 100;
    return {
      viewport: `${size.width} x ${size.height} at ${size.dpr}x`, quality, enemies: result.enemies, towers: result.towers, frames: result.frames,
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

// Another run's preview on this port (a test run of this checkout) serves the same dist/: use it.
const running = await fetch(origin).then((reply) => reply.ok, () => false);
const server = running ? null : await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port, strictPort: true } });
try {
  const browser = await chromium.launch({ args: GPU });
  try {
    if (!only || only === 'stills') await stills(browser);
    if (!only || only === 'close') await close(browser);
    if (!only || only === 'strips') await strips(browser);
    if (!only || only === 'videos') await videos(browser);
  } finally {
    await browser.close();
  }
  if (!only || only === 'frames') {
    const reports: FrameReport[] = [];
    const runner = await chromium.launch({ args: [...GPU, '--disable-frame-rate-limit', '--disable-gpu-vsync'] });
    try {
      for (const size of SIZES.slice(0, 2)) {
        for (const quality of ['full', 'light'] as const) reports.push(await frames(runner, size, quality));
      }
    } finally {
      await runner.close();
    }
    for (const report of reports) assert.ok(report.ticks > 500, `${report.viewport} stalled: ${report.ticks} ticks in 12 s`);
    const files = await distFiles();
    const lines = sizeLines(files);
    await writeFile(join(output, 'measurements.json'), JSON.stringify({
      measured: new Date().toISOString().slice(0, 10), frames: reports,
      bytes: { look3d: lines.look3d.bytes, look3dBudget: lines.look3d.budget, look3dFiles: files.filter((file) => file.path.startsWith('assets/look3d/')) },
    }, null, 2) + '\n');
    console.table(reports);
  }
} finally {
  await server?.close();
}
