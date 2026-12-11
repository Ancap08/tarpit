// Shaped ground for the citadel's upper tiers (docs/SCOPE-v5.md, "The citadel,
// tiers two to five, batch one"): towers go anywhere the ground allows, as on
// levels 1 to 30, but the ground stands at several heights. This module is the
// one answer to "how high is the ground here" and "may a tower stand on this
// cell" for the rules (grid.ts), the taps and the drawing (src/game reads the
// same data and the same functions). Pure data and plain arithmetic, so it is
// deterministic and unit tested (shapedGround.test.ts).
//
// The ground is a base height and a list of patches laid in order, each a
// polygon in board px: a flat shelf, a slope (a plane rising from one point
// toward another), or a ravine (a flat floor that takes no tower). Where
// patches overlap, the later one is the ground. Inside the castle (its
// outline, the wall included) no tower stands except on a named wall spot
// (MapDef.highSites).
import type { Cell } from './grid';
import type { Point } from './types';

/** A flat shelf, or a ravine's floor. */
export interface FlatPatch {
  readonly kind: 'flat' | 'ravine';
  readonly poly: readonly Point[];
  readonly height: number;
}

/** A slope: the height rises evenly from h0 at `from` to h1 at `to`, measured along from -> to and held at the ends. */
export interface SlopePatch {
  readonly kind: 'slope';
  readonly poly: readonly Point[];
  readonly from: Point;
  readonly to: Point;
  readonly h0: number;
  readonly h1: number;
}

export type GroundPatch = FlatPatch | SlopePatch;

export interface ShapedGround {
  /** The height where no patch lies. */
  readonly base: number;
  /** Laid in order: a later patch covers an earlier one. */
  readonly patches: readonly GroundPatch[];
  /** The castle's outline, its wall included: no tower stands inside but on a wall spot. */
  readonly castle: readonly Point[];
}

/**
 * The steepness limit: a cell whose ground rises more than this many px from
 * its lowest to its highest sample is too steep to stand a tower on. That is
 * a grade of 1 in 4 across the 30 px between a cell's outer samples.
 */
export const STEEP_RISE = 8;

/** Where a cell's ground is sampled, in px from its top-left corner, along each axis: a 3 x 3 grid. */
export const CELL_SAMPLES: readonly number[] = [1, 16, 31];
/** The grid's cell size (grid.ts CELL; not imported, so grid.ts may import this module). */
const CELL_PX = 32;

/** True when (x, y) is inside the polygon (even-odd rule). */
export function inPolygon(x: number, y: number, poly: readonly Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** The patch that is the ground at (x, y), or undefined where the base is. */
export function patchAt(ground: ShapedGround, x: number, y: number): GroundPatch | undefined {
  for (let i = ground.patches.length - 1; i >= 0; i--) {
    const patch = ground.patches[i];
    if (inPolygon(x, y, patch.poly)) return patch;
  }
  return undefined;
}

function slopeHeight(s: SlopePatch, x: number, y: number): number {
  const dx = s.to.x - s.from.x, dy = s.to.y - s.from.y;
  const t = Math.max(0, Math.min(1, ((x - s.from.x) * dx + (y - s.from.y) * dy) / (dx * dx + dy * dy)));
  return s.h0 + (s.h1 - s.h0) * t;
}

/** The ground's height at (x, y), in px. */
export function groundHeight(ground: ShapedGround, x: number, y: number): number {
  const patch = patchAt(ground, x, y);
  if (!patch) return ground.base;
  return patch.kind === 'slope' ? slopeHeight(patch, x, y) : patch.height;
}

/** True at a point in a ravine. */
export function inRavine(ground: ShapedGround, x: number, y: number): boolean {
  return patchAt(ground, x, y)?.kind === 'ravine';
}

/** The cell's nine sample points (CELL_SAMPLES on each axis). */
export function cellSamples(cell: Cell): Point[] {
  const out: Point[] = [];
  for (const dy of CELL_SAMPLES) for (const dx of CELL_SAMPLES) out.push({ x: cell.col * CELL_PX + dx, y: cell.row * CELL_PX + dy });
  return out;
}

/** How far the ground rises across a cell: its highest sample less its lowest. */
export function cellRise(ground: ShapedGround, cell: Cell): number {
  let low = Infinity, high = -Infinity;
  for (const p of cellSamples(cell)) {
    const h = groundHeight(ground, p.x, p.y);
    low = Math.min(low, h);
    high = Math.max(high, h);
  }
  return high - low;
}

/**
 * Why shaped ground takes no tower on a cell, in check order: 'castle' (any
 * sample inside the castle), 'ravine' (any sample in a ravine), 'steep' (its
 * rise is over STEEP_RISE); undefined where it may. A named wall spot is not
 * asked: grid.ts lets it stand whatever this says. The road is grid.ts's own
 * rule (MIN_PATH_CLEARANCE), checked before this one.
 */
export type GroundBlock = 'castle' | 'ravine' | 'steep';

export function groundBlock(ground: ShapedGround, cell: Cell): GroundBlock | undefined {
  const samples = cellSamples(cell);
  if (samples.some(p => inPolygon(p.x, p.y, ground.castle))) return 'castle';
  if (samples.some(p => inRavine(ground, p.x, p.y))) return 'ravine';
  return cellRise(ground, cell) > STEEP_RISE ? 'steep' : undefined;
}
