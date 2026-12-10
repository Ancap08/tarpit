// Citadel step C3: the citadel's ground at several heights, its taps under
// every camera it is played through, and the gate plate's place in the 3D
// layouts. For each of the ten build cells: its centre, at its real height,
// projected to the screen taps back to it; so do points 3 px inside each edge
// and corner; points 3 px outside each edge do not, unless they lie on the
// cell's own mound or platform (which belongs to the cell); and points on the
// road at each of its heights find no build cell.
import { describe, expect, it } from 'vitest';
import { CELL, CITADEL, CITADEL_PATH, type Cell, type Point, type Rect } from '../../../sim';
import { cleanPortrait, CLEAN_LANDSCAPE, floatingControls, floatingLandscape, type Layout } from '../../layout';
import { gateClashes, gateObstacles, gateRoom, gateSizes, placeGate } from '../../ui/gatePlace';
import { BOARD_CAMERA, Layout3d, type CameraSpec } from '../camera';
import { CITADEL_UPRIGHT } from './board';
import { fitSideways, SIDEWAYS_CANDIDATES } from './sideways';
import {
  BLOCKS, CITADEL_CELLS, CITADEL_RELIEF, DEEP, GATE, GATEHOUSE, heightAt, hit, PLATEAU, RAVINE, under, WALL_F, WALL_U,
} from './relief';

const same = (a: Cell | null, b: Cell) => !!a && a.col === b.col && a.row === b.row;
const isBuild = (c: Cell | null) => !!c && CITADEL_CELLS.some((k) => same(c, k.cell));
/** The mound or platform a cell stands on, if it has one. */
const mound = (c: Cell) => BLOCKS.find((b) => b.cell && same(b.cell, c));

const portrait = cleanPortrait({ width: 390, height: 844 }, false);
/** The upright phones the citadel's camera is checked on (the map box is the same; the canvas is wider or narrower). */
const PHONES = [{ width: 360, height: 640 }, { width: 390, height: 844 }, { width: 430, height: 932 }];
const sideways = floatingLandscape({ width: 844, height: 390 });
/** A view: its name, layout, camera, the camera's own view rect if it has one, and the cell tops its walls are known to hide a sample of. */
type View = [string, Layout, CameraSpec, Rect | undefined, string[]];
/** From the landscape camera the west wall hides one sample at the far corner of bastion (12, 6) and of the platform (13, 5). */
const WEST_WALL = ['12,6: 63/64', '13,5: 63/64'];
const VIEWS: View[] = [
  ['desktop (new interface, 960 x 676)', CLEAN_LANDSCAPE, BOARD_CAMERA, undefined, WEST_WALL],
  ['phone sideways (layout A, 844 x 390)', sideways, BOARD_CAMERA, undefined, WEST_WALL],
  ['phone upright (390 x 844)', portrait, CITADEL_UPRIGHT, undefined, []],
];
// Level 31 sideways, the cameras under review (&lcam=, sideways.ts), on the phone and on Safari with its tab bar.
// Each hides the platform's (13, 5) far-corner sample behind the west wall, and not the bastion's.
const LCAM_HIDDEN: Record<keyof typeof SIDEWAYS_CANDIDATES, string[]> = { b: ['13,5: 63/64'], c: ['13,5: 63/64'], d: ['13,5: 63/64'] };
for (const page of [{ width: 844, height: 390 }, { width: 870, height: 300 }]) {
  for (const [name, { spec }] of Object.entries(SIDEWAYS_CANDIDATES) as [keyof typeof SIDEWAYS_CANDIDATES, { spec: CameraSpec }][]) {
    const base = floatingLandscape(page);
    VIEWS.push([`phone sideways, camera ${name} (${page.width} x ${page.height})`, base, spec, fitSideways(spec, base), LCAM_HIDDEN[name]]);
  }
}
const layoutOf = (base: Layout, spec: CameraSpec, view?: Rect) => new Layout3d(base, base.map, spec, undefined, CITADEL_RELIEF, view);

