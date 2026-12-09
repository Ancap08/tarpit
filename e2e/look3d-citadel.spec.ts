import { expect, test, type Page } from '@playwright/test';
import { ENEMY_KINDS } from '../src/game/look3d/tables';
import { CITADEL_PATH } from '../src/sim';
import { api, mapPress, press } from './campaign';
import { watch } from './actThreePass';
import { CITADEL_CELLS, expectGateClear, openCitadel } from './citadel';
import { finishDrawing } from './look3d';

// Citadel step C3 (docs/SCOPE-v5.md): level 31 played in grey in the 3D look.
// A player whose stored look is 3D reaches level 31 through the campaign, as
// a player would; on a phone sideways (layout A), upright under each of the
// three cameras under review (&cam=a|b|c), and on the desktop, the test
// builds on all ten cells by tap or click, checks the gate plate and Repair
// cover none of them, starts a wave, checks every enemy's bar hangs over its
// figure at the ground's own height, sees the gate fall in the picture and
// reaches the result screen. With CITADEL_REVIEW=1 it writes the review
// stills to docs/review/citadel-c3/.

type View = { gate: { stage: number; fallen: number } | null; towers: number; enemies: number; frames: number };
const view = (page: Page) => page.evaluate(() => window.__tarpit!.look3d!() as unknown as View);

/** Open level 31 in 3D: the stored look is 3D (?test=1 alone would play Classic). */
async function openCitadel3d(page: Page, touch: boolean, cam?: string): Promise<void> {
  await page.addInitScript(() => localStorage.setItem('tarpit.look', '3d'));
  await openCitadel(page, touch, cam ? `&cam=${cam}` : '');
  await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 90_000 });
  expect(await page.evaluate(() => ({ map: window.__tarpit!.state!().map.id, look3d: !!window.__tarpit!.look3d?.(), canvas: !!document.querySelector('canvas[data-look="3d"]') })))
    .toEqual({ map: 'citadel', look3d: true, canvas: true });
}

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
  expect((await view(page)).gate).toEqual({ stage: 0, fallen: 0 });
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
  await page.waitForFunction(() => {
    const t = window.__tarpit!;
    t.state!().lives = 1000;
    // A wave cleared before anything reached the gate: the next one.
    if (t.state!().phase === 'setup') t.startWave!();
    t.step!(5);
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
      await playThrough(page, true, 'sideways-844x390');
    });
  });

  for (const cam of ['a', 'b', 'c'] as const) {
    test.describe(`on a phone upright, camera ${cam} (touch)`, () => {
      test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
      test('builds on every cell by tap and plays to the result', async ({ page }) => {
        test.setTimeout(240_000);
        await openCitadel3d(page, true, cam);
        expect(await api(page, t => t.layout())).toBe('portrait');
        await playThrough(page, true, `upright-${cam}-390x844`);
      });
    });
  }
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
