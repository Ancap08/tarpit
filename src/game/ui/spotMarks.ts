// The new interface's tower-spot marks: a rounded square with a dot on a few
// open cells, so a player sees where towers may stand (GameScene.ts). Its
// translucent centre and two-tone edge read on bright grass and at dusk. On
// the citadel's upper tiers in the 3D look (finishing batch F4) the marks are
// drawn solid and wider, as level 34's snow and level 33's dark terraces
// swallowed the translucent ones.

export interface SpotMarkStyle {
  /** The centre's fill: colour and opacity. */
  readonly fill: { readonly color: number; readonly alpha: number };
  /** The dark edge, under the light line. */
  readonly edge: { readonly color: number; readonly alpha: number; readonly width: number };
  /** The light line on the edge, and the dot. */
  readonly line: { readonly color: number; readonly alpha: number; readonly width: number };
}

const DARK = 0x0b1e20, LIGHT = 0xd5f6dd;

export const SPOT_MARK: SpotMarkStyle = {
  fill: { color: DARK, alpha: .24 },
  edge: { color: DARK, alpha: .74, width: 3.8 },
  line: { color: LIGHT, alpha: .95, width: 2.1 },
};

export const TIER_SPOT_MARK: SpotMarkStyle = {
  fill: { color: DARK, alpha: .4 },
  edge: { color: DARK, alpha: 1, width: 5 },
  line: { color: LIGHT, alpha: 1, width: 2.4 },
};