/** True when the ground at `p` is the first thing a ray from the camera to it meets (nothing stands in front of it). */
function seen(layout: Layout3d, p: Point): boolean {
  const o = layout.camera.spec.position, h = heightAt(p.x, p.y);
  const met = hit(o, { x: p.x - o.x, y: h - o.y, z: p.y - o.z });
  return !!met && Math.hypot(met.x - p.x, met.y - p.y) < 1.5 && Math.abs(met.height - h) < 1.5;
}

function tapAt(layout: Layout3d, p: Point): Cell | null {
  const s = layout.camera.project(p, heightAt(p.x, p.y));
  return layout.cellAt(s.x, s.y);
}

describe('the citadel ground (step C3)', () => {
  it('stands each cell at round four\'s height, and the rules\' high flags match', () => {
    for (const { cell, height, high } of CITADEL_CELLS) {
      expect(heightAt((cell.col + 0.5) * CELL, (cell.row + 0.5) * CELL), JSON.stringify(cell)).toBeCloseTo(height, 6);
      expect(CITADEL.highSites!.some((c) => same(c, cell))).toBe(high);
    }
    // The ravine floor, the bridge deck over it, the yard behind the gate, tier two past the yard's end.
    expect(heightAt(400, 300)).toBe(DEEP);
    expect(heightAt(530, 170)).toBe(PLATEAU);
    expect(heightAt(250, 40)).toBe(PLATEAU);
    expect(heightAt(40, 40)).toBe(144);
    expect(RAVINE[1] - RAVINE[0]).toBe(188);
  });

  it('gives the road walkable ground all along: never the ravine floor, no step of 2 px between points 1 px apart', () => {
    let last: number | null = null, worst = 0;
    const seen = new Set<number>();
    for (let i = 1; i < CITADEL_PATH.length; i++) {
      const a = CITADEL_PATH[i - 1], b = CITADEL_PATH[i], n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y));
      for (let k = 0; k <= n; k++) {
        const h = heightAt(a.x + ((b.x - a.x) * k) / n, a.y + ((b.y - a.y) * k) / n);
        expect(h).toBeGreaterThanOrEqual(0);
        if (Number.isInteger(h)) seen.add(h);
        if (last !== null) worst = Math.max(worst, Math.abs(h - last));
        last = h;
      }
    }
    expect(worst).toBeLessThan(2);
    // The low road, the first terrace, the top terrace, the bridge and the yard.
    expect([...seen].sort((a, b) => a - b)).toEqual(expect.arrayContaining([0, 24, 48]));
  });

  it('walks the road through the gatehouse\'s passage, under its arch', () => {
    expect(heightAt(GATE.x, GATE.y)).toBe(PLATEAU);
    // A ray from high above the passage meets the arch's top; one along the passage, under the arch, meets its floor.
    expect(hit({ x: GATE.x, y: 400, z: GATE.y }, { x: 0, y: -1, z: 0 })?.height).toBeGreaterThan(PLATEAU + GATEHOUSE.arch);
    const o = { x: GATE.x + 150, y: PLATEAU + 15, z: GATE.y + 150 }, t = { x: GATE.x - 20 * WALL_F.x, y: PLATEAU, z: GATE.y - 20 * WALL_F.y };
    const low = hit(o, { x: t.x - o.x, y: t.y - o.y, z: t.z - o.z });
    expect(low && Math.hypot(low.x - t.x, low.y - t.z) < 2 && Math.abs(low.height - PLATEAU) < 0.5).toBe(true);
  });

  it('a ray straight down into the ravine meets its floor', () => {
    expect(hit({ x: 400, y: 1000, z: 300 }, { x: 0, y: -1, z: 0 })?.height).toBe(DEEP);
  });

  it('the upright camera sees the yard from 170 px past the gate to the road\'s end', () => {
    // The yard's road every 2 px from the gate, with its distance from the gate.
    const yard: { p: Point; d: number }[] = [];
    let run = 0;
    for (let i = CITADEL_PATH.findIndex((q) => q.x === GATE.x && q.y === GATE.y) + 1; i < CITADEL_PATH.length; i++) {
      const a = CITADEL_PATH[i - 1], b = CITADEL_PATH[i], len = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(len / 2);
      for (let k = 0; k < n; k++) yard.push({ p: { x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n }, d: run + (len * k) / n });
      run += len;
    }
    expect(run).toBeCloseTo(284, 0);
    const layout = layoutOf(portrait, CITADEL_UPRIGHT);
    const d = yard.filter(({ p }) => !seen(layout, p)).map(({ d }) => d);
    expect(Math.max(...d)).toBeLessThan(170);
    // What no camera looking up the road at 50 degrees or less can see: the road just behind the gatehouse.
    expect(d.filter((x) => x > 65).length).toBeGreaterThan(0);
  });

  it.each(PHONES)('the upright camera at $width x $height: the gate plate and Repair clear every cell, every tower, the road\'s ends and the road', (phone) => {
    const layout = layoutOf(cleanPortrait(phone, false), CITADEL_UPRIGHT);
    // The space each tower is drawn in, as GameScene.citadelGateAvoid() keeps it clear.
    const towers = CITADEL.buildSites!.map((cell) => {
      const foot = layout.cellRect(cell), centre = { x: (cell.col + 0.5) * CELL, y: (cell.row + 0.5) * CELL };
      const top = layout.camera.project(centre, heightAt(centre.x, centre.y) + 75);
      return { x: foot.x - foot.width * 0.2, y: top.y, width: foot.width * 1.4, height: foot.y + foot.height - top.y };
    });
    const avoid = { ends: [CITADEL_PATH[0], CITADEL_PATH.at(-1)!], cells: CITADEL.buildSites!, others: towers, road: CITADEL_PATH };
    expect(gateClashes(layout, gateSizes(layout, true, true), avoid)).toEqual([]);
    const room = gateRoom(placeGate(layout, gateSizes(layout, true, true), avoid));
    const touches = gateObstacles(layout, avoid, true).filter((b) => room.x < b.x + b.width && b.x < room.x + room.width && room.y < b.y + b.height && b.y < room.y + room.height);
    expect(touches).toEqual([]);
    // Everything the player needs is between the header (the map box's top) and the dock (its bottom).
    const m = layout.map;
    for (const p of CITADEL_PATH) expect(layout.toScreen(p).y, JSON.stringify(p)).toBeGreaterThan(m.y);
    for (const p of CITADEL_PATH) expect(layout.toScreen(p).y, JSON.stringify(p)).toBeLessThan(m.y + m.height);
    for (const { cell, height } of CITADEL_CELLS) {
      const c = { x: (cell.col + 0.5) * CELL, y: (cell.row + 0.5) * CELL };
      expect(layout.camera.project(c, height + 60).y, JSON.stringify(cell)).toBeGreaterThan(m.y);
      expect(layout.camera.project(c, height).y, JSON.stringify(cell)).toBeLessThan(m.y + m.height);
    }
  });

  for (const [name, base, spec, view, known] of VIEWS) {
    describe(name, () => {
      const layout = layoutOf(base, spec, view);

      it('taps each cell centre, at its real height, back to that cell', () => {
        for (const { cell } of CITADEL_CELLS) expect(tapAt(layout, { x: (cell.col + 0.5) * CELL, y: (cell.row + 0.5) * CELL }), JSON.stringify(cell)).toEqual(cell);
      });

      it('taps 3 px inside each edge and corner to the cell, and 3 px outside each edge elsewhere', () => {
        const misses: string[] = [];
        for (const { cell } of CITADEL_CELLS) {
          const x0 = cell.col * CELL, y0 = cell.row * CELL;
          for (const [dx, dy] of [[3, 16], [29, 16], [16, 3], [16, 29], [3, 3], [29, 3], [3, 29], [29, 29]]) {
            const got = tapAt(layout, { x: x0 + dx, y: y0 + dy });
            if (!same(got, cell)) misses.push(`inside ${JSON.stringify(cell)} +(${dx},${dy}) -> ${JSON.stringify(got)}`);
          }
          const m = mound(cell);
          for (const [dx, dy] of [[-3, 16], [35, 16], [16, -3], [16, 35]]) {
            const p = { x: x0 + dx, y: y0 + dy };
            const got = tapAt(layout, p);
            // Where something stands in front of the point the tap finds that thing, by the first-hit rule.
            if (!seen(layout, p)) continue;
            // On the cell's own mound or platform the tap is the cell's, by the rule.
            // (Where the platform is flush with the plateau the plateau's own grid cells stand.)
            const own = m && under(p.x, p.y, false).block === m;
            if (own ? !same(got, cell) : same(got, cell)) misses.push(`outside ${JSON.stringify(cell)} +(${dx},${dy}) -> ${JSON.stringify(got)}`);
          }
        }
        expect(misses).toEqual([]);
      });

      it('reaches nearly all of every cell\'s top (sampled 8 x 8)', () => {
        const short: string[] = [];
        for (const { cell } of CITADEL_CELLS) {
          let ok = 0;
          for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if (same(tapAt(layout, { x: cell.col * CELL + 2 + i * 4, y: cell.row * CELL + 2 + j * 4 }), cell)) ok++;
          if (ok < 64) short.push(`${cell.col},${cell.row}: ${ok}/64`);
        }
        // What the walls hide, found and kept (WEST_WALL, LCAM_HIDDEN). The tap there finds the wall, by the
        // first-hit rule; taps 3 px in from every edge and corner still reach the cell (above).
        expect(short).toEqual(known);
      });

      it('finds no build cell on the road at any height, where the road is in sight', () => {
        let hidden = 0;
        for (let i = 1; i < CITADEL_PATH.length; i++) {
          const a = CITADEL_PATH[i - 1], b = CITADEL_PATH[i];
          for (const f of [0.25, 0.5, 0.75]) {
            const p = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
            if (!seen(layout, p)) {
              hidden++;
              // Only past the gate (the yard, inside the wall) may the road be out of sight.
              expect(i, `hidden before the gate: ${JSON.stringify(p)}`).toBeGreaterThan(CITADEL_PATH.findIndex((q) => q.x === 452 && q.y === 104));
              continue;
            }
            expect(isBuild(tapAt(layout, p)), JSON.stringify(p)).toBe(false);
          }
        }
        // Of the yard's 9 sample points, 3 to 4 are out of sight from the upright camera, the desktop and sideways.
        if (process.env.C3_REPORT) console.log(`${name}: ${hidden} road samples hidden`);
        expect(hidden).toBeLessThanOrEqual(6);
      });

      it('shows the whole road, every cell with a tower on it and the gatehouse inside the camera\'s view', () => {
        const v = layout.camera.view;
        const inside = (s: Point) => s.x >= v.x && s.x <= v.x + v.width && s.y >= v.y && s.y <= v.y + v.height;
        for (const p of CITADEL_PATH) expect(inside(layout.toScreen(p)), JSON.stringify(p)).toBe(true);
        for (const { cell, height } of CITADEL_CELLS) expect(inside(layout.camera.project({ x: (cell.col + 0.5) * CELL, y: (cell.row + 0.5) * CELL }, height + 60)), JSON.stringify(cell)).toBe(true);
        expect(inside(layout.camera.project(GATE, PLATEAU + GATEHOUSE.height))).toBe(true);
      });

      it('sees the gate in its passage: part of its face is the first thing a ray to it meets', () => {
        const o = layout.camera.spec.position;
        let seen = 0;
        for (const a of [-0.3, 0, 0.3]) for (const h of [0.2, 0.5, 0.8]) {
          const p = { x: GATE.x + WALL_U.x * a * GATEHOUSE.passage, y: GATE.y + WALL_U.y * a * GATEHOUSE.passage }, z = PLATEAU + h * GATEHOUSE.arch;
          const d = { x: p.x - o.x, y: z - o.y, z: p.y - o.z }, dist = Math.hypot(d.x, d.y, d.z);
          const met = hit(o, d);
          if (!met || Math.hypot(met.x - o.x, met.height - o.y, met.y - o.z) >= dist - 1) seen++;
        }
        expect(seen).toBeGreaterThanOrEqual(3);
      });

      it('puts the gate plate and Repair clear of every cell, the road\'s ends and the floating plates', () => {
        const floats = base.frame ? floatingControls(base) : undefined;
        const others = floats ? [floats.stats, floats.topPlate, floats.cardsPlate, floats.controlsPlate] : [];
        expect(gateClashes(layout, gateSizes(layout, true, true), { ends: [CITADEL_PATH[0], CITADEL_PATH.at(-1)!], cells: CITADEL.buildSites!, others })).toEqual([]);
      });
    });
  }
});
