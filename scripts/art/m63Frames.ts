// Milestone 63, the world half: what each step costs a frame. 40 Goblins
// kept on the road and 18 Longbows shooting (the ?perf=1 load), at phone
// sizes, with the world as it was before the milestone, as it stands, and
// with bloom and the grade; on this Mac's GPU without the display's 60 Hz
// limit (what a frame costs) and on Chromium's software renderer (the one
// the browser tests run on; slow, and only good for comparing rows). Run
// after `npm run build`:
//
//   PW_PORT=4174 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m63Frames.ts
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, type Browser } from '@playwright/test';
import { preview } from 'vite';

const port = Number(process.env.PW_PORT);
assert.ok(Number.isInteger(port) && port > 0, 'Set PW_PORT to a dedicated preview port.');
const origin = `http://127.0.0.1:${port}`;
const output = process.env.M63_OUT ?? 'docs/review/m63-world';
const TOWERS = 18;
const COMMON = ['--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-frame-rate-limit', '--disable-gpu-vsync'];
const RENDERERS = [
  { name: 'Mac GPU (Metal), no 60 Hz limit', args: ['--use-angle=metal', '--enable-gpu', ...COMMON], seconds: 10, sizes: [{ width: 844, height: 390 }, { width: 390, height: 844 }] },
  { name: 'software (SwiftShader)', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', ...COMMON], seconds: 8, sizes: [{ width: 844, height: 390 }] },
];
// M63_FRAMES=bleed measures the full-bleed study instead: the picture as it stands and run out to the page's edges, on the GPU, a phone on its side.
const bleed = process.env.M63_FRAMES === 'bleed';
const WORLDS: readonly { name: string; query: string; quality: 'full' | 'light' }[] = bleed ? [
  { name: 'as it stands', query: '', quality: 'full' },
  { name: 'full-bleed', query: '&bleed=1', quality: 'full' },
  { name: 'whole page', query: '&bleed=2', quality: 'full' },
  { name: 'as it stands', query: '', quality: 'light' },
  { name: 'full-bleed', query: '&bleed=1', quality: 'light' },
] : [
  { name: 'before milestone 63', query: '&was=lighting,ground,motion&grade=0', quality: 'full' },
  { name: 'world', query: '&grade=0', quality: 'full' },
  { name: 'world, bloom and grade', query: '', quality: 'full' },
  { name: 'before milestone 63', query: '&was=lighting,ground,motion', quality: 'light' },
  { name: 'world', query: '', quality: 'light' },
];
const BOARDS = ['meadow', 'riverbend', 'switchback'];

interface Row { renderer: string; board: string; viewport: string; world: string; quality: string; graded: boolean; medianMs: number; p95Ms: number; frames: number; drawCalls: number; triangles: number; drawn: string }

async function measure(browser: Browser, board: string, viewport: { width: number; height: number }, world: (typeof WORLDS)[number], seconds: number): Promise<Omit<Row, 'renderer'>> {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 3 });
  try {
    const page = await context.newPage();
    await page.goto(`${origin}/?look=3d&board=${board}&perf=1${world.query}`);
    await page.waitForFunction(() => window.__tarpit?.game.scene.isActive('game') && !!window.__tarpit.uiRects().startWave, undefined, { timeout: 120_000 });
    await page.evaluate(() => window.__tarpit!.setMuted(true));
    await page.evaluate((quality) => window.__tarpit!.look3dQuality!(quality), world.quality);
    // The readout's own load: six Longbows on the board's cells and 40 Goblins kept on the road. Twelve more Longbows beside the road.
    // Pressed in the page: at phone sizes the readout's button can sit under the game's own canvas for Playwright's pointer.
    await page.evaluate(() => document.querySelector<HTMLButtonElement>('[data-look3d-load]')!.click());
    await page.evaluate((count) => {
      const scene = window.__tarpit!.game.scene.getScene('game') as unknown as {
        state: { gold: number; towers: { cell: { col: number; row: number } }[]; map: { path: { x: number; y: number }[] } };
      };
      scene.state.gold += count * 40;
    }, TOWERS);
    const cells = await page.evaluate((count) => {
      const api = window.__tarpit!;
      const scene = api.game.scene.getScene('game') as unknown as {
        state: { towers: { cell: { col: number; row: number } }[]; map: { path: { x: number; y: number }[]; water?: { x: number; y: number; width: number; height: number }[]; landmarks?: { x: number; y: number; width: number; height: number }[] } };
      };
      const { path, water = [], landmarks = [] } = scene.state.map;
      const toRoad = (x: number, y: number) => Math.min(...path.slice(1).map((b, i) => {
        const a = path[i], length = Math.hypot(b.x - a.x, b.y - a.y);
        const t = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / (length * length)));
        return Math.hypot(x - (a.x + (b.x - a.x) * t), y - (a.y + (b.y - a.y) * t));
      }));
      const free: { x: number; y: number }[] = [];
      for (let col = 1; col < 29; col++) {
        for (let row = 0; row < 15; row++) {
          const x = col * 32 + 16, y = row * 32 + 16, d = toRoad(x, y);
          const blocked = [...water, ...landmarks].some((r) => col * 32 < r.x + r.width && r.x < col * 32 + 32 && row * 32 < r.y + r.height && r.y < row * 32 + 32);
          if (d >= 36 && d < 60 && !blocked && !scene.state.towers.some((tower) => tower.cell.col === col && tower.cell.row === row)) free.push(api.cellToPage(col, row));
        }
      }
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
      const scene = api.game.scene.getScene('game') as unknown as { state: { towers: unknown[] } };
      await new Promise((resolve) => setTimeout(resolve, 2500));
      const times: number[] = [];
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
      const sorted = [...times].sort((a, b) => a - b), view = api.look3d!()!;
      return {
        frames: times.length, medianMs: sorted[Math.floor(sorted.length / 2)], p95Ms: sorted[Math.floor(sorted.length * 0.95)], towers: scene.state.towers.length,
        drawCalls: view.drawCalls, triangles: view.triangles, drawn: `${view.size.width} x ${view.size.height}`, quality: view.quality, graded: view.graded,
      };
    }, seconds);
    assert.equal(result.quality, world.quality);
    assert.equal(result.towers, TOWERS, `${board}: ${TOWERS} towers`);
    const round = (n: number) => Math.round(n * 100) / 100;
    return {
      board, viewport: `${viewport.width} x ${viewport.height} at 3x`, world: world.name, quality: world.quality, graded: result.graded,
      medianMs: round(result.medianMs), p95Ms: round(result.p95Ms), frames: result.frames, drawCalls: result.drawCalls, triangles: result.triangles, drawn: result.drawn,
    };
  } finally {
    await context.close();
  }
}

await mkdir(output, { recursive: true });
const server = await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port, strictPort: true } });
const rows: Row[] = [];
try {
  for (const renderer of bleed ? [{ ...RENDERERS[0], sizes: [{ width: 844, height: 390 }] }] : RENDERERS) {
    const browser = await chromium.launch({ args: renderer.args });
    try {
      for (const board of BOARDS) {
        for (const size of renderer.sizes) {
          for (const world of WORLDS) rows.push({ renderer: renderer.name, ...(await measure(browser, board, size, world, renderer.seconds)) });
        }
      }
    } finally {
      await browser.close();
    }
  }
  await writeFile(join(output, bleed ? 'frames-bleed.json' : 'frames.json'), JSON.stringify({ measured: new Date().toISOString().slice(0, 10), enemies: 40, towers: TOWERS, rows }, null, 2) + '\n');
  console.table(rows);
} finally {
  await server.close();
}
