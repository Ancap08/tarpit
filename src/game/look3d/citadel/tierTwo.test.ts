// Step T1 of the citadel's tiers: level 32's ground in the 3D look and its
// taps under its cameras (since step F1 the tiers' own, tierCameras.ts). The drawn ground is the rules' ground laid
// on a lattice; every cell the rules let a tower stand on taps back to
// itself from its centre and from 3 px inside each corner, in every view the
// level is played through; the road and the castle tap to no buildable cell;
// a wall spot's bastion taps to its spot; and the yard road behind the wall
// is in sight.
import { describe, expect, it } from 'vitest';
import {
  buildableCells, CELL, cellFromKey, CITADEL_TWO, CITADEL_TWO_GROUND, CITADEL_TWO_PATH, CITADEL_TWO_WALL_SPOTS, groundHeight,
  isBuildableTerrain, pathLength, positionAlongPath, type Cell, type Point,
} from '../../../sim';
import { cleanPortrait, CLEAN_LANDSCAPE, floatingLandscape, type Layout } from '../../layout';
import { Layout3d, type CameraSpec } from '../camera';
import { TIER_LANDSCAPE, TIER_UPRIGHT } from './tierCameras';
import { KEEP_LEVELS } from '../../../sim/keepLevels';
import { cameraOf, viewOf } from './board';

const FEATHER_WINDOWS = KEEP_LEVELS.find(l => l.id === 32)!.windows!;
import { BASTION, drawnHeight, heightAt, hit, LATTICE_X, LATTICE_Y, TIER_TWO_RELIEF, TIER_TWO_WALL } from './tierTwo';

const same = (a: Cell | null, b: Cell) => !!a && a.col === b.col && a.row === b.row;
const OPEN = buildableCells(CITADEL_TWO).flatMap((ok, k) => ok ? [cellFromKey(k)] : []);
/** The road's length and the gate's distance along it (citadelTwo.ts). */
const ROAD = pathLength(CITADEL_TWO), GATE = ROAD - 300;
const isSpot = (c: Cell) => CITADEL_TWO_WALL_SPOTS.some(s => same(c, s));

/** Each view the level is played through, by the board camera it gets (board.ts viewOf). */
const VIEWS: [string, Layout][] = [
  ['desktop (960 x 676)', CLEAN_LANDSCAPE],
  ['phone upright (390 x 844)', cleanPortrait({ width: 390, height: 844 }, false)],
  ['phone sideways (844 x 390)', floatingLandscape({ width: 844, height: 390 })],
  ['phone sideways, Safari with its tab bar (870 x 300)', floatingLandscape({ width: 870, height: 300 })],
  ['small phone sideways (667 x 375)', floatingLandscape({ width: 667, height: 375 })],
];
function layoutOf(base: Layout): Layout3d {
  const { spec, view } = viewOf('citadel2', base, null);
  return new Layout3d(base, base.map, spec, undefined, TIER_TWO_RELIEF, view);
}
function tapAt(layout: Layout3d, p: Point): Cell | null {
  const s = layout.camera.project(p, heightAt(p.x, p.y));
  return layout.cellAt(s.x, s.y);
}
/** True when the ground at `p` is the first thing a ray from the camera meets. */
function seen(layout: Layout3d, p: Point): boolean {
  const o = layout.camera.spec.position, h = heightAt(p.x, p.y);
  const met = hit(o, { x: p.x - o.x, y: h - o.y, z: p.y - o.z });
  return !!met && Math.hypot(met.x - p.x, met.y - p.y) < 1.5 && Math.abs(met.height - h) < 1.5;
}

