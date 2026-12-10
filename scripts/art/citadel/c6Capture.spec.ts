// Citadel step C6: level 31's water, glow and spray in the running game, for
// the review (docs/review/citadel-c6/README.md). Not part of the game's test
// suite; run by hand (c6-capture.config.ts). Writes into OUT (default
// docs/review/citadel-c6/capture):
//   MODE=stills  still-<view>-<setting>.png: mid-game (six towers, enemies on the road, the bridge and the
//                gate), on full, on light, and with every effect shed (what the automatic step down can reach);
//                bare-<view>.png before the first wave
//   MODE=record  rec-<view>/NNNN.png: the game stepped two ticks a frame (30 frames a second of game time) for
//                SECONDS, mid-game, full setting: frames for ffmpeg (an MP4 for the owner's phone)
//   MODE=busy    busy-<view>.json: six towers and 40 enemies walking (the game stepped 60 ticks a second),
//                on each setting: triangles, draw calls and the gauge's median and 95th frame time over 8 s.
//                Runs against any build with the C5 hooks (main's too), for before and after; with UNLOCK=1
//                frames are not held to 60 Hz, so the times are what a frame costs this Mac
//   MODE=cover   cover-<view>.json: the same mid-game moment as the stills, on each setting: what each effect
//                group costs the GPU in a frame (BoardView.ambienceCoverage: fragments shaded with overlaps
//                counted, pixels touched, the deepest stack), against the screen's pixels. Also at 667 x 375
//                (an iPhone SE sideways). A phone's cost proxy: this Mac's frame times cannot show fill rate
// Reads the game only through window.__tarpit (test mode), so the frames are the same on every run.
import { test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { api } from '../../../e2e/campaign';
import { openCitadel } from '../../../e2e/citadel';

const OUT = process.env.OUT ?? 'docs/review/citadel-c6/capture';
const MODE = process.env.MODE ?? 'stills';
const SECONDS = Number(process.env.SECONDS ?? 12);

/** Round five's six towers. */
const TOWERS: [number, number, string][] = [
  [12, 6, 'longbow'], [29, 6, 'mortar'], [13, 5, 'musketeer'], [19, 8, 'cannon'], [20, 11, 'tarpit'], [24, 8, 'firepot'],
];
/** Enemies by distance along the road (the bridge runs from about 1150 to 1300 px in; the gate is at 1324). */
const ENEMIES: [number, string][] = [
  [60, 'goblin'], [160, 'wolf'], [260, 'goblin'], [360, 'troll'], [470, 'goblin'], [600, 'shieldbearer'], [720, 'goblin'],
  [850, 'wolf'], [960, 'goblin'], [1060, 'troll'], [1120, 'goblin'], [1165, 'goblin'], [1200, 'shieldbearer'],
  [1235, 'goblin'], [1265, 'wolf'], [1295, 'goblin'],
];

const VIEW3D = `(window.__tarpit.game.scene.getScene('game').view3d)`;

async function open3d(page: Page, touch = true): Promise<void> {
  await page.addInitScript(() => localStorage.setItem('tarpit.look', '3d'));
  await openCitadel(page, touch, '');
  await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 90_000 });
}

async function setQuality(page: Page, quality: 'full' | 'light'): Promise<void> {
  await page.evaluate(`${VIEW3D}.setQuality('${quality}')`);
  await api(page, t => t.step!(0));
}

/** Six towers and the enemies on the road, kept alive; the gate standing. */
async function setUp(page: Page): Promise<void> {
  await page.evaluate(([towers, enemies]) => {
    const t = window.__tarpit!;
    t.state!().gold = 5000;
    for (const [c, r, type] of towers as [number, number, never][]) if (!t.buildAt!(c, r, type).ok) throw new Error(`build ${c},${r}`);
    if (!t.startWave!().ok) throw new Error('wave');
    t.spawnHorde!((enemies as unknown[]).length);
    const s = t.state!();
    s.lives = 1000;
    const list = s.enemies.slice(-(enemies as unknown[]).length);
    s.enemies.length = 0;
    (enemies as [number, never][]).forEach(([d, type], i) => {
      const e = list[i];
      e.distance = d;
      e.type = type;
      e.hp = 100_000;
      e.maxHp = 100_000;
      e.id = 100_000 + i;
      s.enemies.push(e);
    });
    t.step!(1);
  }, [TOWERS, ENEMIES] as const);
  await page.waitForTimeout(300);
}

