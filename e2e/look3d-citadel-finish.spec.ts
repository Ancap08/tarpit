import { expect, test, type Page } from '@playwright/test';
import { deltaE } from '../src/game/look3d/contrast';
import { pathLength, positionAlongPath, roadIds, roadPath, TIER_BOARDS, type MapDef, type TierMapId } from '../src/sim';
import { api } from './campaign';
import { openTierTwo, TIERS, type TierCase } from './citadelTwo';

// The citadel's finishing batch, steps F2 and F3, in the 3D look on a phone held upright (390 x 844), on each upper
// tier (levels 32 to 35).
// F2: every road outside the wall reads at a glance: the colour drawn at the road's crown against the level ground
// 40 px to a side (past its verge), CIE76 in drawn pixels, has a median of at least ROAD_FLOOR on each road. The grey
// tiers before F2 measured 25.6 on every tier's west road (this spec run on cd5fb45c), so the floor fails them.
// F3: level 31's water, glow and spray on a tier wherever it has water or fire (levels 32 and 33: a stream and its
// fall; every tier: braziers on the wall), absent where it has none, shed on the light setting as on level 31, and
// left out under ?fxoff=all.

type P = { x: number; y: number; h: number };
const VIEW = `window.__tarpit.game.scene.getScene('game').view3d`;
const UPRIGHT = { width: 390, height: 844 };
/** The least median colour difference between a road outside the wall and the ground beside it. */
const ROAD_FLOOR = 30;
/** What each tier has: a stream (water, foam, fall, spray) and fire (flames and their glow). */
const HAS: Record<32 | 33 | 34 | 35, { water: boolean; fire: boolean }> = {
  32: { water: true, fire: true }, 33: { water: true, fire: true }, 34: { water: false, fire: true }, 35: { water: false, fire: true },
};

async function open3d(page: Page, tier: TierCase, query = ''): Promise<void> {
  await page.addInitScript(() => localStorage.setItem('tarpit.look', '3d'));
  await openTierTwo(page, true, query, tier);
  await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 90_000 });
  await page.evaluate(`${VIEW}.setQuality('full')`);
  await api(page, t => t.step(0));
  await page.waitForTimeout(300);
}

const heights = (page: Page, points: { x: number; y: number }[]) => page.evaluate((points) => {
  const scene = window.__tarpit!.game.scene.getScene('game') as unknown as { boardLayout: { heightAt(p: { x: number; y: number }): number } };
  return points.map((p) => scene.boardLayout.heightAt(p));
}, points);
const hidden = (page: Page, points: P[]) => page.evaluate(`${VIEW}.citadelSight(${JSON.stringify(points)})`).then((s) => (s as { art: boolean[] }).art);
const colours = (page: Page, points: P[]) => page.evaluate(`${VIEW}.drawnColours(${JSON.stringify(points)})`) as Promise<([number, number, number] | null)[]>;

/** Median colour difference between `road`'s crown and level ground 40 px to either side, from `from` to `to` px along it. */
async function roadContrast(page: Page, road: MapDef, from: number, to: number) {
  const centres: { x: number; y: number }[] = [], sides: { x: number; y: number }[] = [];
  for (let d = from; d <= to; d += 12) {
    const p = positionAlongPath(road, d), q = positionAlongPath(road, d + 1), r = positionAlongPath(road, Math.max(0, d - 1));
    const l = Math.hypot(q.x - r.x, q.y - r.y) || 1, dx = (q.x - r.x) / l, dy = (q.y - r.y) / l;
    centres.push(p);
    for (const o of [-40, 40]) sides.push({ x: p.x - dy * o, y: p.y + dx * o });
  }
  const hc = await heights(page, centres), hs = await heights(page, sides);
  const points: P[] = [...centres.map((p, i) => ({ ...p, h: hc[i] })), ...sides.map((p, i) => ({ ...p, h: hs[i] }))];
  const away = await hidden(page, points.map((p) => ({ ...p, h: p.h + 1 })));
  const drawn = await colours(page, points);
  const found: number[] = [];
  centres.forEach((_, i) => {
    if (!drawn[i] || away[i]) return;
    const near = [0, 1].map((k) => centres.length + 2 * i + k).filter((k) => drawn[k] && !away[k] && Math.abs(points[k].h - hc[i]) < 0.5);
    // The larger of the two sides: a road may run beside a bank or a darker verge on one side only.
    if (near.length) found.push(Math.max(...near.map((k) => deltaE(drawn[i]!, drawn[k]!))));
  });
  const sorted = [...found].sort((a, b) => a - b);
  return { median: Math.round(sorted[Math.floor(sorted.length / 2)] * 10) / 10, samples: found.length };
}

