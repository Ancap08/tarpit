import { expect, test, type Page } from '@playwright/test';
import { deltaE } from '../src/game/look3d/contrast';
import { pathLength, positionAlongPath, TIER_BOARDS, TIER_HEIGHTS, type TierBoard } from '../src/sim';
import { KEEP_LEVELS } from '../src/sim/keepLevels';
import { api } from './campaign';
import { openTierTwo, stillTwo, TIERS, type TierCase } from './citadelTwo';

// Step T1 fix round: level 32's yard road behind the wall in the 3D look. In each view it is drawn so a player can
// tell it from the plateau (the road's colour against the ground beside it, as level 31's "the road and the yard's
// road stand out" measures it: CIE76 colour difference in drawn pixels, contrast.ts), and the road from the gate to
// the keep's door, with a walker's head 40 px over it, is on the page and under no control. Step T2: levels 33 and
// 34 the same, each on its own board (the stone beside the yard's road is the one test that fails when a yard's
// road is drawn in the plateau's tone).

type P = { x: number; y: number; h: number };
const VIEW = `window.__tarpit.game.scene.getScene('game').view3d`;
/** Each level's board and the level runs of its road outside the wall whose ground beside them is level. */
interface YardCase { tier: TierCase; board: TierBoard; end: number; gate: number; outside: readonly (readonly [number, number])[] }
const yardCase = (tier: TierCase, outside: YardCase['outside']): YardCase => {
  const board = TIER_BOARDS[tier.map.id as keyof typeof TIER_BOARDS], end = pathLength(board.map);
  // The road's end at the keep's door and the gate's distance along it (the yard is the last 300 px).
  return { tier, board, end, gate: end - board.yardLength, outside };
};
// Outside: the middle shelf's and the berm's runs, not the low road (a bank on one side, the board's edge on the
// other), the ramps, the stair or their corners.
const YARDS: readonly YardCase[] = [
  yardCase(TIERS[32], [[724, 1004], [1140, 1300]]),
  yardCase(TIERS[33], [[440, 620], [760, 1100]]),
  yardCase(TIERS[34], [[500, 876], [1012, 1100]]),
  // Step T3: level 35's only level run outside is the middle shelf's (its berm's run is the siege ramp), less the east road's join.
  yardCase(TIERS[35], [[460, 640], [700, 860]]),
];

async function open3d(page: Page, touch: boolean, tier: TierCase): Promise<void> {
  await page.addInitScript(() => localStorage.setItem('tarpit.look', '3d'));
  await openTierTwo(page, touch, '', tier);
  await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 90_000 });
}

const heights = (page: Page, points: { x: number; y: number }[]) => page.evaluate((points) => {
  const scene = window.__tarpit!.game.scene.getScene('game') as unknown as { boardLayout: { heightAt(p: { x: number; y: number }): number } };
  return points.map((p) => scene.boardLayout.heightAt(p));
}, points);
const hidden = (page: Page, points: P[]) => page.evaluate(`${VIEW}.citadelSight(${JSON.stringify(points)})`).then((s) => (s as { art: boolean[] }).art);
const colours = (page: Page, points: P[]) => page.evaluate(`${VIEW}.drawnColours(${JSON.stringify(points)})`) as Promise<([number, number, number] | null)[]>;

/** The road every `step` px from `from` to `to`, with its direction. */
function road(y: YardCase, step: number, from: number, to: number) {
  const map = y.board.map, out: { d: number; x: number; y: number; dir: { x: number; y: number } }[] = [];
  for (let d = from; d <= to; d += step) {
    const p = positionAlongPath(map, d), q = positionAlongPath(map, Math.min(y.end, d + 1)), r = positionAlongPath(map, Math.max(0, d - 1));
    const l = Math.hypot(q.x - r.x, q.y - r.y) || 1;
    out.push({ d, x: p.x, y: p.y, dir: { x: (q.x - r.x) / l, y: (q.y - r.y) / l } });
  }
  return out;
}

