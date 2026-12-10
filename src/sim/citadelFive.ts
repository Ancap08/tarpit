// The citadel's fifth tier: level 35's board (docs/SCOPE-v5.md, "The citadel,
// tiers two to five, batch one", step T3), on level 32's pattern
// (citadelTier.ts): the same shelves, wall, plateau and yard, with two roads.
//
// What a player sees that is new: the ramp. The roads have no stair to the
// gate: the berm's run is a siege ramp of earth heaped against the wall's
// face, rising from the berm (48) at x 768 to the plateau's height (96) at
// x 528, with a level landing before the gate (480, 208). The ram climbs it;
// its rules do not change. The two roads meet on the middle shelf: the west
// road from the west edge up a ramp at x 320, the east road from the east
// edge up a ramp at x 576; one shared road then runs east along the middle
// shelf, up a ramp at x 800 to the berm and west up the siege ramp to the
// gate. The berm west of the gate is all open ground. A ravine at the east
// end as on levels 32 to 34 (there the gate plate and Repair stand when the
// board is upright). Behind the gate the yard, castle, ward, houses and keep
// are level 32's.
//
// In sim px (x east, y south), a 960 x 480 board of 32 px cells.
import {
  CITADEL_TWO_CASTLE, CITADEL_TWO_HOUSES, CITADEL_TWO_KEEP, CITADEL_TWO_WARD, CITADEL_TWO_YARD_SHELF,
} from './citadelTwo';
import { bermRamp, box, FAR, lowRamp, point, TIER_HEIGHTS, TIER_WALL_ROWS, tierGround, yardClimbs, type Climb, type TierBoard } from './citadelTier';
import type { Cell } from './grid';
import type { MapDef, Point } from './types';

export const CITADEL_FIVE_ROADS = { west: 'west', east: 'east' } as const;

/**
 * The west road (the main one): east along the low ground from the west edge, north up a ramp at x 320, east along
 * the middle shelf (the east road joins at (576, 352)), north up a ramp at x 800 to the berm, west up the siege ramp
 * and over its landing to (480, 256), north through the gate (480, 208); then level 32's yard to the keep's door
 * (288, 100). Length 1,660 px; the gate stands 1,360 px in.
 */
export const CITADEL_FIVE_PATH: readonly Point[] = ([
  [0, 448], [320, 448], [320, 352], [576, 352], [800, 352], [800, 256], [480, 256], [480, 208], [480, 160], [288, 160], [288, 100],
] as const).map(point);

/** The east road: west along the low ground from the east edge and north up a ramp at x 576 to the join; 480 px. */
export const CITADEL_FIVE_EAST: readonly Point[] = ([[960, 448], [576, 448]] as const).map(point);

export const CITADEL_FIVE_GATE: Point = { x: 480, y: 208 };
export const CITADEL_FIVE_WALL = { ...TIER_WALL_ROWS, passage: [456, 504] as const } as const;

/** The ravine at the east end, columns 26 to 29, as on levels 33 and 34: the gate plate's room on an upright phone. */
export const CITADEL_FIVE_EAST_RAVINE: readonly Point[] = box(832, 224, FAR.x1, 416);

/**
 * The siege ramp: earth heaped along the wall's face from the wall's foot (y 224) to y 280, rising from the berm at
 * x 768 to the plateau's height at x 528 (48 px over 240, 1 in 5); then its landing, level, to the gate's passage.
 * `steps`: the drawing's timber ties across it, px.
 */
export const CITADEL_FIVE_RAMP: Climb = {
  poly: box(528, 224, 776, 280), from: { x: 768, y: 256 }, to: { x: 528, y: 256 }, h0: TIER_HEIGHTS.berm, h1: TIER_HEIGHTS.plateau, steps: 16,
};
export const CITADEL_FIVE_LANDING: Climb = {
  poly: box(456, 224, 528, 280), from: { x: 528, y: 256 }, to: { x: 456, y: 256 }, h0: TIER_HEIGHTS.plateau, h1: TIER_HEIGHTS.plateau, steps: 0,
};

export const CITADEL_FIVE_CLIMBS: readonly Climb[] = [
  lowRamp(320), lowRamp(576), bermRamp(800), CITADEL_FIVE_RAMP, CITADEL_FIVE_LANDING, ...yardClimbs(288),
];

/** Six wall spots: three west of the gate over the yard and the open berm, three east over the siege ramp. */
export const CITADEL_FIVE_WALL_SPOTS: readonly Cell[] = [
  { col: 7, row: 6 }, { col: 10, row: 6 }, { col: 13, row: 6 }, { col: 17, row: 6 }, { col: 20, row: 6 }, { col: 23, row: 6 },
];

export const CITADEL_FIVE: MapDef = {
  id: 'citadel5',
  width: 960,
  height: 480,
  path: CITADEL_FIVE_PATH,
  mainRoad: CITADEL_FIVE_ROADS.west,
  otherRoads: [{ id: CITADEL_FIVE_ROADS.east, approach: CITADEL_FIVE_EAST, joinIndex: 3 }],
  highSites: CITADEL_FIVE_WALL_SPOTS,
  ground: tierGround(CITADEL_TWO_CASTLE, CITADEL_TWO_WARD, [CITADEL_FIVE_EAST_RAVINE], CITADEL_FIVE_CLIMBS),
};

/** Level 35's board, all of it (citadelTier.ts). The castle, yard, ward, houses and keep are level 32's. */
export const CITADEL_FIVE_TIER: TierBoard = {
  map: CITADEL_FIVE, gate: CITADEL_FIVE_GATE, gateDistance: 1360, yardLength: 300, wall: CITADEL_FIVE_WALL,
  castle: CITADEL_TWO_CASTLE, yardShelf: CITADEL_TWO_YARD_SHELF, ward: CITADEL_TWO_WARD, ravines: [CITADEL_FIVE_EAST_RAVINE],
  climbs: CITADEL_FIVE_CLIMBS, houses: CITADEL_TWO_HOUSES, keep: CITADEL_TWO_KEEP, wallSpots: CITADEL_FIVE_WALL_SPOTS,
  siegeRamp: { ramp: CITADEL_FIVE_RAMP, landing: CITADEL_FIVE_LANDING },
};
