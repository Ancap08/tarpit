// Milestone 63, the Tar Barrel as "tar and feather" (Kyle's idea): after the
// barrel has burst and the pool has spread, a sack thrown from the town side
// bursts over it; feathers drift down for a second or two, most sink into
// the tar and some lie on the pool's edge until it dries; enemies that wade
// the tar after that wear white feathers for as long as the sim keeps them
// tarred. Looks only: the numbers here place things, the sim is not asked
// anything new. Pure numbers and no three.js.
import { hash } from './volley';

const TAU = Math.PI * 2;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/**
 * Ticks, from the cast. The sack leaves at `thrown` and bursts at `burst`,
 * `high` above the pool's middle (the pool is all out by tick 52). A feather
 * takes `drift` to `drift + driftMore` ticks to come down; one in every
 * `edgeEvery` lies on the edge, the others sink over `sink` ticks.
 */
export const FEATHERS = { thrown: 30, burst: 58, high: 46, apex: 70, drift: 55, driftMore: 65, sink: 26, edgeEvery: 3 } as const;

/** The sack at `age`, from the zone's middle, until it bursts: thrown from (`fromX`, `fromZ`), the town's side. */
export function sackPlace(age: number, fromX: number, fromZ: number, out: { x: number; y: number; z: number }): boolean {
  if (age < FEATHERS.thrown || age >= FEATHERS.burst) return false;
  const u = (age - FEATHERS.thrown) / (FEATHERS.burst - FEATHERS.thrown), back = 1 - u;
  out.x = fromX * back;
  out.z = fromZ * back;
  out.y = FEATHERS.high + FEATHERS.apex * 4 * u * back + 22 * back;
  return true;
}

export interface FeatherPlace { x: number; y: number; z: number; spin: number; turn: number; size: number; lying: boolean }

/**
 * Feather `i` of zone `zoneId` at `age`, from the zone's middle: false
 * before the sack bursts. It is thrown out from the burst, drifts down
 * swaying, and lands inside `radius`; `size` is 1 until one that landed in
 * the tar sinks. `lying` marks one on the pool's edge, which stays.
 */
export function featherPlace(zoneId: number, i: number, age: number, radius: number, out: FeatherPlace): boolean {
  const since = age - FEATHERS.burst;
  if (since < 0) return false;
  const a = hash(zoneId * 9.1 + i * 3.7) * TAU, h = hash(zoneId * 2.3 + i * 5.9), g = hash(zoneId * 4.7 + i * 1.3);
  const lying = i % FEATHERS.edgeEvery === 0, far = lying ? radius * (0.84 + 0.14 * h) : radius * 0.8 * Math.sqrt(h);
  const fall = FEATHERS.drift + FEATHERS.driftMore * g, u = clamp01(since / fall), air = 1 - u;
  const out01 = 1 - (1 - clamp01(since / 20)) ** 2, sway = Math.sin(since / 8 + i * 1.9) * 6 * air * out01;
  out.x = Math.cos(a) * far * out01 + Math.cos(a + 1.6) * sway;
  out.z = Math.sin(a) * far * out01 + Math.sin(a + 1.6) * sway;
  out.y = (FEATHERS.high + 16 * h * out01) * air * (2 - air) * (air > 0 ? 1 : 0) + 1.6;
  out.spin = a * 3 + (since / 5) * air + Math.sin(since / 8 + i) * 0.5 * air;
  out.turn = a + since * 0.05 * air;
  out.size = lying ? 1 : 1 - clamp01((since - fall) / FEATHERS.sink);
  out.lying = lying;
  return true;
}
