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
}

export const SKIES: Record<SkyName, Sky> = {
  // One sun, high and to the left, so shadows fall right and a little away.
  day: { haze: 0xb9cfc4, above: 0xd9e8ff, below: 0x55683f, ambient: 1.25, key: 0xfff0d2, keyPower: 2.6, keyFrom: { x: -520, y: 900, z: 330 } },
  // A moon to the right and lower: long cool shadows the other way, and haze the colour of the dark.
  night: { haze: 0x1b2942, above: 0x6f8fd0, below: 0x222e3c, ambient: 0.85, key: 0xb4ccff, keyPower: 1.45, keyFrom: { x: 560, y: 760, z: 240 } },
};

/** The sky for a level: the levels Painted draws with its moon pictures are night here. */
export function skyFor(keepSky: KeepSky | undefined): SkyName {
  return keepSky === 'night storm' ? 'night' : 'day';
}
