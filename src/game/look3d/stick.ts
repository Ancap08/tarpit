// Milestone 63, feedback on enemies: an arrow that strikes stays in the
// enemy it struck for a few seconds and then fades. Pure numbers, so a test
// can hold them; view.ts keeps the arrows.

/** Ticks a stuck arrow stays whole, and ticks it then takes to fade away. */
export const STICK_TICKS = 150;
export const STICK_FADE_TICKS = 40;
/** The most arrows shown stuck in one enemy, and on the whole board: the oldest gives way. */
export const STICK_EACH = 3;
export const STICK_MOST = 48;

/** How solid a stuck arrow is `since` ticks after it struck: 1 whole, 0 gone. */
export function stuckOpacity(since: number): number {
  if (since < 0) return 0;
  if (since <= STICK_TICKS) return 1;
  return Math.max(0, 1 - (since - STICK_TICKS) / STICK_FADE_TICKS);
}

/**
 * Which of `arrows` gives way to a new one in `host`: the host's oldest when
 * it already carries STICK_EACH, else any free one, else the oldest of all.
 * Returns an index into `arrows`.
 */
export function stickSlot(arrows: readonly { host: unknown; since: number }[], host: unknown): number {
  let free = -1, oldest = -1, own = 0, ownOldest = -1;
  for (let i = 0; i < arrows.length; i++) {
    const arrow = arrows[i];
    if (!arrow.host) {
      if (free < 0) free = i;
      continue;
    }
    if (oldest < 0 || arrow.since < arrows[oldest].since) oldest = i;
    if (arrow.host === host) {
      own++;
      if (ownOldest < 0 || arrow.since < arrows[ownOldest].since) ownOldest = i;
    }
  }
  if (own >= STICK_EACH) return ownOldest;
  if (free >= 0) return free;
  return arrows.length < STICK_MOST ? arrows.length : oldest;
}
