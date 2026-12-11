// The citadel's third tier: level 33's board (docs/SCOPE-v5.md, "The citadel,
// tiers two to five, batch one", step T2), on level 32's pattern
// (citadelTier.ts): the same shelves, wall, plateau and yard, with two roads.
//
// What a player sees that is new: two roads, from the west edge and the east
// edge, each climbing its own half of the shelves by two ramps; a dry ravine
// down the middle of the board between them, from the berm's bank to the
// south edge, and a second at the east end as on level 32 (there the gate
// plate and Repair stand when the board is upright); the two roads meet on the berm at the foot of the stair to the
// gate (480, 208). Behind the gate the yard is level 32's: west along the wall
// and up the ward's ramp to the keep's door. Six wall spots, two of them taken
// by the Royal Survey (keepLevels.ts).
//
// In sim px (x east, y south), a 960 x 480 board of 32 px cells.
import {
  CITADEL_TWO_CASTLE, CITADEL_TWO_HOUSES, CITADEL_TWO_KEEP, CITADEL_TWO_WARD, CITADEL_TWO_YARD_SHELF,
} from './citadelTwo';
import { bermRamp, box, FAR, gateStair, lowRamp, point, TIER_WALL_ROWS, tierGround, yardClimbs, type Climb, type TierBoard } from './citadelTier';
import type { Cell } from './grid';
import type { MapDef, Point } from './types';

/** The roads' ids, as level 33's groups name them (as on the Old Keep). */
export const CITADEL_THREE_ROADS = { west: 'west', east: 'east' } as const;

/**
 * The west road (the main one): east along the low ground from the west edge, north up a ramp at x 320, west along
 * the middle shelf, north up a ramp at x 96 and east along the berm to the stair's foot (480, 256), where the east
 * road joins; north up the stair to the gate, then the yard. Length 1,468 px; the gate stands 1,168 px in.
 */
export const CITADEL_THREE_PATH: readonly Point[] = ([
  [0, 448], [320, 448], [320, 352], [96, 352], [96, 256], [480, 256], [480, 208], [480, 160], [288, 160], [288, 100],
] as const).map(point);

/**
 * The east road: from the east edge west along the low ground, north up a ramp at x 576, east along the middle
 * shelf, north up a ramp at x 800 and west along the berm to the stair's foot; 1,120 px, as the west road's. Its
 * loop stays west of the east ravine.
 */
export const CITADEL_THREE_EAST: readonly Point[] = ([[960, 448], [576, 448], [576, 352], [800, 352], [800, 256]] as const).map(point);

export const CITADEL_THREE_GATE: Point = { x: 480, y: 208 };
export const CITADEL_THREE_WALL = { ...TIER_WALL_ROWS, passage: [456, 504] as const } as const;

/** The ravine down the middle, columns 13 to 16, from the berm's bank past the south edge. */
export const CITADEL_THREE_RAVINE: readonly Point[] = box(416, 320, 544, FAR.y1);
/**
 * The ravine at the east end, columns 26 to 29, from the wall's foot to the low ground's bank (level 32's is at the
 * east end too): no tower stands where the gate plate and Repair go on an upright phone (ui/gatePlace.ts).
 */
export const CITADEL_THREE_EAST_RAVINE: readonly Point[] = box(832, 224, FAR.x1, 416);

export const CITADEL_THREE_CLIMBS: readonly Climb[] = [
  lowRamp(320), bermRamp(96), lowRamp(576), bermRamp(800), gateStair(480), ...yardClimbs(288),
];

/** Six wall spots, three each side of the gate; the Royal Survey takes two (keepLevels.ts). */
export const CITADEL_THREE_WALL_SPOTS: readonly Cell[] = [
  { col: 7, row: 6 }, { col: 10, row: 6 }, { col: 13, row: 6 }, { col: 16, row: 6 }, { col: 19, row: 6 }, { col: 22, row: 6 },
];

export const CITADEL_THREE: MapDef = {
  id: 'citadel3',
  width: 960,
  height: 480,
  path: CITADEL_THREE_PATH,
  mainRoad: CITADEL_THREE_ROADS.west,
  otherRoads: [{ id: CITADEL_THREE_ROADS.east, approach: CITADEL_THREE_EAST, joinIndex: 5 }],
  highSites: CITADEL_THREE_WALL_SPOTS,
  ground: tierGround(CITADEL_TWO_CASTLE, CITADEL_TWO_WARD, [CITADEL_THREE_RAVINE, CITADEL_THREE_EAST_RAVINE], CITADEL_THREE_CLIMBS),
};

/** Level 33's board, all of it (citadelTier.ts). The castle, yard, ward, houses and keep are level 32's. */
export const CITADEL_THREE_TIER: TierBoard = {
  map: CITADEL_THREE, gate: CITADEL_THREE_GATE, gateDistance: 1168, yardLength: 300, wall: CITADEL_THREE_WALL,
  castle: CITADEL_TWO_CASTLE, yardShelf: CITADEL_TWO_YARD_SHELF, ward: CITADEL_TWO_WARD, ravines: [CITADEL_THREE_RAVINE, CITADEL_THREE_EAST_RAVINE],
  climbs: CITADEL_THREE_CLIMBS, houses: CITADEL_TWO_HOUSES, keep: CITADEL_TWO_KEEP, wallSpots: CITADEL_THREE_WALL_SPOTS,
};
