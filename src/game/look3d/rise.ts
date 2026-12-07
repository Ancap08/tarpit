// Milestone 70: raised ground. A board may declare (BoardKind.rise) that its
// map's high build cells (MapDef.highSites) stand `height` sim px above the
// ground. Each run of side-by-side high cells in a row is one block, a slab:
// its top is level at that height, its sides go down to the ground. A board
// may step a run's ends down (`ends`: the heights of its end cells, from the
// end inward), so the run climbs to its height in steps; each step is a slab
// of its own, with its own height. The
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
  /** Its top's height above the ground, sim px. */
  height: number;
}

/** Where a ray first meets a slab: its distance along the ray, the point (x, y on the board, at `height`) and the high cell it belongs to. */
export interface SlabHit { t: number; x: number; y: number; height: number; cell: Cell; slab: Slab }

export class RaisedGround {
  readonly slabs: readonly Slab[];

  /** `height` is the highest top; `ends` steps each run's end cells down (the end cell's height first, then the next one in). */
  constructor(readonly height: number, cells: readonly Cell[], readonly ends: readonly number[] = []) {
    const sorted = [...cells].sort((a, b) => a.row - b.row || a.col - b.col);
    const runs: { row: number; from: number; to: number }[] = [];
    for (const cell of sorted) {
      const last = runs[runs.length - 1];
      if (last && last.row === cell.row && last.to + 1 === cell.col) last.to = cell.col;
      else if (!(last && last.row === cell.row && cell.col <= last.to)) runs.push({ row: cell.row, from: cell.col, to: cell.col });
    }
    const slabs: Slab[] = [];
    for (const run of runs) {
      for (let col = run.from; col <= run.to; col++) {
        const inward = Math.min(col - run.from, run.to - col), h = inward < ends.length ? Math.min(height, ends[inward]) : height;
        const last = slabs[slabs.length - 1];
        if (last && last.row === run.row && last.to + 1 === col && last.height === h) {
          last.to = col;
          last.right = (col + 1) * CELL;
        } else {
          slabs.push({ row: run.row, from: col, to: col, left: col * CELL, right: (col + 1) * CELL, top: run.row * CELL, bottom: (run.row + 1) * CELL, height: h });
        }
      }
    }
    this.slabs = slabs;
  }

  /** The slab whose top is over board point (x, y), edges as cells have them (left and top in, right and bottom out). */
  slabAt(x: number, y: number): Slab | null {
    for (const s of this.slabs) if (x >= s.left && x < s.right && y >= s.top && y < s.bottom) return s;
    return null;
  }

  /** The ground's height at board point (x, y): its slab's height on a high cell, else 0. */
  heightAt(x: number, y: number): number {
    return this.slabAt(x, y)?.height ?? 0;
  }

  /** A cell's ground height: its slab's on a high cell, else 0. */
  cellHeight(cell: Cell): number {
    return this.heightAt(cell.col * CELL + CELL / 2, cell.row * CELL + CELL / 2);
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
      for (const [o, d, lo, hi] of [[origin.x, dir.x, slab.left, slab.right], [origin.y, dir.y, 0, slab.height], [origin.z, dir.z, slab.top, slab.bottom]]) {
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
  return board?.rise && cells?.length ? new RaisedGround(board.rise.height, cells, board.rise.ends) : undefined;
}
