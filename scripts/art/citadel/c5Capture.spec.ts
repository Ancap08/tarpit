// Citadel step C5: level 31's art in the running game, for the review
// (docs/review/citadel-c5/README.md). Not part of the game's test suite; run
// by hand (c5-capture.config.ts). Writes into OUT (default
// docs/review/citadel-c5/capture):
//   art-<view>-<W>x<H>-<setting>.png  round five's mid-game set-up (six towers,
//     18 enemies, the gate fallen), at twice phone size, upright and sideways,
//     on the full and the light setting; desktop at 1280 x 800
//   bare-<view>-<W>x<H>.png          the board before the first wave, no figures
//   gate-<stage>-<view>.png          the gate whole, broken and fallen
//   frames.json                      per view: the camera, its view rect on the
//     page, the 3D canvas's rect, the interface's rects
//   busy.json                        (MODE=busy) triangles, draw calls and frame
//     times with 40 enemies and 6 towers, on each setting, upright and sideways
// Reads the game only through window.__tarpit (test mode).
import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { api, mapPress, press } from '../../../e2e/campaign';
import { openCitadel } from '../../../e2e/citadel';
import { waitForFirstScreen } from '../../../e2e/title';

const OUT = process.env.OUT ?? 'docs/review/citadel-c5/capture';
const MODE = process.env.MODE ?? 'stills';

/** Round five's set-up (docs/review/citadel-stills/round-5, grey_capture.spec.ts): six towers. */
const TOWERS: [number, number, 'musketeer' | 'cannon' | 'tarpit' | 'longbow' | 'mortar' | 'firepot'][] = [
  [12, 6, 'longbow'], [29, 6, 'mortar'], [13, 5, 'musketeer'], [19, 8, 'cannon'], [20, 11, 'tarpit'], [24, 8, 'firepot'],
];
/** And 18 enemies by distance along the road (the gate is 1324.4 px in, the road ends at 1608.8). */
const ENEMIES: [number, 'goblin' | 'wolf' | 'troll' | 'shieldbearer'][] = [
  [70, 'goblin'], [150, 'wolf'], [250, 'goblin'], [340, 'troll'],
  [470, 'goblin'], [600, 'shieldbearer'], [720, 'goblin'],
  [880, 'wolf'], [990, 'goblin'], [1090, 'troll'],
  [1165, 'goblin'], [1215, 'shieldbearer'], [1260, 'goblin'], [1295, 'goblin'],
  [1400, 'goblin'], [1470, 'wolf'], [1540, 'goblin'], [1590, 'shieldbearer'],
];

type View3d = { setQuality(q: 'full' | 'light'): void; snapshot(): { triangles: number; drawCalls: number; medianMs: number; p95Ms: number; quality: string; graded: boolean; frames: number } };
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
      e.id = 100_000 + i;
      s.enemies.push(e);
    });
    s.gate!.hp = 0;
    s.gate!.fallen = true;
    t.step!(0);
  }, [TOWERS, ENEMIES] as const);
  // The gate's fall is drawn over 600 ms.
  await page.waitForTimeout(1500);
  await api(page, t => t.step!(0));
  await page.waitForTimeout(300);
}

async function frame(page: Page) {
  return page.evaluate(() => {
    const t = window.__tarpit!;
    const scene = t.game.scene.getScene('game') as unknown as {
      boardLayout: { kind: string; width: number; height: number; scene: unknown; camera: { view: { x: number; y: number; width: number; height: number }; spec: unknown } };
    };
    const L = scene.boardLayout, v = L.camera.view;
    const a = t.canvasToPage(v.x, v.y), b = t.canvasToPage(v.x + v.width, v.y + v.height);
    const c3d = document.querySelector('canvas[data-look="3d"]')?.getBoundingClientRect();
    const rects: Record<string, unknown> = {};
    for (const [k, r] of Object.entries(t.uiRects())) {
      const p = t.canvasToPage(r.x, r.y), q = t.canvasToPage(r.x + r.width, r.y + r.height);
      rects[k] = { x: p.x, y: p.y, width: q.x - p.x, height: q.y - p.y };
    }
    return {
      layout: L.kind, canvas: { width: L.width, height: L.height }, scene: L.scene, spec: JSON.parse(JSON.stringify(L.camera.spec)),
      view: { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y },
      canvas3d: c3d ? { x: c3d.x, y: c3d.y, width: c3d.width, height: c3d.height } : null,
      page: { width: innerWidth, height: innerHeight }, ui: rects,
    };
  });
}

