// Milestone 70: snow that reads white under a warm sun. A kit's colours are
// per vertex (the kits' one material multiplies them); a board that asks for
// it (BoardKind.snow, the Mountain Pass) has the snow among them, the pale
// cold colours, multiplied by a cool tint of its own when the scenery is
// laid, once: so under the day's warm key light snow comes out white, blue
// in the shade, while the warm rock, wood and roofs keep their colour.
import type { BufferGeometry } from 'three';

export type Rgb = readonly [number, number, number];

/** How much a vertex colour (linear) is snow: pale (green at least 0.5, fully from 0.72) and at least as blue as it is red. */
export function snowShare(r: number, g: number, b: number): number {
  if (b < r) return 0;
  const t = Math.max(0, Math.min(1, (g - 0.5) / 0.22));
  return t * t * (3 - 2 * t);
}

/** Multiply the snow among `geometry`'s vertex colours by `tint`, in proportion to how much each is snow. Returns how many vertices changed. */
export function coolSnow(geometry: BufferGeometry, tint: Rgb): number {
  const colour = geometry.getAttribute('color');
  if (!colour || colour.itemSize < 3) return 0;
  let changed = 0;
  for (let i = 0; i < colour.count; i++) {
    const r = colour.getX(i), g = colour.getY(i), b = colour.getZ(i), share = snowShare(r, g, b);
    if (!share) continue;
    colour.setXYZ(i, r * (1 + (tint[0] - 1) * share), g * (1 + (tint[1] - 1) * share), b * (1 + (tint[2] - 1) * share));
    changed++;
  }
  if (changed) colour.needsUpdate = true;
  return changed;
}

/** Multiply all but the snow among `geometry`'s vertex colours by `cast` (a rock's cast), in proportion to how little each is snow. */
export function castRock(geometry: BufferGeometry, cast: Rgb): void {
  const colour = geometry.getAttribute('color');
  if (!colour || colour.itemSize < 3) return;
  for (let i = 0; i < colour.count; i++) {
    const r = colour.getX(i), g = colour.getY(i), b = colour.getZ(i), rock = 1 - snowShare(r, g, b);
    colour.setXYZ(i, r * (1 + (cast[0] - 1) * rock), g * (1 + (cast[1] - 1) * rock), b * (1 + (cast[2] - 1) * rock));
  }
  colour.needsUpdate = true;
}