/** Keep the walkers alive and the gate standing, then step the game `ticks`. */
async function play(page: Page, ticks: number): Promise<void> {
  await page.evaluate((ticks) => {
    const t = window.__tarpit!, s = t.state!();
    s.lives = 1000;
    for (const e of s.enemies) e.hp = Math.max(e.hp, 50_000);
    if (s.gate) s.gate.hp = s.gate.maxHp;
    // Those at the gate walk back to the bridge's far end, so the bridge stays busy.
    for (const e of s.enemies) if (e.distance > 1310) e.distance -= 170;
    t.step!(ticks);
  }, ticks);
}

const VIEWS = [
  ['upright', { width: 390, height: 844 }, 2],
  ['sideways', { width: 844, height: 390 }, 2],
  ['desktop', { width: 1280, height: 800 }, 1],
  ['sideways-667', { width: 667, height: 375 }, 2],
] as const;

for (const [name, viewport, scale] of VIEWS) {
  test.describe(name, () => {
    test.use({ viewport, deviceScaleFactor: scale, hasTouch: name !== 'desktop', isMobile: name !== 'desktop' });

    test(`stills of level 31 ${name}`, async ({ page }) => {
      test.skip(MODE !== 'stills');
      mkdirSync(OUT, { recursive: true });
      await open3d(page, name !== 'desktop');
      await setQuality(page, 'full');
      await page.waitForTimeout(500);
      await api(page, t => t.step!(30));
      await page.screenshot({ path: `${OUT}/bare-${name}.png` });
      await setUp(page);
      await play(page, 90);
      const states: Record<string, unknown> = {};
      for (const setting of ['full', 'light'] as const) {
        await setQuality(page, setting);
        await page.waitForTimeout(400);
        await api(page, t => t.step!(0));
        states[setting] = await page.evaluate(() => window.__tarpit!.look3d!()!.ambience);
        await page.screenshot({ path: `${OUT}/still-${name}-${setting}.png` });
        // For c6_measure.py: the same moment without the fall and its spray, without the foam, without the stream (their pixels
        // are where the pictures differ).
        if (setting === 'full') {
          for (const [hide, names] of [['nofall', ['citadel-fall', 'citadel-spray']], ['nofoam', ['citadel-foam']], ['nostream', ['citadel-stream']]] as const) {
            const shown = (on: boolean) => page.evaluate(`(() => { const s = ${VIEW3D}.scene; for (const n of ${JSON.stringify(names)}) { const m = s.getObjectByName(n); if (m) m.visible = ${on} && (n !== 'citadel-spray' || m.userData.wasVisible !== false); } })()`);
            await page.evaluate(`(() => { const m = ${VIEW3D}.scene.getObjectByName('citadel-spray'); if (m) m.userData.wasVisible = m.visible; })()`);
            await shown(false);
            await api(page, t => t.step!(0));
            await page.waitForTimeout(200);
            await page.screenshot({ path: `${OUT}/still-${name}-${hide}.png` });
            await shown(true);
            await api(page, t => t.step!(0));
          }
        }
      }
      // Everything the automatic step down can shed (the light setting, then the foam's motion and the flicker).
      await setQuality(page, 'light');
      // (A build before step C6 has no shedNext: its stills are the light setting's again.)
      await page.evaluate(`${VIEW3D}.shedNext?.() && ${VIEW3D}.shedNext?.()`);
      await api(page, t => t.step!(0));
      states.shedAll = await page.evaluate(() => window.__tarpit!.look3d!()!.ambience);
      await page.screenshot({ path: `${OUT}/still-${name}-shed-all.png` });
      writeFileSync(`${OUT}/states-${name}.json`, JSON.stringify(states, null, 2));
    });

    test(`coverage on level 31 ${name}`, async ({ page }) => {
      test.skip(MODE !== 'cover' || name === 'desktop');
      mkdirSync(OUT, { recursive: true });
      await open3d(page, true);
      await setQuality(page, 'full');
      await page.waitForTimeout(500);
      await api(page, t => t.step!(30));
      await setUp(page);
      await play(page, 90);
      const out: Record<string, unknown> = {};
      for (const setting of ['full', 'light'] as const) {
        await setQuality(page, setting);
        await page.waitForTimeout(400);
        await api(page, t => t.step!(0));
        out[setting] = await page.evaluate(`${VIEW3D}.ambienceCoverage()`);
      }
      // The effects' own work on the CPU each frame (pose: the water's and the fall's offsets, the spray's cards), µs.
      out.poseMicros = await page.evaluate(`(() => { const a = ${VIEW3D}.ambience, t0 = performance.now();
        for (let i = 0; i < 2000; i++) a.pose(1000 + i * 0.5); a.pose(${VIEW3D}.time);
        return Math.round((performance.now() - t0) / 2000 * 1000 * 100) / 100; })()`);
      writeFileSync(`${OUT}/cover-${name}.json`, JSON.stringify(out, null, 2));
    });

    test(`busy wave on level 31 ${name}`, async ({ page }) => {
      test.skip(MODE !== 'busy' || name === 'desktop');
      mkdirSync(OUT, { recursive: true });
      await open3d(page, true);
      await page.evaluate((towers) => {
        const t = window.__tarpit!;
        t.state!().gold = 5000;
        for (const [c, r, type] of towers as [number, number, never][]) if (!t.buildAt!(c, r, type).ok) throw new Error(`build ${c},${r}`);
        t.startWave!();
        // The game walks at its own pace (60 ticks a second of real time, as in play), the wave kept at 40 alive.
        let last = performance.now(), owed = 0;
        const walk = (now: number) => {
          owed += Math.min(100, now - last) * 0.06;
          last = now;
          const ticks = Math.floor(owed);
          owed -= ticks;
          const s = t.state!();
          s.lives = 1000;
          for (const e of s.enemies) e.hp = Math.max(e.hp, 100_000);
          if (s.enemies.length < 40) t.spawnHorde!(40 - s.enemies.length);
          if (s.enemies.length > 40) s.enemies.length = 40;
          for (const e of s.enemies) if (e.distance > 1500) e.distance -= 1400;
          if (ticks) t.step!(ticks);
          requestAnimationFrame(walk);
        };
        requestAnimationFrame(walk);
      }, TOWERS);
      const out: Record<string, unknown> = {};
      for (const quality of ['full', 'light'] as const) {
        await page.evaluate(`${VIEW3D}.setQuality('${quality}')`);
        await page.waitForTimeout(1500);
        await page.evaluate(`${VIEW3D}.frameGap(null)`);
        const samples: { triangles: number; drawCalls: number }[] = [];
        const until = Date.now() + 8000;
        while (Date.now() < until) {
          samples.push(await page.evaluate(`(() => { const s = ${VIEW3D}.renderer.info.render; return { triangles: s.triangles, drawCalls: s.calls }; })()`) as { triangles: number; drawCalls: number });
          await page.waitForTimeout(250);
        }
        const view = await page.evaluate(() => window.__tarpit!.look3d!() as unknown as { medianMs: number; p95Ms: number; quality: string; enemies: number; towers: number });
        const tri = samples.map((s) => s.triangles).sort((a, b) => a - b), calls = samples.map((s) => s.drawCalls).sort((a, b) => a - b);
        out[quality] = {
          quality: view.quality, enemies: view.enemies, towers: await api(page, t => t.state!().towers.length),
          medianMs: Math.round(view.medianMs * 100) / 100, p95Ms: Math.round(view.p95Ms * 100) / 100,
          triangles: tri[Math.floor(tri.length / 2)], drawCalls: calls[Math.floor(calls.length / 2)],
        };
      }
      writeFileSync(`${OUT}/busy-${name}.json`, JSON.stringify(out, null, 2));
    });

    test(`recording of level 31 ${name}`, async ({ page }) => {
      test.skip(MODE !== 'record' || name === 'desktop');
      const dir = `${OUT}/rec-${name}`;
      mkdirSync(dir, { recursive: true });
      await open3d(page, true);
      await setQuality(page, 'full');
      await page.waitForTimeout(500);
      await setUp(page);
      await play(page, 120);
      await page.waitForTimeout(300);
      for (let f = 0; f < SECONDS * 30; f++) {
        await play(page, 2);
        await page.screenshot({ path: `${dir}/${String(f).padStart(4, '0')}.png` });
      }
    });
  });
}
