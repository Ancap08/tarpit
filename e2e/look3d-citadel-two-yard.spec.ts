import { expect, test, type Page } from '@playwright/test';
import { deltaE } from '../src/game/look3d/contrast';
import { CITADEL_TWO, positionAlongPath } from '../src/sim';
import { api } from './campaign';
import { openTierTwo, stillTwo } from './citadelTwo';

// Step T1 fix round: level 32's yard road behind the wall in the 3D look. In each view it is drawn so a player can
// tell it from the plateau (the road's colour against the ground beside it, as level 31's "the road and the yard's
// road stand out" measures it: CIE76 colour difference in drawn pixels, contrast.ts), and the road from the gate to
// the keep's door, with a walker's head 40 px over it, is on the page and under no control.

type P = { x: number; y: number; h: number };
const VIEW = `window.__tarpit.game.scene.getScene('game').view3d`;
const GATE = 816, END = 976;

async function open3d(page: Page, touch: boolean): Promise<void> {
  await page.addInitScript(() => localStorage.setItem('tarpit.look', '3d'));
  await openTierTwo(page, touch, '');
  await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 90_000 });
}

const heights = (page: Page, points: { x: number; y: number }[]) => page.evaluate((points) => {
  const scene = window.__tarpit!.game.scene.getScene('game') as unknown as { boardLayout: { heightAt(p: { x: number; y: number }): number } };
  return points.map((p) => scene.boardLayout.heightAt(p));
}, points);
const hidden = (page: Page, points: P[]) => page.evaluate(`${VIEW}.citadelSight(${JSON.stringify(points)})`).then((s) => (s as { art: boolean[] }).art);
const colours = (page: Page, points: P[]) => page.evaluate(`${VIEW}.drawnColours(${JSON.stringify(points)})`) as Promise<([number, number, number] | null)[]>;

/** The road every `step` px from `from` to `to`, with its direction. */
function road(step: number, from: number, to: number) {
  const out: { d: number; x: number; y: number; dir: { x: number; y: number } }[] = [];
  for (let d = from; d <= to; d += step) {
    const p = positionAlongPath(CITADEL_TWO, d), q = positionAlongPath(CITADEL_TWO, Math.min(END, d + 1)), r = positionAlongPath(CITADEL_TWO, Math.max(0, d - 1));
    const l = Math.hypot(q.x - r.x, q.y - r.y) || 1;
    out.push({ d, x: p.x, y: p.y, dir: { x: (q.x - r.x) / l, y: (q.y - r.y) / l } });
  }
  return out;
}

/** Median colour difference between the road's centre and level ground 36 px to a side, outside the wall and in the yard. */
async function contrast(page: Page) {
  // Outside: the low road (not the ramp, the stair or their corners). Yard: past the gate's passage.
  const samples = [...road(12, 24, 560), ...road(3, GATE + 24, END - 6)];
  const sides = samples.flatMap((r) => [-36, 36].map((o) => ({ x: r.x - r.dir.y * o, y: r.y + r.dir.x * o })));
  const hc = await heights(page, samples), hs = await heights(page, sides);
  const points: P[] = [...samples.map((r, i) => ({ x: r.x, y: r.y, h: hc[i] })), ...sides.map((s, i) => ({ ...s, h: hs[i] }))];
  const away = await hidden(page, points.map((p) => ({ ...p, h: p.h + 1 })));
  const drawn = await colours(page, points);
  const yard: number[] = [], outside: number[] = [];
  samples.forEach((r, i) => {
    const centre = drawn[i];
    if (!centre || away[i]) return;
    const near = [0, 1].map((k) => samples.length + 2 * i + k).filter((k) => drawn[k] && !away[k] && Math.abs(points[k].h - hc[i]) < 0.5);
    if (!near.length) return;
    (r.d > GATE ? yard : outside).push(Math.min(...near.map((k) => deltaE(centre, drawn[k]!))));
  });
  const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return Math.round(s[Math.floor(s.length / 2)] * 10) / 10; };
  return { outside: median(outside), yard: median(yard), samples: { outside: outside.length, yard: yard.length } };
}

