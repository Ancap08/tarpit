// Milestone 63, feedback: the Powder Keg shakes the 3D camera a little, as
// it shakes the map in the other looks (fx/fxMath.ts SHAKE.keg). Pure
// numbers, so a test can hold them; view.ts moves the camera for the frame
// it draws and puts it back, so taps and marks stay where they were. There
// is no shake under the system's reduce-motion setting.

/** How long the Keg's shake lasts, in ticks, and how far the camera moves at most, in sim px. */
export const KEG_SHAKE = { ticks: 14, px: 5 } as const;

/** The camera's offset `since` ticks after the Keg went off: sideways and up, easing out to nothing. No randomness. */
export function kegShake(since: number, out: { x: number; y: number }): { x: number; y: number } {
  out.x = out.y = 0;
  if (since < 0 || since >= KEG_SHAKE.ticks) return out;
  const a = KEG_SHAKE.px * (1 - since / KEG_SHAKE.ticks), t = since / 60;
  out.x = a * Math.sin(t * 2 * Math.PI * 23) * Math.cos(t * 2 * Math.PI * 7);
  out.y = a * 0.6 * Math.sin(t * 2 * Math.PI * 19 + 1);
  return out;
}
