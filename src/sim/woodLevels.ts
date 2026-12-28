// The wood, from level 66 (docs/SCOPE-v5.md, "The King's Wood, levels 66 to
// 75"): ordinary levels on the main game's rules, on the wood board, where a
// tower built on a tree fells it for the level's tree price (actions.ts). They
// are reached only on the private road (src/game/ui/campaignMap.ts). IDs 66 to
// 75 are permanent. All spawn times are in seconds.
import { isBuildableTerrain, type Cell } from './grid';
import type { LevelDef } from './levelTypes';
import { allSpecials, allTowers } from './levels';
import { MAPS, PASS_GOAT_ROAD, PASS_GOAT_TRACK, WOOD, WOOD_CHARCOAL, WOOD_CHARCOAL_ROAD } from './map';
import type { GroupDef, MapDef, Rect, WaveDef } from './types';

const g = (type: GroupDef['type'], count: number, interval: number, delay = 0, road?: string): GroupDef =>
  ({ type, count, interval, delay, ...(road ? { road } : {}) });
const w = (...groups: GroupDef[]): WaveDef => ({ groups });

export const WOOD_FIRST_LEVEL = 66;
export const WOOD_LAST_LEVEL = 75;
/** The scope's difficulty line: the Beginner bot wins every level of the wood up to this one, and may lose after it. */
export const WOOD_BEGINNER_WINS_TO = 71;
/** The tree price on level 66 (the scope's step W1). */
export const WOOD_TREE_PRICE = 10;

/** A block of whole cells: `cols` by `rows` from column `col`, row `row`. */
const cells = (col: number, row: number, cols: number, rows: number): Rect => ({ x: col * 32, y: row * 32, width: cols * 32, height: rows * 32 });
const inside = (cell: Cell, r: Rect) => cell.col * 32 >= r.x && cell.col * 32 < r.x + r.width && cell.row * 32 >= r.y && cell.row * 32 < r.y + r.height;

/**
 * `board` with a tree on every cell of open ground (not road, landmark,
 * water or crag) outside `clearings`. Its id stays the board's, so it keeps
 * that board's drawing, 3D kit and camera.
 */
export function woodedBoard(board: MapDef, clearings: readonly Rect[]): MapDef & { readonly clearings: readonly Rect[] } {
  const trees: Cell[] = [];
  for (let row = 0; row < board.height / 32; row++) {
    for (let col = 0; col < board.width / 32; col++) {
      const cell = { col, row };
      if (isBuildableTerrain(cell, board) && !clearings.some(clearing => inside(cell, clearing))) trees.push(cell);
    }
  }
  return { ...board, trees, clearings };
}

// The boards of levels 67 to 75 (docs/SCOPE-v5.md, step W2): the wood with
// each level's own clearings, and four old boards with trees (docs/DESIGN.md,
// "Levels 67 to 75"). From 69 on the cells inside the bends, which reach two
// lanes, are trees; the clearings lie beside one lane only. 72's are all on the
// river's east bank; 73 and 75 keep six open cells.
export const WOOD_BOARDS = {
  67: woodedBoard(WOOD, [cells(3, 5, 2, 2), cells(12, 7, 1, 2), cells(20, 9, 2, 2), cells(25, 6, 2, 2)]),
  68: woodedBoard(MAPS.meadow, [cells(0, 10, 4, 2), cells(15, 7, 3, 2), cells(24, 8, 3, 3)]),
  69: woodedBoard(WOOD_CHARCOAL, [cells(2, 0, 4, 2), cells(11, 13, 4, 2), cells(26, 12, 3, 2)]),
  70: woodedBoard(MAPS.switchback, [cells(0, 0, 4, 2), cells(20, 5, 3, 3), cells(22, 13, 3, 2)]),
  71: woodedBoard(WOOD, [cells(2, 0, 4, 2), cells(11, 13, 4, 2), cells(26, 12, 3, 2)]),
  72: woodedBoard(MAPS.riverbend, [cells(23, 5, 3, 3), cells(24, 13, 3, 2)]),
  73: woodedBoard(WOOD, [cells(3, 0, 2, 2), cells(27, 13, 1, 2)]),
  74: woodedBoard(PASS_GOAT_TRACK, [cells(22, 12, 2, 2), cells(26, 11, 3, 2)]),
  75: woodedBoard(WOOD_CHARCOAL, [cells(3, 0, 2, 2), cells(27, 13, 1, 2)]),
} as const;

const kit = { featherBarrels: true, allowedTowers: allTowers, maxTowerLevel: 3, allowedSpecials: allSpecials, rewardWaves: [], hpGrowthStart: null } as const;

