// The citadel's upper tiers (docs/SCOPE-v5.md, "The citadel, tiers two to
// five, batch one"): what every tier's board says about itself, so the rules,
// the Classic drawing and the 3D look read one description. Level 32's board
// (citadelTwo.ts, step T1) set the pattern; levels 33 and 34 (citadelThree.ts,
// citadelFour.ts, step T2) follow it: a wall along row 6 with the gate in it,
// the castle's plateau behind it with a raised ward at the yard's end, and
// below it three shelves stepping down to the south (the berm at the wall's
// foot, the middle shelf, the low ground), a steep bank between each two, with
// the roads climbing them by ramps and a stair to the gate. Pure data.
import type { Cell } from './grid';
import type { ShapedGround } from './shapedGround';
import type { MapDef, Point } from './types';

export const point = ([x, y]: readonly [number, number]): Point => ({ x, y });
export const box = (x0: number, y0: number, x1: number, y1: number): Point[] => [
  { x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 },
];

/** Heights, px: the same on every tier built so far. */
export const TIER_HEIGHTS = { low: 0, lowTop: 8, middle: 24, berm: 48, plateau: 96, ward: 168, ravine: -40 } as const;
const H = TIER_HEIGHTS;

/** Far enough past the board that every camera's view of the ground is covered. */
export const FAR = { x0: -1600, x1: 2600, y0: -1600, y1: 2200 } as const;

/**
 * The shelves' edges, board y, the same on every tier built so far: the low ground rises from the south edge to
 * `lowFoot`, a bank climbs to the middle shelf at `lowBank`, the middle shelf runs to `middleTop`, a bank climbs to
 * the berm at `bermBank`, and the berm runs to the wall.
 */
export const TIER_BANDS = { lowFoot: 432, lowBank: 416, middleTop: 336, bermBank: 320 } as const;
const B = TIER_BANDS;

/** The wall's band (row 6). Each tier sets its gate passage through it. */
export const TIER_WALL_ROWS = { y0: 192, y1: 224 } as const;

/** A climb of the road, 48 px wide: from `from` (height h0) to `to` (height h1). `steps`: the drawing's tread, px. */
export interface Climb { poly: readonly Point[]; from: Point; to: Point; h0: number; h1: number; steps: number }

/** The low ground's height at y: 8 at its top (y 432), 0 at the board's south edge. */
export const lowAt = (y: number) => H.lowTop * (480 - y) / 48;

/** One tier's board, all of it: the rules' map and what the drawings need to draw it. */
export interface TierBoard {
  /** The rules' board: roads, wall spots (highSites) and shaped ground. */
  readonly map: MapDef;
  /** The gate's point on the road. */
  readonly gate: Point;
  /** How far the gate stands along the main road, and the yard behind it. */
  readonly gateDistance: number;
  readonly yardLength: number;
  readonly wall: { readonly y0: number; readonly y1: number; readonly passage: readonly [number, number] };
  /** The castle: where no tower stands but on a wall spot. */
  readonly castle: readonly Point[];
  /** The yard shelf: the plateau inside the wall that is open ground. */
  readonly yardShelf: readonly Point[];
  /** The keep's ward: a terrace 72 px over the plateau. */
  readonly ward: readonly Point[];
  readonly ravines: readonly (readonly Point[])[];
  readonly climbs: readonly Climb[];
  /** The townsfolk's houses whose lit windows are the pillow windows. */
  readonly houses: readonly Point[];
  /** The keep on its ward, its door on its south face at the road's end. */
  readonly keep: { readonly c: Point; readonly width: number; readonly depth: number };
  readonly wallSpots: readonly Cell[];
  /** Level 35's siege ramp (tier five, step T3): the climb up the wall's face to the gate, and its landing. */
  readonly siegeRamp?: { readonly ramp: Climb; readonly landing: Climb };
}