describe('tier two\'s drawn ground', () => {
  it('is the rules\' ground at every lattice point on the board, but on a step\'s line', () => {
    let steps = 0;
    for (const x of LATTICE_X.filter(v => v >= 0 && v <= 960)) {
      for (const y of LATTICE_Y.filter(v => v >= 0 && v <= 480)) {
        if (drawnHeight(x, y) === groundHeight(CITADEL_TWO_GROUND, x, y)) continue;
        steps++;
        // On a step's line: the height half a px away on one side.
        const near = [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]].map(([dx, dy]) => groundHeight(CITADEL_TWO_GROUND, x + dx, y + dy));
        expect(near).toContain(drawnHeight(x, y));
      }
    }
    // The ravine's west and north lips, and the road's climbs' sides.
    expect(steps).toBeGreaterThan(0);
  });

  it('is flat on every cell a tower may stand on, at the rules\' height, and a tower on a wall spot stands on its bastion', () => {
    for (const cell of OPEN) {
      const c = { x: (cell.col + 0.5) * CELL, y: (cell.row + 0.5) * CELL };
      if (isSpot(cell)) {
        expect(heightAt(c.x, c.y)).toBe(BASTION.top);
        continue;
      }
      const h = groundHeight(CITADEL_TWO_GROUND, c.x, c.y);
      // The low ground's gentle slope is the only open ground that is not level.
      const tilt = cell.row >= 13 ? 5 : 0;
      for (const [dx, dy] of [[1, 1], [16, 16], [31, 31], [1, 31], [31, 1]]) {
        expect(Math.abs(heightAt(cell.col * CELL + dx, cell.row * CELL + dy) - h), JSON.stringify(cell)).toBeLessThanOrEqual(tilt);
      }
    }
    expect(TIER_TWO_WALL.top).toBe(112);
    expect(BASTION.top).toBe(113);
  });

  it('walks the road with no step: never more than 1 px between points 1 px apart, up the ramps, the stair and the ward\'s ramp', () => {
    let last = heightAt(CITADEL_TWO_PATH[0].x, CITADEL_TWO_PATH[0].y), worst = 0;
    for (let d = 1; d <= ROAD; d++) {
      const p = positionAlongPath(CITADEL_TWO, d), h = heightAt(p.x, p.y);
      worst = Math.max(worst, Math.abs(h - last));
      last = h;
    }
    expect(worst).toBeLessThanOrEqual(1);
    expect(heightAt(0, 448)).toBeCloseTo(16 / 3, 6);
    expect(heightAt(480, 208)).toBe(96);
    expect(heightAt(288, 100)).toBe(168);
  });
});

describe('the cameras of tier two', () => {
  it('are the tiers\' own cameras in every layout (step F1), each picture fitted to the layout', () => {
    for (const [, base] of VIEWS) {
      const spec: CameraSpec = viewOf('citadel2', base, null).spec;
      expect(spec).toBe(base.kind === 'landscape' ? TIER_LANDSCAPE : TIER_UPRIGHT);
      expect(viewOf('citadel2', base, null).view).toBeDefined();
    }
    expect(cameraOf('citadel2', false, null)).toBe(TIER_UPRIGHT);
    expect(cameraOf('citadel2', true, 'b')).toBe(TIER_LANDSCAPE);
  });
});

