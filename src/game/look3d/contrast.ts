// Milestone 63, silhouette and contrast: how well a figure stands out from
// the ground behind it, measured from drawn pixels.
//
// The measure: over the pixels the figure covers, the mean CIE76 colour
// difference (Delta E in L*a*b*) between the frame with the figure and the
// same frame without it. About 2.3 is the least difference an eye can tell;
// 10 is plainly a different colour. It counts lightness and hue together,
// so a dark figure on dark ground scores low even if its hue differs a
// little, and it is taken per pixel, so a figure that is half lighter and
// half darker than the ground is not averaged away to nothing.
//
// The floor a test holds (e2e/look3d-contrast.spec.ts) is CONTRAST_FLOOR,
// for every tower and enemy on grass and on road, by day and at night.

/** The least mean Delta E a tower or an enemy may have against grass or road, day or night. */
export const CONTRAST_FLOOR = 18;
/** The least part of a figure's pixels that must differ plainly (Delta E 10 or more) from the ground behind. */
export const PLAIN_FLOOR = 0.6;
const PLAIN = 10;

function linear(c: number): number {
  const u = c / 255;
  return u <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4;
}

function f(t: number): number {
  return t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116;
}

/** An sRGB colour (0..255 each) in CIE L*a*b* under D65. */
export function lab(r: number, g: number, b: number): [number, number, number] {
  const R = linear(r), G = linear(g), B = linear(b);
  const x = (0.4124564 * R + 0.3575761 * G + 0.1804375 * B) / 0.95047;
  const y = 0.2126729 * R + 0.7151522 * G + 0.072175 * B;
  const z = (0.0193339 * R + 0.119192 * G + 0.9503041 * B) / 1.08883;
  const fx = f(x), fy = f(y), fz = f(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/** CIE76 Delta E between two sRGB colours. */
export function deltaE(a: readonly [number, number, number], b: readonly [number, number, number]): number {
  const p = lab(a[0], a[1], a[2]), q = lab(b[0], b[1], b[2]);
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

export interface Contrast {
  /** Pixels the figure covers. */
  pixels: number;
  /** Mean Delta E over them, between the frame with the figure and the frame without. */
  deltaE: number;
  /** The part of them that differs plainly (Delta E 10 or more). */
  plain: number;
  /** Mean L* of the figure, and of the ground it covers. */
  figureL: number;
  groundL: number;
}

/**
 * Three RGBA frames of one view: `ground` without the figure, `bare` with
 * the figure alone (no shadow, no contact patch: it marks which pixels the
 * figure covers) and `full` as the game draws it.
 */
export function contrastOf(ground: Uint8Array, bare: Uint8Array, full: Uint8Array): Contrast {
  let pixels = 0, sum = 0, plain = 0, figureL = 0, groundL = 0;
  for (let i = 0; i < ground.length; i += 4) {
    if (Math.abs(ground[i] - bare[i]) + Math.abs(ground[i + 1] - bare[i + 1]) + Math.abs(ground[i + 2] - bare[i + 2]) < 6) continue;
    const a = lab(full[i], full[i + 1], full[i + 2]), b = lab(ground[i], ground[i + 1], ground[i + 2]);
    const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    pixels++;
    sum += d;
    if (d >= PLAIN) plain++;
    figureL += a[0];
    groundL += b[0];
  }
  const n = Math.max(1, pixels);
  return { pixels, deltaE: sum / n, plain: plain / n, figureL: figureL / n, groundL: groundL / n };
}