const VIEWS = [
  ['upright', { width: 390, height: 844 }, 2],
  ['sideways', { width: 844, height: 390 }, 2],
  ['desktop', { width: 1280, height: 800 }, 1],
] as const;
const frames: Record<string, unknown> = {};
const busy: Record<string, unknown> = {};

for (const [name, viewport, scale] of VIEWS) {
  test.describe(name, () => {
    test.use({ viewport, deviceScaleFactor: scale, hasTouch: name !== 'desktop', isMobile: name !== 'desktop' });
    const size = `${viewport.width * scale}x${viewport.height * scale}`;

    test(`stills of level 31 ${name}`, async ({ page }) => {
      test.skip(MODE !== 'stills');
      mkdirSync(OUT, { recursive: true });
      await open3d(page, name !== 'desktop');
      await setQuality(page, 'full');
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${OUT}/bare-${name}-${size}.png` });
      frames[name] = await frame(page);
      writeFileSync(`${OUT}/frames.json`, JSON.stringify(frames, null, 2));
      // The gate whole, then broken (a third of its HP); fallen is in the set-up below.
      await page.screenshot({ path: `${OUT}/gate-1-whole-${name}.png` });
      await api(page, t => { const gate = t.state!().gate!; gate.hp = gate.maxHp * 0.3; t.step!(0); });
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${OUT}/gate-2-broken-${name}.png` });
      await setUp(page);
      await page.screenshot({ path: `${OUT}/gate-3-fallen-${name}.png` });
      for (const quality of ['full', 'light'] as const) {
        await setQuality(page, quality);
        await page.waitForTimeout(500);
        await api(page, t => t.step!(0));
        await page.screenshot({ path: `${OUT}/art-${name}-${size}-${quality}.png` });
      }
      // The marks on the art: a Longbow about to be placed on the knoll (its reach and the cell mark), then the
      // Cannon on the top terrace selected (its reach and the selection ring).
      const touch = name !== 'desktop';
      await press(page, 'bar:longbow', touch);
      await mapPress(page, 14, 12, touch);
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${OUT}/marks-place-${name}.png` });
      await page.keyboard.press('Escape');
      await press(page, 'bar:longbow', touch);
      await mapPress(page, 19, 8, touch);
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${OUT}/marks-select-${name}.png` });
      // The reach over the terraces' lips: the Fire Pot (24, 8) and the Mortar (29, 6) selected.
      for (const [c, r] of [[24, 8], [29, 6]] as const) {
        await page.keyboard.press('Escape');
        await mapPress(page, c, r, touch);
        await page.waitForTimeout(400);
        await page.screenshot({ path: `${OUT}/marks-select-${c}-${r}-${name}.png` });
      }
    });

    // MODE=rings: a Longbow's reach while it is placed on the wall-foot cells by the ravine (13, 5) and (16, 2),
    // on the terrace by a ramp (20, 11) and on the top terrace (19, 8); the board before the first wave.
    test(`reach rings on level 31 ${name}`, async ({ page }) => {
      test.skip(MODE !== 'rings' || name === 'desktop');
      mkdirSync(OUT, { recursive: true });
      await open3d(page);
      await setQuality(page, 'full');
      await api(page, t => { t.state!().gold = 5000; t.step!(0); });
      for (const [c, r] of [[13, 5], [16, 2], [20, 11], [19, 8]] as const) {
        await press(page, 'bar:longbow', true);
        await mapPress(page, c, r, true);
        await page.waitForTimeout(400);
        await page.screenshot({ path: `${OUT}/rings-${c}-${r}-${name}.png` });
        await page.keyboard.press('Escape');
        await page.waitForTimeout(200);
      }
    });

    test(`busy wave on level 31 ${name}: triangles and frame times`, async ({ page }) => {
      test.skip(MODE !== 'busy' || name === 'desktop');
      mkdirSync(OUT, { recursive: true });
      await open3d(page);
      // Six towers and 40 enemies kept on the road (the scope's measure), on the live loop.
      await page.evaluate((towers) => {
        const t = window.__tarpit!;
        t.state!().gold = 5000;
        for (const [c, r, type] of towers as [number, number, never][]) if (!t.buildAt!(c, r, type).ok) throw new Error(`build ${c},${r}`);
        t.startWave!();
      }, TOWERS);
      const out: Record<string, unknown> = {};
      for (const quality of ['full', 'light'] as const) {
        await setQuality(page, quality);
        const samples: { triangles: number; drawCalls: number; enemies: number }[] = [];
        // Keep 40 walkers alive on the road for ten seconds of real time, then read the gauge.
        await page.evaluate(`${VIEW3D}.frameGap(null)`);
        const until = Date.now() + 10_000;
        while (Date.now() < until) {
          await page.evaluate(() => {
            const t = window.__tarpit!, s = t.state!();
            s.lives = 1000;
            if (s.phase === 'setup') t.startWave!();
            for (const e of s.enemies) e.hp = Math.max(e.hp, 100_000);
            const missing = 40 - s.enemies.length;
            if (missing > 0) t.spawnHorde!(missing);
          });
          const snap = await page.evaluate(`(() => { const s = ${VIEW3D}.snapshot(); return { triangles: s.triangles, drawCalls: s.drawCalls }; })()`) as { triangles: number; drawCalls: number };
          samples.push({ ...snap, enemies: await api(page, t => t.state!().enemies.length) });
          await page.waitForTimeout(500);
        }
        const snap = await page.evaluate(`${VIEW3D}.snapshot()`) as ReturnType<View3d['snapshot']>;
        const tri = samples.map((s) => s.triangles).sort((a, b) => a - b);
        out[quality] = {
          medianMs: snap.medianMs, p95Ms: snap.p95Ms, graded: snap.graded, quality: snap.quality,
          trianglesMedian: tri[Math.floor(tri.length / 2)], trianglesMax: tri.at(-1), drawCallsMax: Math.max(...samples.map((s) => s.drawCalls)),
          enemiesMin: Math.min(...samples.map((s) => s.enemies)),
        };
        if (quality === 'full') await page.screenshot({ path: `${OUT}/busy-${name}-${size}.png` });
      }
      busy[name] = out;
      writeFileSync(`${OUT}/busy.json`, JSON.stringify(busy, null, 2));
      expect(Object.keys(out)).toHaveLength(2);
    });
  });
}