export const WOOD_LEVELS: readonly LevelDef[] = [
  {
    // Into the Wood: the chapter's easy first level. Act Three's full kit and
    // no feat, so the stars are the lives rule. Its road and four clearings
    // teach the one new thing: a tower may stand on a tree at the tree price.
    id: WOOD_FIRST_LEVEL, map: 'wood', featherBarrels: true, treePrice: WOOD_TREE_PRICE,
    allowedTowers: allTowers, maxTowerLevel: 3, allowedSpecials: allSpecials, rewardWaves: [],
    startGold: 250, hpScale: 0.9, hpGrowthStart: null,
    waves: [
      w(g('goblin', 20, 1.1)),
      w(g('wolf', 24, 0.8)),
      w(g('goblin', 20, 0.9), g('harpy', 6, 2.5, 4)),
      w(g('shieldbearer', 18, 1.4), g('wolf', 14, 0.9, 6)),
      w(g('troll', 2, 8), g('goblin', 30, 0.7, 2), g('harpy', 8, 2, 6)),
      w(g('shieldbearer', 24, 1), g('wolf', 24, 0.6, 4), g('troll', 3, 7, 8), g('harpy', 10, 1.8, 10)),
    ],
  },
  {
    // Deadwood: the same road with smaller clearings.
    ...kit, id: 67, map: 'wood', board: WOOD_BOARDS[67], treePrice: 20, startGold: 350, hpScale: 0.9,
    waves: [
      w(g('goblin', 24, 1)),
      w(g('wolf', 28, 0.7)),
      w(g('shieldbearer', 16, 1.3), g('harpy', 8, 2.2, 4)),
      w(g('goblin', 30, 0.7), g('wolf', 16, 0.8, 6)),
      w(g('troll', 3, 7), g('shieldbearer', 20, 1.1, 2), g('harpy', 10, 1.8, 6)),
      w(g('shieldbearer', 26, 0.9), g('wolf', 28, 0.55, 4), g('troll', 4, 6, 8), g('harpy', 12, 1.6, 10)),
    ],
  },
  {
    // Meadow Overgrown: the Meadow board with trees.
    ...kit, id: 68, map: 'meadow', board: WOOD_BOARDS[68], treePrice: 20, startGold: 350, hpScale: 0.88,
    waves: [
      w(g('goblin', 26, 0.9)),
      w(g('wolf', 30, 0.65)),
      w(g('shieldbearer', 18, 1.2), g('harpy', 10, 2, 4)),
      w(g('goblin', 34, 0.6), g('wolf', 18, 0.75, 6)),
      w(g('troll', 4, 6), g('shieldbearer', 22, 1, 2), g('harpy', 12, 1.6, 6)),
      w(g('shieldbearer', 28, 0.85), g('wolf', 30, 0.5, 4), g('troll', 5, 5.5, 8), g('harpy', 14, 1.5, 10)),
    ],
  },
  {
    // The Charcoal Track: the second road opens.
    ...kit, id: 69, map: 'wood', board: WOOD_BOARDS[69], treePrice: 20, startGold: 360, hpScale: 0.88,
    waves: [
      w(g('goblin', 24, 1)),
      w(g('wolf', 26, 0.7)),
      w(g('shieldbearer', 14, 1.3), g('harpy', 8, 2.2, 4), g('goblin', 3, 2, 8, WOOD_CHARCOAL_ROAD)),
      w(g('goblin', 30, 0.7), g('wolf', 16, 0.8, 6)),
      w(g('troll', 3, 7), g('shieldbearer', 18, 1.1, 2), g('harpy', 10, 1.8, 6), g('wolf', 3, 1.5, 12, WOOD_CHARCOAL_ROAD)),
      w(g('shieldbearer', 24, 0.9), g('wolf', 26, 0.55, 4), g('troll', 4, 6, 8), g('harpy', 12, 1.6, 10), g('goblin', 4, 1.5, 14, WOOD_CHARCOAL_ROAD)),
    ],
  },
  {
    // Rented Axes: the Switchback board with trees, and less gold to start.
    ...kit, id: 70, map: 'switchback', board: WOOD_BOARDS[70], treePrice: 20, startGold: 240, hpScale: 0.8,
    waves: [
      w(g('goblin', 31, 1)),
      w(g('wolf', 36, 0.7)),
      w(g('shieldbearer', 18, 1.3), g('harpy', 13, 2, 4)),
      w(g('goblin', 42, 0.65), g('wolf', 23, 0.8, 6)),
      w(g('troll', 4, 7), g('shieldbearer', 26, 1.05, 2), g('harpy', 13, 1.8, 6)),
      w(g('shieldbearer', 34, 0.85), g('wolf', 36, 0.55, 4), g('troll', 5, 6, 8), g('harpy', 18, 1.5, 10)),
    ],
  },
  {
    // Under the Canopy: many flyers over the trees.
    ...kit, id: 71, map: 'wood', board: WOOD_BOARDS[71], treePrice: 30, startGold: 300, hpScale: 0.88,
    waves: [
      w(g('goblin', 36, 1), g('harpy', 9, 2, 3)),
      w(g('harpy', 27, 1.1)),
      w(g('wolf', 39, 0.7), g('harpy', 18, 1.6, 4)),
      w(g('shieldbearer', 27, 1.1), g('harpy', 27, 1.2, 5)),
      w(g('harpy', 45, 0.8), g('troll', 5, 7, 6), g('goblin', 36, 0.8, 4)),
      w(g('shieldbearer', 33, 0.95), g('harpy', 39, 0.9, 3), g('wolf', 36, 0.6, 10), g('troll', 5, 7, 12)),
    ],
  },
  {
    // Thicket Bend: the Riverbend board with trees, its clearings on the east bank only.
    ...kit, id: 72, map: 'riverbend', board: WOOD_BOARDS[72], treePrice: 30, startGold: 455, hpScale: 1,
    waves: [
      w(g('goblin', 31, 0.81)),
      w(g('wolf', 32, 0.45)),
      w(g('shieldbearer', 19, 1.08), g('harpy', 12, 1.62, 4), g('wolf', 22, 0.36, 8)),
      w(g('goblin', 41, 0.5), g('wolf', 32, 0.34, 6)),
      w(g('troll', 5, 5.4), g('wolf', 48, 0.29, 2), g('harpy', 14, 1.35, 6)),
      w(g('shieldbearer', 29, 0.81), g('wolf', 54, 0.27, 4), g('troll', 5, 5.4, 8), g('harpy', 17, 1.26, 10)),
      w(g('wolf', 65, 0.25), g('troll', 6, 4.5, 4), g('shieldbearer', 24, 0.81, 6), g('harpy', 19, 1.17, 8)),
    ],
  },
  {
    // The Royal Forester: few clearings.
    ...kit, id: 73, map: 'wood', board: WOOD_BOARDS[73], treePrice: 40, startGold: 370, hpScale: 0.92,
    waves: [
      w(g('goblin', 20, 0.95)),
      w(g('wolf', 23, 0.53)),
      w(g('shieldbearer', 12, 1.26), g('harpy', 8, 1.89, 4), g('wolf', 15, 0.42, 8)),
      w(g('goblin', 26, 0.58), g('wolf', 23, 0.4, 6)),
      w(g('troll', 3, 6.3), g('wolf', 33, 0.34, 2), g('harpy', 9, 1.58, 6)),
      w(g('shieldbearer', 18, 0.95), g('wolf', 38, 0.32, 4), g('troll', 3, 6.3, 8), g('harpy', 11, 1.47, 10)),
      w(g('wolf', 45, 0.29), g('troll', 4, 5.25, 4), g('shieldbearer', 15, 0.95, 6), g('harpy', 12, 1.37, 8)),
    ],
  },
  {
    // Pines on the Pass: the Mountain Pass board with trees, the ridge's high
    // ground included, by both its roads: the Hounds take the goat track.
    ...kit, id: 74, map: 'pass', board: WOOD_BOARDS[74], treePrice: 40, startGold: 350, hpScale: 1.04,
    waves: [
      w(g('goblin', 21, 0.81)),
      w(g('wolf', 39, 0.45, 0, PASS_GOAT_ROAD)),
      w(g('shieldbearer', 13, 1.08), g('harpy', 8, 1.62, 4), g('wolf', 26, 0.36, 8, PASS_GOAT_ROAD)),
      w(g('goblin', 27, 0.5), g('wolf', 39, 0.34, 6, PASS_GOAT_ROAD)),
      w(g('troll', 3, 5.4), g('wolf', 57, 0.29, 2, PASS_GOAT_ROAD), g('harpy', 10, 1.35, 6)),
      w(g('shieldbearer', 19, 0.81), g('wolf', 65, 0.27, 4, PASS_GOAT_ROAD), g('troll', 3, 5.4, 8), g('harpy', 11, 1.26, 10)),
      w(g('wolf', 78, 0.25, 0, PASS_GOAT_ROAD), g('troll', 4, 4.5, 4), g('shieldbearer', 16, 0.81, 6), g('harpy', 13, 1.17, 8)),
    ],
  },
  {
    // The Royal Hunt: both wood roads, Revenue Hounds in packs, and the two
    // bosses at the end, both by the main road (by the short charcoal track they leaked at once).
    ...kit, id: 75, map: 'wood', board: WOOD_BOARDS[75], treePrice: 40, startGold: 375, hpScale: 1, endingBoss: 'grumblemaw',
    waves: [
      w(g('goblin', 28, 1.1), g('goblin', 3, 1.65, 6, WOOD_CHARCOAL_ROAD)),
      w(g('wolf', 45, 0.55)),
      w(g('wolf', 54, 0.44), g('harpy', 9, 2.2, 4), g('shieldbearer', 3, 1.98, 8, WOOD_CHARCOAL_ROAD)),
      w(g('shieldbearer', 18, 1.32), g('wolf', 45, 0.39, 6), g('wolf', 6, 1.1, 10, WOOD_CHARCOAL_ROAD)),
      w(g('wolf', 75, 0.33), g('troll', 3, 6.6, 4), g('goblin', 6, 1.1, 8, WOOD_CHARCOAL_ROAD)),
      w(g('wolf', 90, 0.31), g('shieldbearer', 23, 1.1, 2), g('harpy', 14, 1.65, 8), g('wolf', 7, 0.88, 12, WOOD_CHARCOAL_ROAD)),
      w(g('wolf', 60, 0.39), g('shieldbearer', 18, 1.1, 4), g('boss', 1, 0, 16), g('grumblemaw', 1, 0, 30)),
    ],
  },
];
