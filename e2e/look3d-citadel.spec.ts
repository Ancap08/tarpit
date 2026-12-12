import { expect, test, type Page } from '@playwright/test';
import { BOARD_CAMERA } from '../src/game/look3d/camera';
import { SIDEWAYS_CAMERA } from '../src/game/look3d/citadel/sideways';
import { ENEMY_KINDS } from '../src/game/look3d/tables';
import { CITADEL_PATH } from '../src/sim';
import { api, mapPress, press } from './campaign';
import { watch } from './actThreePass';
import { CITADEL_CELLS, expectGateClear, openCitadel } from './citadel';
import { finishDrawing } from './look3d';

// Citadel step C3 (docs/SCOPE-v5.md): level 31 played in grey in the 3D look.
// A player whose stored look is 3D reaches level 31 through the campaign, as
// a player would; on a phone sideways (layout A), upright (the camera the
// owner chose on 2026-12-09) and on the desktop, the test
// builds on all ten cells by tap or click, checks the gate plate and Repair
// cover none of them, starts a wave, checks every enemy's bar hangs over its
// figure at the ground's own height, sees the gate fall in the picture and
// reaches the result screen. With CITADEL_REVIEW=1 it writes the review
// stills to docs/review/citadel-c3/.

type View = { gate: { stage: number; fallen: number; outward: boolean } | null; towers: number; enemies: number; frames: number };
const view = (page: Page) => page.evaluate(() => window.__tarpit!.look3d!() as unknown as View);

/** Open level 31 in 3D: the stored look is 3D (?test=1 alone would play Classic). */
async function openCitadel3d(page: Page, touch: boolean, query = ''): Promise<void> {
  await page.addInitScript(() => localStorage.setItem('tarpit.look', '3d'));
  await openCitadel(page, touch, query);
  await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 90_000 });
  expect(await page.evaluate(() => ({ map: window.__tarpit!.state!().map.id, look3d: !!window.__tarpit!.look3d?.(), canvas: !!document.querySelector('canvas[data-look="3d"]') })))
    .toEqual({ map: 'citadel', look3d: true, canvas: true });
}

/** The camera the running game sees the board through. */
const cameraSpec = (page: Page) => page.evaluate(() => {
  const scene = window.__tarpit!.game.scene.getScene('game') as unknown as { boardLayout: { camera: { spec: unknown } } };
  return JSON.parse(JSON.stringify(scene.boardLayout.camera.spec)) as Record<string, unknown>;
});

/** Pick the Longbow and build on every one of the ten cells by tap (two taps on touch: the first shows it, the second builds) or click. */
async function buildEverywhere(page: Page, touch: boolean): Promise<void> {
  // Gold for all ten (the level starts with 290); the rules are not under test here.
  await api(page, t => { t.state().gold = 5000; });
  await press(page, 'bar:longbow', touch);
  for (const cell of CITADEL_CELLS) {
    await mapPress(page, cell.col, cell.row, touch);
    if (touch) await mapPress(page, cell.col, cell.row, touch);
  }
  if (!touch) await page.keyboard.press('Escape');
  const key = (c: { col: number; row: number }) => `${c.col},${c.row}`;
  const built = await api(page, t => t.state().towers.map(tower => ({ ...tower.cell })));
  expect(built.map(key).sort()).toEqual(CITADEL_CELLS.map(key).sort());
  await api(page, t => t.step(1));
  expect((await view(page)).towers).toBe(10);
}

/**
 * Every enemy's bar hangs where the view says its figure's head is: over the ground's own height at
 * its spot (the low road, the climbs, the terraces, the bridge, the yard), not at the board's 0.
 */
