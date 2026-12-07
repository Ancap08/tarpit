// Milestone 63: where the 3D look stands each of the four Guards. The sim
// puts a squad on the road's centre line, 12 px apart (sim/blockers.ts
// guardsPlacement). The flat looks stand them 10 px to either side; at the
// 3D figures' size (1.4, with shield and spear) that put the outer file on
// the grass. Here they are a staggered file down the crown of the road: each
// man's whole footprint is inside the drawn road, bends included. Pure
// numbers and no three.js, so the scene can place the health bars with it.

/** Sim px: how far a guard stands to the side of the road's middle, and how far the file is stretched along it. */
export const GUARD_FILE = { across: 4, along: 5 } as const;
/** Guards in a squad (sim/blockers.ts GUARD_COUNT): a guard's place in it is his id's remainder. */
const SQUAD = 4;
/** Radius of a guard's footprint (the dark patch under him), as a part of his drawn scale. */
export const GUARD_FOOT = 0.3;

/** Where guard `id` of a squad stands for his point on the road: alternately left and right of its middle. */
export function guardSpot(p: { x: number; y: number; angle: number }, id: number, out: { x: number; y: number }): { x: number; y: number } {
  const slot = ((id % SQUAD) + SQUAD) % SQUAD;
  const across = (slot % 2 === 0 ? -1 : 1) * GUARD_FILE.across;
  const along = GUARD_FILE.along * (1 - (2 * slot) / (SQUAD - 1));
  const dx = Math.cos(p.angle), dy = Math.sin(p.angle);
  out.x = p.x + dx * along - dy * across;
  out.y = p.y + dy * along + dx * across;
  return out;
}
