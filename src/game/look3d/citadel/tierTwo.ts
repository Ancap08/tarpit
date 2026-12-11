// Step T1 of the citadel's tiers: level 32's board (tier two) in the 3D look,
// in grey. Its relief is made by tierRelief.ts from the rules' board
// (src/sim/citadelTwo.ts); this file names its parts for level 32's tests and
// keeps the names the T1 code used.
import { CITADEL_TWO, CITADEL_TWO_HOUSES, CITADEL_TWO_TIER, type Point } from '../../../sim';
import { HOUSE as TIER_HOUSE, tierRelief, type TierHit } from './tierRelief';

export { LATTICE_X, LATTICE_Y } from './tierRelief';

const TWO = tierRelief(CITADEL_TWO_TIER);

export const latticeHeight = TWO.latticeHeight;
export const drawnHeight = TWO.drawnHeight;
export const heightAt = TWO.heightAt;
export const hit = TWO.hit;
export const cellOfHit = TWO.cellOfHit;
export type TierTwoHit = TierHit;
/** The wall: its walk over the plateau, its band (row 6), and the gate passage through it (the stair's width). */
export const TIER_TWO_WALL = TWO.wall;
/** A bastion's top, where a tower on a wall spot stands, and its radius. */
export const BASTION = TWO.bastion;
/** The two houses inside the wall whose windows are level 32's pillow windows, and the keep on its ward, its door south. */
export const HOUSES: readonly Point[] = CITADEL_TWO_HOUSES;
export const HOUSE = TIER_HOUSE;
export const KEEP_DOOR = TWO.keepDoor;
/** The gate leaf: across the passage, as high as a troll stands. */
export const TIER_TWO_GATE = TWO.gate;
/** The castle's works on the ground: walls, bastions (each its wall spot's), houses and the keep's door. */
export const TIER_TWO_BLOCKS = TWO.blocks;
export const TIER_TWO_RELIEF = TWO.relief;
/** The board the relief belongs to. */
export const TIER_TWO_MAP = CITADEL_TWO;
/** What level 32's picture keeps on a phone on its side (board.ts viewOf, the fit rule of sideways.ts). */
export const TIER_TWO_KEEP = TWO.keep;
/** Tier two's whole relief. */
export const TIER_TWO = TWO;
