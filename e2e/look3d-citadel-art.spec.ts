import { expect, test, type Page } from '@playwright/test';
import { deltaE } from '../src/game/look3d/contrast';
import { CITADEL_PATH } from '../src/sim';
import { api, mapPress, press } from './campaign';
import { CITADEL_CELLS, openCitadel } from './citadel';

// Citadel step C5 (docs/SCOPE-v5.md, "Tier one's kit and art"): level 31's
// art in the 3D look (src/game/look3d/citadel/art.ts, from
// scripts/art/c5_citadel_art.py) on the fixed relief and cameras.
// - Sight: rays from the camera to each build cell's top, the road and the
//   yard's road, cast at the art's solids and at the grey relief
//   (relief.ts): the art hides no cell top and no road the grey shows, and the
//   yard's road comes into view no later than round five's art let it, 158.1 px
//   past the gate upright and 94.8 sideways (docs/review/citadel-c5/README.md).
//   Sideways, level 31 is seen through its own camera (c, chosen on 2026-12-09,
//   src/game/look3d/citadel/sideways.ts), so these checks and the contrast pins
//   below measure that camera.
// - Contrast: the road's drawn colour against the ground beside it, outside
//   the wall and in the yard, in drawn pixels (CIE76 colour difference,
//   contrast.ts), pinned for both settings.
// - Every cell builds by tap on the art.
// - Triangles and frame times with 40 enemies and 6 towers (@nightly).
// Step C6 (moving water, glow and spray, src/game/look3d/citadel/ambience.ts):
// - The sight check above also casts at the new standing pieces (the flames,
//   the waterfall and its spray): they hide no cell top and no road either.
// - The effects are there on the full setting; the light setting drops the
//   spray, and each step down after it the foam's motion, then the flicker
//   (the scope's order), by hand in test mode and by the speed gauge in live
//   play; everything is timed in sim ticks, so it holds still while the game
//   does not tick and a test draws the same picture every time; under reduced
//   motion the flames hold still and there is no spray, and the water flows,
//   as Riverbend's does.
// - Choosing a setting starts the steps afresh (light, two steps, full, light
//   again drops only the spray); ?fxoff= leaves groups out and the coverage
//   hook counts what each draws (test support for reading costs on a phone).

type P = { x: number; y: number; h: number };
type Sight = { art: boolean[]; grey: boolean[] };
const VIEW = `window.__tarpit.game.scene.getScene('game').view3d`;

const UPRIGHT = { width: 390, height: 844 }, SIDEWAYS = { width: 844, height: 390 };
const GATE_DISTANCE = (() => {
  let run = 0;
  for (let i = 1; i < CITADEL_PATH.length; i++) {
    const a = CITADEL_PATH[i - 1], b = CITADEL_PATH[i];
    run += Math.hypot(b.x - a.x, b.y - a.y);
    if (b.x === 452 && b.y === 104) return run;
  }
  throw new Error('no gate on the path');
})();
/** Round five's art (docs/review/citadel-stills/round-5): the yard's road is in sight from this far past the gate. */
const YARD_SEEN_FROM = { upright: 158.1, sideways: 94.8 } as const;

async function open3d(page: Page, touch: boolean, query = ''): Promise<void> {
  await page.addInitScript(() => localStorage.setItem('tarpit.look', '3d'));
  await openCitadel(page, touch, query);
  await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 90_000 });
}

async function quality(page: Page, setting: 'full' | 'light'): Promise<void> {
  await page.evaluate(`${VIEW}.setQuality('${setting}')`);
  await api(page, t => t.step(0));
}

const heights = (page: Page, points: { x: number; y: number }[]) => page.evaluate((points) => {
  const scene = window.__tarpit!.game.scene.getScene('game') as unknown as { boardLayout: { heightAt(p: { x: number; y: number }): number } };
  return points.map((p) => scene.boardLayout.heightAt(p));
}, points);

const sight = (page: Page, points: P[]) => page.evaluate(`${VIEW}.citadelSight(${JSON.stringify(points)})`) as Promise<Sight>;
const colours = (page: Page, points: P[]) => page.evaluate(`${VIEW}.drawnColours(${JSON.stringify(points)})`) as Promise<([number, number, number] | null)[]>;

