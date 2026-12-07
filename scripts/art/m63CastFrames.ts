// Milestone 63, the cast: what the whole cast costs a frame. The every-enemy
// scenario on the Meadow, a phone on its side at 3x: all six towers (the
// gunners and the Musketeer's crew among them), upgraded; the fourth wave,
// which brings every small kind, Trolls and King Grumblemaw; the four Guards
// on the road. Measured for five seconds on this Mac's GPU without the
// display's 60 Hz limit, on the full and the light setting, without and then
// with the other four Specials on the crowd (a Keg every 1.5 s). The rig has the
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
  { name: 'full, bloom and grade', quality: 'full', specials: false },
  { name: 'light', quality: 'light', specials: false },
  { name: 'full, bloom and grade, with the Specials', quality: 'full', specials: true },
  { name: 'light, with the Specials', quality: 'light', specials: true },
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
    const result = await page.evaluate(async ({ cells, towers, withSpecials }) => {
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
      scene.advance(60, true);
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
      // And with the Specials: the Fire Arrows, the Tar Barrel and the Barricade on the crowd as the measuring starts, and a Keg every 1.5 s.
      const middle = [...scene.state.enemies].map((enemy) => enemy.distance).sort((a, b) => a - b)[Math.floor(scene.state.enemies.length / 2)] ?? lead;
      const cast = (type: string, distance: number) => {
        const point = pointAt(distance);
        scene.state.specialCharges = 1;
        scene.state.lastSpecialTick = -1;
        scene.state.specialRechargeTicks = 0;
        return scene.useSpecialAt(type, point.x, point.y).ok;
      };
      const castNear = (type: string) => [0, 30, -30, 60, -60, 90, -90, 120].some((step) => cast(type, middle + step));
      await new Promise((resolve) => setTimeout(resolve, 1000));
      const used: Record<string, boolean> = {};
      if (withSpecials) {
        used.fireArrows = cast('fireArrows', middle);
        used.tarBarrel = cast('tarBarrel', middle);
        used.keg = cast('keg', middle);
        used.barricade = castNear('barricade');
      }
      let kegs = 1;
      // Who is on the board as the measuring starts (the towers thin the crowd over the five seconds).
      const kinds = [...new Set(scene.state.enemies.map((enemy) => enemy.type))].sort(), enemies = scene.state.enemies.length;
      const times: number[] = [], ends: number[] = [], programsBefore = api.look3d!()!.programs;
      // The shaders held before (private fields, read only to name one made while measuring).
      type Held = { view3d?: { renderer?: { info: { programs?: { cacheKey: string; name: string }[] } } } };
      const held = () => ((scene as unknown as Held).view3d?.renderer?.info.programs ?? []).map((one) => `${one.name}|${one.cacheKey}`);
      // Which materials have a shader: read from the renderer's own bookkeeping, to name the object whose shader is made in play.
      type Node = { name: string; type: string; parent: Node | null; material?: unknown; count?: number };
      type Probe = { view3d?: { scene?: { traverse(f: (node: Node) => void): void }; renderer?: { info: { programs?: unknown[] }; properties: { get(m: unknown): { currentProgram?: unknown } } } } };
      const probe = (scene as unknown as Probe).view3d;
      const compiled = () => {
        const out = new Map<unknown, string>();
        probe?.scene?.traverse((node) => {
          for (const material of [node.material].flat().filter(Boolean)) {
            if (!probe.renderer!.properties.get(material).currentProgram) continue;
            const path: string[] = [];
            for (let at: Node | null = node; at && path.length < 4; at = at.parent) path.push(`${at.type}:${at.name || '-'}`);
            const m = material as { type: string; color?: { getHexString(): string }; transparent: boolean; blending: number; map: unknown; vertexColors: boolean };
            out.set(material, `${m.type} #${m.color?.getHexString() ?? ''} transparent=${m.transparent} blending=${m.blending} map=${!!m.map} vertexColors=${m.vertexColors} on ${path.join(' < ')}${node.count !== undefined ? ` count=${node.count}` : ''}`);
          }
        });
        return out;
      };
      const compiledBefore = compiled();
      const heldBefore = new Set(held()), madeAt: number[] = [];
      let seenPrograms = probe?.renderer?.info.programs?.length ?? 0;
      // Two frames first: the rig's own work above (the probe, the casts) lands in them, not in what is measured.
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      await new Promise<void>((resolve) => {
        let last = performance.now();
        const begin = last;
        const frame = (now: number) => {
          times.push(now - last);
          ends.push(now - begin);
          last = now;
          // The renderer's own list, read each frame: api.look3d() reads pixels back and would slow every frame.
          const count = probe?.renderer?.info.programs?.length ?? 0;
          if (count > seenPrograms) {
            madeAt.push(Math.round(now - begin));
            seenPrograms = count;
          }
          if (withSpecials && now - begin > kegs * 1500 && cast('keg', middle)) kegs++;
          if (now - begin < 5000) requestAnimationFrame(frame);
          else resolve();
        };
        requestAnimationFrame(frame);
      });
      times.shift();
      ends.shift();
      const worstAt = Math.round(ends[times.indexOf(Math.max(...times))]);
      const sorted = [...times].sort((a, b) => a - b), view = api.look3d!()!, drawn = api.look3dCast!()!;
      return {
        built, guards, used, worstAt, programsBefore, programsAfter: api.look3d!()!.programs, madeWhileMeasured: held().filter((one) => !heldBefore.has(one)).map((one) => { const [name, key] = one.split('|'); return `${name}: ${key.split(',').filter((part) => part && part !== 'false').join(',')}`; }), madeAt, newlyCompiled: [...compiled()].filter(([material]) => !compiledBefore.has(material)).map(([, what]) => what).slice(0, 12), kegs, kinds, enemies,
        median: sorted[Math.floor(sorted.length / 2)], p95: sorted[Math.floor(sorted.length * 0.95)], worst: sorted[sorted.length - 1], frames: sorted.length,
        quality: view.quality, drawCalls: view.drawCalls, triangles: view.triangles, machines: drawn.machines.machines, guardsDrawn: drawn.blockers.at.length,
      };
    }, { cells: CELLS, towers: TOWERS, withSpecials: row.specials });
    if (row.specials) assert.deepEqual(result.used, { fireArrows: true, tarBarrel: true, keg: true, barricade: true });
    assert.equal(result.quality, row.quality);
    assert.ok(result.built.every(Boolean), `A tower was not built and upgraded: ${JSON.stringify(result.built)}`);
    assert.ok(result.guards, 'The Guards were refused at every point tried.');
    assert.ok(result.kinds.includes('grumblemaw') && result.kinds.length >= 5, `Not a mixed wave: ${result.kinds.join(', ')}`);
    const round = (n: number) => Math.round(n * 100) / 100;
    rows.push({
      setting: row.name, specials: row.specials ? `all five, ${result.kegs} Kegs` : 'none', enemies: result.enemies, kinds: result.kinds.join(' '), towers: 6, machines: result.machines, guards: result.guardsDrawn,
      median: round(result.median), p95: round(result.p95), worst: round(result.worst), 'worst at ms': result.worstAt, 'new shaders while measured': result.programsAfter - result.programsBefore, frames: result.frames, drawCalls: result.drawCalls, triangles: result.triangles,
    });
    if (result.madeWhileMeasured.length) console.log(row.name, 'made while measured at ms', result.madeAt, result.madeWhileMeasured, result.newlyCompiled);
    await context.close();
  }
  await writeFile(join(output, 'cast-frames.json'), JSON.stringify({ measured: new Date().toISOString().slice(0, 10), viewport: '844 x 390 at 3x', renderer: 'Mac GPU (Metal), no 60 Hz limit', board: 'meadow', rows }, null, 2) + '\n');
  console.table(rows);
} finally {
  await browser.close();
  await server.close();
}
