/**
 * A clock may deliver several catch-up frames in the same task. Advance all
 * ticks, controls and audio, then paint only the last pose before the browser
 * composites. Ordinary animation frames each get their own microtask flush.
 */
export function boardPaint() {
  let pending: (() => void) | undefined;
  return (paint: () => void) => {
    if (!pending) queueMicrotask(() => {
      const latest = pending;
      pending = undefined;
      latest?.();
    });
    pending = paint;
  };
}
