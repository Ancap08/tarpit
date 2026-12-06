// Milestone 61a: the light a board is seen in. Night is the same models
// under a different light: nothing is redrawn or swapped.
import type { KeepSky } from '../../sim';

export type SkyName = 'day' | 'night';

export interface Sky {
  /** The haze and the colour behind everything. */
  haze: number;
  /** Light from the whole sky and bounced from the ground. */
  above: number;
  below: number;
  ambient: number;
  /** The sun or the moon: one light that casts the shadows. */
  key: number;
  keyPower: number;
  /** Where it stands from the board's centre, in px: (east, up, south). */
  keyFrom: { x: number; y: number; z: number };
  /** A second light from behind the board, facing the camera: it edges the top and far side of every figure. No shadows. */
  rim?: { colour: number; power: number; from: { x: number; y: number; z: number } };
}

/**
 * Milestone 63. By day the sun stands lower (about 34 degrees up, where it
 * was 56) and warmer, so shadows are half as long again as what casts them
 * and fall right and away from the camera; the sky's own light is a little
 * cooler and weaker so the shadows keep their depth. Night is lit to be
 * read: more light from the sky and the moon and a paler haze, still plainly
 * darker than day. Each has a light from behind.
 */
export const SKIES: Record<SkyName, Sky> = {
  day: {
    haze: 0xbfd2c6, above: 0xcfe2ff, below: 0x5b6a44, ambient: 1.05, key: 0xffd8a0, keyPower: 3.1, keyFrom: { x: -760, y: 560, z: 300 },
    rim: { colour: 0xfff1d6, power: 0.9, from: { x: 220, y: 420, z: -900 } },
  },
  night: {
    haze: 0x26375a, above: 0x8eaef0, below: 0x33435a, ambient: 1.5, key: 0xc8daff, keyPower: 2.3, keyFrom: { x: 620, y: 620, z: 260 },
    rim: { colour: 0x9fc4ff, power: 1.4, from: { x: -220, y: 420, z: -900 } },
  },
};

/** The light before milestone 63 (?was=lighting, for review). */
export const SKIES_WAS: Record<SkyName, Sky> = {
  // One sun, high and to the left, so shadows fall right and a little away.
  day: { haze: 0xb9cfc4, above: 0xd9e8ff, below: 0x55683f, ambient: 1.25, key: 0xfff0d2, keyPower: 2.6, keyFrom: { x: -520, y: 900, z: 330 } },
  // A moon to the right and lower: long cool shadows the other way, and haze the colour of the dark.
  night: { haze: 0x1b2942, above: 0x6f8fd0, below: 0x222e3c, ambient: 0.85, key: 0xb4ccff, keyPower: 1.45, keyFrom: { x: 560, y: 760, z: 240 } },
};

/** The light a view is drawn in. */
export const skyLight = (name: SkyName, lighting: boolean): Sky => (lighting ? SKIES : SKIES_WAS)[name];

/** The sky for a level: the levels Painted draws with its moon pictures are night here. */
export function skyFor(keepSky: KeepSky | undefined): SkyName {
  return keepSky === 'night storm' ? 'night' : 'day';
}
