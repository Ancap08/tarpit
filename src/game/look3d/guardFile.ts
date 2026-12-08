// Milestone 63: where the 3D look stands each of the four Guards. The sim
// puts a squad on the road's centre line, 12 px apart (sim/blockers.ts
// guardsPlacement). The flat looks stand them 10 px to either side; at the
// 3D figures' size (1.4, with shield and spear) that put the outer file on
// the grass. Here they are a staggered file down the crown of the road: each
// man's whole footprint is inside the drawn road, bends included. Given the
// map, the file is stretched along the road itself, so it follows a bend.
// No three.js, so the scene can place the health bars with it.
import { trailPointAt, type MapDef } from '../../sim';
import { roadPath } from '../../sim/roads';

/**
 * Sim px: how far a guard stands to the side of the road's middle, and how much further apart than the sim's 12 px the
 * file stands along it (each man after the rearmost moved that much more toward the town). The rearmost, who meets the
 * enemy first, keeps the sim's own place, so the enemy is held at him.
 */
export const GUARD_FILE = { across: 6, along: 16 } as const;
/** Guards in a squad (sim/blockers.ts GUARD_COUNT): a guard's place in it is his id's remainder. */
const SQUAD = 4;
/** Radius of a guard's footprint (the dark patch under him), as a part of his drawn scale. */
export const GUARD_FOOT = 0.3;

/** A guard's point on the road, as the sim gives it: where on which road, when known. */
export type GuardPoint = { x: number; y: number; angle: number; distance?: number; road?: string };

/**
 * Where guard `id` of a squad stands for his point on the road: alternately left and right of its middle, and moved
 * along the road toward the town to open the file (GUARD_FILE). With `map` and the point's distance the
 * move follows the road; without, it is along the point's own heading.
 */
export function guardSpot(p: GuardPoint, id: number, out: { x: number; y: number }, map?: MapDef): { x: number; y: number } {
  const slot = ((id % SQUAD) + SQUAD) % SQUAD;
  const across = (slot % 2 === 0 ? -1 : 1) * GUARD_FILE.across;
  const along = GUARD_FILE.along * (SQUAD - 1 - slot);
  let x = p.x + Math.cos(p.angle) * along, y = p.y + Math.sin(p.angle) * along, angle = p.angle;
  if (map && p.distance !== undefined) {
    const on = trailPointAt(roadPath(map, p.road), p.distance + along);
    ({ x, y, angle } = on);
  }
  out.x = x - Math.sin(angle) * across;
  out.y = y + Math.cos(angle) * across;
  return out;
}