/** The road every `step` px, with its distance in. */
function roadSamples(step: number, from = 0, to = Infinity): { d: number; x: number; y: number; dir: { x: number; y: number } }[] {
  const out = [];
  let run = 0;
  for (let i = 1; i < CITADEL_PATH.length; i++) {
    const a = CITADEL_PATH[i - 1], b = CITADEL_PATH[i], length = Math.hypot(b.x - a.x, b.y - a.y);
    const n = Math.ceil(length / step);
    for (let k = 0; k < n; k++) {
      const d = run + (length * k) / n;
      if (d >= from && d <= to) out.push({ d, x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n, dir: { x: (b.x - a.x) / length, y: (b.y - a.y) / length } });
    }
    run += length;
  }
  return out;
}

/** What the art hides that the grey relief shows: cell tops, the road to the gate, and how far into the yard the road is hidden. */
async function measureSight(page: Page) {
  // Each cell's top, 8 x 8 points (as round five's check): only those on the top itself.
  const cellPoints: { cell: string; p: P }[] = [];
  for (const { col, row } of CITADEL_CELLS) {
    const pts = [];
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) pts.push({ x: col * 32 + 2 + i * 4, y: row * 32 + 2 + j * 4 });
    const [top, ...hs] = await heights(page, [{ x: col * 32 + 16, y: row * 32 + 16 }, ...pts]);
    pts.forEach((p, k) => { if (Math.abs(hs[k] - top) < 0.5) cellPoints.push({ cell: `${col},${row}`, p: { ...p, h: top + 1 } }); });
  }
  const road = roadSamples(4, 0, GATE_DISTANCE), yard = roadSamples(2, GATE_DISTANCE);
  const roadH = await heights(page, road), yardH = await heights(page, yard);
  const seen = await sight(page, [
    ...cellPoints.map((c) => c.p),
    ...road.map((r, i) => ({ x: r.x, y: r.y, h: roadH[i] + 1 })),
    ...yard.map((r, i) => ({ x: r.x, y: r.y, h: yardH[i] + 1 })),
  ]);
  // Per cell: points in sight past the art, points in sight past the grey relief, and points the art hides that the grey shows.
  const cells: Record<string, { of: number; art: number; grey: number; lost: number }> = {};
  cellPoints.forEach((c, i) => {
    const row = (cells[c.cell] ??= { of: 0, art: 0, grey: 0, lost: 0 });
    row.of++;
    if (!seen.art[i]) row.art++;
    if (!seen.grey[i]) row.grey++;
    if (seen.art[i] && !seen.grey[i]) row.lost++;
  });
  const n = cellPoints.length, m = road.length;
  const roadHidden = road.filter((_, i) => seen.art[n + i] && !seen.grey[n + i]).map((r) => Math.round(r.d));
  const yardHidden = yard.filter((_, i) => seen.art[n + m + i]).map((r) => r.d - GATE_DISTANCE);
  const greyYardHidden = yard.filter((_, i) => seen.grey[n + m + i]).map((r) => r.d - GATE_DISTANCE);
  return {
    cells, roadHidden,
    yardSeenFrom: Math.round(Math.max(0, ...yardHidden) * 10) / 10,
    greyYardSeenFrom: Math.round(Math.max(0, ...greyYardHidden) * 10) / 10,
  };
}

/**
 * The road against the ground beside it, as drawn: at each sample the road's centre and the ground 36 px
 * to each side (past the road's 20 px half width and its worn edge), where that ground is level with the road
 * and in sight. The median colour difference over the samples, outside the wall (the low road and the
 * terraces, not the bridge) and in the yard.
 */
