// Citadel step C5, the verifier's fix pass: level 31's light, held toward
// round five's approved Blender still (docs/review/citadel-c5/README.md,
// "Light and colour"). The game's day light (sky.ts) is shared by every
// board and stays as it is; on the citadel only (the view checks the
// layout's relief), the sky's light is stronger, a soft light from the
// camera's side lifts the faces it sees (the walls' faces, in the sun's
// shade on this board), the haze starts further off, and the art's two
// materials are drawn a little brighter.

export const CITADEL_LOOK = {
  /** The sky's light (sky.ts `ambient`) times this. */
  ambient: 1.35,
  /** A light from the camera's side, no shadows: its colour, strength, and height as a share of the camera's. */
  fill: { colour: 0xe6edff, power: 1.8, rise: 0.25 },
  /** The haze's start and end (the camera's `haze`) times this. */
  haze: 1.6,
  /** The art's pieces, and its painted ground, drawn this much brighter than their colours (citadel/art.ts). */
  lift: 1.1,
  groundLift: 1.18,
  /**
   * The art's pieces' brightest colours (snow on roofs, crags and drums) are held back so they keep their shading
   * (C5 recheck: burnt out): above `knee` (linear luminance, after the lift) a colour climbs `soft` as fast.
   * Stone, timber and turf lie well under it and are untouched.
   */
  highlights: { knee: 0.5, soft: 0.5 },
} as const;
