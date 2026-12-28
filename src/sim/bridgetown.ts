// The toll-bridge town (levels 106 to 115, docs/SCOPE-v5.md, "The Toll-Bridge
// Town"): one flat board cut in two by a river that runs north to south down
// its middle. The road forks before it reaches the board: its two ways come
// in from the west edge and cross the river by two bridges, North and South;
// on the far bank they meet in the town square and run east to the town gate. Water and road take no tower; every other
// cell is open ground. Later levels open a ford straight across between the
// bridges on marked waves, and some build landmark houses beside the bridges.
//
// This file imports types only, so map.ts can import it without a cycle.
import type { Cell } from './grid';
import type { MapDef, Point, Rect } from './types';

const WIDTH = 960;
const HEIGHT = 480;
const CELL = 32;
const cells = (col: number, row: number, cols: number, rows: number): Rect =>
  ({ x: col * CELL, y: row * CELL, width: cols * CELL, height: rows * CELL });

/** The road ids. The main road is the North bridge's; each group of a level names its road, so the preview always says which. */
export const BRIDGE_NORTH = 'North';
export const BRIDGE_SOUTH = 'South';
export const BRIDGE_FORD = 'Ford';

/** The river: x 448..544 (columns 14 to 16), the board's whole height. */
export const BRIDGE_RIVER: Rect = cells(14, 0, 3, 15);

/** The road by the North bridge: in from the west edge on row 3's top, over the bridge, then down to the town's gate on the east edge. Length 1104 px. */
const northPath: readonly Point[] = [
  { x: 0, y: 96 },
  { x: 800, y: 96 },
  { x: 800, y: 240 },
  { x: 960, y: 240 },
];
/** Where the roads meet on the far bank, in the town square (northPath's waypoint 2). */
const JOIN_INDEX = 2;

/** The South bridge's road: in from the west edge, over the bridge, then up to the square. Also 1104 px. */
const southRoad = { id: BRIDGE_SOUTH, approach: [{ x: 0, y: 384 }, { x: 800, y: 384 }], joinIndex: JOIN_INDEX } as const;
/** The ford: in from the west edge between the bridges, straight through the shallows to the square. 960 px. */
const fordRoad = { id: BRIDGE_FORD, approach: [{ x: 0, y: 240 }], joinIndex: JOIN_INDEX } as const;

/** The bridges, each the stretch of road over the river: North at y 96, South at y 384, 96 px long. */
export const BRIDGES: readonly { road: string; from: Point; to: Point }[] = [
  { road: BRIDGE_NORTH, from: { x: 448, y: 96 }, to: { x: 544, y: 96 } },
  { road: BRIDGE_SOUTH, from: { x: 448, y: 384 }, to: { x: 544, y: 384 } },
];

/** The town's gate on the east edge: the exit cottage box, as map.ts cottageFor places it for an exit at (960, 240). */
const TOWN_GATE: Rect = { x: 908, y: 179, width: 36, height: 37 };

/**
 * Landmark houses beside the bridges (later levels): each a block of whole
 * cells on open ground, so less ground near the bridges takes a tower.
 * Two toll houses on the near bank, four town houses on the far bank.
 */
export const BRIDGE_HOUSES: readonly Rect[] = [
  cells(12, 4, 2, 2), // the North toll house, south of the bridge's west end
  cells(12, 9, 2, 2), // the South toll house, north of the bridge's west end
  cells(17, 0, 3, 2), // north of the North bridge's east end
  cells(17, 4, 3, 2), // south of the North bridge's east end
  cells(17, 9, 3, 2), // north of the South bridge's east end
  cells(17, 13, 3, 2), // south of the South bridge's east end
];

function board(houses: boolean, ford: boolean): MapDef {
  return {
    id: 'bridgetown',
    width: WIDTH,
    height: HEIGHT,
    path: northPath,
    mainRoad: BRIDGE_NORTH,
    otherRoads: ford ? [southRoad, fordRoad] : [southRoad],
    landmarks: houses ? [TOWN_GATE, ...BRIDGE_HOUSES] : [TOWN_GATE],
    water: [BRIDGE_RIVER],
  };
}

/** The board with its two bridges and open ground. */
export const BRIDGETOWN: MapDef = board(false, false);
/** The board with the ford open as a third road. */
export const BRIDGETOWN_FORD: MapDef = board(false, true);
/** The board with landmark houses beside the bridges. */
export const BRIDGETOWN_HOUSES: MapDef = board(true, false);
/** The board with the houses and the ford. */
export const BRIDGETOWN_HOUSES_FORD: MapDef = board(true, true);

/**
 * The board a toll-bridge level is played on: with houses when the level
 * asks for them (LevelDef.bridgeHouses), and with the ford open when any of
 * its groups takes the ford, as the Pass opens its goat track.
 */
export function bridgetownMap(level: { bridgeHouses?: boolean; waves: readonly { groups: readonly { road?: string }[] }[] }): MapDef {
  const ford = level.waves.some(wave => wave.groups.some(group => group.road === BRIDGE_FORD));
  return level.bridgeHouses ? (ford ? BRIDGETOWN_HOUSES_FORD : BRIDGETOWN_HOUSES) : (ford ? BRIDGETOWN_FORD : BRIDGETOWN);
}

/** The cells of a list of boxes, for tests and drawing: every cell a box covers. */
export function cellsOf(boxes: readonly Rect[]): Cell[] {
  const out: Cell[] = [];
  for (const box of boxes) {
    for (let row = box.y / CELL; row < (box.y + box.height) / CELL; row++) {
      for (let col = box.x / CELL; col < (box.x + box.width) / CELL; col++) out.push({ col, row });
    }
  }
  return out;
}