async function measureContrast(page: Page) {
  // Every 12 px outside the wall; every 3 px in the yard, whose stretch in sight is short.
  const inYard = (d: number) => d > GATE_DISTANCE + 40;
  const road = [...roadSamples(12).filter((r) => !inYard(r.d)), ...roadSamples(3).filter((r) => inYard(r.d))];
  // Not over the ravine (relief.ts RAVINE, x + y from 612 to 800) or at its rims.
  const onLand = (x: number, y: number) => x + y < 600 || x + y > 812;
  const centres = road.filter((r) => onLand(r.x, r.y) && (inYard(r.d) || r.d < GATE_DISTANCE - 200));
  const sides = centres.flatMap((r) => [-36, 36].map((o) => ({ x: r.x - r.dir.y * o, y: r.y + r.dir.x * o })));
  const hc = await heights(page, centres), hs = await heights(page, sides);
  const points: P[] = [...centres.map((r, i) => ({ x: r.x, y: r.y, h: hc[i] })), ...sides.map((s, i) => ({ ...s, h: hs[i] }))];
  const seen = await sight(page, points.map((p) => ({ ...p, h: p.h + 1 })));
  const drawn = await colours(page, points);
  const yard: number[] = [], outside: number[] = [];
  centres.forEach((r, i) => {
    const centre = drawn[i];
    if (!centre || seen.art[i]) return;
    const near = [0, 1].map((k) => centres.length + 2 * i + k)
      .filter((k) => drawn[k] && !seen.art[k] && Math.abs(points[k].h - hc[i]) < 0.5 && onLand(points[k].x, points[k].y));
    if (!near.length) return;
    const e = Math.min(...near.map((k) => deltaE(centre, drawn[k]!)));
    (inYard(r.d) ? yard : outside).push(e);
  });
  const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return Math.round(s[Math.floor(s.length / 2)] * 10) / 10; };
  return { outside: median(outside), yard: median(yard), samples: { outside: outside.length, yard: yard.length } };
}

for (const [name, viewport] of [['upright', UPRIGHT], ['sideways', SIDEWAYS]] as const) {
  test.describe(`level 31's art on a phone ${name}, ${viewport.width} x ${viewport.height}`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true });

    test('hides no cell top, no road to the gate, and no more of the yard than round five', { tag: '@smoke3d' }, async ({ page }) => {
      await open3d(page, true);
      for (const setting of ['full', 'light'] as const) {
        await quality(page, setting);
        const s = await measureSight(page);
        console.log(`sight ${name} ${setting}: ${JSON.stringify(s)}`);
        // Every cell's top: the art hides no point of it the grey relief shows.
        for (const [cell, row] of Object.entries(s.cells)) {
          // One point at most: sideways, cell (13, 5)'s corner by the wall is cut by the wall's merlon in the art
          // and another of its points by the grey block's edge (63 of 64 in sight either way).
          expect(row.lost, `cell ${cell}: points the art hides that the grey shows`).toBeLessThanOrEqual(1);
          expect(row.art, `cell ${cell}: points in sight (of ${row.of})`).toBeGreaterThanOrEqual(row.grey);
          expect(row.grey, `cell ${cell}: the grey relief shows most of its top`).toBeGreaterThanOrEqual(row.of - 1);
        }
        expect(Object.keys(s.cells)).toHaveLength(10);
        expect(s.roadHidden).toEqual([]);
        expect(s.yardSeenFrom).toBeLessThanOrEqual(YARD_SEEN_FROM[name]);
      }
    });

    test('the road and the yard\'s road stand out from the ground beside them', { tag: '@smoke3d' }, async ({ page }) => {
      await open3d(page, true);
      for (const setting of ['full', 'light'] as const) {
        await quality(page, setting);
        await page.waitForTimeout(300);
        const c = await measureContrast(page);
        console.log(`contrast ${name} ${setting}: ${JSON.stringify(c)}`);
        expect(c.samples.outside).toBeGreaterThan(10);
        expect(c.samples.yard).toBeGreaterThan(30);
        expect(c.outside).toBeGreaterThanOrEqual(CONTRAST_PIN[name][setting].outside);
        expect(c.yard).toBeGreaterThanOrEqual(CONTRAST_PIN[name][setting].yard);
        // The yard's road reads at least as plainly as the road outside the wall (the owner's decision 2).
        expect(c.yard).toBeGreaterThanOrEqual(c.outside);
      }
    });

    test('every cell builds by tap on the art', async ({ page }) => {
      await open3d(page, true);
      await api(page, t => { t.state().gold = 5000; });
      await press(page, 'bar:longbow', true);
      for (const cell of CITADEL_CELLS) {
        await mapPress(page, cell.col, cell.row, true);
        await mapPress(page, cell.col, cell.row, true);
      }
      const key = (c: { col: number; row: number }) => `${c.col},${c.row}`;
      expect((await api(page, t => t.state().towers.map(tower => ({ ...tower.cell })))).map(key).sort()).toEqual(CITADEL_CELLS.map(key).sort());
    });
  });
}

type Ambience = { water: number; fall: number; foam: number; spray: number; flames: number; patches: number; flicker: boolean; shed: string[]; off: string[] };
const ambience = (page: Page) => page.evaluate(() => (window.__tarpit!.look3d!() as unknown as { ambience: Ambience | null }).ambience);