/**
 * F4: the least median colour difference between a wall spot's drawn outline and the bastion top inside it, in drawn
 * pixels on a phone's screen (DPR 3): at the middle of each of the spot's four sides the outline is sampled 3 and 5.5
 * px in from the cell's edge (its dark ring and its light line) and the larger difference from the cell's centre
 * counts. The one white line at half opacity before F4 measured 27.2, 28.6, 30.6 and 27.5 on levels 32 to 35; the
 * dark ring with its light line 33.8, 33.0, 34.5 and 35.0 (2026-12-11, the Mac's GPU).
 */
const SPOT_FLOOR = 32;
async function spotContrast(page: Page, spots: readonly { col: number; row: number }[]) {
  const C = 32, centres: { x: number; y: number }[] = [], sides: { x: number; y: number }[] = [];
  for (const { col, row } of spots) {
    const x = col * C, y = row * C;
    centres.push({ x: x + 16, y: y + 16 });
    for (const d of [3, 5.5]) sides.push({ x: x + d, y: y + 16 }, { x: x + C - d, y: y + 16 }, { x: x + 16, y: y + d }, { x: x + 16, y: y + C - d });
  }
  const hc = await heights(page, centres);
  // The outline lies on the bastion's top, about two units over the height the rules give the spot.
  const points: P[] = [...centres.map((p, i) => ({ ...p, h: hc[i] + 1.8 })), ...sides.map((p, i) => ({ ...p, h: hc[Math.floor(i / 8)] + 1.8 }))];
  const away = await hidden(page, points);
  const drawn = await colours(page, points);
  const found: number[] = [];
  centres.forEach((_, i) => {
    if (!drawn[i] || away[i]) return;
    for (let k = 0; k < 4; k++) {
      const pair = [k, k + 4].map((o) => centres.length + 8 * i + o).filter((j) => drawn[j] && !away[j]);
      if (pair.length) found.push(Math.max(...pair.map((j) => deltaE(drawn[i]!, drawn[j]!))));
    }
  });
  const sorted = [...found].sort((a, b) => a - b);
  return { median: Math.round(sorted[Math.floor(sorted.length / 2)] * 10) / 10, samples: found.length };
}

for (const id of [32, 33, 34, 35] as const) {
  const tier = TIERS[id], board = TIER_BOARDS[tier.map.id as TierMapId];
  test.describe(`level ${id} in the 3D look, upright 390 x 844 (finishing batch)`, () => {
    test.use({ viewport: UPRIGHT, hasTouch: true, isMobile: true });

    test(`F2: each road outside the wall stands out from the ground beside it (median CIE76 >= ${ROAD_FLOOR})`, async ({ page }) => {
      await open3d(page, tier);
      const gate = pathLength(board.map) - board.yardLength;
      for (const road of roadIds(board.map)) {
        const path = roadPath(board.map, road), length = pathLength(path);
        // The main road up to the wall's foot; another road to where it joins.
        const c = await roadContrast(page, path, 24, road === (board.map.mainRoad ?? road) ? gate - 60 : length - 40);
        console.log(`FINISH road ${id} ${road}: ${JSON.stringify(c)}`);
        expect(c.samples, `${road}: samples`).toBeGreaterThanOrEqual(10);
        expect(c.median, `${road}: road against the ground`).toBeGreaterThanOrEqual(ROAD_FLOOR);
      }
    });

    test(`F3: water ${HAS[id].water ? 'and' : 'absent,'} fire present; light sheds the spray; ?fxoff=all leaves all of it out`, async ({ page }) => {
      await open3d(page, tier);
      type Ambience = { water: number; fall: number; foam: number; spray: number; flames: number; patches: number; flicker: boolean; shed: string[]; off: string[] };
      const ambience = () => page.evaluate(() => (window.__tarpit!.look3d!() as unknown as { ambience: Ambience | null }).ambience);
      const cover = () => page.evaluate(`${VIEW}.ambienceCoverage()`) as Promise<Record<string, { fragments: number }>>;
      const full = (await ambience())!;
      expect(full).not.toBeNull();
      expect(full.shed).toEqual([]);
      expect(full.off).toEqual([]);
      // Fire: flames on the wall's braziers, flickering, and their glow on the stone.
      expect(full.flames).toBeGreaterThanOrEqual(4);
      expect(full.patches).toBeGreaterThanOrEqual(full.flames);
      expect(full.flicker).toBe(true);
      const c = await cover();
      expect(c.flames.fragments).toBeGreaterThan(0);
      // Water: the stream flows and its fall runs and sprays (in sim ticks); absent on a tier without one.
      await api(page, t => t.step(60));
      const later = (await ambience())!;
      if (HAS[id].water) {
        expect(full.spray).toBeGreaterThan(0);
        expect(later.water).toBeGreaterThan(full.water);
        expect(later.fall).toBeGreaterThan(full.fall);
        expect(later.foam).toBeGreaterThan(full.foam);
        for (const g of ['stream', 'fall', 'foam'] as const) expect(c[g].fragments, g).toBeGreaterThan(0);
      } else {
        expect(full.spray).toBe(0);
        expect(later).toMatchObject({ water: 0, fall: 0, foam: 0, spray: 0 });
        for (const g of ['stream', 'fall', 'foam', 'spray'] as const) expect(c[g].fragments, g).toBe(0);
      }
      // The light setting sheds the spray first, as on level 31; the flames stay.
      await page.evaluate(`${VIEW}.setQuality('light')`);
      await api(page, t => t.step(0));
      expect(await ambience()).toMatchObject({ spray: 0, flames: full.flames, shed: ['spray'] });
    });

    test('F3: ?fxoff=all leaves the water, the glow and the spray out', async ({ page }) => {
      await open3d(page, tier, '&fxoff=all');
      const off = (await page.evaluate(() => (window.__tarpit!.look3d!() as unknown as { ambience: { flames: number; patches: number; spray: number; off: string[] } }).ambience))!;
      // As on level 31 the counts are what the tier built (state()); what is drawn is the coverage below: nothing.
      expect(off.spray).toBe(0);
      expect(off.flames).toBeGreaterThanOrEqual(4);
      expect([...off.off].sort()).toEqual(['fall', 'flames', 'foam', 'patches', 'spray', 'stream']);
      const c = await page.evaluate(`${VIEW}.ambienceCoverage()`) as Record<string, { fragments: number }>;
      for (const g of ['stream', 'fall', 'foam', 'spray', 'flames', 'patches']) expect(c[g].fragments, g).toBe(0);
    });
  });
}