async function barsAtGroundHeight(page: Page): Promise<number[]> {
  const kinds = Object.fromEntries(Object.entries(ENEMY_KINDS).map(([type, k]) => [type, k.altitude + k.top * k.scale]));
  const out = await page.evaluate(({ kinds, path }) => {
    const t = window.__tarpit!;
    type P = { x: number; y: number };
    const scene = t.game.scene.getScene('game') as unknown as { boardLayout: { heightAt(p: P): number; camera: { project(p: P, h: number): P } } };
    const layout = scene.boardLayout;
    const along = (distance: number): P => {
      let left = distance;
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1], b = path[i], length = Math.hypot(b.x - a.x, b.y - a.y);
        if (left <= length) return { x: a.x + ((b.x - a.x) * left) / length, y: a.y + ((b.y - a.y) * left) / length };
        left -= length;
      }
      return path[path.length - 1];
    };
    const heights: number[] = [], wrong: string[] = [];
    for (const enemy of t.state!().enemies) {
      const bar = t.look3dBar!(enemy.id);
      const head = kinds[enemy.type];
      if (!bar || head === undefined || enemy.distance <= 0) continue;
      // The road's centre line: each figure walks a lane a few px to its side, and rounds corners on a curve.
      const at = along(enemy.distance);
      const ground = layout.heightAt(at);
      heights.push(Math.round(ground));
      const expected = layout.camera.project(at, ground + head), flat = layout.camera.project(at, head);
      if (Math.hypot(bar.x - expected.x, bar.y - expected.y) > 16) wrong.push(`${enemy.type} at ${Math.round(at.x)},${Math.round(at.y)} (${Math.round(ground)} high): bar ${Math.round(bar.x)},${Math.round(bar.y)} vs ${Math.round(expected.x)},${Math.round(expected.y)}`);
      // Where the ground stands well up, the bar is nearer its head over that ground than over the board's 0.
      if (ground > 20 && Math.hypot(bar.x - flat.x, bar.y - flat.y) < Math.hypot(bar.x - expected.x, bar.y - expected.y)) wrong.push(`${enemy.type} at ${Math.round(at.x)},${Math.round(at.y)} drawn at height 0`);
    }
    return { heights, wrong };
  }, { kinds, path: CITADEL_PATH as { x: number; y: number }[] });
  expect(out.wrong).toEqual([]);
  return out.heights;
}

/** Review stills, only when asked for. */
async function still(page: Page, name: string): Promise<void> {
  if (!process.env.CITADEL_REVIEW) return;
  await api(page, t => t.step(0));
  await page.screenshot({ path: `docs/review/citadel-c3/${name}.png` });
}

async function playThrough(page: Page, touch: boolean, name: string): Promise<void> {
  const errors = watch(page);
  await expectGateClear(page);
  await still(page, `${name}-setup`);
  await buildEverywhere(page, touch);
  await still(page, `${name}-built`);
  // The gate stands whole before the wave.
  expect((await view(page)).gate).toEqual({ stage: 0, fallen: 0, outward: false });
  await press(page, 'startWave', touch);
  expect(await api(page, t => t.state().phase)).toBe('wave');
  // Let the wave walk the whole road, sampling the bars as it goes: every height of the road is walked.
  // Ten towers would stop it on the low road, so the walkers are kept alive (the rules are not under test here).
  const heights = new Set<number>();
  for (let i = 0; i < 16; i++) {
    await api(page, t => {
      const s = t.state();
      s.lives = 1000;
      for (const enemy of s.enemies) enemy.hp = Math.max(enemy.hp, 100_000);
      t.step(60);
    });
    for (const h of await barsAtGroundHeight(page)) heights.add(h);
    if (i === 8) await still(page, `${name}-wave`);
  }
  // The low road, the first terrace and the top terrace and bridge are walked (the yard only if a walker gets that far).
  expect([...heights]).toEqual(expect.arrayContaining([0, 24, 48]));
  // The gate takes damage, and falls in the picture when the rules say it has.
  if (!await api(page, t => t.state().gate!.fallen)) {
    await api(page, t => { const gate = t.state().gate!; gate.hp = Math.min(gate.hp, gate.maxHp * 0.3); t.step(1); });
    // Broken: it leans back a little.
    const broken = (await view(page)).gate!;
    expect(broken.stage).toBe(2);
    expect(broken.fallen).toBeGreaterThan(0);
    expect(broken.fallen).toBeLessThan(0.1);
    await api(page, t => { t.state().gate!.hp = 1; });
  }
  // Six drawn frames' worth of rules a poll (F4): the gate falls 375 ticks after it is set to 1 HP. At 5 ticks a poll
  // that was 75 drawn frames, which in software (as CI draws) took 25.8 s on the desktop, 41.6 s upright and 54.7 s
  // sideways at DPR 3 on the Mac, and timed out at 60 s on CI's nightly runs (2026-12-09 to 12-12). The rules are the
  // same per tick; only the number of frames drawn on the way changes.
  await page.waitForFunction(() => {
    const t = window.__tarpit!;
    t.state!().lives = 1000;
    // A wave cleared before anything reached the gate: the next one.
    if (t.state!().phase === 'setup') t.startWave!();
    t.step!(30);
    return t.state!().gate!.fallen;
  }, undefined, { timeout: 60_000, polling: 50 });
  // The fall takes 0.6 s of drawn frames.
  await page.waitForFunction(() => {
    window.__tarpit!.step!(0);
    return (window.__tarpit!.look3d!() as unknown as View).gate?.fallen === 1;
  }, undefined, { timeout: 30_000, polling: 100 });
  expect((await view(page)).gate?.stage).toBe(3);
  await still(page, `${name}-gate-fallen`);
  // To the result screen: the town's lives run out.
  await api(page, t => { t.state().lives = 1; });
  await page.waitForFunction(() => {
    const t = window.__tarpit!;
    t.step!(30);
    return t.state!().phase === 'lost' || t.state!().phase === 'won';
  }, undefined, { timeout: 60_000, polling: 50 });
  await page.waitForFunction(() => !!window.__tarpit!.uiRects().menu, undefined, { timeout: 30_000 });
  await still(page, `${name}-result`);
  expect(errors).toEqual([]);
  await finishDrawing(page);
}