/** The ground of a tier: the shelves and banks across the board, the plateau, the ward, the ravines and the road's climbs. */
export function tierGround(castle: readonly Point[], ward: readonly Point[], ravines: readonly (readonly Point[])[], climbs: readonly Climb[]): ShapedGround {
  return {
    base: H.low,
    patches: [
      // The low ground rises gently toward the bank: 8 px over 48 (allowed: 5 px across a cell).
      { kind: 'slope', poly: box(FAR.x0, B.lowFoot, FAR.x1, FAR.y1), from: { x: 0, y: 480 }, to: { x: 0, y: B.lowFoot }, h0: H.low, h1: H.lowTop },
      // The bank up to the middle shelf: 16 px over 16 (too steep).
      { kind: 'slope', poly: box(FAR.x0, B.lowBank, FAR.x1, B.lowFoot), from: { x: 0, y: B.lowFoot }, to: { x: 0, y: B.lowBank }, h0: H.lowTop, h1: H.middle },
      { kind: 'flat', poly: box(FAR.x0, B.middleTop, FAR.x1, B.lowBank), height: H.middle },
      // The bank up to the berm: 24 px over 16 (too steep).
      { kind: 'slope', poly: box(FAR.x0, B.bermBank, FAR.x1, B.middleTop), from: { x: 0, y: B.middleTop }, to: { x: 0, y: B.bermBank }, h0: H.middle, h1: H.berm },
      { kind: 'flat', poly: box(FAR.x0, TIER_WALL_ROWS.y1, FAR.x1, B.bermBank), height: H.berm },
      { kind: 'flat', poly: box(FAR.x0, FAR.y0, FAR.x1, TIER_WALL_ROWS.y1), height: H.plateau },
      { kind: 'flat', poly: [...ward], height: H.ward },
      ...ravines.map((poly) => ({ kind: 'ravine' as const, poly: [...poly], height: H.ravine })),
      ...climbs.map((c) => ({ kind: 'slope' as const, poly: c.poly, from: c.from, to: c.to, h0: c.h0, h1: c.h1 })),
    ],
    castle,
  };
}

/**
 * The yard's climbs when its run comes along the wall to the ward from the east and turns north at `x` up the
 * ward's ramp: the run's last 72 px rises a third of the way, then the ramp climbs the rest (no step steeper than
 * 1 px a px for a walker). Level 32's yard (step T1), used again on 33 and 34.
 */
export function yardClimbs(x: number, run = 160): Climb[] {
  return [
    { poly: box(x + 24, run - 20, x + 96, run + 20), from: { x: x + 96, y: run }, to: { x: x + 24, y: run }, h0: H.plateau, h1: H.plateau + 24, steps: 12 },
    { poly: box(x - 24, 104, x + 24, run + 20), from: { x, y: run }, to: { x, y: 104 }, h0: H.plateau + 24, h1: H.ward, steps: 8 },
  ];
}

/** The ward for a yard that ends at `x`: 88 px wide, from 24 px west of the road's end, from the board's north edge to y 104. */
export const wardFor = (x: number): Point[] => box(x - 24, FAR.y0, x + 64, 104);

/** A ramp 48 px wide up the bank from the low ground to the middle shelf, at x. */
export const lowRamp = (x: number): Climb =>
  ({ poly: box(x - 24, 400, x + 24, 448), from: { x, y: 448 }, to: { x, y: 400 }, h0: lowAt(448), h1: H.middle, steps: 16 });
/** A ramp 48 px wide up the bank from the middle shelf to the berm, at x, with the road coming from y 352. */
export const bermRamp = (x: number): Climb =>
  ({ poly: box(x - 24, 296, x + 24, 352), from: { x, y: 352 }, to: { x, y: 296 }, h0: H.middle, h1: H.berm, steps: 16 });
/** The stair up to the gate at x, from the berm (y 256) to the plateau (y 208). */
export const gateStair = (x: number): Climb =>
  ({ poly: box(x - 24, 208, x + 24, 256), from: { x, y: 256 }, to: { x, y: 208 }, h0: H.berm, h1: H.plateau, steps: 8 });
