// Citadel finishing batch, step F2: each upper tier's own look in 3D (levels 32
// to 35), after the five-tier sketch (docs/review/citadel-stills/
// citadel-wide-take-C-1920x1080.jpg): the same citadel climbing the mountain,
// each tier a little higher, colder and more worn by the siege than the one
// below. Level 31 (tier one, citadel/art.ts) is the model: the shared kit's
// walls, bastions, houses and braziers, a painted ground (tierPaint.ts), and
// the road painted in bands with a dark verge so it reads at phone size.
//
// Plain data, no three.js: the palette, the light's colour and what each tier
// has that moves (water, fire: tierAmbience.ts), unit tested in tierLook.test.ts.
import type { TierMapId } from '../../../sim';
import type { Sky } from '../sky';

/** One road's painted bands, outside to inside: the dark verge (the kerb that edges it), the bank, the packed earth, the crown. */
export interface RoadBands { verge: string; bank: string; earth: string; crown: string }

export interface TierLook {
  /** In plain words, for the review notes and the tests' messages. */
  name: string;
  /** The open shelves' turf, in broad patches: base, darker and lighter. */
  turf: readonly [string, string, string];
  /** A bank too steep for a tower: turf worn through to earth. */
  bank: string;
  /** Rock: cliff faces and the ravines' walls; the ravine's floor. */
  rock: string;
  ravine: string;
  /** How much of the open ground lies under snow (0 none, 1 all), and the snow's colour. */
  snow: number;
  snowColour: string;
  /** Inside the wall: the plateau's paving and its joints; the keep's ward. */
  paving: string;
  /** The yard's lawn inside the wall, where it differs from the turf outside (a deeper, watered green). */
  lawn?: string;
  joints: string;
  ward: string;
  /** The yard's road behind the wall (a warm sand on the paving), and its edge. */
  yard: string;
  yardEdge: string;
  /** The roads outside the wall: the main road's bands and the other road's (levels 33 to 35 have two). */
  road: RoadBands;
  otherRoad: RoadBands;
  /** The castle's stone, as a tint on the kit's own colours, its roofs, its lit windows. */
  stone: number;
  roof: number;
  window: number;
  /** The tree the margins grow, and how many. */
  tree: 'AlpinePine' | 'SnowPine';
  /** What moves: water down a ravine (with its fall), fire in braziers on the wall. */
  water: boolean;
  fire: boolean;
  /** The light, over the level's sky (sky.ts): the haze, the sky's colours, the sun. */
  sky: Partial<Pick<Sky, 'haze' | 'above' | 'below' | 'ambient' | 'key' | 'keyPower' | 'keyFrom'>>;
}

/** The ravine a tier's water runs down, its board x from x0 to x1, from y0 south; its fall leaves the cliff at y0. */
export interface Stream { x0: number; x1: number; y0: number; y1: number; lip: number }

