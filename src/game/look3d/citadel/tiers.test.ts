// Step T2 of the citadel's tiers: levels 33 and 34 in the 3D look, by the
// tests level 32 has (tierTwo.test.ts) on each board: the drawn ground is the
// rules' ground; every open cell and wall spot taps back to itself under the
// shared cameras; every road and the yard are in sight; the pillow windows'
// buttons cover no open cell.
import { describe, expect, it } from 'vitest';
import {
  buildableCells, CELL, cellFromKey, groundHeight, isBuildableTerrain, pathLength, positionAlongPath, roadIds, roadPath,
  TIER_BOARDS, type Cell, type Point,
} from '../../../sim';
import { KEEP_LEVELS } from '../../../sim/keepLevels';
import { cleanPortrait, CLEAN_LANDSCAPE, floatingLandscape, type Layout } from '../../layout';
import { BOARD_CAMERA, Layout3d, PORTRAIT_CAMERA } from '../camera';
import { LATTICE_X, LATTICE_Y } from './tierRelief';
import { viewOf } from './board';
import { tierView } from './tiers';

const same = (a: Cell | null, b: Cell) => !!a && a.col === b.col && a.row === b.row;

const VIEWS: [string, Layout][] = [
  ['desktop (960 x 676)', CLEAN_LANDSCAPE],
  ['phone upright (390 x 844)', cleanPortrait({ width: 390, height: 844 }, false)],
  ['phone sideways (844 x 390)', floatingLandscape({ width: 844, height: 390 })],
  ['phone sideways, Safari with its tab bar (870 x 300)', floatingLandscape({ width: 870, height: 300 })],
  ['small phone sideways (667 x 375)', floatingLandscape({ width: 667, height: 375 })],
];

