import { expect, test, type Page } from '@playwright/test';
import { CROWD } from '../src/game/look3d/crowd';
import { buildableCells, cellFromKey } from '../src/sim';
import { api } from './campaign';
import { watch } from './actThreePass';
import { openCitadel } from './citadel';
import { openTierTwo, TIERS } from './citadelTwo';

// Step F1 of the citadel's finishing batch (docs/SCOPE-v5.md): the cameras of levels 31 to 35 in the 3D look, in the
// running game. On levels 32 to 35 (their own cameras, look3d/citadel/tierCameras.ts) the yard behind the gate, the
// keep and the gate are on the page and under no control at every size, and the gate plate and Repair cover neither
// road nor its ends. On every citadel level a crowd held at the gate is drawn as a queue that shows its size, while
// the rules keep every walker of it at the gate (drawing only, look3d/crowd.ts).
// With CITADEL_REVIEW=1 (and CITADEL_REVIEW_TAG for the file names) it writes stills mid-fight, with a crowd held at
// the gate, to docs/review/citadel-finish/f1/.

const LEVELS = [31, 32, 33, 34, 35] as const;
type Level = (typeof LEVELS)[number];

async function open3d(page: Page, id: Level, touch: boolean): Promise<void> {
  await page.addInitScript(() => localStorage.setItem('tarpit.look', '3d'));
  if (id === 31) await openCitadel(page, touch, '');
  else await openTierTwo(page, touch, '', TIERS[id]);
  await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 90_000 });
}

/** A wave under way: walkers on each road and a crowd of `held` held at the gate. */
async function crowdAtGate(page: Page, held: number): Promise<void> {
  await api(page, t => { t.state().gold = 5000; });
  await page.evaluate(held => {
    const t = window.__tarpit!;
    t.startWave!();
    for (let i = 0; i < 60 && !t.state!().enemies.length; i++) t.step!(15);
    const s = t.state!();
    const types = [...new Set(s.enemies.map(e => e.type))];
    const roads = [s.map.mainRoad, ...(s.map.otherRoads ?? []).map(r => r.id)];
    const gate = s.gate!.distance;
    let id = 5000;
    // The crowd: on the main road, just short of the gate, so a few ticks bring each one to it.
    for (let i = 0; i < held; i++) s.enemies.push({ id: id++, type: types[i % types.length], road: s.map.mainRoad ?? s.enemies[0].road, distance: gate - 2 - (i % 4), hp: 100000, slow: 0, slowTicksLeft: 0 } as never);
    // Walkers on the way, on every road.
    for (const [k, road] of roads.entries()) for (const d of [200, 520, 840]) {
      s.enemies.push({ id: id++, type: types[(k + d) % types.length], road: road as never, distance: d, hp: 100000, slow: 0, slowTicksLeft: 0 } as never);
    }
    t.step!(20);
  }, held);
  await page.waitForTimeout(600);
}

const SIZES = [
  { name: 'upright', width: 390, height: 844 },
  { name: 'upright', width: 390, height: 664 },
  { name: 'sideways', width: 844, height: 390 },
  { name: 'sideways', width: 667, height: 375 },
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'desktop', width: 960, height: 580 },
] as const;
const deviceOf = (size: (typeof SIZES)[number]) => size.name === 'desktop'
  ? { viewport: { width: size.width, height: size.height }, deviceScaleFactor: 1 }
  : { viewport: { width: size.width, height: size.height }, deviceScaleFactor: 3, hasTouch: true, isMobile: true };

/**
 * What of the yard and the gate is off the page, outside the board's part of the canvas (upright and on the desktop
 * the map box, where taps are taken; on a phone on its side the canvas above the dock) or under a control: the yard
 * shelf's cells beyond the gate, the keep's roof, the road's end with a walker's head over it, the gate and its leaf's
 * top. And what of either road, every 6 px and both ends, lies under the gate plate or Repair (with 10 px around).
 */
