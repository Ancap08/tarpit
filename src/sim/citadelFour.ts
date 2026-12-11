// The citadel's fourth tier: level 34's board (docs/SCOPE-v5.md, "The citadel,
// tiers two to five, batch one", step T2), on level 32's pattern
// (citadelTier.ts): the same shelves, wall and plateau, with two roads.
//
// What a player sees that is new: the two roads come in from the west and
// east edges along the low ground and meet head on at x 384, and one shared
// road then climbs: north up a ramp, east along the whole middle shelf, north
// up a ramp at x 800 and back west along the berm to a gate east of the
// middle (672, 208). A ravine cuts the west end of the shelves, and a second
// the east end as on level 32 (there the gate plate and Repair stand when the
// board is upright). Behind the gate the yard runs west along the wall to a ward in the
// middle of the castle. Five wall spots; Quartering holds one over the yard
// (keepLevels.ts).
//
// In sim px (x east, y south), a 960 x 480 board of 32 px cells.
import { CITADEL_TWO_HOUSES } from './citadelTwo';
import { bermRamp, box, FAR, gateStair, lowRamp, point, TIER_WALL_ROWS, tierGround, wardFor, yardClimbs, type Climb, type TierBoard } from './citadelTier';
import type { Cell } from './grid';
import type { MapDef, Point } from './types';

export const CITADEL_FOUR_ROADS = { west: 'west', east: 'east' } as const;

/**
 * The west road (the main one): east along the low ground from the west edge to (384, 448), where the east road
 * joins; then the shared road: north up a ramp, east along the middle shelf to x 800, north up a ramp to the berm,
 * west along it and north up the stair to the gate (672, 208); then the yard, west along the wall and north up the
 * ward's ramp to the keep's door (480, 100). Length 1,468 px; the gate stands 1,168 px in.
 */
export const CITADEL_FOUR_PATH: readonly Point[] = ([
  [0, 448], [384, 448], [384, 352], [800, 352], [800, 256], [672, 256], [672, 208], [672, 160], [480, 160], [480, 100],
] as const).map(point);

/** The east road: from the east edge west along the low ground to the join, 576 px (192 more than the west's 384). */
export const CITADEL_FOUR_EAST: readonly Point[] = ([[960, 448]] as const).map(point);

export const CITADEL_FOUR_GATE: Point = { x: 672, y: 208 };
export const CITADEL_FOUR_WALL = { ...TIER_WALL_ROWS, passage: [648, 696] as const } as const;

/** The ward in the middle of the castle and the keep on it, its door at the road's end (480, 100). */
export const CITADEL_FOUR_WARD: readonly Point[] = wardFor(480);
export const CITADEL_FOUR_KEEP = { c: { x: 480, y: 72 }, width: 48, depth: 52 } as const;

/**
 * The castle: everything north of the wall's foot but the yard shelf, east of the ward in rows 3 and 4 up to x 832.
 * The shelf is a hole in it, reached by a seam of no width down x 544 from the far edge, so one ring draws both. Rows
 * 0 to 2 are castle all along: the gate plate and Repair stand there in landscape (ui/gatePlace.ts).
 */
export const CITADEL_FOUR_CASTLE: readonly Point[] = [
  { x: FAR.x0, y: FAR.y0 }, { x: 544, y: FAR.y0 }, { x: 544, y: 160 }, { x: 832, y: 160 }, { x: 832, y: 96 }, { x: 544, y: 96 }, { x: 544, y: FAR.y0 }, { x: FAR.x1, y: FAR.y0 }, { x: FAR.x1, y: 224 }, { x: FAR.x0, y: 224 },
];
export const CITADEL_FOUR_YARD_SHELF: readonly Point[] = box(544, 96, 832, 160);

/** The ravine at the west end of the shelves, columns 0 to 3, from the wall's foot to the low ground's bank. */
export const CITADEL_FOUR_RAVINE: readonly Point[] = box(FAR.x0, 224, 128, 416);
/** The ravine at the east end, columns 26 to 29, as level 33's: the gate plate's room on an upright phone. */
export const CITADEL_FOUR_EAST_RAVINE: readonly Point[] = box(832, 224, FAR.x1, 416);

export const CITADEL_FOUR_CLIMBS: readonly Climb[] = [lowRamp(384), bermRamp(800), gateStair(672), ...yardClimbs(480)];

/** Five wall spots: two flanking the gate, two over the yard, one over the shared road's last ramp. */
export const CITADEL_FOUR_WALL_SPOTS: readonly Cell[] = [
  { col: 13, row: 6 }, { col: 16, row: 6 }, { col: 19, row: 6 }, { col: 22, row: 6 }, { col: 25, row: 6 },
];

export const CITADEL_FOUR: MapDef = {
  id: 'citadel4',
  width: 960,
  height: 480,
  path: CITADEL_FOUR_PATH,
  mainRoad: CITADEL_FOUR_ROADS.west,
  otherRoads: [{ id: CITADEL_FOUR_ROADS.east, approach: CITADEL_FOUR_EAST, joinIndex: 1 }],
  highSites: CITADEL_FOUR_WALL_SPOTS,
  ground: tierGround(CITADEL_FOUR_CASTLE, CITADEL_FOUR_WARD, [CITADEL_FOUR_RAVINE, CITADEL_FOUR_EAST_RAVINE], CITADEL_FOUR_CLIMBS),
};

/** Level 34's board, all of it (citadelTier.ts). The houses are level 32's. */
export const CITADEL_FOUR_TIER: TierBoard = {
  map: CITADEL_FOUR, gate: CITADEL_FOUR_GATE, gateDistance: 1168, yardLength: 300, wall: CITADEL_FOUR_WALL,
  castle: CITADEL_FOUR_CASTLE, yardShelf: CITADEL_FOUR_YARD_SHELF, ward: CITADEL_FOUR_WARD, ravines: [CITADEL_FOUR_RAVINE, CITADEL_FOUR_EAST_RAVINE],
  climbs: CITADEL_FOUR_CLIMBS, houses: CITADEL_TWO_HOUSES, keep: CITADEL_FOUR_KEEP, wallSpots: CITADEL_FOUR_WALL_SPOTS,
};