test.describe('level 31\'s water, glow and spray (step C6)', () => {
  test.use({ viewport: SIDEWAYS, hasTouch: true, isMobile: true });

  test('are there on full; light drops the spray, then each step the foam\'s motion, then the flicker; still when the game is', async ({ page }) => {
    await open3d(page, true);
    await quality(page, 'full');
    const full = (await ambience(page))!;
    // 33 braziers and 10 cressets (two on each tier's gatehouse) in the art; a patch on the stone under each
    // brazier, on each wall's face under its brazier, and on the drum under each cresset.
    expect(full).toMatchObject({ spray: 9, flames: 43, flicker: true, shed: [] });
    expect(full.patches).toBeGreaterThan(43);
    // Timed in sim ticks: nothing moves while the game does not tick (paused, or a test that steps it by hand).
    await page.waitForTimeout(400);
    expect(await ambience(page)).toEqual(full);
    await api(page, t => t.step(60));
    const later = (await ambience(page))!;
    expect(later.water).toBeGreaterThan(full.water);
    expect(later.fall).toBeGreaterThan(full.fall);
    expect(later.foam).toBeGreaterThan(full.foam);

    // The light setting: no spray; the foam moves and the flames flicker.
    await quality(page, 'light');
    const light = (await ambience(page))!;
    expect(light).toMatchObject({ spray: 0, flames: 43, flicker: true, shed: ['spray'] });
    // Each step down past the light setting (the speed gauge's, view.ts shedNext): the foam's motion, then the flicker.
    expect(await page.evaluate(`${VIEW}.shedNext()`)).toBe(true);
    const still = (await ambience(page))!;
    expect(still.shed).toEqual(['spray', 'foam']);
    expect(still.flicker).toBe(true);
    await api(page, t => t.step(60));
    const held = (await ambience(page))!;
    expect(held.foam).toBe(still.foam);
    expect(held.water).toBeGreaterThan(still.water);
    expect(await page.evaluate(`${VIEW}.shedNext()`)).toBe(true);
    expect(await ambience(page)).toMatchObject({ spray: 0, flicker: false, shed: ['spray', 'foam', 'flicker'] });
    // Nothing more to shed; the flames and the patches are still drawn, and the water still flows.
    expect(await page.evaluate(`${VIEW}.shedNext()`)).toBe(false);
    expect(await ambience(page)).toMatchObject({ flames: 43, patches: full.patches });
    // Back to full: all of it again.
    await quality(page, 'full');
    expect(await ambience(page)).toMatchObject({ spray: 9, flicker: true, shed: [] });
    // The full setting has nothing to shed by step.
    expect(await page.evaluate(`${VIEW}.shedNext()`)).toBe(false);
    // Choosing a setting starts its steps afresh: light again drops only the spray, the flames flicker again.
    await quality(page, 'light');
    expect(await ambience(page)).toMatchObject({ spray: 0, flicker: true, shed: ['spray'] });
    const foamAgain = (await ambience(page))!.foam;
    await api(page, t => t.step(30));
    expect((await ambience(page))!.foam).toBeGreaterThan(foamAgain);
  });

  test('?fxoff= leaves groups out, and the coverage hook counts what each one draws', async ({ page }) => {
    // Test support for reading each group's cost on a phone with ?perf=1 (no menu offers it).
    await open3d(page, true, '&fxoff=spray,patches,smoke');
    await quality(page, 'full');
    expect(await ambience(page)).toMatchObject({ spray: 0, flames: 43, off: ['spray', 'patches'] });
    const cover = await page.evaluate(`${VIEW}.ambienceCoverage()`) as Record<string, { fragments: number }> & { screen: number };
    expect(cover.spray.fragments).toBe(0);
    expect(cover.patches.fragments).toBe(0);
    expect(cover.fall.fragments).toBeGreaterThan(1000);
    expect(cover.flames.fragments).toBeGreaterThan(100);
    // The count draws off screen: the picture is untouched and the game goes on.
    expect((await ambience(page))!.off).toEqual(['spray', 'patches']);
  });

  test.describe('under reduced motion', () => {
    test.use({ contextOptions: { reducedMotion: 'reduce' } });
    test('the flames hold still and there is no spray; the water and the fall run, as Riverbend\'s water does', async ({ page }) => {
      await open3d(page, true);
      await quality(page, 'full');
      const a = (await ambience(page))!;
      expect(a).toMatchObject({ spray: 0, flicker: false, flames: 43 });
      await api(page, t => t.step(60));
      const b = (await ambience(page))!;
      expect(b.water).toBeGreaterThan(a.water);
      expect(b.fall).toBeGreaterThan(a.fall);
    });
  });

  test('in live play the speed gauge steps down in the scope\'s order: grade, light (spray), foam motion, flicker', async ({ page }) => {
    // Live play (no ?test=1), so the gauge may step down: the owner's own way in (?owner=1, levels 1 to 30
    // won, Act Four's page of the map), ?perf=1 for the frame-gap hook (e2e/look3d.ts stepDownBySlowFrames does
    // the same on the Meadow).
    test.setTimeout(240_000);
    await page.addInitScript(() => {
      if (localStorage.getItem('tarpit.campaign')) return;
      localStorage.setItem('tarpit.look', '3d');
      localStorage.setItem('tarpit.campaign', JSON.stringify({ v: 2, stars: Object.fromEntries(Array.from({ length: 30 }, (_, i) => [i + 1, 3])) }));
      localStorage.setItem('tarpit.seenBroadsides', '["opening","secondAct","ending"]');
      localStorage.setItem('tarpit.seenSiegeBroadsides', '["thirdAct","fourthAct"]');
      localStorage.setItem('tarpit.seenSiegeTips', '[31]');
    });
    await page.goto('/?owner=1&perf=1');
    const tap = async (key: string) => {
      await page.waitForFunction((key) => !!window.__tarpit?.uiRects?.()[key], key, { timeout: 60_000 });
      await press(page, key, true);
    };
    await page.waitForFunction(() => window.__tarpit?.titleReady?.());
    await tap('title:campaign');
    // The map opens on Act Three (the last level won); level 31 is on Act Four's page.
    await tap('title:act:4');
    await tap('title:stop:31');
    await tap('title:play');
    await page.waitForFunction(() => (window.__tarpit?.look3d?.() as unknown as { ambience: unknown } | null)?.ambience, undefined, { timeout: 90_000 });
    expect(await page.evaluate(() => window.__tarpit!.state?.())).toBeUndefined();
    // Fast frames first, so a slow runner does not step down on its own; then every frame 900 ms long (look3d.ts).
    await page.evaluate(() => window.__tarpit!.look3dFrameGap!(10));
    await page.evaluate(() => {
      const seen: string[] = [];
      (window as unknown as { seen: string[] }).seen = seen;
      const note = () => {
        const view = window.__tarpit!.look3d!() as unknown as { quality: string; graded: boolean; ambience: Ambience };
        const now = `${view.quality}${view.graded ? ' graded' : ''} [${view.ambience.shed.join(',')}]`;
        if (seen[seen.length - 1] !== now) seen.push(now);
        requestAnimationFrame(note);
      };
      note();
      window.__tarpit!.look3dFrameGap!(900);
    });
    await page.waitForFunction(() => (window.__tarpit!.look3d!() as unknown as { ambience: Ambience }).ambience.shed.length === 3, undefined, { timeout: 0, polling: 'raf' });
    const seen = await page.evaluate(() => {
      window.__tarpit!.look3dFrameGap!(null);
      return (window as unknown as { seen: string[] }).seen;
    });
    expect(seen).toEqual(['full graded []', 'full []', 'light [spray]', 'light [spray,foam]', 'light [spray,foam,flicker]']);
    const readout = await page.evaluate(() => document.querySelector<HTMLElement>('[data-look3d-perf] span')?.textContent ?? '');
    // The readout is rewritten every 30th frame; its stepped lines name each step when it has caught up.
    if (readout.includes('flicker off')) expect(readout).toMatch(/stepped: foam off at \d+ s[^\n]*\nstepped: flicker off at \d+ s/);
  });
});

