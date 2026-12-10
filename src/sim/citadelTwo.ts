// The citadel's second tier: level 32's board (docs/SCOPE-v5.md, "The citadel,
// tiers two to five, batch one", step T1). After the five-tier sketch
// (docs/review/citadel-stills/round-4/five-tiers-plan.png, rough) and the T1
// fix round's reshape (2026-12-10): a tiered mountain. The West road climbs the
// shelves below the wall in two switchbacks to the gate; the yard behind it
// runs along the wall and up a ramp to the keep's ward, a terrace over the
// plateau. The layout is this step's own (docs/review/citadel-tiers/t1/README.md
// has the sketch).
//
// In sim px (x east, y south), a 960 x 480 board of 32 px cells:
// - the castle's wall is row 6 (y 192 to 224), with four named wall spots on
//   it; behind it the plateau (96 px up) and on it the keep's ward (168 px up,
//   x 264 to 352, y under 104); the yard shelf, open ground inside the wall, is
//   the plateau east of the ward in rows 3 and 4 and up to x 480 in rows 0 to 2;
//   the rest of the castle takes no tower (the controls' corners: the gate plate
//   and Repair at the top right in landscape, the houses' window buttons west);
// - outside it three shelves step down to the south: the berm at the wall's
//   foot (48 px, rows 7 to 9), the middle shelf (24 px, rows 10 to 12) and the
//   low ground, which slopes gently (rows 13 and 14); a bank too steep to stand
//   on lies between each two (in rows 10 and 13);
// - a dry ravine cuts the shelves along the board's east edge (columns 26 to
//   29; its east bank lies past the edge);
// - the road enters on the west edge along the low ground, turns back west up
//   a ramp onto the middle shelf, back east up a ramp onto the berm and north
//   up a stair to the gate (480, 208); behind it, west along the wall and up
//   the ward's ramp to the keep's door.
import type { Cell } from './grid';
import type { ShapedGround } from './shapedGround';
import type { MapDef, Point } from './types';

const point = ([x, y]: readonly [number, number]): Point => ({ x, y });
const box = (x0: number, y0: number, x1: number, y1: number): Point[] => [
  { x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 },
];

/** The road's id: level 32's groups name it, as on the Old Keep. */
export const CITADEL_TWO_ROAD = 'west';

/**
 * The road: east along the low ground from the west edge, north up a ramp and
 * west along the middle shelf, north up a ramp and east along the berm, north
 * up the stair to the gate at (480, 208); then the yard: north, west along the
 * wall and north up the ward's ramp to the keep's door at (288, 100). Length
 * 1,660 px; the gate stands 1,360 px in, the yard is 300.
 */
export const CITADEL_TWO_PATH: readonly Point[] = ([
  [0, 448], [608, 448], [608, 352], [288, 352], [288, 256], [480, 256], [480, 208], [480, 160], [288, 160], [288, 100],
] as const).map(point);

/** The gate point on the road. */
export const CITADEL_TWO_GATE: Point = { x: 480, y: 208 };

/** Heights, px. */
export const TIER_TWO_HEIGHTS = { low: 0, lowTop: 8, middle: 24, berm: 48, plateau: 96, ward: 168, ravine: -40 } as const;
const H = TIER_TWO_HEIGHTS;

/** Far enough past the board that every camera's view of the ground is covered. */
const FAR = { x0: -1600, x1: 2600, y0: -1600, y1: 2200 } as const;

/** The wall: its band (row 6) and the gate passage through it (the stair's width). */
export const CITADEL_TWO_WALL = { y0: 192, y1: 224, passage: [456, 504] as const } as const;

/**
 * The castle: where no tower stands but on a wall spot. The wall, row 5 behind it, the plateau west of x 352 (the ward
 * among it), rows 0 to 2 east of x 480 and rows 3 and 4 east of x 832. The rest of the plateau is the yard shelf, open
 * ground: east of the ward in rows 3 and 4, and in rows 0 to 2 up to x 480. The castle's top right and west keep the
 * gate plate and Repair (top right, landscape) and the window buttons (west) off the open cells (T1 fix round).
 */
export const CITADEL_TWO_CASTLE: readonly Point[] = [
  { x: FAR.x0, y: FAR.y0 }, { x: 352, y: FAR.y0 }, { x: 352, y: 160 }, { x: 832, y: 160 }, { x: 832, y: 96 }, { x: 480, y: 96 }, { x: 480, y: FAR.y0 }, { x: FAR.x1, y: FAR.y0 }, { x: FAR.x1, y: 224 }, { x: FAR.x0, y: 224 },
];

/** The yard shelf: the plateau inside the wall that is not the castle's (open ground, drawn as turf). */
export const CITADEL_TWO_YARD_SHELF: readonly Point[] = [
  { x: 352, y: 0 }, { x: 480, y: 0 }, { x: 480, y: 96 }, { x: 832, y: 96 }, { x: 832, y: 160 }, { x: 352, y: 160 },
];

/** The keep's ward: a terrace 72 px over the plateau, from the board's north edge to y 104. */
export const CITADEL_TWO_WARD: readonly Point[] = box(264, FAR.y0, 352, 104);

