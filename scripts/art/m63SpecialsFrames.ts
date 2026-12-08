// Milestone 63, the Specials: what they cost a frame. 40 Goblins kept on the
// road and six Longbows shooting (the ?perf=1 load), a phone on its side at
// 3x, on this Mac's GPU without the display's 60 Hz limit. Measured for five
// seconds without a special, then for five with all five at once among the
// enemies (a Keg every 1.5 s; the Fire Arrows, the Tar Barrel, the Guards and
// the Barricade together).
// Run after `npm run build`:
//
//   PW_PORT=4173 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m63SpecialsFrames.ts
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { preview } from 'vite';

const port = Number(process.env.PW_PORT);
assert.ok(Number.isInteger(port) && port > 0, 'Set PW_PORT to a dedicated preview port.');
const origin = `http://127.0.0.1:${port}`;
const output = process.env.PW_OUT ?? 'docs/review/m63-specials';
const ARGS = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-frame-rate-limit', '--disable-gpu-vsync'];
const ROWS = [
  { name: 'full, bloom and grade', query: '', quality: 'full' },
  { name: 'full, no grade', query: '&grade=0', quality: 'full' },
  { name: 'light', query: '', quality: 'light' },
  { name: 'full, bloom and grade, night', query: '&sky=night', quality: 'full' },
] as const;

await mkdir(output, { recursive: true });
const server = await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port, strictPort: true }, build: { outDir: process.env.PW_DIST ?? 'dist' } });
const browser = await chromium.launch({ args: ARGS });
const rows: Record<string, unknown>[] = [];
try {
  for (const row of ROWS) {
    const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3 });
    const page = await context.newPage();
    await page.goto(`${origin}/?look=3d&towers=all&perf=1${row.query}`);
    await page.waitForFunction(() => window.__tarpit?.game.scene.isActive('game') && !!window.__tarpit.uiRects().startWave, undefined, { timeout: 120_000 });
    await page.evaluate(() => window.__tarpit!.setMuted(true));
    await page.evaluate((quality) => window.__tarpit!.look3dQuality!(quality), row.quality);
    await page.evaluate(() => document.querySelector<HTMLButtonElement>('[data-look3d-load]')!.click());
    await page.mouse.move(2, 2);
    await page.waitForTimeout(6000);
    const result = await page.evaluate(async () => {
      const api = window.__tarpit!;
      type Scene = {
        state: { specialCharges: number; specialRechargeTicks: number; lastSpecialTick?: number; wave: number; enemies: { distance: number }[]; map: { path: { x: number; y: number }[] }; zones: unknown[] };
        useSpecialAt(type: string, x: number, y: number): { ok: boolean };
      };
      const scene = api.game.scene.getScene('game') as unknown as Scene;
      const sample = (ms: number, each?: (elapsed: number) => void) => new Promise<{ median: number; p95: number; worst: number; frames: number; worstAt: number; first: number }>((resolve) => {
        const times: number[] = [], ends: number[] = [];
        let last = performance.now();
        const begin = last;
        const frame = (now: number) => {
          times.push(now - last);
          ends.push(now - begin);
          last = now;
          each?.(now - begin);
          if (now - begin < ms) requestAnimationFrame(frame);
          else {
            times.shift();
            ends.shift();
            // The slowest frame and when it ended, and the slowest of the first 0.3 s (a first use shows there).
            const worstAt = ends[times.indexOf(Math.max(...times))], first = Math.max(...times.filter((_, i) => ends[i] <= 300));
            const sorted = [...times].sort((a, b) => a - b);
            resolve({ median: sorted[Math.floor(sorted.length / 2)], p95: sorted[Math.floor(sorted.length * 0.95)], worst: sorted[sorted.length - 1], frames: sorted.length, worstAt, first });
          }
        };
        requestAnimationFrame(frame);
      });
      const before = await sample(5000);
      // The point of the road the middle enemy stands on.
      const path = scene.state.map.path;
      const far = [...scene.state.enemies].map((enemy) => enemy.distance).sort((a, b) => a - b)[Math.floor(scene.state.enemies.length / 2)];
      const pointAt = (distance: number) => {
        let left = distance;
        for (let i = 1; i < path.length; i++) {
          const length = Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
          if (left <= length) return { x: path[i - 1].x + ((path[i].x - path[i - 1].x) * left) / length, y: path[i - 1].y + ((path[i].y - path[i - 1].y) * left) / length };
          left -= length;
        }
        return path[path.length - 1];
      };
      const at = pointAt(far);
      const cast = (type: string) => {
        // The measuring rig's own charge, and three on one tick: in play a wave gives one, and a tick takes one.
        scene.state.specialCharges = 1;
        scene.state.lastSpecialTick = -1;
        scene.state.specialRechargeTicks = 0;
        return scene.useSpecialAt(type, at.x, at.y).ok;
      };
      // The Guards and the Barricade need a clear stretch of road: the nearest one to the crowd's middle, ahead of it or behind.
      const castNear = (type: string) => {
        for (const step of [0, 30, -30, 60, -60, 90, -90, 120, -120, 160, -160]) {
          const point = pointAt(far + step);
          scene.state.specialCharges = 1;
          scene.state.lastSpecialTick = -1;
          scene.state.specialRechargeTicks = 0;
          if (scene.useSpecialAt(type, point.x, point.y).ok) return true;
        }
        return false;
      };
      const used = { fireArrows: cast('fireArrows'), tarBarrel: cast('tarBarrel'), keg: cast('keg'), guards: castNear('guards'), barricade: castNear('barricade') };
      let kegs = 1, most = { puffs: 0, arrows: 0, flames: 0, debris: 0, wading: 0 };
      const during = await sample(5000, (elapsed) => {
        if (elapsed > kegs * 1500 && cast('keg')) kegs++;
        const seen = api.look3dCast!()!;
        most = {
          puffs: Math.max(most.puffs, seen.fx.puffs), arrows: Math.max(most.arrows, seen.specials.arrows), flames: Math.max(most.flames, seen.specials.flames),
          debris: Math.max(most.debris, seen.specials.debris), wading: Math.max(most.wading, seen.specials.wading),
        };
      });
      const view = api.look3d!()!;
      return { before, during, used, kegs, most, enemies: scene.state.enemies.length, zones: scene.state.zones.length, quality: view.quality, graded: view.graded, drawCalls: view.drawCalls, triangles: view.triangles, drawn: `${view.size.width} x ${view.size.height}` };
    });
    assert.equal(result.quality, row.quality);
    assert.deepEqual(result.used, { fireArrows: true, tarBarrel: true, keg: true, guards: true, barricade: true });
    const round = (n: number) => Math.round(n * 100) / 100;
    rows.push({
      setting: row.name, graded: result.graded, enemies: result.enemies, drawn: result.drawn,
      'median before': round(result.before.median), 'p95 before': round(result.before.p95),
      'median with specials': round(result.during.median), 'p95 with specials': round(result.during.p95), 'worst frame': round(result.during.worst), 'worst frame at ms': Math.round(result.during.worstAt), 'worst of first 0.3 s': round(result.during.first),
      frames: result.during.frames, kegs: result.kegs, ...result.most, drawCalls: result.drawCalls, triangles: result.triangles,
    });
    await context.close();
  }
  await writeFile(join(output, 'frames.json'), JSON.stringify({ measured: new Date().toISOString().slice(0, 10), viewport: '844 x 390 at 3x', renderer: 'Mac GPU (Metal), no 60 Hz limit', rows }, null, 2) + '\n');
  console.table(rows);
} finally {
  await browser.close();
  await server.close();
}