/** True inside the polygon (even-odd). */
function within(poly: readonly { x: number; y: number }[], p: { x: number; y: number }): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/**
 * The stone beside the yard's road: the plateau (inside the castle, off the wall and the yard shelf) and the keep's
 * ward, at their own flat heights. Null where the point is something else (the yard shelf's turf, the wall).
 */
function stoneBeside(board: TierBoard, p: { x: number; y: number }, h: number): 'plateau' | 'ward' | null {
  if (p.y >= board.wall.y0 || within(board.yardShelf, p)) return null;
  if (within(board.ward, p)) return Math.abs(h - TIER_HEIGHTS.ward) < 0.5 ? 'ward' : null;
  return Math.abs(h - TIER_HEIGHTS.plateau) < 0.5 ? 'plateau' : null;
}

/**
 * Median colour difference between the road's centre and level ground 36 px to a side, outside the wall and in the
 * yard; and, in the yard, between the road and the plateau or the ward beside it wherever the road runs beside them
 * (the recheck of cece8b5: the yard shelf's turf alone let a road in the plateau's own tone pass).
 */
async function contrast(page: Page, y: YardCase) {
  const GATE = y.gate;
  // Outside: YARDS. Yard: past the gate's passage.
  const samples = [...y.outside.flatMap(([a, b]) => road(y, 12, a, b)), ...road(y, 3, GATE + 24, y.end - 6)];
  const sides = samples.flatMap((r) => [-36, 36].map((o) => ({ x: r.x - r.dir.y * o, y: r.y + r.dir.x * o })));
  const hc = await heights(page, samples), hs = await heights(page, sides);
  const points: P[] = [...samples.map((r, i) => ({ x: r.x, y: r.y, h: hc[i] })), ...sides.map((s, i) => ({ ...s, h: hs[i] }))];
  const away = await hidden(page, points.map((p) => ({ ...p, h: p.h + 1 })));
  const drawn = await colours(page, points);
  const yard: number[] = [], outside: number[] = [], stone: number[] = [];
  samples.forEach((r, i) => {
    const centre = drawn[i];
    if (!centre || away[i]) return;
    const near = [0, 1].map((k) => samples.length + 2 * i + k).filter((k) => drawn[k] && !away[k] && Math.abs(points[k].h - hc[i]) < 0.5);
    if (!near.length) return;
    (r.d > GATE ? yard : outside).push(Math.min(...near.map((k) => deltaE(centre, drawn[k]!))));
  });
  samples.forEach((r, i) => {
    const centre = drawn[i];
    if (r.d <= GATE || !centre || away[i]) return;
    for (const k of [0, 1].map((j) => samples.length + 2 * i + j)) {
      if (drawn[k] && !away[k] && stoneBeside(y.board, points[k], points[k].h)) stone.push(deltaE(centre, drawn[k]!));
    }
  });
  const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return Math.round(s[Math.floor(s.length / 2)] * 10) / 10; };
  return { outside: median(outside), yard: median(yard), stone: median(stone), samples: { outside: outside.length, yard: yard.length, stone: stone.length } };
}

