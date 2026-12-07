// Milestone 63, the cast: what the whole cast costs a frame. The every-enemy
// scenario on the Meadow, a phone on its side at 3x: all six towers (the
// gunners and the Musketeer's crew among them), upgraded; the fourth wave,
// which brings every small kind, Trolls and King Grumblemaw; the four Guards
// on the road. Measured for five seconds on this Mac's GPU without the
// display's 60 Hz limit, on the full and the light setting. The rig has the
// wave's groups come on close together, so every kind is on the road at once. Run after
// `npm run build`:
//
//   PW_PORT=4173 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m63CastFrames.ts
//
// PW_DIST names a build other than `dist`, PW_OUT a folder other than the
// review folder. Writes cast-frames.json there.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { preview } from 'vite';

const port = Number(process.env.PW_PORT);
assert.ok(Number.isInteger(port) && port > 0, 'Set PW_PORT to a dedicated preview port.');
const origin = `http://127.0.0.1:${port}`;
const output = process.env.PW_OUT ?? 'docs/review/m63-specials';
const ARGS = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-gpu-vsync', '--disable-frame-rate-limit'];
const ROWS = [
  { name: 'full, bloom and grade', quality: 'full' },
  { name: 'light', quality: 'light' },
] as const;
/** The Meadow's build cells (e2e/look3d.ts SPIKE_CELLS) and a tower for each. */
const CELLS = [{ col: 3, row: 5 }, { col: 6, row: 4 }, { col: 11, row: 5 }, { col: 14, row: 9 }, { col: 19, row: 10 }, { col: 22, row: 8 }];
const TOWERS = ['tarpit', 'firepot', 'longbow', 'musketeer', 'cannon', 'mortar'];

await mkdir(output, { recursive: true });
const server = await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port, strictPort: true }, build: { outDir: process.env.PW_DIST ?? 'dist' } });
const browser = await chromium.launch({ args: ARGS });
const rows: Record<string, unknown>[] = [];
try {
  for (const row of ROWS) {
    const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3 });
    const page = await context.newPage();
    await page.goto(`${origin}/?look=3d&enemies=all&board=meadow`);
    await page.waitForFunction(() => window.__tarpit?.game.scene.isActive('game') && (window.__tarpit.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 120_000 });
    await page.evaluate(() => window.__tarpit!.setMuted(true));
    await page.evaluate((quality) => window.__tarpit!.look3dQuality!(quality), row.quality);
    await page.mouse.move(2, 2);
    const result = await page.evaluate(async ({ cells, towers }) => {
      const api = window.__tarpit!;
      type Scene = {
        state: { level: { waves: { groups: { delay?: number }[] }[] }; wave: number; tick: number; specialCharges: number; specialRechargeTicks: number; lastSpecialTick?: number; enemies: { type: string; distance: number }[]; map: { path: { x: number; y: number }[] }; towers: unknown[] };
        build(cell: { col: number; row: number }, type: string): { ok: boolean };
        upgrade(cell: { col: number; row: number }): { ok: boolean };
        startWave(): unknown;
        advance(n: number, redraw: boolean): void;
        useSpecialAt(type: string, x: number, y: number): { ok: boolean };
      };
      const scene = api.game.scene.getScene('game') as unknown as Scene;
      const built = cells.map((cell, i) => scene.build(cell, towers[i]).ok && scene.upgrade(cell).ok);
      // The measuring rig goes straight to the fourth wave, and has its groups come on close behind one another (in play
      // Grumblemaw comes on last, alone): every kind on the road at once. Then it runs unseen until he is on the board.
      const level = scene.state.level;
      level.waves = level.waves.map((wave, i) => (i === 3 ? { ...wave, groups: wave.groups.map((group, k) => ({ ...group, delay: k * 0.6 })) } : wave));
      scene.state.wave = 3;
      scene.startWave();
      for (let i = 0; i < 6000 && !scene.state.enemies.some((enemy) => enemy.type === 'grumblemaw'); i++) scene.advance(1, false);
      scene.advance(240, true);
      // The four Guards on the road ahead of the crowd.
      const path = scene.state.map.path, lead = Math.max(...scene.state.enemies.map((enemy) => enemy.distance));
      const pointAt = (distance: number) => {
        let left = distance;
        for (let i = 1; i < path.length; i++) {
          const length = Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
          if (left <= length) return { x: path[i - 1].x + ((path[i].x - path[i - 1].x) * left) / length, y: path[i - 1].y + ((path[i].y - path[i - 1].y) * left) / length };
          left -= length;
        }
        return path[path.length - 1];
      };
      let guards = false;
      for (const step of [40, 70, 100, 140, 0, -40]) {
        const point = pointAt(lead + step);
        scene.state.specialCharges = 1;
        scene.state.lastSpecialTick = -1;
        scene.state.specialRechargeTicks = 0;
        if ((guards = scene.useSpecialAt('guards', point.x, point.y).ok)) break;
      }
      await new Promise((resolve) => setTimeout(resolve, 1000));
      const times: number[] = [];
      await new Promise<void>((resolve) => {
        let last = performance.now();
        const begin = last;
        const frame = (now: number) => {
          times.push(now - last);
          last = now;
          if (now - begin < 5000) requestAnimationFrame(frame);
          else resolve();
        };
        requestAnimationFrame(frame);
      });
      times.shift();
      const sorted = [...times].sort((a, b) => a - b), view = api.look3d!()!, cast = api.look3dCast!()!;
      return {
        built, guards, kinds: [...new Set(scene.state.enemies.map((enemy) => enemy.type))].sort(), enemies: scene.state.enemies.length,
        median: sorted[Math.floor(sorted.length / 2)], p95: sorted[Math.floor(sorted.length * 0.95)], worst: sorted[sorted.length - 1], frames: sorted.length,
        quality: view.quality, drawCalls: view.drawCalls, triangles: view.triangles, machines: cast.machines.machines, guardsDrawn: cast.blockers.at.length,
      };
    }, { cells: CELLS, towers: TOWERS });
    assert.equal(result.quality, row.quality);
    assert.ok(result.built.every(Boolean), `A tower was not built and upgraded: ${JSON.stringify(result.built)}`);
    assert.ok(result.guards, 'The Guards were refused at every point tried.');
    assert.ok(result.kinds.includes('grumblemaw') && result.kinds.length >= 5, `Not a mixed wave: ${result.kinds.join(', ')}`);
    const round = (n: number) => Math.round(n * 100) / 100;
    rows.push({
      setting: row.name, enemies: result.enemies, kinds: result.kinds.join(' '), towers: 6, machines: result.machines, guards: result.guardsDrawn,
      median: round(result.median), p95: round(result.p95), worst: round(result.worst), frames: result.frames, drawCalls: result.drawCalls, triangles: result.triangles,
    });
    await context.close();
  }
  await writeFile(join(output, 'cast-frames.json'), JSON.stringify({ measured: new Date().toISOString().slice(0, 10), viewport: '844 x 390 at 3x', renderer: 'Mac GPU (Metal), no 60 Hz limit', board: 'meadow', rows }, null, 2) + '\n');
  console.table(rows);
} finally {
  await browser.close();
  await server.close();
}