async function hiddenYardAndRoads(page: Page, id: 32 | 33 | 34 | 35): Promise<{ yard: string[]; roads: string[]; checked: number }> {
  // The yard shelf's open cells: north of the wall (row 6).
  const cells = buildableCells(TIERS[id].map).flatMap((ok, key) => ok ? [cellFromKey(key)] : []).filter(c => c.row < 6);
  return page.evaluate((cells) => {
    type Box = { x: number; y: number; width: number; height: number };
    type P = { x: number; y: number };
    const t = window.__tarpit!;
    const scene = t.game.scene.getScene('game') as unknown as {
      boardLayout: { map: Box; frame?: Box; height: number; camera: { project(p: P, h: number): P }; heightAt(p: P): number; toScreen(p: P): P };
    };
    const layout = scene.boardLayout, s = t.state!(), rects = t.uiRects() as Record<string, Box>;
    const CELL = 32, yard: string[] = [], roads: string[] = [];
    const room: Box = layout.frame ? { x: 0, y: 0, width: (layout as unknown as { width: number }).width, height: layout.height } : layout.map;
    const inside = (r: Box, p: P, pad = 0) => p.x > r.x - pad && p.x < r.x + r.width + pad && p.y > r.y - pad && p.y < r.y + r.height + pad;
    const marks: { name: string; p: P; h: number }[] = cells.map(({ col, row }) => {
      const p = { x: (col + 0.5) * CELL, y: (row + 0.5) * CELL };
      return { name: `yard cell ${col},${row}`, p, h: layout.heightAt(p) };
    });
    const end = s.map.path.at(-1)!, gate = s.gate!;
    marks.push({ name: 'the road\'s end, a walker\'s head', p: end, h: layout.heightAt(end) + 40 }, { name: 'the gate', p: gate, h: layout.heightAt(gate) }, { name: 'the gate leaf\'s top', p: gate, h: layout.heightAt(gate) + 40 });
    for (const m of marks) {
      const c = layout.camera.project(m.p, m.h), q = t.canvasToPage(c.x, c.y);
      if (q.x < 0 || q.y < 0 || q.x > innerWidth || q.y > innerHeight) yard.push(`${m.name} off the page`);
      if (!inside(room, c)) yard.push(`${m.name} outside the board's part of the canvas`);
      for (const [key, r] of Object.entries(rects)) if (inside(r, c)) yard.push(`${m.name} under ${key}`);
    }
    const paths = [s.map.path, ...(s.map.otherRoads ?? []).map(r => [...r.approach, s.map.path[r.joinIndex]])];
    for (const key of ['gate', 'repair']) {
      const r = rects[key];
      if (!r) { roads.push(`no ${key}`); continue; }
      for (const [i, path] of paths.entries()) for (let k = 1; k < path.length; k++) {
        const a = path[k - 1], b = path[k], n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 6);
        for (let j = 0; j <= n; j++) {
          const p = { x: a.x + ((b.x - a.x) * j) / n, y: a.y + ((b.y - a.y) * j) / n };
          if (inside(r, layout.toScreen(p), 10)) { roads.push(`${key} over road ${i} at ${Math.round(p.x)},${Math.round(p.y)}`); break; }
        }
      }
    }
    return { yard, roads: [...new Set(roads)], checked: marks.length };
  }, cells);
}

/** The crowd held at the gate: where the rules have each walker of it, and where the 3D look draws it, board px. */
async function crowdDrawn(page: Page, held: number) {
  return page.evaluate((held) => {
    const t = window.__tarpit!, s = t.state!();
    const scene = t.game.scene.getScene('game') as unknown as { view3d: { enemies: Map<number, { x: number; y: number }> } };
    const gate = s.gate!;
    const crowd = s.enemies.filter(e => e.id >= 5000 && e.id < 5000 + held);
    return {
      atGate: crowd.filter(e => Math.abs(e.distance - gate.distance) < 0.01).length,
      drawn: crowd.map(e => scene.view3d.enemies.get(e.id)).filter(f => !!f).map(f => ({ x: f!.x, y: f!.y })),
      gate: { x: gate.x, y: gate.y },
    };
  }, held);
}