test.describe('level 31 in grey in the 3D look', () => {
  test('on the desktop (mouse)', async ({ page }) => {
    test.setTimeout(240_000);
    await openCitadel3d(page, false);
    expect(await api(page, t => t.layout())).toBe('landscape');
    await playThrough(page, false, 'desktop-960x580');
  });

  test.describe('on a phone on its side (layout A, touch)', () => {
    test.use({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    test('builds on every cell by tap and plays to the result', async ({ page }) => {
      test.setTimeout(240_000);
      await openCitadel3d(page, true);
      expect(await page.evaluate(() => !!(window.__tarpit!.game.scene.getScene('game') as unknown as { boardLayout: { frame?: unknown } }).boardLayout.frame)).toBe(true);
      // The running game's camera is level 31's sideways phone camera (c, 2026-12-09).
      expect(await cameraSpec(page)).toEqual(JSON.parse(JSON.stringify(SIDEWAYS_CAMERA)));
      await playThrough(page, true, 'sideways-844x390');
    });
  });

  test.describe('on a phone upright (touch)', () => {
    test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    test('builds on every cell by tap and plays to the result', async ({ page }) => {
      test.setTimeout(240_000);
      await openCitadel3d(page, true);
      expect(await api(page, t => t.layout())).toBe('portrait');
      await playThrough(page, true, 'upright-390x844');
    });

    // The camera in the running game is the chosen one (index.ts build() -> cameraOf), and the old &cam= switch does nothing.
    for (const cam of ['', 'a', 'b', 'c', 'd', 'zzz']) {
      test(`is seen through the chosen camera, with ${cam ? `&cam=${cam}` : 'no &cam='}`, async ({ page }) => {
        test.setTimeout(120_000);
        await openCitadel3d(page, true, cam ? `&cam=${cam}` : '');
        expect(await api(page, t => t.layout())).toBe('portrait');
        const spec = await page.evaluate(() => {
          const scene = window.__tarpit!.game.scene.getScene('game') as unknown as { boardLayout: { camera: { spec: unknown } } };
          return JSON.parse(JSON.stringify(scene.boardLayout.camera.spec)) as Record<string, unknown>;
        });
        expect(spec).toMatchObject({ fov: 20, position: { x: 2277, y: 2075, z: 397 }, target: { x: 480, y: 0, z: 240 } });
        await finishDrawing(page);
      });
    }
  });

  // Citadel C5 follow-up: level 31 on a phone on its side is seen through the camera the owner chose (c, 2026-12-09,
  // src/game/look3d/citadel/sideways.ts), on his phone and on his Safari with its tab bar (870 x 300). The `&lcam=`
  // review switch is gone: any value changes nothing.
  for (const viewport of [{ width: 844, height: 390 }, { width: 870, height: 300 }]) {
    test.describe(`on a phone on its side, ${viewport.width} x ${viewport.height}, level 31's camera (touch)`, () => {
      test.use({ viewport, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
      test('is seen through the chosen camera and builds on every cell by tap, with the gate plate and Repair clear', async ({ page }) => {
        test.setTimeout(180_000);
        const errors = watch(page);
        await openCitadel3d(page, true);
        expect(await api(page, t => t.layout())).toBe('landscape');
        expect(await cameraSpec(page)).toEqual(JSON.parse(JSON.stringify(SIDEWAYS_CAMERA)));
        await expectGateClear(page);
        await buildEverywhere(page, true);
        expect(errors).toEqual([]);
        // The review still (CITADEL_REVIEW=1): ten towers built, before the wave, at the phone's own scale.
        if (process.env.CITADEL_REVIEW) {
          await api(page, t => t.step(0));
          await page.screenshot({ path: `docs/review/citadel-c5/sideways-c-in-game-${viewport.width}x${viewport.height}.png` });
        }
        await finishDrawing(page);
      });
    });
  }

  test.describe('on a phone on its side, &lcam= changes nothing (touch)', () => {
    test.use({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    for (const cam of ['a', 'b', 'c', 'd', 'zzz']) {
      test(`&lcam=${cam} is the same camera as without it`, async ({ page }) => {
        test.setTimeout(120_000);
        await openCitadel3d(page, true, `&lcam=${cam}`);
        expect(await cameraSpec(page)).toEqual(JSON.parse(JSON.stringify(SIDEWAYS_CAMERA)));
        await finishDrawing(page);
      });
    }
  });

  test('on the desktop &lcam= changes nothing', async ({ page }) => {
    test.setTimeout(120_000);
    await openCitadel3d(page, false, '&lcam=c');
    expect(await api(page, t => t.layout())).toBe('landscape');
    expect(await cameraSpec(page)).toEqual(JSON.parse(JSON.stringify(BOARD_CAMERA)));
    await finishDrawing(page);
  });

  // The chosen camera on a short and a tall phone: the same picture in the map box, a narrower or wider canvas around it.
  for (const viewport of [{ width: 360, height: 640 }, { width: 430, height: 932 }]) {
    test.describe(`on a phone upright, ${viewport.width} x ${viewport.height} (touch)`, () => {
      test.use({ viewport, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
      test('builds on every cell by tap, with the gate plate and Repair clear', async ({ page }) => {
        test.setTimeout(180_000);
        const errors = watch(page);
        await openCitadel3d(page, true);
        expect(await api(page, t => t.layout())).toBe('portrait');
        await expectGateClear(page);
        await buildEverywhere(page, true);
        expect(errors).toEqual([]);
        await finishDrawing(page);
      });
    });
  }
});

// The verifier's must-fix (docs/review/citadel-c3/verify-sonnet-c3-2026-12-09.md, finding 1): every effect
// stands on the citadel's ground. The Specials' and the shots' marks are sampled against the relief in
// src/game/look3d/citadel/effects.test.ts; here the view's own pieces are, in the browser: a tower's reach,
// the selection ring, the cell mark, the guards, the barrier, every shot's start and end, and the Specials'
// marks and pools as the view draws them, on the low road, a terrace, the bridge and the plateau.

/** On the road: the low road, the first terrace, the bridge over the ravine, the yard on the plateau. */
const PLACES = [
  { name: 'low-road', x: 700, y: 424, height: 0 },
  { name: 'terrace', x: 700, y: 320, height: 24 },
  { name: 'bridge', x: 700, y: 222, height: 48 },
  { name: 'plateau', x: 290, y: 44, height: 48 },
] as const;

type Over = Record<string, { n: number; low: number; high: number }>;

/** How far over the ground under it each kind of piece the view draws now stands (sim px): the lowest and highest of its points. */
function overGround(page: Page): Promise<Over> {
  return page.evaluate(() => {
    type V3 = { x: number; y: number; z: number };
    type O = { visible: boolean; parent: O | null; position: V3; children: O[]; geometry?: { attributes: { position: { array: ArrayLike<number> } } }; matrixWorld: { elements: number[] }; updateWorldMatrix(a: boolean, b: boolean): void };
    type F = { from: V3; to: V3; holder: O };
    const scene = window.__tarpit!.game.scene.getScene('game') as unknown as { view3d: {
      layout: { heightAtXY(x: number, y: number): number }; rings: O[]; selectMark: O; cellMark: O; flights: F[]; machines: { flights: F[] };
      fx: { time: number; marks: { mesh: O; born: number; life: number }[]; specials: { zones: Map<number, Record<string, O | undefined>> } };
      blockers: { guards: Map<number, { root: O }>; barrier: O | null };
    } };
    const v = scene.view3d, ground = (x: number, z: number) => v.layout.heightAtXY(x, z), out: Over = {};
    const add = (kind: string, over: number) => {
      const o = out[kind] ??= { n: 0, low: Infinity, high: -Infinity };
      o.n++;
      o.low = Math.min(o.low, over);
      o.high = Math.max(o.high, over);
    };
    const shown = (o: O | null | undefined): o is O => {
      for (let a = o; a; a = a.parent) if (!a.visible) return false;
      return !!o;
    };
    const mesh = (kind: string, m: O | null | undefined) => {
      if (!shown(m) || !m.geometry) return;
      m.updateWorldMatrix(true, false);
      const p = m.geometry.attributes.position.array, e = m.matrixWorld.elements;
      for (let i = 0; i < p.length; i += 3) {
        const x = p[i], y = p[i + 1], z = p[i + 2];
        const wx = e[0] * x + e[4] * y + e[8] * z + e[12], wy = e[1] * x + e[5] * y + e[9] * z + e[13], wz = e[2] * x + e[6] * y + e[10] * z + e[14];
        add(kind, wy - ground(wx, wz));
      }
    };
    const point = (kind: string, p: V3) => add(kind, p.y - ground(p.x, p.z));
    for (const ring of v.rings) if (shown(ring)) for (const child of ring.children) mesh('reach', child);
    if (shown(v.selectMark)) point('selected', v.selectMark.position);
    if (shown(v.cellMark)) point('cell mark', v.cellMark.position);
    for (const m of v.fx.marks) if (v.fx.time >= m.born && v.fx.time - m.born < m.life) mesh('mark', m.mesh);
    for (const zone of v.fx.specials.zones.values()) {
      mesh('pool', zone.pool);
      mesh('pool rim', zone.rim);
      mesh('burnt ground', zone.char);
      mesh('burnt glow', zone.light);
      mesh('burnt edge', zone.edge);
    }
    for (const guard of v.blockers.guards.values()) if (shown(guard.root)) point('guard', guard.root.position);
    if (shown(v.blockers.barrier)) point('barricade', v.blockers.barrier.position);
    for (const flight of [...v.flights, ...v.machines.flights]) {
      if (!shown(flight.holder)) continue;
      point('shot start', flight.from);
      point('shot end', flight.to);
    }
    return out;
  });
}

/** What each kind may stand over the ground (sim px): marks a hair over it, figures and pieces on it, shots from a tower's top to a chest. */
const OVER: Record<string, [number, number]> = {
  reach: [0.5, 1.5], selected: [1.39, 1.41], 'cell mark': [1.19, 1.21], mark: [1, 1.6], pool: [1.1, 1.3], 'pool rim': [1.2, 1.4],
  'burnt ground': [1.1, 1.2], 'burnt glow': [1.3, 1.4], 'burnt edge': [1.1, 1.2], guard: [-0.01, 2], barricade: [-0.01, 0.5],
  'shot start': [5, 150], 'shot end': [0, 80],
};

function expectOnGround(over: Over, kinds: string[], where: string): void {
  for (const kind of kinds) {
    expect(over[kind]?.n ?? 0, `${where}: no ${kind} drawn`).toBeGreaterThan(0);
    const [low, high] = OVER[kind];
    expect(over[kind].low, `${where}: ${kind} lowest`).toBeGreaterThanOrEqual(low);
    expect(over[kind].high, `${where}: ${kind} highest`).toBeLessThanOrEqual(high);
  }
}

test('every effect stands on the ground: reach, selection, cell mark, shots, guards, barricade and the Specials on the low road, a terrace, the bridge and the plateau', async ({ page }) => {
  test.setTimeout(240_000);
  await openCitadel3d(page, false);
  const errors = watch(page);
  await api(page, t => { t.state().gold = 50_000; });
  // The cell mark under the pointer as a Cannon is placed, on a bastion (high) and on a low cell.
  await press(page, 'bar:cannon', false);
  for (const cell of CITADEL_CELLS.slice(0, 2)) {
    const at = await page.evaluate(([col, row]) => window.__tarpit!.cellToPage(col, row), [cell.col, cell.row]);
    await page.mouse.move(at.x, at.y);
    await api(page, t => t.step(0));
    expectOnGround(await overGround(page), ['cell mark'], `cell ${cell.col},${cell.row}`);
  }
  await page.keyboard.press('Escape');
  // Every kind of tower on the ten cells, at every height.
  const types = ['cannon', 'longbow', 'mortar', 'tarpit', 'firepot', 'musketeer'] as const;
  await page.evaluate(([cells, types]) => cells.forEach((cell, i) => {
    if (!window.__tarpit!.buildAt!(cell.col, cell.row, types[i % types.length]).ok) throw new Error(`no tower on ${cell.col},${cell.row}`);
  }), [CITADEL_CELLS.map((c) => ({ col: c.col, row: c.row })), [...types]] as const);
  // Each tower's reach and selection ring, by clicking it.
  for (const cell of CITADEL_CELLS) {
    await mapPress(page, cell.col, cell.row, false);
    await api(page, t => t.step(0));
    expectOnGround(await overGround(page), ['reach', 'selected'], `tower on ${cell.col},${cell.row}`);
    await page.keyboard.press('Escape');
  }
  // Shots from every tower at walkers along the whole road.
  await press(page, 'startWave', false);
  const shots: Over = {};
  for (let i = 0; i < 40; i++) {
    await api(page, t => {
      const s = t.state();
      s.lives = 1000;
      for (const enemy of s.enemies) enemy.hp = Math.max(enemy.hp, 100_000);
      t.step(12);
    });
    for (const [kind, o] of Object.entries(await overGround(page))) {
      if (!kind.startsWith('shot')) continue;
      const all = shots[kind] ??= { n: 0, low: Infinity, high: -Infinity };
      all.n += o.n;
      all.low = Math.min(all.low, o.low);
      all.high = Math.max(all.high, o.high);
    }
  }
  expectOnGround(shots, ['shot start', 'shot end'], 'shots');
  // The Specials at each place, one at a time on a board cleared of walkers and of the last one's marks.
  for (const place of PLACES) {
    for (const type of ['keg', 'tarBarrel', 'fireArrows', 'guards', 'barricade'] as const) {
      const result = await page.evaluate(([type, x, y]) => {
        const t = window.__tarpit!, s = t.state!();
        s.enemies.length = 0;
        s.zones.length = 0;
        s.blockers.length = 0;
        t.step!(30);
        // Walkers cleared, the wave can end: the next one is started (the rules are not under test here).
        if (t.state!().phase === 'setup') t.startWave!();
        s.lives = 1000;
        s.enemies.length = 0;
        s.specialCharges = 9;
        s.lastSpecialTick = -1;
        return t.useSpecialAt!(type, x, y);
      }, [type, place.x, place.y] as const);
      expect(result.ok, `${type} at ${place.name}: ${JSON.stringify(result)}`).toBe(true);
      // The Keg's marks at their full size; the barrel landed and the pool spread; the arrows struck; the guards in place, the barrier down.
      await page.evaluate((ticks) => { const t = window.__tarpit!; t.state!().enemies.length = 0; t.step!(ticks); }, type === 'keg' ? 14 : 70);
      const kinds = { keg: ['mark'], tarBarrel: ['pool', 'pool rim'], fireArrows: ['burnt ground', 'burnt glow', 'burnt edge'], guards: ['guard'], barricade: ['barricade'] }[type];
      expectOnGround(await overGround(page), kinds, `${type} at ${place.name}`);
      // Review stills (CITADEL_REVIEW=1) on the bridge and the terrace: specials-bridge-terrace-960x580.jpg is put together from them.
      if (process.env.CITADEL_REVIEW && (place.name === 'bridge' || place.name === 'terrace')) {
        const at = await page.evaluate(([x, y]) => window.__tarpit!.worldToPage(x, y), [place.x, place.y]);
        const path = `docs/review/citadel-c3/specials/${place.name}-${type}.png`;
        await page.screenshot({ path, clip: { x: Math.round(at.x - 200), y: Math.round(at.y - 150), width: 400, height: 260 } });
      }
    }
  }
  expect(errors).toEqual([]);
  await finishDrawing(page);
});

test('review stills: the gate whole, broken and fallen, close up', async ({ page }) => {
  test.skip(!process.env.CITADEL_REVIEW, 'review stills only');
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await openCitadel3d(page, false);
  const at = await page.evaluate(() => {
    const t = window.__tarpit!, gate = t.state!().gate!;
    return t.worldToPage(gate.x, gate.y);
  });
  const clip = { x: Math.round(at.x - 190), y: Math.round(at.y - 170), width: 380, height: 260 };
  const shot = async (name: string) => {
    await api(page, t => t.step(0));
    await page.screenshot({ path: `docs/review/citadel-c3/${name}.png`, clip });
  };
  await shot('gate-1-whole');
  await api(page, t => { const gate = t.state().gate!; gate.hp = gate.maxHp * 0.3; });
  await shot('gate-2-broken');
  await api(page, t => { const gate = t.state().gate!; gate.hp = 0; gate.fallen = true; });
  // The fall takes 0.6 s of drawn frames.
  await page.waitForFunction(() => {
    window.__tarpit!.step!(0);
    return (window.__tarpit!.look3d!() as unknown as View).gate?.fallen === 1;
  }, undefined, { timeout: 30_000, polling: 100 });
  await shot('gate-3-fallen');
  await finishDrawing(page);
});

// Citadel finishing batch F4, level 31's open items in the 3D look: the gate's damage stages, a Repair pressed by tap
// and what the picture does with it, and both result screens over the 3D board, upright on a phone.
test.describe('level 31 in the 3D look: gate damage, Repair and the result screens (F4)', () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  type Stage = { stage: number; hp: number; gold: number; bought: boolean };
  const gateNow = (page: Page) => page.evaluate(() => {
    const t = window.__tarpit!, s = t.state!();
    t.step!(0);
    return { stage: (t.look3d!() as unknown as View).gate!.stage, hp: s.gate!.hp, gold: s.gold, bought: !!s.boughtRepair };
  }) as Promise<Stage>;

  test('the gate is drawn worn and broken by its health, and a tapped Repair mends it in the picture', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = watch(page);
    await openCitadel3d(page, true);
    expect((await gateNow(page)).stage).toBe(0);
    const max = await api(page, t => t.state().gate!.maxHp);
    // Worn, then broken, as the health falls; the rules' health is what the picture follows.
    await api(page, t => { t.state().gate!.hp = Math.floor(t.state().gate!.maxHp * 0.6); });
    expect((await gateNow(page)).stage).toBe(1);
    await api(page, t => { t.state().gate!.hp = Math.floor(t.state().gate!.maxHp * 0.3); });
    const broken = await gateNow(page);
    expect(broken.stage).toBe(2);
    // Repair by tap, between waves, with the gold for it.
    await api(page, t => { t.state().gold = 500; });
    await press(page, 'repair', true);
    const mended = await gateNow(page);
    const { repairHp, repairCost } = await api(page, t => t.state().level!.gate!);
    expect(mended.hp).toBe(Math.min(max, broken.hp + repairHp));
    expect(mended.gold).toBe(500 - repairCost);
    expect(mended.bought).toBe(true);
    expect(mended.stage, 'the picture steps back from broken').toBeLessThan(2);
    // Too little gold: Repair is refused and nothing changes.
    await api(page, t => { const s = t.state(); s.gate!.hp = Math.floor(s.gate!.maxHp * 0.3); s.gold = s.level!.gate!.repairCost - 1; });
    const before = await gateNow(page);
    await press(page, 'repair', true);
    expect(await gateNow(page)).toEqual(before);
    expect(errors).toEqual([]);
  });

  for (const outcome of ['won', 'lost'] as const) {
    test(`the ${outcome === 'won' ? 'win' : 'loss'} screen shows over the 3D board with its stars`, async ({ page }) => {
      test.setTimeout(120_000);
      const errors = watch(page);
      await openCitadel3d(page, true);
      const frames = (await view(page)).frames;
      await page.evaluate((outcome) => {
        const t = window.__tarpit!, s = t.state!();
        if (outcome === 'won') {
          // The last wave cleared with the gate standing and every life kept: three stars.
          s.wave = s.level!.waves.length;
          s.phase = 'won';
        } else {
          s.lives = 0;
          s.phase = 'lost';
        }
        t.step!(0);
      }, outcome);
      await page.waitForFunction(() => window.__tarpit!.screen!() === 'result' && !!window.__tarpit!.uiRects().menu, undefined, { timeout: 30_000 });
      const stars = await page.evaluate(() => window.__tarpit!.campaignLabels!().filter(l => / of \d stars$/.test(l.text)).map(l => l.text));
      // A loss shows no star row.
      expect(stars).toEqual(outcome === 'won' ? ['3 of 3 stars'] : []);
      // The board is still drawn under the result.
      await page.waitForFunction((n) => ((window.__tarpit!.look3d!() as unknown as View).frames ?? 0) > n, frames, { timeout: 30_000 });
      expect(errors).toEqual([]);
    });
  }
});
