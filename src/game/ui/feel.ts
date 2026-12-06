// Milestone 64 (interface feel): the timing of a press and of the dust under
// a placed tower, as pure functions so they are unit tested (feel.test.ts).
// No Phaser and no DOM here. Times are milliseconds.
//
// A press answers at once and never waits: the control is fully down in the
// frame the finger lands, stays down at least HOLD_MS so a quick tap is
// seen, then eases back. Nothing here delays or swallows input; the
// control's action runs on release exactly as before.

/** How a scene's controls answer a press: with motion, without (reduced motion), or as before (test mode, old interface). */
export type PressFeel = 'full' | 'still' | 'none';

export const PRESS = {
  /** A press shows for at least this long, however short the tap. */
  holdMs: 110,
  /** The ease back to rest after the hold (ease-out cubic). */
  releaseMs: 160,
  /** How far every edge of the control moves in when fully down (canvas px). */
  insetPx: 2,
} as const;

/** When a press starts to lift: on release, but never before the hold is over. Infinity while still held. */
export function pressLiftsAt(downAt: number, upAt: number | null): number {
  return upAt === null ? Infinity : Math.max(upAt, downAt + PRESS.holdMs);
}

/**
 * How far down a control is at `now`: 1 from the moment of the press until
 * it lifts, then an ease-out to 0 over RELEASE_MS. 0 before any press.
 * With `motion` false the lift is a step: 1 until it lifts, then 0.
 */
export function pressDepth(now: number, downAt: number, upAt: number | null, motion = true): number {
  if (now < downAt) return 0;
  const lift = pressLiftsAt(downAt, upAt);
  if (now < lift) return 1;
  if (!motion) return 0;
  const u = Math.min(1, (now - lift) / PRESS.releaseMs);
  return (1 - u) ** 3;
}

/** The pressed colours show while the control is more than half way down. */
export function pressShown(depth: number): boolean {
  return depth > 0.5;
}

export const DUST = {
  /** The whole puff, from the thud to nothing. */
  ms: 420,
  /** The ring on the ground runs out sooner than the puffs. */
  ringMs: 260,
  /** Under reduced motion: one ring that fades where it is. */
  stillMs: 200,
  puffs: 7,
  /** The ring's radius across the screen (canvas px), start and end; its height is FLAT times that. */
  ring: [12, 30],
  /** How far a puff travels from the tower's foot, and its radius, start and end. */
  travel: [10, 28],
  radius: [5, 10],
  /** The ground is seen from above at a slant: vertical distances are this share of horizontal ones. */
  flat: 0.5,
  /** Puffs drift up a little as they thin. */
  risePx: 5,
  alpha: 0.8,
  ringAlpha: 0.7,
} as const;

export interface DustRing {
  rx: number;
  ry: number;
  alpha: number;
}

export interface DustPuff {
  x: number;
  y: number;
  radius: number;
  alpha: number;
}

export interface DustFrame {
  ring: DustRing | null;
  puffs: DustPuff[];
}

const lerp = (from: number, to: number, t: number) => from + (to - from) * t;
const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** Fixed offsets, so every puff is the same and nothing is random. */
const SPREAD = [0.0, 0.35, -0.3, 0.2, -0.15, 0.4, -0.35];
const REACH = [1.0, 0.82, 0.94, 0.76, 1.0, 0.86, 0.92];

/**
 * The dust `ageMs` after a tower lands, as offsets from the tower's foot,
 * or null once it is over. `reduced` (the device asks for less motion):
 * nothing travels, one ring fades in place.
 */
export function dustFrame(ageMs: number, reduced = false): DustFrame | null {
  if (ageMs < 0) return null;
  if (reduced) {
    if (ageMs >= DUST.stillMs) return null;
    const rx = (DUST.ring[0] + DUST.ring[1]) / 2;
    return { ring: { rx, ry: rx * DUST.flat, alpha: DUST.ringAlpha * (1 - ageMs / DUST.stillMs) }, puffs: [] };
  }
  if (ageMs >= DUST.ms) return null;
  const t = ageMs / DUST.ms;
  const out = easeOut(t);
  let ring: DustRing | null = null;
  if (ageMs < DUST.ringMs) {
    const r = ageMs / DUST.ringMs;
    const rx = lerp(DUST.ring[0], DUST.ring[1], easeOut(r));
    ring = { rx, ry: rx * DUST.flat, alpha: DUST.ringAlpha * (1 - r) };
  }
  const puffs: DustPuff[] = [];
  for (let i = 0; i < DUST.puffs; i++) {
    const angle = (i / DUST.puffs) * Math.PI * 2 + SPREAD[i];
    const reach = lerp(DUST.travel[0], DUST.travel[1], out) * REACH[i];
    puffs.push({
      x: Math.cos(angle) * reach,
      y: Math.sin(angle) * reach * DUST.flat - DUST.risePx * out,
      radius: lerp(DUST.radius[0], DUST.radius[1], out),
      alpha: DUST.alpha * (1 - t) ** 1.5,
    });
  }
  return { ring, puffs };
}