/** Round five's six towers (docs/review/citadel-stills/round-5/grey_capture.spec.ts). */
const TOWERS = [[12, 6, 'longbow'], [29, 6, 'mortar'], [13, 5, 'musketeer'], [19, 8, 'cannon'], [20, 11, 'tarpit'], [24, 8, 'firepot']] as const;

/**
 * The scope's measure, 40 enemies and 6 towers, on the live loop for `seconds`, on one setting: the gauge's
 * median and 95th percentile frame gap, and the triangles and draw calls of the frames sampled on the way.
 */
async function busyWave(page: Page, setting: 'full' | 'light', seconds: number) {
  await quality(page, setting);
  await page.evaluate(`${VIEW}.frameGap(null)`);
  const samples: { triangles: number; drawCalls: number }[] = [];
  const until = Date.now() + seconds * 1000;
  while (Date.now() < until) {
    await page.evaluate(() => {
      const t = window.__tarpit!, s = t.state!();
      s.lives = 1000;
      if (s.phase === 'setup') t.startWave!();
      for (const e of s.enemies) e.hp = Math.max(e.hp, 100_000);
      if (s.enemies.length < 40) t.spawnHorde!(40 - s.enemies.length);
    });
    samples.push(await page.evaluate(`(() => { const s = ${VIEW}.renderer.info.render; return { triangles: s.triangles, drawCalls: s.calls }; })()`) as { triangles: number; drawCalls: number });
    await page.waitForTimeout(250);
  }
  const state = await page.evaluate(() => ({
    ...(window.__tarpit!.look3d!() as unknown as { medianMs: number; p95Ms: number; quality: string; enemies: number }),
    towers: window.__tarpit!.state!().towers.length,
  }));
  const tri = samples.map((x) => x.triangles).sort((a, b) => a - b);
  return {
    setting: state.quality, medianMs: Math.round(state.medianMs * 10) / 10, p95Ms: Math.round(state.p95Ms * 10) / 10,
    enemies: state.enemies, towers: state.towers,
    triangles: { median: tri[Math.floor(tri.length / 2)], max: tri[tri.length - 1] }, drawCalls: Math.max(...samples.map((x) => x.drawCalls)),
  };
}

