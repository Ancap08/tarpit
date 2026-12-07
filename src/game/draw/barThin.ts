// Milestone 63, the 3D look: health bars over a dense crowd. Every hurt
// enemy has a bar, and under a Special a whole crowd is hurt at once, so
// the bars stacked in a staircase and hid the crowd and the effect. Bars
// that would lie over one another are thinned: the most hurt keep theirs,
// and a bar that would cover one already kept is left out. Pure numbers.

export interface BarSpot {
  id: number;
  /** The bar's middle and top on the screen. */
  x: number;
  y: number;
  /** Health left, 0 to 1. */
  fraction: number;
}

/**
 * The bars to draw, of `bars` each `width` by `height`: most hurt first
 * (then by id, so the choice does not flicker), each kept only if it lies
 * clear of every bar already kept by `gap` px.
 */
export function thinBars<T extends BarSpot>(bars: readonly T[], width: number, height: number, gap = 2): T[] {
  const kept: T[] = [];
  for (const bar of [...bars].sort((a, b) => a.fraction - b.fraction || a.id - b.id)) {
    if (kept.every((other) => Math.abs(other.x - bar.x) >= width + gap || Math.abs(other.y - bar.y) >= height + gap)) kept.push(bar);
  }
  return kept;
}

/**
 * Damage numbers over a crowd in the 3D look: a Special hurts a whole crowd
 * on one tick, and the numbers piled up unreadably. A number is let through
 * only if no other was let through within `near` px of it in the last
 * `ms`; the rest are not shown.
 */
export class HitGate {
  private readonly recent: { x: number; y: number; at: number }[] = [];

  constructor(private readonly near = 30, private readonly ms = 260) {}

  pass(x: number, y: number, now: number): boolean {
    while (this.recent.length > 0 && (now - this.recent[0].at >= this.ms || now < this.recent[0].at)) this.recent.shift();
    if (this.recent.some((one) => Math.abs(one.x - x) < this.near && Math.abs(one.y - y) < this.near)) return false;
    this.recent.push({ x, y, at: now });
    return true;
  }
}