/** The yard's road every 8 px, at the ground and at a walker's head: off the page, under a control, or hidden behind the wall. */
async function yardInView(page: Page, y: YardCase) {
  const GATE = y.gate, pts = road(y, 8, GATE, y.end);
  const hs = await heights(page, pts);
  const away = await hidden(page, pts.map((p, i) => ({ x: p.x, y: p.y, h: hs[i] + 1 })));
  const out = await page.evaluate(({ pts, hs }) => {
    const t = window.__tarpit!;
    type Box = { x: number; y: number; width: number; height: number };
    const scene = t.game.scene.getScene('game') as unknown as { boardLayout: { camera: { project(p: { x: number; y: number }, h: number): { x: number; y: number } } }; siegeControls?: { sites: { rect: Box }[] } };
    // A tier's tax chip takes taps over the wall beside it (siegeControls.ts); what hides the road is its drawn box.
    const sites = scene.siegeControls?.sites ?? [];
    const rects = Object.entries(t.uiRects() as Record<string, Box>).map(([key, r]): [string, Box] =>
      key === 'wallSite' ? [key, sites[0]?.rect ?? r] : key.startsWith('wallSite:') ? [key, sites[Number(key.slice(9))]?.rect ?? r] : [key, r]);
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
  // How large the yard is on the page, CSS px: its depth, the gate's foot to the keep's door, each at its own
  // height (the door is on the ward, 48 px over the gate's plateau); and a walker's 40 px at the door.
  const tall = await page.evaluate(({ a, b, ha, hb }) => {
    const t = window.__tarpit!;
    const scene = t.game.scene.getScene('game') as unknown as { boardLayout: { camera: { project(p: { x: number; y: number }, h: number): { x: number; y: number } } } };
    const at = (p: { x: number; y: number }, z: number) => { const c = scene.boardLayout.camera.project(p, z); return t.canvasToPage(c.x, c.y); };
    const apart = (p: { x: number; y: number }, q: { x: number; y: number }) => Math.round(Math.hypot(p.x - q.x, p.y - q.y));
    return { depth: Math.round(at(a, ha).y - at(b, hb).y), walker: apart(at(b, hb), at(b, hb + 40)) };
  }, { a: y.board.gate, b: pts.at(-1)!, ha: hs[0], hb: hs.at(-1)! });
  return { problems: out, hidden: pts.filter((_, i) => away[i]).map((p) => p.d - GATE), of: pts.length, ...tall };
}

/** Walkers spread along the yard, for the stills. */
async function walkersInYard(page: Page, y: YardCase): Promise<void> {
  await page.evaluate(gate => {
    const t = window.__tarpit!, s = t.state!();
    s.lives = 1000;
    t.startWave!();
    for (let i = 0; i < 60 && s.enemies.length < 6; i++) t.step!(15);
    // The gate down, so walkers may stand past it.
    s.gate!.hp = 0;
    s.gate!.fallen = true;
    s.enemies.slice(0, 6).forEach((e, i) => { e.distance = gate + 12 + i * 52; });
    // The view draws a tick behind the sim: two ticks, so the figures stand where they are.
    t.step!(1);
    t.step!(1);
  }, y.gate);
  await page.waitForTimeout(600);
  const at = await api(page, t => t.state().enemies.slice(0, 6).map(e => Math.round(e.distance)));
  expect(Math.min(...at), `walkers at ${at}`).toBeGreaterThan(y.gate);
}

const VIEWS = [
  ['desktop', { width: 960, height: 580 }, false],
  ['upright', { width: 390, height: 844 }, true],
  ['sideways', { width: 844, height: 390 }, true],
  ['small sideways', { width: 667, height: 375 }, true],
] as const;
/**
 * The least each view measures (after the reshape, 2026-12-10; measured full 34.8 to 35.7 in the yard and 24.8 to 25.8
 * outside, light 28.5 to 29.2 and 20.5 to 21.6): the yard's road against the ground beside it on each setting; how many
 * of the yard's 38 road points the wall may hide (none); and upright, how many road or head points may lie under
 * window 1's button (its house is the nearer the keep; measured 6, the road's last 16 px: upright no place in the
 * castle keeps both buttons off the yard and the open cells, so the yard's end is the cost; sideways and on the desktop
 * none may).
 */
const PIN = { yard: { full: 32, light: 26 }, outside: { full: 22, light: 18 }, stone: { full: 30, light: 26 } } as const;
/**
 * Step T2: levels 33 and 34 are played under the night storm's grading (their keepSky), which greys every tone:
 * measured 24.9 full and 20.2 light in the yard (26.6 and 21.7 upright), 24.8 to 25.1 and 21.4 to 21.7 outside,
 * 33.0 to 52.9 and 26.4 to 42.3 against the stone. There the yard's road matches the outside road's contrast on the
 * full setting only (on the light one it is 1.5 under).
 */
const STORM_PIN = { yard: { full: 23, light: 19 }, outside: { full: 23, light: 20 }, stone: { full: 30, light: 24 } } as const;
const HIDDEN: Record<string, number> = { desktop: 0, upright: 0, sideways: 0, 'small sideways': 0 };
// Levels 33 and 35 have level 32's houses and yard: the same 6 upright.
const UNDER_WINDOW: Record<string, number> = { '32 upright': 6, '33 upright': 6, '35 upright': 6 };
/** True for a level under the night storm's grading (33 and 34); 32 (dusk) and 35 (dawn) have the day's. */
const storm = (y: YardCase) => KEEP_LEVELS.find((level) => level.id === y.tier.id)!.keepSky === 'night storm';
/** The yard's depth on the page, CSS px, at least (measured 81 at 844 x 390 and 74 at 667 x 375; 78 on the desktop, 115 upright). */
const DEEP: Record<string, number> = { sideways: 60, 'small sideways': 60 };

for (const y of YARDS) for (const [name, viewport, touch] of VIEWS) {
  test.describe(`level ${y.tier.id}'s yard in the 3D look, ${name} ${viewport.width} x ${viewport.height}`, () => {
    test.use({ viewport, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 3 : 1 });

    test('the yard\'s road stands out from the plateau, and is on the page under no control', async ({ page }) => {
      await open3d(page, touch, y.tier);
      for (const setting of ['full', 'light'] as const) {
        await page.evaluate(`${VIEW}.setQuality('${setting}')`);
        await api(page, t => t.step(0));
        await page.waitForTimeout(300);
        const c = await contrast(page, y);
        console.log(`YARD contrast ${y.tier.id} ${name} ${setting}: ${JSON.stringify(c)}`);
        expect(c.samples.yard).toBeGreaterThan(20);
        expect(c.samples.outside).toBeGreaterThan(10);
        expect(c.samples.stone).toBeGreaterThan(20);
        const pin = storm(y) ? STORM_PIN : PIN;
        expect(c.stone).toBeGreaterThanOrEqual(pin.stone[setting]);
        expect(c.yard).toBeGreaterThanOrEqual(pin.yard[setting]);
        expect(c.outside).toBeGreaterThanOrEqual(pin.outside[setting]);
        // The yard's road reads at least as plainly as the road outside the wall, as on level 31 (under the storm, on
        // the full setting).
        if (!storm(y) || setting === 'full') expect(c.yard).toBeGreaterThanOrEqual(c.outside);
      }
      const v = await yardInView(page, y);
      console.log(`YARD view ${y.tier.id} ${name}: ${JSON.stringify(v)}`);
      const under = v.problems.filter((p) => p.endsWith('under window:1'));
      expect(v.problems.filter((p) => !under.includes(p))).toEqual([]);
      expect(under.length).toBeLessThanOrEqual(UNDER_WINDOW[`${y.tier.id} ${name}`] ?? 0);
      expect(v.hidden.length).toBeLessThanOrEqual(HIDDEN[name]);
      // A walker in the yard is at least 10 px tall on the page.
      expect(v.walker).toBeGreaterThanOrEqual(10);
      // The yard is at least 60 px deep on the page on a phone on its side (the reshape's first priority).
      if (DEEP[name]) expect(v.depth).toBeGreaterThanOrEqual(DEEP[name]);
      await walkersInYard(page, y);
      expect((await yardInView(page, y)).problems.filter((p) => !p.endsWith('under window:1')).length).toBe(0);
      await stillTwo(page, '3d-yard', y.tier);
    });
  });
}