/** The yard's road every 8 px, at the ground and at a walker's head: off the page, under a control, or hidden behind the wall. */
async function yardInView(page: Page) {
  const pts = road(8, GATE, END);
  const hs = await heights(page, pts);
  const away = await hidden(page, pts.map((p, i) => ({ x: p.x, y: p.y, h: hs[i] + 1 })));
  const out = await page.evaluate(({ pts, hs }) => {
    const t = window.__tarpit!;
    const scene = t.game.scene.getScene('game') as unknown as { boardLayout: { camera: { project(p: { x: number; y: number }, h: number): { x: number; y: number } } } };
    const rects = Object.entries(t.uiRects() as Record<string, { x: number; y: number; width: number; height: number }>);
    const problems: string[] = [];
    pts.forEach((p, i) => {
      for (const [what, h] of [['road', hs[i]], ['head', hs[i] + 40]] as const) {
        const c = scene.boardLayout.camera.project(p, h), q = t.canvasToPage(c.x, c.y);
        if (q.x < 0 || q.y < 0 || q.x > innerWidth || q.y > innerHeight) problems.push(`${what} at ${p.d} off the page`);
        for (const [key, r] of rects) if (c.x > r.x && c.x < r.x + r.width && c.y > r.y && c.y < r.y + r.height) problems.push(`${what} at ${p.d} under ${key}`);
      }
    });
    return problems;
  }, { pts, hs });
  // How large the yard is on the page, CSS px: the gate's foot to the road's turn, and a walker's 40 px.
  const tall = await page.evaluate(({ a, b, h }) => {
    const t = window.__tarpit!;
    const scene = t.game.scene.getScene('game') as unknown as { boardLayout: { camera: { project(p: { x: number; y: number }, h: number): { x: number; y: number } } } };
    const at = (p: { x: number; y: number }, z: number) => { const c = scene.boardLayout.camera.project(p, z); return t.canvasToPage(c.x, c.y); };
    const apart = (p: { x: number; y: number }, q: { x: number; y: number }) => Math.round(Math.hypot(p.x - q.x, p.y - q.y));
    return { leg: apart(at(a, h), at(b, h)), walker: apart(at(b, h), at(b, h + 40)) };
  }, { a: { x: 576, y: 112 }, b: { x: 576, y: 64 }, h: hs[0] });
  return { problems: out, hidden: pts.filter((_, i) => away[i]).map((p) => p.d - GATE), of: pts.length, ...tall };
}

/** Walkers spread along the yard, for the stills. */
async function walkersInYard(page: Page): Promise<void> {
  await api(page, t => {
    const s = t.state();
    s.lives = 1000;
    t.startWave();
    for (let i = 0; i < 60 && s.enemies.length < 6; i++) t.step(15);
    // The gate down, so walkers may stand past it.
    s.gate!.hp = 0;
    s.gate!.fallen = true;
    s.enemies.slice(0, 6).forEach((e, i) => { e.distance = 828 + i * 26; });
    // The view draws a tick behind the sim: two ticks, so the figures stand where they are.
    t.step(1);
    t.step(1);
  });
  await page.waitForTimeout(600);
  const at = await api(page, t => t.state().enemies.slice(0, 6).map(e => Math.round(e.distance)));
  expect(Math.min(...at), `walkers at ${at}`).toBeGreaterThan(816);
}

const VIEWS = [
  ['desktop', { width: 960, height: 580 }, false],
  ['upright', { width: 390, height: 844 }, true],
  ['sideways', { width: 844, height: 390 }, true],
  ['small sideways', { width: 667, height: 375 }, true],
] as const;
/**
 * The least each view measures (fix round, 2026-12-10; measured full 48.1 to 51.2 in the yard, light 39.6 to 41.4; the
 * old tone, 0xb9ae96 on 0xa9a49a, measured about 10): the yard's road against the plateau on each setting, and
 * how many of the yard's 21 road points the wall may hide (sideways and on the desktop, 80 to 104 px past the gate,
 * the westward leg just behind the wall's top; upright none).
 */
const PIN = { yard: { full: 40, light: 32 }, outside: { full: 18, light: 15 } } as const;
const HIDDEN: Record<string, number> = { desktop: 4, upright: 0, sideways: 4, 'small sideways': 4 };

for (const [name, viewport, touch] of VIEWS) {
  test.describe(`level 32's yard in the 3D look, ${name} ${viewport.width} x ${viewport.height}`, () => {
    test.use({ viewport, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 3 : 1 });

    test('the yard\'s road stands out from the plateau, and is on the page under no control', async ({ page }) => {
      await open3d(page, touch);
      for (const setting of ['full', 'light'] as const) {
        await page.evaluate(`${VIEW}.setQuality('${setting}')`);
        await api(page, t => t.step(0));
        await page.waitForTimeout(300);
        const c = await contrast(page);
        console.log(`YARD contrast ${name} ${setting}: ${JSON.stringify(c)}`);
        expect(c.samples.yard).toBeGreaterThan(20);
        expect(c.samples.outside).toBeGreaterThan(10);
        expect(c.yard).toBeGreaterThanOrEqual(PIN.yard[setting]);
        expect(c.outside).toBeGreaterThanOrEqual(PIN.outside[setting]);
        // The yard's road reads at least as plainly as the road outside the wall, as on level 31.
        expect(c.yard).toBeGreaterThanOrEqual(c.outside);
      }
      const v = await yardInView(page);
      console.log(`YARD view ${name}: ${JSON.stringify(v)}`);
      expect(v.problems).toEqual([]);
      expect(v.hidden.length).toBeLessThanOrEqual(HIDDEN[name]);
      // A walker in the yard is at least 10 px tall on the page (measured 11 upright, 18 to 22 elsewhere).
      expect(v.walker).toBeGreaterThanOrEqual(10);
      await walkersInYard(page);
      expect((await yardInView(page)).problems).toEqual([]);
      await stillTwo(page, '3d-yard');
    });
  });
}
