// The citadel's first tier: level 31's board (docs/SCOPE-v5.md, "The citadel,
// tier one: level 31"). The layout is round four's layout V2
// (docs/review/citadel-stills/round-4/citadel_plan.py on branch citadel-stills:
// PATH31, HIGH31 and GROUND31), already in sim px: x east, y south, a 960 x 480
// board of 32 px cells. Two changes from that file: the road starts on the
// board's east edge (the file's first point, x 1000, is the camp off the board),
// and the heights are dropped. The rules see no heights, only the high-ground
// flag; the heights belong to the 3D look.
import type { Cell } from './grid';
import type { MapDef, Point } from './types';

const point = ([x, y]: readonly [number, number]): Point => ({ x, y });
const cell = ([col, row]: readonly [number, number]): Cell => ({ col, row });

/**
 * The road from the east edge to the end of the yard: along the low ground,
 * up two switchbacks onto the terraces, west to the bridgehead (590, 222),
 * over the bridge to the gate (452, 104), then the yard inside the wall.
 * Length 1,608.8 px; the gate stands 1,324.8 px in.
 */
export const CITADEL_PATH: readonly Point[] = ([
  [960, 424], [600, 424], [566, 410], [556, 384], [560, 344], [596, 320],
  [842, 320], [872, 302], [880, 276], [872, 236], [848, 222], [590, 222],
  [452, 104], [384, 68], [290, 44], [180, 34],
] as const).map(point);

/** The road's id: level 31's groups name it, as on the Old Keep's east road. */
export const CITADEL_ROAD = 'east';

/** High ground: the two bastions on the wall, the crag above the top terrace and the knoll by the lower switchback. */
export const CITADEL_HIGH_SITES: readonly Cell[] = ([[12, 6], [17, 1], [29, 6], [14, 12]] as const).map(cell);

/** Ground cells: four on the terraces and low ground, and the two wall-foot platforms either side of the bridge's gate end. */
export const CITADEL_GROUND_SITES: readonly Cell[] = ([[20, 11], [19, 8], [24, 8], [28, 14], [13, 5], [16, 2]] as const).map(cell);

/** Level 31's board. Only its ten cells take towers. */
export const CITADEL: MapDef = {
  id: 'citadel',
  width: 960,
  height: 480,
  path: CITADEL_PATH,
  mainRoad: CITADEL_ROAD,
  buildSites: [...CITADEL_HIGH_SITES, ...CITADEL_GROUND_SITES],
  highSites: CITADEL_HIGH_SITES,
};