for (const size of SIZES) for (const id of [32, 33, 34, 35] as const) {
  test.describe(`level ${id} in the 3D look, ${size.name} ${size.width} x ${size.height}`, () => {
    test.use(deviceOf(size));
    test('the yard, the keep and the gate are on the page under no control; the gate plate and Repair cover neither road', async ({ page }) => {
      const errors = watch(page);
      await open3d(page, id, size.name !== 'desktop');
      // Repair shows only on a hurt gate: hurt it, so its place is checked too.
      await api(page, t => { t.state().gate!.hp = Math.floor(t.state().gate!.maxHp / 2); t.state().gold = 1000; t.step(0); });
      await page.waitForTimeout(100);
      const found = await hiddenYardAndRoads(page, id);
      // The test can fail: the yard shelf's cells, the keep and the gate are all asked about (level 34's yard shelf has none beyond the gate's row).
      expect(found.checked).toBeGreaterThanOrEqual(5);
      // Upright on levels 32, 33 and 35 window 1's button stands over the road's last 16 px (pinned in
      // look3d-citadel-two-yard.spec.ts: no place in the castle keeps both buttons off the yard and the open cells).
      const windowOverEnd = size.name === 'upright' && id !== 34 ? ["the road's end, a walker's head under window:1"] : [];
      expect(found.yard).toEqual(windowOverEnd);
      // Open item (a) of step F1 is upright; on a phone on its side and the desktop the plate's place is level 31's
      // rule (sideways.ts), checked against the open cells by look3d-citadel-two-cover.spec.ts.
      if (size.name === 'upright') expect(found.roads).toEqual([]);
      expect(errors).toEqual([]);
    });
  });
}

for (const id of LEVELS) for (const size of [SIZES[0], SIZES[2]]) {
  test.describe(`level ${id}'s crowd at the gate in the 3D look, ${size.name} ${size.width} x ${size.height}`, () => {
    test.use(deviceOf(size));
    test('is drawn as a queue that shows its size; the rules keep every one of it at the gate', async ({ page }) => {
      await open3d(page, id, true);
      await crowdAtGate(page, 12);
      // Long enough for the last to walk to its place.
      await api(page, t => t.step(120));
      await page.waitForTimeout(300);
      const c = await crowdDrawn(page, 12);
      expect(c.atGate, 'all twelve held at the gate by the rules').toBe(12);
      expect(c.drawn.length).toBe(12);
      // Twelve figures on twelve spots at least 8 board px apart, the queue four rows deep behind the gate.
      const apart = c.drawn.filter((p, i) => c.drawn.every((q, j) => j === i || Math.hypot(p.x - q.x, p.y - q.y) >= 8)).length;
      expect(apart).toBe(12);
      const back = Math.max(...c.drawn.map(p => Math.hypot(p.x - c.gate.x, p.y - c.gate.y)));
      expect(back).toBeGreaterThanOrEqual(3 * CROWD.step - 4);
      // The gate falls: the queue walks on through it (no one is left standing at its place).
      await api(page, t => { t.state().gate!.hp = 0; t.state().gate!.fallen = true; t.step(240); });
      await page.waitForTimeout(100);
      const gone = await crowdDrawn(page, 12);
      expect(gone.atGate).toBe(0);
    });
  });
}

test.describe('stills of levels 31 to 35 mid-fight in the 3D look', () => {
  test.skip(!process.env.CITADEL_REVIEW, 'Stills only when CITADEL_REVIEW=1');
  for (const size of SIZES) for (const id of LEVELS) {
    const touch = size.name !== 'desktop';
    test.describe(`level ${id} ${size.name} ${size.width}x${size.height}`, () => {
      test.use(deviceOf(size));
      test('still', async ({ page }) => {
        await open3d(page, id, touch);
        await crowdAtGate(page, 14);
        const tag = process.env.CITADEL_REVIEW_TAG ?? 'after';
        await page.screenshot({ path: `${process.env.CITADEL_REVIEW_DIR ?? 'docs/review/citadel-finish/f1'}/l${id}-${size.name}-${size.width}x${size.height}-${tag}.png`, scale: 'css' });
      });
    });
  }
});