for (const [id, mapId] of [[33, 'citadel3'], [34, 'citadel4']] as const) {
  const tier = tierView(mapId), board = TIER_BOARDS[mapId], map = board.map, ground = map.ground!;
  const OPEN = buildableCells(map).flatMap((ok, k) => ok ? [cellFromKey(k)] : []);
  const isSpot = (c: Cell) => board.wallSpots.some(s => same(c, s));
  const roads = roadIds(map).map(road => roadPath(map, road));
  const layoutOf = (base: Layout) => {
    const { spec, view } = viewOf(mapId, base, null);
    return new Layout3d(base, base.map, spec, undefined, tier.relief, view);
  };
  const tapAt = (layout: Layout3d, p: Point) => {
    const s = layout.camera.project(p, tier.heightAt(p.x, p.y));
    return layout.cellAt(s.x, s.y);
  };
  const seen = (layout: Layout3d, p: Point) => {
    const o = layout.camera.spec.position, h = tier.heightAt(p.x, p.y);
    const met = tier.hit(o, { x: p.x - o.x, y: h - o.y, z: p.y - o.z });
    return !!met && Math.hypot(met.x - p.x, met.y - p.y) < 1.5 && Math.abs(met.height - h) < 1.5;
  };

  describe(`level ${id}'s drawn ground`, () => {
    it('is the rules\' ground at every lattice point on the board, but on a step\'s line', () => {
      for (const x of LATTICE_X.filter(v => v >= 0 && v <= 960)) {
        for (const y of LATTICE_Y.filter(v => v >= 0 && v <= 480)) {
          if (tier.drawnHeight(x, y) === groundHeight(ground, x, y)) continue;
          const near = [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]].map(([dx, dy]) => groundHeight(ground, x + dx, y + dy));
          expect(near).toContain(tier.drawnHeight(x, y));
        }
      }
    });

    it('is flat on every cell a tower may stand on, and a tower on a wall spot stands on its bastion', () => {
      for (const cell of OPEN) {
        const c = { x: (cell.col + 0.5) * CELL, y: (cell.row + 0.5) * CELL };
        if (isSpot(cell)) {
          expect(tier.heightAt(c.x, c.y)).toBe(tier.bastion.top);
          continue;
        }
        const h = groundHeight(ground, c.x, c.y), tilt = cell.row >= 13 ? 5 : 0;
        for (const [dx, dy] of [[1, 1], [16, 16], [31, 31], [1, 31], [31, 1]]) {
          expect(Math.abs(tier.heightAt(cell.col * CELL + dx, cell.row * CELL + dy) - h), JSON.stringify(cell)).toBeLessThanOrEqual(tilt);
        }
      }
    });

    it('walks every road with no step: never more than 1 px between points 1 px apart', () => {
      for (const road of roads) {
        let last = tier.heightAt(road.path[0].x, road.path[0].y), worst = 0;
        for (let d = 1; d <= pathLength(road); d++) {
          const p = positionAlongPath(road, d), h = tier.heightAt(p.x, p.y);
          worst = Math.max(worst, Math.abs(h - last));
          last = h;
        }
        expect(worst).toBeLessThanOrEqual(1);
      }
      expect(tier.heightAt(board.gate.x, board.gate.y)).toBe(96);
      expect(tier.heightAt(map.path.at(-1)!.x, map.path.at(-1)!.y)).toBe(168);
    });
  });

  for (const [name, base] of VIEWS) {
    describe(`level ${id}, ${name}`, () => {
      const layout = layoutOf(base);

      it('is seen through the shared board camera', () => {
        expect(viewOf(mapId, base, null).spec).toBe(base.kind === 'landscape' ? BOARD_CAMERA : PORTRAIT_CAMERA);
      });

      it('taps every open cell and wall spot back to itself, from its centre and 3 px inside each corner', () => {
        const misses: string[] = [], hidden: string[] = [];
        for (const cell of OPEN) {
          for (const [dx, dy] of [[16, 16], [3, 3], [29, 3], [3, 29], [29, 29]]) {
            if (isSpot(cell) && Math.hypot(dx - 16, dy - 16) > tier.bastion.radius) continue;
            const p = { x: cell.col * CELL + dx, y: cell.row * CELL + dy };
            if (!(dx === 16 && dy === 16) && !isSpot(cell) && !seen(layout, p)) {
              hidden.push(`${cell.col},${cell.row} +(${dx},${dy})`);
              continue;
            }
            const got = tapAt(layout, p);
            if (!same(got, cell)) misses.push(`${cell.col},${cell.row} +(${dx},${dy}) -> ${JSON.stringify(got)}`);
          }
        }
        expect(misses).toEqual([]);
        expect(hidden.length, hidden.join(' ')).toBeLessThanOrEqual(1);
      });

      it('keeps every open cell on the canvas', () => {
        for (const cell of OPEN) {
          const c = { x: (cell.col + 0.5) * CELL, y: (cell.row + 0.5) * CELL }, s = layout.camera.project(c, tier.heightAt(c.x, c.y));
          expect(s.x > 0 && s.x < base.width && s.y > 0 && s.y < base.height, JSON.stringify(cell)).toBe(true);
        }
      });

      it('finds no buildable cell on any road', () => {
        for (const road of roads) {
          for (let d = 0; d <= pathLength(road); d += 8) {
            const p = positionAlongPath(road, d);
            if (!seen(layout, p)) continue;
            const got = tapAt(layout, p);
            expect(got && isBuildableTerrain(got, map), `${road.mainRoad} road at ${d}: ${JSON.stringify(got)}`).toBeFalsy();
          }
        }
      });

      it('sees every road whole, the yard behind the wall included', () => {
        const hidden: string[] = [];
        for (const road of roads) {
          for (let d = 0; d <= pathLength(road); d += 4) if (!seen(layout, positionAlongPath(road, d))) hidden.push(`${road.mainRoad} ${d}`);
        }
        expect(hidden).toEqual([]);
      });

      it('keeps the pillow windows\' buttons off every open cell and on the canvas', () => {
        const width = base.turned ? 154 : 108, height = base.turned ? 96 : 65, covers: string[] = [];
        for (const w of KEEP_LEVELS.find(l => l.id === id)!.windows!) {
          const p = layout.toScreen(w.position), box = { x0: p.x - width / 2, y0: p.y - height / 2, x1: p.x + width / 2, y1: p.y + height / 2 };
          expect(box.x0 >= 0 && box.y0 >= 0 && box.x1 <= base.width && box.y1 <= base.height, `${JSON.stringify(w.position)} on the canvas`).toBe(true);
          for (const cell of OPEN) {
            const feet = [[16, 16], [3.2, 3.2], [28.8, 3.2], [3.2, 28.8], [28.8, 28.8]].map(([dx, dy]) => layout.toScreen({ x: cell.col * CELL + dx, y: cell.row * CELL + dy }));
            if (feet.some(c => c.x > box.x0 && c.x < box.x1 && c.y > box.y0 && c.y < box.y1)) covers.push(`${JSON.stringify(w.position)} covers ${cell.col},${cell.row}`);
          }
        }
        expect(covers).toEqual([]);
      });
    });
  }
}
