// Milestone 70: raised ground. A board may declare (BoardKind.rise) that its
// map's high build cells (MapDef.highSites) stand `height` sim px above the
// ground. Each run of side-by-side high cells in a row is one block, a slab:
// its top is level at that height, its sides go down to the ground. The
// lens (camera.ts) uses it to place taps and marks on the slab's top, the
// view (view.ts) draws it and stands what is on a high cell on its top.
//
// Plain arithmetic, no three.js: unit tested in lens.test.ts.
import { CELL, type Cell, type MapDef, type Point } from '../../sim';
import type { Vec3 } from './camera';
import type { BoardKind } from './tables';

/** One slab: a run of high cells in a row, in sim px (x along the row, y down the board). */
export interface Slab {
  row: number;
  /** First and last column of the run. */
  from: number;
  to: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Where a ray first meets a slab: its distance along the ray, the point (x, y on the board, at `height`) and the high cell it belongs to. */
export interface SlabHit { t: number; x: number; y: number; height: number; cell: Cell; slab: Slab }

export class RaisedGround {
  readonly slabs: readonly Slab[];

  constructor(readonly height: number, cells: readonly Cell[]) {
    const sorted = [...cells].sort((a, b) => a.row - b.row || a.col - b.col);
    const slabs: Slab[] = [];
    for (const cell of sorted) {
      const last = slabs[slabs.length - 1];
      if (last && last.row === cell.row && last.to + 1 === cell.col) {
        last.to = cell.col;
        last.right = (cell.col + 1) * CELL;
      } else if (!(last && last.row === cell.row && cell.col <= last.to)) {
        slabs.push({ row: cell.row, from: cell.col, to: cell.col, left: cell.col * CELL, right: (cell.col + 1) * CELL, top: cell.row * CELL, bottom: (cell.row + 1) * CELL });
      }
    }
    this.slabs = slabs;
  }

  /** The slab whose top is over board point (x, y), edges as cells have them (left and top in, right and bottom out). */
  slabAt(x: number, y: number): Slab | null {
    for (const s of this.slabs) if (x >= s.left && x < s.right && y >= s.top && y < s.bottom) return s;
    return null;
  }

  /** The ground's height at board point (x, y): the slab's height on a high cell, else 0. */
  heightAt(x: number, y: number): number {
    return this.slabAt(x, y) ? this.height : 0;
  }

  /** True for a high cell. */
  raised(cell: Cell): boolean {
    return this.slabAt(cell.col * CELL + CELL / 2, cell.row * CELL + CELL / 2) !== null;
  }

  /**
   * The first slab a ray from `origin` along `dir` (3D: height up the second
   * axis, board y the third) enters, through its top or one of its sides, or
   * null. A hit on a side belongs to the high cell above it.
   */
  hit(origin: Vec3, dir: Vec3): SlabHit | null {
    let best: SlabHit | null = null;
    for (const slab of this.slabs) {
      let near = 0, far = Infinity;
      for (const [o, d, lo, hi] of [[origin.x, dir.x, slab.left, slab.right], [origin.y, dir.y, 0, this.height], [origin.z, dir.z, slab.top, slab.bottom]]) {
        if (Math.abs(d) < 1e-12) {
          if (o < lo || o > hi) { near = Infinity; break; }
          continue;
        }
        const a = (lo - o) / d, b = (hi - o) / d;
        near = Math.max(near, Math.min(a, b));
        far = Math.min(far, Math.max(a, b));
        if (near > far) break;
      }
      if (!(near <= far) || near === Infinity || (best && best.t <= near)) continue;
      const x = origin.x + dir.x * near, y = origin.z + dir.z * near, height = origin.y + dir.y * near;
      const col = Math.min(slab.to, Math.max(slab.from, Math.floor(x / CELL)));
      best = { t: near, x, y, height, cell: { col, row: slab.row }, slab };
    }
    return best;
  }

  /** A point on a slab's side or top, as the point on its top it belongs to (inside the slab's own cells). */
  onTop(hit: SlabHit): Point {
    const s = hit.slab, inside = 1e-6;
    return { x: Math.min(s.right - inside, Math.max(s.left, hit.x)), y: Math.min(s.bottom - inside, Math.max(s.top, hit.y)) };
  }
}

/** The raised ground of `board` on `map`: none unless the board declares a rise and the map has high cells. */
export function raisedGround(board: Pick<BoardKind, 'rise'> | undefined, map: Pick<MapDef, 'highSites'>): RaisedGround | undefined {
  const cells = map.highSites;
  return board?.rise && cells?.length ? new RaisedGround(board.rise.height, cells) : undefined;
}