for (const [name, viewport] of [['upright', UPRIGHT], ['sideways', SIDEWAYS]] as const) {
  // A measurement of this machine (it changes with the GPU and what else runs): the nightly workflow runs it (@nightly).
  test(`a busy wave on level 31's art, ${name}: triangles and frame times on both settings`, { tag: '@nightly' }, async ({ browser }) => {
    const context = await browser.newContext({ viewport, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await open3d(page, true);
    await page.evaluate((towers) => {
      const t = window.__tarpit!;
      t.state!().gold = 5000;
      for (const [c, r, type] of towers) if (!t.buildAt!(c, r, type).ok) throw new Error(`build ${c},${r}`);
    }, TOWERS as unknown as [number, number, 'longbow'][]);
    for (const setting of ['full', 'light'] as const) {
      const busy = await busyWave(page, setting, 8);
      console.log(`busy ${name}: ${JSON.stringify(busy)}`);
      expect(busy).toMatchObject({ setting, towers: 6, enemies: 40 });
      // The grey board drew 245k triangles here (234k on the owner's iPhone); with the art, 281k to 320k on
      // 2026-12-09 (docs/review/citadel-c5/README.md). Pinned at 340k on either setting.
      expect(busy.triangles.max).toBeLessThan(340_000);
      // The scope's target is a 16.7 ms median (gauge.ts steps down past 19 ms).
      expect(busy.medianMs).toBeLessThanOrEqual(19);
    }
    await context.close();
  });
}

/**
 * Pinned about 10% under the lower of the medians measured on 2026-12-09 on the Mac's GPU and in software
 * (PW_GPU=0, as CI draws), after the C5 recheck (docs/review/citadel-c5/README.md):
 *   upright full: outside 41.4 (GPU) / 41.2 (software), yard 56.3 / 55.9
 *   upright light: 37.7 / 37.6, yard 51.7 / 51.3
 *   sideways full: 41.5 (GPU) / 41.4 (software), yard 53.6 / 53.3
 *   sideways light: 38.2 / 37.7, yard 49.7 / 49.1
 * The sideways numbers are level 31's own camera (c, chosen on 2026-12-09, sideways.ts). The shared camera it
 * replaced measured 41.8 / 41.5, yard 53.1 / 53.1 full and 38.5 / 38.2, yard 48.9 / 48.7 light, pinned 37 / 47
 * and 34 / 44; the full yard pin is now 48.
 * Round five's still measured 37.9 outside and 15.8 in the yard upright, 39.0 and 24.0 sideways
 * (scripts/art/citadel/road_contrast.py).
 */
const CONTRAST_PIN = {
  upright: { full: { outside: 36, yard: 46 }, light: { outside: 33, yard: 46 } },
  sideways: { full: { outside: 37, yard: 48 }, light: { outside: 34, yard: 44 } },
};