// MODE=boards: every other 3D board, before the first wave, still (no wind), on the full setting, upright and
// sideways; run against this checkout and against main's build to show they draw the same.
for (const board of ['meadow', 'riverbend', 'switchback', 'pass'] as const) {
  for (const [name, viewport] of [['upright', { width: 390, height: 844 }], ['sideways', { width: 844, height: 390 }]] as const) {
    test.describe(`board ${board} ${name}`, () => {
      test.use({ viewport, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
      test(`still of ${board} ${name}`, async ({ page }) => {
        test.skip(MODE !== 'boards');
        mkdirSync(OUT, { recursive: true });
        await page.goto(`/?test=1&board=${board}&was=motion&look=3d`, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 90_000 });
        await setQuality(page, 'full');
        await page.waitForTimeout(1500);
        await api(page, t => t.step!(0));
        await page.screenshot({ path: `${OUT}/board-${board}-${name}.png` });
      });
    });
  }
}

// MODE=framing (C5 recheck, the owner's iPhone in Safari on its side with the tab bar showing, about 870 x 300 CSS
// px): level 31 and the Meadow before the first wave at 870 x 300 and 844 x 390, with the camera and the interface's
// rects in framing.json, so scripts/art/citadel/framing.py can say what is on screen and clear of the plates.
const framing: Record<string, unknown> = {};
for (const [w, h] of [[870, 300], [844, 390]] as const) {
  for (const board of ['citadel', 'meadow'] as const) {
    test.describe(`framing ${board} ${w}x${h}`, () => {
      test.use({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
      test(`framing of ${board} at ${w}x${h}`, async ({ page }) => {
        test.skip(MODE !== 'framing');
        mkdirSync(OUT, { recursive: true });
        if (board === 'citadel') await open3d(page);
        else {
          // Campaign level 1 (the Meadow), from the campaign map as level 31 is, so the same interface.
          await page.addInitScript(() => {
            localStorage.setItem('tarpit.look', '3d');
            localStorage.setItem('tarpit.seenBroadsides', '["opening","secondAct","ending"]');
          });
          await page.goto('/?test=1');
          await waitForFirstScreen(page, { showStory: true });
          await press(page, 'title:campaign', true);
          await page.waitForFunction(() => !!window.__tarpit!.uiRects()['title:stop:1']);
          await press(page, 'title:stop:1', true);
          await page.waitForFunction(() => !!window.__tarpit!.uiRects()['title:play']);
          await press(page, 'title:play', true);
          await page.waitForFunction(() => window.__tarpit!.game.scene.isActive('game') || !!window.__tarpit!.uiRects()['title:gotIt']);
          if (!(await page.evaluate(() => window.__tarpit!.game.scene.isActive('game')))) await press(page, 'title:gotIt', true);
          await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 90_000 });
          expect(await api(page, t => t.state!().map.id)).toBe('meadow');
        }
        await setQuality(page, 'full');
        await page.waitForTimeout(1000);
        await api(page, t => t.step!(0));
        await page.screenshot({ path: `${OUT}/framing-${board}-${w}x${h}.png` });
        const f = await frame(page) as Record<string, unknown>;
        f.path = await api(page, t => t.state!().map.path.map((p) => [p.x, p.y]));
        f.cells = await api(page, t => (t.state!().map.buildSites ?? []).map((c) => [c.col, c.row]));
        framing[`${board}-${w}x${h}`] = f;
        writeFileSync(`${OUT}/framing.json`, JSON.stringify(framing, null, 2));
      });
    });
  }
}

// MODE=lcam (the sideways cameras under review, &lcam=, src/game/look3d/citadel/sideways.ts): level 31 on a phone
// on its side under today's camera (a) and each candidate, at 844 x 390 and 870 x 300 (the owner's Safari with its
// tab bar), and for the README's figures at 932 x 430 and 667 x 375: before the first wave (bare-), then round
// five's mid-game set-up (six towers, 18 enemies on the road, the bridge and in the yard, the gate fallen; lcam-).
// The camera, its view rect and the interface's rects go to lcam.json.
const lcamFrames: Record<string, unknown> = {};
for (const [w, h] of [[844, 390], [870, 300], [932, 430], [667, 375]] as const) {
  for (const cam of ['a', 'b', 'c', 'd'] as const) {
    test.describe(`lcam ${cam} ${w}x${h}`, () => {
      test.use({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
      test(`level 31 sideways through ${cam} at ${w}x${h}`, async ({ page }) => {
        test.skip(MODE !== 'lcam');
        mkdirSync(OUT, { recursive: true });
        await page.addInitScript(() => localStorage.setItem('tarpit.look', '3d'));
        await openCitadel(page, true, `&lcam=${cam}`);
        await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 90_000 });
        await setQuality(page, 'full');
        await page.waitForTimeout(800);
        await api(page, t => t.step!(0));
        await page.screenshot({ path: `${OUT}/bare-lcam-${cam}-${w}x${h}.png` });
        lcamFrames[`${cam}-${w}x${h}`] = await frame(page);
        writeFileSync(`${OUT}/lcam.json`, JSON.stringify(lcamFrames, null, 2));
        await setUp(page);
        await page.screenshot({ path: `${OUT}/lcam-${cam}-${w}x${h}.png` });
      });
    });
  }
}
