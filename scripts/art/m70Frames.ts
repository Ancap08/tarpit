// Milestone 70: what a frame of the Mountain Pass costs in the 3D look,
// against Meadow under the same load. 40 Goblins kept on the road and 18
// Longbows (the ?perf=1 load and twelve more beside the road), a phone on its
// side (844 x 390 at 3x), on the full and light settings, on this Mac's GPU
// without the display's 60 Hz limit (the GPU flags m63Frames.ts uses). An
// iPhone is not measured here. Run after `npm run build`:
//
//   PW_PORT=4174 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m70Frames.ts
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, type Browser } from '@playwright/test';
import { preview } from 'vite';

const port = Number(process.env.PW_PORT);
assert.ok(Number.isInteger(port) && port > 0, 'Set PW_PORT to a dedicated preview port.');
const origin = `http://127.0.0.1:${port}`;
const output = process.env.M70_OUT ?? 'docs/review/m70';
const TOWERS = 18;
const SECONDS = 10;
/** Each board and setting is measured this many times, in turn, and the runs' medians reported. */
const RUNS = Number(process.env.M70_RUNS ?? 3);
const VIEWPORT = { width: 844, height: 390 };
const ARGS = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling',
  '--disable-backgrounding-occluded-windows', '--disable-frame-rate-limit', '--disable-gpu-vsync'];
const BOARDS = ['meadow', 'pass'];
const QUALITIES = ['full', 'light'] as const;
/** M70_QUALITY=light measures one setting only. */
const MEASURED = QUALITIES.filter((q) => !process.env.M70_QUALITY || q === process.env.M70_QUALITY);

interface Run { board: string; quality: string; medianMs: number; p95Ms: number; frames: number; enemies: number; towers: number; drawCalls: number; triangles: number; drawn: string }

async function measure(browser: Browser, board: string, quality: (typeof QUALITIES)[number]): Promise<Run> {
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 3 });
  try {
    const page = await context.newPage();
    await page.goto(`${origin}/?look=3d&board=${board}&perf=1`);
    await page.waitForFunction(() => window.__tarpit?.game.scene.isActive('game') && !!window.__tarpit.uiRects().startWave, undefined, { timeout: 120_000 });
    await page.evaluate(() => window.__tarpit!.setMuted(true));
    await page.evaluate((q) => window.__tarpit!.look3dQuality!(q), quality);
    // The readout's own load: six Longbows on the board's cells and 40 Goblins kept on the road.
    await page.evaluate(() => document.querySelector<HTMLButtonElement>('[data-look3d-load]')!.click());
    // Twelve more Longbows on build cells beside the road (the map's own build sites where it lists them, so none lands on the Pass's crags), paid for.
    const cells = await page.evaluate((count) => {
      const api = window.__tarpit!;
      type R = { x: number; y: number; width: number; height: number };
      const scene = api.game.scene.getScene('game') as unknown as {
        state: { gold: number; towers: { cell: { col: number; row: number } }[]; map: { path: { x: number; y: number }[]; buildSites?: { col: number; row: number }[]; water?: R[]; landmarks?: R[] } };
      };
      scene.state.gold += count * 40;
      const { path, water = [], landmarks = [] } = scene.state.map;
      // A map without build sites listed (Meadow) builds anywhere off the road.
      const buildSites = scene.state.map.buildSites ?? Array.from({ length: 30 * 15 }, (_, i) => ({ col: i % 30, row: Math.floor(i / 30) }));
      const toRoad = (x: number, y: number) => Math.min(...path.slice(1).map((b, i) => {
        const a = path[i], length = Math.hypot(b.x - a.x, b.y - a.y);
        const t = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / (length * length)));
        return Math.hypot(x - (a.x + (b.x - a.x) * t), y - (a.y + (b.y - a.y) * t));
      }));
      const free = buildSites.filter(({ col, row }) => {
        const d = toRoad(col * 32 + 16, row * 32 + 16);
        const blocked = [...water, ...landmarks].some((r) => col * 32 < r.x + r.width && r.x < col * 32 + 32 && row * 32 < r.y + r.height && r.y < row * 32 + 32);
        return col > 0 && col < 29 && d >= 36 && d < 60 && !blocked && !scene.state.towers.some((tower) => tower.cell.col === col && tower.cell.row === row);
      }).map(({ col, row }) => api.cellToPage(col, row));
      const step = free.length / count;
      const bar = api.uiRects()['bar:longbow'];
      return { bar: api.canvasToPage(bar.x + bar.width / 2, bar.y + bar.height / 2), cells: Array.from({ length: count }, (_, i) => free[Math.floor(i * step)]) };
    }, TOWERS - 6);
    await page.mouse.click(cells.bar.x, cells.bar.y);
    for (const cell of cells.cells) {
      await page.mouse.click(cell.x, cell.y);
      await page.waitForTimeout(60);
    }
    await page.keyboard.press('Escape');
    await page.mouse.move(2, 2);
    const result = await page.evaluate(async (seconds) => {
      const api = window.__tarpit!;
      // Outside test mode there is no state() hook: the scene's own state.
      const scene = api.game.scene.getScene('game') as unknown as { state: { enemies: unknown[]; towers: unknown[] } };
      await new Promise((resolve) => setTimeout(resolve, 2500));
      const times: number[] = [];
      let enemies = 0;
      await new Promise<void>((resolve) => {
        let last = performance.now();
        const begin = last;
        const frame = (now: number) => {
          times.push(now - last);
          last = now;
          enemies = Math.max(enemies, scene.state.enemies.length);
          if (now - begin < seconds * 1000) requestAnimationFrame(frame);
          else resolve();
        };
        requestAnimationFrame(frame);
      });
      times.shift();
      const sorted = [...times].sort((a, b) => a - b), view = api.look3d!()!;
      return {
        frames: times.length, medianMs: sorted[Math.floor(sorted.length / 2)], p95Ms: sorted[Math.floor(sorted.length * 0.95)], towers: scene.state.towers.length, enemies,
        drawCalls: view.drawCalls, triangles: view.triangles, drawn: `${view.size.width} x ${view.size.height}`, quality: view.quality,
      };
    }, SECONDS);
    assert.equal(result.quality, quality);
    assert.equal(result.towers, TOWERS, `${board}: ${TOWERS} towers`);
    const round = (n: number) => Math.round(n * 100) / 100;
    return { board, quality, medianMs: round(result.medianMs), p95Ms: round(result.p95Ms), frames: result.frames, enemies: result.enemies, towers: result.towers, drawCalls: result.drawCalls, triangles: result.triangles, drawn: result.drawn };
  } finally {
    await context.close();
  }
}

await mkdir(output, { recursive: true });
const server = await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port, strictPort: true } });
const runs: Run[] = [];
try {
  const browser = await chromium.launch({ args: ARGS });
  try {
    // Interleaved, so a slow patch of the machine falls on both boards.
    for (let run = 0; run < RUNS; run++) for (const quality of MEASURED) for (const board of BOARDS) {
      runs.push(await measure(browser, board, quality));
      console.log(JSON.stringify(runs[runs.length - 1]));
    }
  } finally {
    await browser.close();
  }
  await writeFile(join(output, 'frames.json'), JSON.stringify({ measured: new Date().toISOString().slice(0, 10), viewport: '844 x 390 at 3x', enemies: 40, towers: TOWERS, seconds: SECONDS, runs }, null, 2) + '\n');
  console.table(runs);
} finally {
  await server.close();
}
