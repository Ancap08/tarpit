// Milestone 63, feedback on enemies: a short bright flash when one is hit,
// a dark coat while it is tarred and a glow that flickers while it burns.
// Pure numbers, so a test can hold them; view.ts puts them on the figure's
// own material.

/** Ticks a hit flash lasts. */
export const FLASH_TICKS = 7;
/** How far toward tar-dark a tarred enemy's colours go (0 none, 1 all the way). */
const TAR_COAT = 0.55;
const TAR = [0.16, 0.13, 0.11] as const;
const BURN = [1, 0.36, 0.06] as const;
const FLASH = [1, 0.96, 0.82] as const;
/** The light a Keg's blast throws on those near it: warm, with too little blue to be taken for a hit. */
const BLAST = [0.6, 0.3, 0.035] as const;

export interface Tint {
  /** Multiplies the figure's own colours. */
  r: number; g: number; b: number;
  /** Light it gives off on top, whatever the sky. */
  er: number; eg: number; eb: number;
}

export const NO_TINT: Readonly<Tint> = { r: 1, g: 1, b: 1, er: 0, eg: 0, eb: 0 };

/**
 * The tint of an enemy `sinceHit` ticks after it was last hit, at time `t`
 * (ticks; `seed` sets its flicker apart from its neighbours'). `lit` (0 to
 * 1) is how strongly a Keg's blast lights it.
 */
export function enemyTint(sinceHit: number, tarred: boolean, burning: boolean, t: number, seed: number, out: Tint, lit = 0): Tint {
  const coat = tarred ? TAR_COAT : 0;
  out.r = 1 + (TAR[0] - 1) * coat;
  out.g = 1 + (TAR[1] - 1) * coat;
  out.b = 1 + (TAR[2] - 1) * coat;
  // Burning: an orange glow that wavers a few times a second.
  const glow = burning ? 0.3 + 0.12 * Math.sin(t * 0.55 + seed * 2.4) : 0;
  // Hit: brightest on the tick of the hit, gone by FLASH_TICKS.
  const u = sinceHit >= 0 && sinceHit < FLASH_TICKS ? 1 - sinceHit / FLASH_TICKS : 0;
  const flash = 0.75 * u * u;
  out.er = BURN[0] * glow + FLASH[0] * flash + BLAST[0] * lit;
  out.eg = BURN[1] * glow + FLASH[1] * flash + BLAST[1] * lit;
  out.eb = BURN[2] * glow + FLASH[2] * flash + BLAST[2] * lit;
  return out;
}
