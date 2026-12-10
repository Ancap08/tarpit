// The citadel's second tier: level 32's board (docs/SCOPE-v5.md, "The citadel,
// tiers two to five, batch one", step T1). After the five-tier sketch
// (docs/review/citadel-stills/round-4/five-tiers-plan.png, rough): the West
// road crosses the lower tier's top, climbs to the foot of tier two's wall and
// up a stair to the gate; the yard runs behind the wall. The layout is this
// step's own (docs/review/citadel-tiers/t1/README.md has the sketch).
//
// In sim px (x east, y south), a 960 x 480 board of 32 px cells:
// - the castle (the wall and the plateau behind it, 96 px up) fills y < 128;
//   the wall's walk is row 3, with four named wall spots on it;
// - outside it, three shelves step down to the south: the berm at the wall's
//   foot (48 px, rows 4 to 6), the middle shelf (24 px, rows 8 to 11) and the
//   low ground, which slopes gently (rows 13 and 14); a bank too steep to stand
//   on runs between each two (rows 7 and 12);
// - a dry ravine cuts the shelves east of the road (columns 25 and 26);
// - the road enters on the west edge along the middle shelf, turns north up a
//   ramp onto the berm and a stair to the gate (576, 112), then crosses the
//   yard to the keep's door.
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
 * The road: east along the middle shelf from the west edge, north up the ramp
 * and the stair to the gate at (576, 112), then the yard: north and west to
 * the keep's door. Length 976 px; the gate stands 816 px in, the yard is 160.
 */
export const CITADEL_TWO_PATH: readonly Point[] = ([
  [0, 352], [576, 352], [576, 112], [576, 64], [464, 64],
] as const).map(point);

/** The gate point on the road. */
export const CITADEL_TWO_GATE: Point = { x: 576, y: 112 };

/** Heights, px. */
export const TIER_TWO_HEIGHTS = { low: 0, lowTop: 8, middle: 24, berm: 48, plateau: 96, ravine: -40 } as const;
const H = TIER_TWO_HEIGHTS;

/** Far enough past the board that every camera's view of the ground is covered. */
const FAR = { x0: -1600, x1: 2600, y0: -1600, y1: 2200 } as const;

/** The castle: the wall (row 3) and the plateau behind it. */
export const CITADEL_TWO_CASTLE: readonly Point[] = box(FAR.x0, FAR.y0, FAR.x1, 128);

/** The ravine, columns 25 and 26, from the berm down past the board's south edge. */
export const CITADEL_TWO_RAVINE: readonly Point[] = box(800, 160, 864, FAR.y1);

/** The road's two climbs, each 48 px wide: the ramp from the middle shelf to the berm, and the stair to the gate. */
export const CITADEL_TWO_RAMP = { poly: box(552, 224, 600, 288), from: { x: 576, y: 288 }, to: { x: 576, y: 224 } } as const;
export const CITADEL_TWO_STAIR = { poly: box(552, 128, 600, 208), from: { x: 576, y: 208 }, to: { x: 576, y: 128 } } as const;

export const CITADEL_TWO_GROUND: ShapedGround = {
  base: H.low,
  patches: [
    // The low ground rises gently toward the bank: 8 px over 64 (allowed: under 4 px across a cell).
    { kind: 'slope', poly: box(FAR.x0, 416, FAR.x1, FAR.y1), from: { x: 0, y: 480 }, to: { x: 0, y: 416 }, h0: H.low, h1: H.lowTop },
    // The bank up to the middle shelf: 16 px over 32 (too steep).
    { kind: 'slope', poly: box(FAR.x0, 384, FAR.x1, 416), from: { x: 0, y: 416 }, to: { x: 0, y: 384 }, h0: H.lowTop, h1: H.middle },
    { kind: 'flat', poly: box(FAR.x0, 256, FAR.x1, 384), height: H.middle },
    // The bank up to the berm: 24 px over 32 (too steep).
    { kind: 'slope', poly: box(FAR.x0, 224, FAR.x1, 256), from: { x: 0, y: 256 }, to: { x: 0, y: 224 }, h0: H.middle, h1: H.berm },
    { kind: 'flat', poly: box(FAR.x0, 128, FAR.x1, 224), height: H.berm },
    { kind: 'flat', poly: [...CITADEL_TWO_CASTLE], height: H.plateau },
    { kind: 'ravine', poly: [...CITADEL_TWO_RAVINE], height: H.ravine },
    { kind: 'slope', poly: CITADEL_TWO_RAMP.poly, from: CITADEL_TWO_RAMP.from, to: CITADEL_TWO_RAMP.to, h0: H.middle, h1: H.berm },
    { kind: 'slope', poly: CITADEL_TWO_STAIR.poly, from: CITADEL_TWO_STAIR.from, to: CITADEL_TWO_STAIR.to, h0: H.berm, h1: H.plateau },
  ],
  castle: CITADEL_TWO_CASTLE,
};

/** The wall's named spots: high ground on the wall walk, two flanking the gate and one further out on each side. */
export const CITADEL_TWO_WALL_SPOTS: readonly Cell[] = [{ col: 13, row: 3 }, { col: 16, row: 3 }, { col: 19, row: 3 }, { col: 22, row: 3 }];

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