// F4: the wall spots' outlines read on every tier's stone, the night tiers' dark terraces (33, 34) and the pale
// stone of dusk and dawn (32, 35) alike.
for (const id of [32, 33, 34, 35] as const) {
  const board = TIER_BOARDS[TIERS[id].map.id as TierMapId];
  test.describe(`level ${id} in the 3D look, upright 390 x 844 at DPR 3 (finishing batch)`, () => {
    test.use({ viewport: UPRIGHT, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    test(`F4: each wall spot's outline stands out from the bastion top it marks (median CIE76 >= ${SPOT_FLOOR})`, async ({ page }) => {
      await open3d(page, TIERS[id]);
      const c = await spotContrast(page, board.wallSpots);
      console.log(`FINISH wall spots ${id}: ${JSON.stringify(c)}`);
      expect(c.samples, 'samples').toBeGreaterThanOrEqual(board.wallSpots.length * 2);
      expect(c.median, 'outline against the bastion top').toBeGreaterThanOrEqual(SPOT_FLOOR);
    });
  });
}

// Follow-up to F1: level 35 upright in the 3D look, the drawn gate plate and Repair over no point of either road
// (every 6 px along the west road and the east road, at the ground), not only clear of the road's two ends as
// citadelTwo.ts coverage() checks. Each road must be on the page for most of its length, so the check is not empty.
test.describe('level 35 upright 390 x 844, 3D: the gate plate and Repair stand clear of both roads', () => {
  test.use({ viewport: UPRIGHT, hasTouch: true, isMobile: true });

  test('no point of the west road or the east road lies under either', async ({ page }) => {
    await open3d(page, TIERS[35]);
    const board = TIER_BOARDS.citadel5;
    const roads = roadIds(board.map).map((road) => {
      const path = roadPath(board.map, road), length = pathLength(path), points: { x: number; y: number }[] = [];
      for (let d = 0; d <= length; d += 6) points.push(positionAlongPath(path, Math.min(d, length)));
      return { road: road ?? 'main', points };
    });
    expect(roads.map((r) => r.road).sort()).toEqual(['east', 'west']);
    const found = await page.evaluate((roads) => {
      const t = window.__tarpit!;
      const rects = t.uiRects() as Record<string, { x: number; y: number; width: number; height: number } | undefined>;
      const box = (k: string) => {
        const r = rects[k]!, a = t.canvasToPage(r.x, r.y), b = t.canvasToPage(r.x + r.width, r.y + r.height);
        return { x0: a.x, y0: a.y, x1: b.x, y1: b.y };
      };
      const boxes = { gate: box('gate'), repair: box('repair') };
      return roads.map(({ road, points }) => {
        const page = points.map((p) => t.worldToPage(p.x, p.y));
        const on = page.filter((p) => p.x >= 0 && p.y >= 0 && p.x <= innerWidth && p.y <= innerHeight).length;
        const under = Object.entries(boxes).flatMap(([k, b]) => page.flatMap((p, i) => (p.x > b.x0 - 4 && p.x < b.x1 + 4 && p.y > b.y0 - 4 && p.y < b.y1 + 4 ? [`${k}@${i * 6}`] : [])));
        return { road, of: points.length, on, under };
      });
    }, roads);
    console.log(`FINISH gate 35 upright: ${JSON.stringify(found)}`);
    for (const r of found) {
      expect(r.on, `${r.road} on the page`).toBeGreaterThan(r.of * 0.8);
      expect(r.under, `${r.road} under the gate plate or Repair`).toEqual([]);
    }
  });
});
