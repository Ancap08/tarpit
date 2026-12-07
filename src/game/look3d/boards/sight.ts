// Milestone 62: what the camera can and cannot see past a board's scenery,
// as plain arithmetic on the kit pieces' own triangles. The board test uses
// it to hold that nothing hides a build cell or the road; the view uses the
// same sums to find the few pieces that do stand in front of a build cell
// (the exit cottage), so they can step aside while the player builds there.
import { CELL, GRID_COLS, GRID_ROWS, isBuildableTerrain, type Cell, type MapDef, type Point } from '../../../sim';
import type { RaisedGround } from '../rise';

/** A kit piece as built: its box and its triangles (nine numbers each), in model units. */
export interface Shape {
  min: { x: number; y: number; z: number };
  max: { x: number; y: number; z: number };
  triangles: Float32Array;
}

/** A laid piece as it stands on the board: its shape, `unit` sim px to the model unit, turned about its spot. */
export interface Standing { piece: string; x: number; y: number; cos: number; sin: number; unit: number; shape: Shape }

/** A shape stood at a spot. */
export function stand(piece: string, shape: Shape, unit: number, spot: { x: number; y: number; turn: number; scale: number }): Standing {
  return { piece, shape, x: spot.x, y: spot.y, cos: Math.cos(spot.turn), sin: Math.sin(spot.turn), unit: unit * spot.scale };
}

/**
 * True when the straight line from the eye to a ground point passes through
 * the piece: through its box first, then through one of its triangles. The
 * last hundredth of the line is the ground point itself: a piece may touch
 * it, not cover it. `height` is the ground's height there (milestone 70: a
 * high cell's slab top, rise.ts).
 */
export function hides(piece: Standing, eye: { x: number; y: number; z: number }, target: Point, height = 0): boolean {
  // Into the piece's own axes and units: three.js turns a piece by `turn` about the up axis, so world = spot + R(turn) * unit * model.
  const { x: px0, y: pz0, cos, sin, unit } = piece;
  const ex = eye.x - px0, ez = eye.z - pz0, tx0 = target.x - px0, tz0 = target.y - pz0;
  const ox = (ex * cos - ez * sin) / unit, oy = eye.y / unit, oz = (ex * sin + ez * cos) / unit;
  const dx = (tx0 * cos - tz0 * sin) / unit - ox, dy = height / unit - oy, dz = (tx0 * sin + tz0 * cos) / unit - oz;
  const { min, max, triangles } = piece.shape;
  let near = 0, far = 0.99;
  for (const [o, d, lo, hi] of [[ox, dx, min.x, max.x], [oy, dy, min.y, max.y], [oz, dz, min.z, max.z]]) {
    if (Math.abs(d) < 1e-9) {
      if (o < lo || o > hi) return false;
      continue;
    }
    const a = (lo - o) / d, b = (hi - o) / d;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
    if (near > far) return false;
  }
  // Moller and Trumbore's test against each triangle.
  for (let i = 0; i < triangles.length; i += 9) {
    const ax = triangles[i], ay = triangles[i + 1], az = triangles[i + 2];
    const e1x = triangles[i + 3] - ax, e1y = triangles[i + 4] - ay, e1z = triangles[i + 5] - az;
    const e2x = triangles[i + 6] - ax, e2y = triangles[i + 7] - ay, e2z = triangles[i + 8] - az;
    const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
    const det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-12) continue;
    const tx = ox - ax, ty = oy - ay, tz = oz - az;
    const u = (tx * px + ty * py + tz * pz) / det;
    if (u < 0 || u > 1) continue;
    const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
    const v = (dx * qx + dy * qy + dz * qz) / det;
    if (v < 0 || u + v > 1) continue;
    const t = (e2x * qx + e2y * qy + e2z * qz) / det;
    if (t > 0 && t < 0.99) return true;
  }
  return false;
}

/** Every cell of a map that can be built on. */
export function buildCells(map: MapDef): Cell[] {
  const cells: Cell[] = [];
  for (let col = 0; col < GRID_COLS; col++) for (let row = 0; row < GRID_ROWS; row++) if (isBuildableTerrain({ col, row }, map)) cells.push({ col, row });
  return cells;
}

/** Where a cell is looked at: its centre and the middle of each of its quarters. */
export function cellSights(cell: Cell): Point[] {
  const x = cell.col * CELL + CELL / 2, y = cell.row * CELL + CELL / 2, q = CELL / 4;
  return [{ x, y }, { x: x - q, y: y - q }, { x: x + q, y: y - q }, { x: x - q, y: y + q }, { x: x + q, y: y + q }];
}

/** The cells, of those given, that the piece hides any part of from the eye. `lift` is a cell's ground height (0 when not given). */
export function cellsBehind(piece: Standing, eye: { x: number; y: number; z: number }, cells: readonly Cell[], lift?: (cell: Cell) => number): Cell[] {
  return cells.filter((cell) => {
    const height = lift ? lift(cell) : 0;
    return cellSights(cell).some((p) => hides(piece, eye, p, height));
  });
}

/**
 * Milestone 70: the parts of the board raised ground hides. True when the
 * straight line from the eye to `target` (at `height`) passes through one of
 * the slabs before its last hundredth: a slab's own top is not hidden by it.
 */
export function slabHides(raised: RaisedGround, eye: { x: number; y: number; z: number }, target: Point, height = 0): boolean {
  const dir = { x: target.x - eye.x, y: height - eye.y, z: target.y - eye.z };
  const hit = raised.hit(eye, dir);
  return !!hit && hit.t < 0.99;
}

/** The cells, of those given, that raised ground hides any part of from the eye. */
export function cellsBehindSlabs(raised: RaisedGround, eye: { x: number; y: number; z: number }, cells: readonly Cell[]): Cell[] {
  return cells.filter((cell) => {
    const height = raised.raised(cell) ? raised.height : 0;
    return cellSights(cell).some((p) => slabHides(raised, eye, p, height));
  });
}