/** The ravine, columns 26 to 29, from the wall's foot down past the board's south edge; its east bank is off the board. */
export const CITADEL_TWO_RAVINE: readonly Point[] = box(832, 224, 960, FAR.y1);

/** A climb of the road, 48 px wide: from `from` (height h0) to `to` (height h1). */
export interface Climb { poly: readonly Point[]; from: Point; to: Point; h0: number; h1: number; steps: number }

/** The low ground's height at y: 8 at its top (y 432), 0 at the board's south edge. */
const lowAt = (y: number) => H.lowTop * (480 - y) / 48;

/**
 * The road's climbs: the ramp from the low ground to the middle shelf, the ramp from the middle shelf to the berm,
 * the stair to the gate and the ward's ramp to the keep's door. `steps`: the drawing's tread, px.
 */
export const CITADEL_TWO_CLIMBS: readonly Climb[] = [
  { poly: box(584, 400, 632, 448), from: { x: 608, y: 448 }, to: { x: 608, y: 400 }, h0: lowAt(448), h1: H.middle, steps: 16 },
  { poly: box(264, 296, 312, 352), from: { x: 288, y: 352 }, to: { x: 288, y: 296 }, h0: H.middle, h1: H.berm, steps: 16 },
  { poly: box(456, 208, 504, 256), from: { x: 480, y: 256 }, to: { x: 480, y: 208 }, h0: H.berm, h1: H.plateau, steps: 8 },
  // The yard: its run's last 72 px rises a third of the way to the ward, then the ward's ramp climbs the rest (no step
  // steeper than 1 px a px for a walker).
  { poly: box(312, 140, 384, 180), from: { x: 384, y: 160 }, to: { x: 312, y: 160 }, h0: H.plateau, h1: H.plateau + 24, steps: 12 },
  { poly: box(264, 104, 312, 180), from: { x: 288, y: 160 }, to: { x: 288, y: 104 }, h0: H.plateau + 24, h1: H.ward, steps: 8 },
];

export const CITADEL_TWO_GROUND: ShapedGround = {
  base: H.low,
  patches: [
    // The low ground rises gently toward the bank: 8 px over 48 (allowed: 5 px across a cell).
    { kind: 'slope', poly: box(FAR.x0, 432, FAR.x1, FAR.y1), from: { x: 0, y: 480 }, to: { x: 0, y: 432 }, h0: H.low, h1: H.lowTop },
    // The bank up to the middle shelf: 16 px over 16 (too steep).
    { kind: 'slope', poly: box(FAR.x0, 416, FAR.x1, 432), from: { x: 0, y: 432 }, to: { x: 0, y: 416 }, h0: H.lowTop, h1: H.middle },
    { kind: 'flat', poly: box(FAR.x0, 336, FAR.x1, 416), height: H.middle },
    // The bank up to the berm: 24 px over 16 (too steep).
    { kind: 'slope', poly: box(FAR.x0, 320, FAR.x1, 336), from: { x: 0, y: 336 }, to: { x: 0, y: 320 }, h0: H.middle, h1: H.berm },
    { kind: 'flat', poly: box(FAR.x0, 224, FAR.x1, 320), height: H.berm },
    { kind: 'flat', poly: box(FAR.x0, FAR.y0, FAR.x1, 224), height: H.plateau },
    { kind: 'flat', poly: [...CITADEL_TWO_WARD], height: H.ward },
    { kind: 'ravine', poly: [...CITADEL_TWO_RAVINE], height: H.ravine },
    ...CITADEL_TWO_CLIMBS.map((c) => ({ kind: 'slope' as const, poly: c.poly, from: c.from, to: c.to, h0: c.h0, h1: c.h1 })),
  ],
  castle: CITADEL_TWO_CASTLE,
};

/**
 * The two townsfolk's houses inside the wall whose lit windows are level 32's pillow windows, on the plateau west
 * of the ward: where neither window's button covers an open cell, the gate pair or (on a phone on its side and on
 * the desktop) the yard's road and a walker on it, in any layout (searched over the Classic and 3D layouts, T1 fix
 * round; e2e/look3d-citadel-two-cover.spec.ts and e2e/look3d-citadel-two-yard.spec.ts measure it).
 */
export const CITADEL_TWO_HOUSES: readonly Point[] = [{ x: 28, y: 118 }, { x: 180, y: 30 }];

/** The keep on its ward, its door on its south face at the road's end. */
export const CITADEL_TWO_KEEP = { c: { x: 288, y: 72 }, width: 48, depth: 52 } as const;

/** The wall's named spots: high ground on the wall walk, two flanking the gate and two further west, over the yard. */
export const CITADEL_TWO_WALL_SPOTS: readonly Cell[] = [{ col: 7, row: 6 }, { col: 10, row: 6 }, { col: 13, row: 6 }, { col: 16, row: 6 }];

/** Level 32's board. Towers go anywhere the ground allows, and on the wall only on its four spots. */
export const CITADEL_TWO: MapDef = {
  id: 'citadel2',
  width: 960,
  height: 480,
  path: CITADEL_TWO_PATH,
  mainRoad: CITADEL_TWO_ROAD,
  highSites: CITADEL_TWO_WALL_SPOTS,
  ground: CITADEL_TWO_GROUND,
};