export const TIER_LOOKS: Readonly<Record<TierMapId, TierLook>> = {
  // Tier two: the green lower ward at dusk, the nearest to tier one: warm turf, honey stone, red roofs, a stream down
  // the east ravine from a culvert under the wall, braziers lit on the wall.
  citadel2: {
    name: 'green lower ward at dusk',
    turf: ['#5C7148', '#4C6040', '#6E8352'],
    bank: '#7A6A4C', rock: '#7D776C', ravine: '#4A4640',
    snow: 0.02, snowColour: '#D9DDD8',
    lawn: '#455A34',
    paving: '#615D57', joints: '#403D3A', ward: '#8C8880',
    yard: '#D0A66C', yardEdge: '#7E6648',
    road: { verge: '#3A3024', bank: '#87735A', earth: '#CDB78E', crown: '#DCC9A2' },
    otherRoad: { verge: '#3A3024', bank: '#87735A', earth: '#CDB78E', crown: '#DCC9A2' },
    stone: 0xf0dcc0, roof: 0x9a4a32, window: 0xffcf74,
    tree: 'AlpinePine', water: true, fire: true,
    sky: { haze: 0xd8c7ae, key: 0xffc890, keyPower: 3.0 },
  },
  // Tier three: the storm-wet terraces at night: dark moss and slate, a pale clay road, a rain-fed stream down the
  // middle ravine, storm lamps on the wall.
  citadel3: {
    name: 'storm-wet terraces at night',
    turf: ['#4C5E46', '#3E4E3C', '#5A6C50'],
    bank: '#5E5446', rock: '#5E6470', ravine: '#33363F',
    snow: 0.05, snowColour: '#C8D0DA',
    paving: '#535862', joints: '#373A42', ward: '#80848E',
    yard: '#E6BE78', yardEdge: '#7E6648',
    road: { verge: '#26221C', bank: '#857760', earth: '#D2C4A2', crown: '#E0D4B6' },
    otherRoad: { verge: '#26221C', bank: '#7E786A', earth: '#C8C2AE', crown: '#D8D2C0' },
    stone: 0xc8d0e0, roof: 0x4c5a70, window: 0xffd27a,
    tree: 'AlpinePine', water: true, fire: true,
    sky: { haze: 0x23324e },
  },
  // Tier four: the snowfield at night: the shelves under snow with turf showing through, dark trodden roads, frozen
  // ravines (no water), braziers on the wall.
  citadel4: {
    name: 'snowfield at night',
    turf: ['#8A96A6', '#76828F', '#9CA7B5'],
    bank: '#6A707A', rock: '#565C68', ravine: '#7890A4',
    snow: 0.5, snowColour: '#AEB8C6',
    paving: '#51555E', joints: '#363940', ward: '#868A94',
    yard: '#E2B872', yardEdge: '#6E5A40',
    road: { verge: '#C2CAD4', bank: '#5E5042', earth: '#3E342A', crown: '#4C4034' },
    otherRoad: { verge: '#C2CAD4', bank: '#5E5042', earth: '#3E342A', crown: '#4C4034' },
    stone: 0xc0c8d8, roof: 0x3e4a5c, window: 0xffd27a,
    tree: 'SnowPine', water: false, fire: true,
    sky: { haze: 0x2a3a58 },
  },
  // Tier five: the summit under siege at dawn: high scree and thin tan turf with snow in the hollows, an ochre road
  // and the timber siege ramp heaped against the wall, the siege's fires (braziers); no water this high.
  citadel5: {
    name: 'summit siege at dawn',
    turf: ['#6E7058', '#5A5C48', '#868468'],
    bank: '#6C5C48', rock: '#8A8076', ravine: '#4E4842',
    snow: 0.16, snowColour: '#EEE6E2',
    lawn: '#3E4A2C',
    paving: '#58534D', joints: '#3C3935', ward: '#928A80',
    yard: '#CEA270', yardEdge: '#7A6044',
    road: { verge: '#2A2118', bank: '#86663E', earth: '#D0A468', crown: '#DEBA84' },
    otherRoad: { verge: '#2A2118', bank: '#7A6A58', earth: '#C2AE90', crown: '#D2C2A6' },
    stone: 0xfff0e0, roof: 0x7a3e30, window: 0xffd890,
    tree: 'SnowPine', water: false, fire: true,
    sky: { haze: 0xe2c6b6, above: 0xffe0d0, key: 0xffb890, keyPower: 3.2, keyFrom: { x: 760, y: 440, z: 320 } },
  },
};

/** Each tier's stream, where it has water: down the ravine named, from the foot of the cliff it falls from. */
export const TIER_STREAMS: Readonly<Partial<Record<TierMapId, Stream>>> = {
  // Level 32: the east ravine (columns 26 to 29), from a culvert in the wall's foot (y 224) south past the board.
  citadel2: { x0: 832, x1: 960, y0: 224, y1: 1400, lip: 224 },
  // Level 33: the middle ravine (columns 13 to 16), from the berm's bank (y 320) south past the board.
  citadel3: { x0: 416, x1: 544, y0: 320, y1: 1400, lip: 320 },
};

/** Where a tier's braziers burn on the wall's walk: board x, between the wall spots and clear of the gate's passage. */
export const TIER_BRAZIERS: Readonly<Record<TierMapId, readonly number[]>> = {
  citadel2: [176, 384, 592, 688],
  citadel3: [176, 384, 592, 752],
  citadel4: [368, 464, 880, 960],
  citadel5: [176, 384, 600, 800],
};

/** A colour's relative luminance (WCAG 2), from a '#rrggbb' string. */
export function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

/** The contrast ratio of two colours (WCAG 2): 1 the same, 21 black on white. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
