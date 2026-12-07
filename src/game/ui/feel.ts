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

// Milestone 64, items 3 to 8. Each is a pure function of an age in ms.

const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

export const DENY = {
  /** The refusal mark is gone by this age. */
  ms: 400,
  /** The sideways shake: three swings that die out. */
  shakeMs: 240,
  swings: 3,
  /** The rose square on the refused cell, its line, and how far each thing swings (canvas px). */
  markPx: 28,
  linePx: 2,
  cellPx: 4,
  goldPx: 3,
  controlPx: 2,
} as const;

/** The sideways offset of a refusal shake `ageMs` after it began: `amplitude` px at most, 0 once over. */
export function shakeX(ageMs: number, amplitude: number): number {
  if (ageMs < 0 || ageMs >= DENY.shakeMs) return 0;
  const t = ageMs / DENY.shakeMs;
  return amplitude * Math.sin(DENY.swings * Math.PI * t) * (1 - t);
}

/** A refusal is still being shown (the shake's length, also the time a still colour stays). */
export function denyShown(ageMs: number): boolean {
  return ageMs >= 0 && ageMs < DENY.shakeMs;
}

/** The refusal mark's alpha: full through the shake, then fading; null once gone. */
export function denyAlpha(ageMs: number): number | null {
  if (ageMs < 0 || ageMs >= DENY.ms) return null;
  return ageMs < DENY.shakeMs ? 1 : 1 - (ageMs - DENY.shakeMs) / (DENY.ms - DENY.shakeMs);
}

export const GOLD = { baseMs: 200, perCoinMs: 2, maxMs: 600 } as const;

/** How long the Gold number takes to count from `from` to `to`. */
export function goldCountMs(from: number, to: number): number {
  return Math.min(GOLD.maxMs, GOLD.baseMs + GOLD.perCoinMs * Math.abs(to - from));
}

/** The whole-coin figure shown `ageMs` into a count from `from` to `to` (ease-out cubic); `to` once it is over. */
export function goldShown(from: number, to: number, ageMs: number): number {
  const t = clamp01(ageMs / goldCountMs(from, to));
  if (t >= 1) return to;
  return Math.round(lerp(from, to, easeOut(t)));
}

export const PULSE = {
  /** Start Wave must have been the next thing to do, untouched, for this long. */
  waitMs: 1200,
  /** One ring's life, and the time from one ring to the next. */
  ringMs: 900,
  everyMs: 1400,
  /** How far the ring travels from the button's edge, its line width and its alpha as it leaves. */
  growPx: 18,
  linePx: 4,
  alpha: 0.95,
  /**
   * The button breathes with each ring: a bright band this wide round its
   * edge and a light wash over its face, both up and back down over the
   * ring's life. The alphas are at the top of the breath.
   */
  bandPx: 5,
  bandAlpha: 0.9,
  washAlpha: 0.28,
  /** Reduced motion: a steady bright outline this wide, with a steady wash, instead of the ring and the breath. */
  stillPx: 4,
  stillWash: 0.16,
} as const;

/**
 * The pulse `idleMs` after Start Wave became the next thing to do: how far
 * the ring has grown, its alpha, and the button's breath (0 to 1 and back);
 * null between rings and before the wait is over.
 */
export function pulseRing(idleMs: number): { grow: number; alpha: number; breath: number } | null {
  if (idleMs < PULSE.waitMs) return null;
  const age = (idleMs - PULSE.waitMs) % PULSE.everyMs;
  if (age >= PULSE.ringMs) return null;
  const t = age / PULSE.ringMs;
  return { grow: PULSE.growPx * easeOut(t), alpha: PULSE.alpha * (1 - t), breath: Math.sin(Math.PI * t) };
}

export const CHARGE = {
  /** The recharge fill's alpha, the flash's alpha when the charge is ready and how long it fades. */
  fill: 0.22,
  flash: 0.6,
  flashMs: 300,
  /** The bolt's pop on ready. */
  pop: 1.25,
  popMs: 220,
} as const;

/** The ready flash's alpha `ageMs` after the charge came back: from CHARGE.flash to 0. */
export function chargeFlash(ageMs: number): number {
  if (ageMs < 0 || ageMs >= CHARGE.flashMs) return 0;
  return CHARGE.flash * (1 - ageMs / CHARGE.flashMs);
}

/** The bolt's scale `ageMs` after the charge came back: up to CHARGE.pop and back to 1. */
export function chargePop(ageMs: number): number {
  if (ageMs < 0 || ageMs >= CHARGE.popMs) return 1;
  return 1 + (CHARGE.pop - 1) * Math.sin(Math.PI * ageMs / CHARGE.popMs);
}

export const PANEL = { inMs: 180, risePx: 14, outMs: 120, dropPx: 8, stillMs: 100 } as const;

export interface PanelPose {
  /** Canvas px below the panel's resting place. */
  offset: number;
  alpha: number;
}

/** A panel `ageMs` after it opened: it rises and fades in (ease-out cubic). `motion` false: a short fade, no travel. */
export function panelIn(ageMs: number, motion = true): PanelPose {
  if (!motion) return { offset: 0, alpha: clamp01(ageMs / PANEL.stillMs) };
  const e = easeOut(clamp01(ageMs / PANEL.inMs));
  return { offset: PANEL.risePx * (1 - e), alpha: e };
}

/** A panel `ageMs` after it closed: it drops and fades (ease-in cubic); null once gone. */
export function panelOut(ageMs: number, motion = true): PanelPose | null {
  const length = motion ? PANEL.outMs : PANEL.stillMs;
  if (ageMs >= length) return null;
  const t = clamp01(ageMs / length);
  if (!motion) return { offset: 0, alpha: 1 - t };
  const e = t ** 3;
  return { offset: PANEL.dropPx * e, alpha: 1 - e };
}

/** A build-site marker fades out when a tower stands on its cell and back when it is sold. */
export const MARKER = { fadeMs: 120 } as const;

/** Move `alpha` toward `target` (0 or 1) by `deltaMs` of a MARKER.fadeMs fade. */
export function markerAlpha(alpha: number, target: 0 | 1, deltaMs: number): number {
  const step = deltaMs / MARKER.fadeMs;
  return target ? Math.min(1, alpha + step) : Math.max(0, alpha - step);
}

/** The part of a convex outline left of `x` (the recharge fill takes the button's own shape). */
export function clipLeft(points: readonly { x: number; y: number }[], x: number): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    const aIn = a.x <= x, bIn = b.x <= x;
    if (aIn) out.push({ x: a.x, y: a.y });
    if (aIn !== bIn) out.push({ x, y: a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x) });
  }
  return out;
}