for (const [name, base] of VIEWS) {
  describe(name, () => {
    const layout = layoutOf(base);

    it('taps every open cell and wall spot back to itself, from its centre and 3 px inside each corner', () => {
      const misses: string[] = [], hiddenCorners: string[] = [];
      for (const cell of OPEN) {
        for (const [dx, dy] of [[16, 16], [3, 3], [29, 3], [3, 29], [29, 29]]) {
          const got = tapAt(layout, { x: cell.col * CELL + dx, y: cell.row * CELL + dy });
          // A bastion is round: its corners are the wall's, so only its centre and points on its top are asked.
          if (isSpot(cell) && Math.hypot(dx - 16, dy - 16) > BASTION.radius) continue;
          // A corner something stands in front of (the stair, from the upright camera) taps that thing, by the first-hit rule.
          if (!(dx === 16 && dy === 16) && !isSpot(cell) && !seen(layout, { x: cell.col * CELL + dx, y: cell.row * CELL + dy })) {
            hiddenCorners.push(`${cell.col},${cell.row} +(${dx},${dy})`);
            continue;
          }
          if (!same(got, cell)) misses.push(`${cell.col},${cell.row} +(${dx},${dy}) -> ${JSON.stringify(got)}`);
        }
      }
      expect(misses).toEqual([]);
      // No more than one corner of an open cell is hidden in any view.
      expect(hiddenCorners.length, hiddenCorners.join(' ')).toBeLessThanOrEqual(1);
    });

    it('keeps every open cell, wall spot and the whole road on the canvas', () => {
      for (const cell of OPEN) {
        const c = { x: (cell.col + 0.5) * CELL, y: (cell.row + 0.5) * CELL }, s = layout.camera.project(c, heightAt(c.x, c.y));
        expect(s.y, JSON.stringify(cell)).toBeGreaterThan(0);
        expect(s.y, JSON.stringify(cell)).toBeLessThan(base.height);
        expect(s.x, JSON.stringify(cell)).toBeGreaterThan(0);
        expect(s.x, JSON.stringify(cell)).toBeLessThan(base.width);
      }
    });

    it('finds no buildable cell on the road or in the castle', () => {
      for (let d = 0; d <= ROAD; d += 8) {
        const p = positionAlongPath(CITADEL_TWO, d);
        if (!seen(layout, p)) continue;
        const got = tapAt(layout, p);
        expect(got && isBuildableTerrain(got, CITADEL_TWO), `road at ${d}: ${JSON.stringify(got)}`).toBeFalsy();
      }
      // The plateau west of the yard shelf, and the keep's ward.
      for (const p of [{ x: 100, y: 60 }, { x: 160, y: 150 }, { x: 250, y: 40 }]) {
        const got = tapAt(layout, p);
        expect(got && isBuildableTerrain(got, CITADEL_TWO), JSON.stringify(p)).toBeFalsy();
      }
    });

    it('sees the whole road, the yard behind the wall included', () => {
      const hidden: number[] = [];
      for (let d = 0; d <= ROAD; d += 4) if (!seen(layout, positionAlongPath(CITADEL_TWO, d))) hidden.push(d);
      expect(hidden.filter(d => d <= GATE)).toEqual([]);
      // The yard too: every one of its 76 samples (300 px) is in sight (the reshape; the bastions stand 1 px over the walk).
      expect(hidden).toEqual([]);
    });
  });
}

describe('the pillow windows of tier two', () => {
  // Their buttons (siegeControls.ts, the new interface: 108 x 65 canvas px, 154 x 96 turned) stand at the houses.
  for (const [name, base] of VIEWS) {
    it(`cover no part of an open cell and stay on the canvas: ${name}`, () => {
      const layout = layoutOf(base), width = base.turned ? 154 : 108, height = base.turned ? 96 : 65;
      const covers: string[] = [];
      for (const w of FEATHER_WINDOWS) {
        const p = layout.toScreen(w.position), box = { x0: p.x - width / 2, y0: p.y - height / 2, x1: p.x + width / 2, y1: p.y + height / 2 };
        expect(box.x0 >= 0 && box.y0 >= 0 && box.x1 <= base.width && box.y1 <= base.height, `${JSON.stringify(w.position)} on the canvas`).toBe(true);
        // Any part of a cell (fix round): its centre or a point 10% in from each corner.
        for (const cell of OPEN) {
          const feet = [[16, 16], [3.2, 3.2], [28.8, 3.2], [3.2, 28.8], [28.8, 28.8]].map(([dx, dy]) => layout.toScreen({ x: cell.col * CELL + dx, y: cell.row * CELL + dy }));
          if (feet.some((c) => c.x > box.x0 && c.x < box.x1 && c.y > box.y0 && c.y < box.y1)) covers.push(`${JSON.stringify(w.position)} covers ${cell.col},${cell.row}`);
        }
      }
      expect(covers).toEqual([]);
    });
  }
});
