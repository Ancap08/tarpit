// Milestone 63, the Fire Arrows as a showpiece: the numbers. Archers on the
// town side raise flaming arrows while the special is aimed (aiming does not
// stop the game, so the wind-up costs no game time); on the tap a wall of
// arrows crosses the board and lands within a few ticks of each other; the
// camera dips and the game's clock slows for a moment; one great flame stands
// in the middle of the true radius, then settles into the ordinary burning
// ground. (It spelt FIRE in small flames at first: unreadable on a phone.) Looks only: the sim burns from the tap, for its own time,
// over its own radius. Pure numbers and no three.js, so the scene (the
// clock) and the tests can use them.

const TAU = Math.PI * 2;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => {
  const u = clamp01(v);
  return u * u * (3 - 2 * u);
};

/** A number in [0, 1) from a seed, the same every time. */
export function hash(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Ticks, from the tap. Arrows leave over `spread`, each flies `flight`, so
 * all are down by `land`; a flame is full `light` ticks after its arrow.
 * The sky is dim until `land` and back by `skyBack`. The great flame stands
 * from `blaze` to `blazeEnd` and has settled `breakUp` ticks later; enemies
 * in the circle panic over the same time.
 */
export const VOLLEY = {
  spread: 6, flight: 20, land: 26, light: 10, inside: 0.9, bow: 40, apex: 110,
  skyBack: 90, blaze: 30, blazeEnd: 120, breakUp: 26, looseShown: 34, archersStay: 60, archersGo: 20,
} as const;
/** How much of the sky's light goes while the arrows are raised and in the air. */
export const DUSK = 0.25;
/** Milliseconds the archers take to raise their arrows (and to lower them when the aim is cancelled). */
export const RAISE_MS = 380;

export interface VolleyArrow { x: number; z: number; start: number; land: number }

/** Arrow `i` of `count` in zone `zoneId`: where it lands (from the zone's middle) and when (ticks after the tap). Spread evenly over the disc. */
export function volleyArrow(zoneId: number, i: number, count: number, radius: number, out: VolleyArrow): VolleyArrow {
  const r = radius * VOLLEY.inside * Math.sqrt((i + 0.5) / count), a = i * 2.399963 + hash(zoneId + 0.5) * TAU;
  out.x = Math.cos(a) * r;
  out.z = Math.sin(a) * r;
  out.start = i === 0 ? 0 : Math.floor((VOLLEY.spread + 1) * hash(zoneId * 13.3 + i * 7.1));
  out.land = out.start + VOLLEY.flight;
  return out;
}

/**
 * The tip of `arrow` at `age` ticks, from the zone's middle; false before it
 * is loosed. It leaves the bow at (`fromX`, `fromZ`) from the zone's middle,
 * arcs, and stays where it struck.
 */
export function arrowPlace(arrow: VolleyArrow, age: number, fromX: number, fromZ: number, out: { x: number; y: number; z: number }): boolean {
  if (age < arrow.start) return false;
  const u = clamp01((age - arrow.start) / VOLLEY.flight), back = 1 - u;
  out.x = arrow.x + (fromX - arrow.x) * back;
  out.z = arrow.z + (fromZ - arrow.z) * back;
  out.y = VOLLEY.bow * back + VOLLEY.apex * 4 * u * back;
  return true;
}

/**
 * Where archer `i` stands along the board's town edge: `z` in sim px. They
 * line up either side of the road's end, clear of it by `clear`, `gap`
 * apart, nearest first, and only where the board has room.
 */
export function archerPlace(i: number, exitY: number, mapHeight: number, clear = 46, gap = 19): number {
  let found = -1;
  for (let k = 0; k < 64; k++) {
    const z = exitY + (k % 2 === 0 ? -1 : 1) * (clear + Math.floor(k / 2) * gap);
    if (z < 14 || z > mapHeight - 14) continue;
    if (++found === i) return z;
  }
  return exitY;
}

/** How far the great flame has settled into the ordinary burning ground at `age`: 0 while it stands, 1 once it has gone. */
export function blazeSettle(age: number): number {
  return smooth((age - VOLLEY.blazeEnd) / VOLLEY.breakUp);
}

/** How tall the great flame stands at `age` (0 to 1): up in a tenth of a second, down as it settles. */
export function blazeStands(age: number): number {
  return clamp01((age - VOLLEY.blaze) / 6) * (1 - blazeSettle(age));
}

/**
 * The shadow of the volley on the ground at `age`: how far along the way
 * from the town side (0) to the point hit (1), and how dark (0 to 1). It
 * crosses the board with the arrows and is gone as they land.
 */
export function volleyShade(age: number, out: { along: number; dark: number }): { along: number; dark: number } {
  const u = clamp01((age - VOLLEY.spread / 2) / VOLLEY.flight);
  out.along = u;
  out.dark = age < 0 ? 0 : clamp01(age / 4) * (1 - clamp01((age - VOLLEY.land) / 6));
  return out;
}

/** How dim the sky is `age` ticks after the tap: 1 until the arrows are down, then back to 0. */
export function duskAfter(age: number): number {
  if (age < 0) return 0;
  return age <= VOLLEY.land ? 1 : 1 - smooth((age - VOLLEY.land) / (VOLLEY.skyBack - VOLLEY.land));
}

/** How hard an enemy inside the circle panics `age` ticks after the tap: in over a quarter second, out again by the time the great flame settles. */
export function panicAt(age: number): number {
  return Math.min(smooth((age - VOLLEY.blaze) / 14), 1 - smooth((age - VOLLEY.blazeEnd) / VOLLEY.breakUp));
}

/** How far the archers' arrows are raised `ms` later, going toward raised (`up`) or lowered. */
export function raiseToward(raise: number, up: boolean, ms: number): number {
  return clamp01(raise + ((up ? 1 : -1) * Math.max(0, ms)) / RAISE_MS);
}

/** The clock's slow moment as the volley lands: for `ms` of real time it runs down to `least` of its speed and back, eased. */
export const HUSH = { ms: 300, least: 0.35 } as const;

/** The share of real time the game's clock takes `ms` into the slow moment: 1 outside it. */
export function hushFactor(ms: number): number {
  if (!(ms >= 0 && ms < HUSH.ms)) return 1;
  return 1 - (1 - HUSH.least) * Math.sin((Math.PI * ms) / HUSH.ms) ** 2;
}
