// The Marsh Causeway (docs/SCOPE-v5.md, "The Marsh Causeway, levels 86 to
// 95"): one flat board, `marsh`, and the tide rule.
//
// The board is a raised road (the causeway) over water. Beside the road lie
// pale low banks; out in the water stand a few islands of high ground. Every
// other cell off the road and the cottage is water that stays water. Banks
// and islands are open ground: a tower may stand on either. The road strip
// and its verges (the causeway edge, the cells grid.ts refuses as 'path')
// never flood. Each level picks a layout of banks and islands (MARSH_LAYOUTS);
// later layouts have fewer islands.
//
// The tide: a level marks some waves as high tide (LevelDef.tide). While such
// a wave is under way (phase 'wave'), a tower standing on a low bank does not
// fire; its cooldown waits. When the wave ends (phase 'setup', 'won' or
// 'lost') it fires again. A wave called early becomes the current wave at
// once, so the tide follows state.wave. Islands never flood. Only towers are
// silenced: specials, guards and barricades are not affected.
//
// This file imports no runtime values from map.ts or grid.ts (map.ts imports
// it), so it measures the road itself.
import type { Cell } from './grid';
import type { GameState, MapDef, Point, Rect } from './types';

const CELL = 32;
const COLS = 30;
const ROWS = 15;
/** grid.ts MIN_PATH_CLEARANCE: a cell centre nearer the road than this is road. */
const ROAD_CLEARANCE = 36;

/** The causeway, west to east: three lanes joined by two bends. Length 1344 px. */
export const MARSH_PATH: readonly Point[] = [
  { x: 0, y: 240 },
  { x: 272, y: 240 },
  { x: 272, y: 112 },
  { x: 656, y: 112 },
  { x: 656, y: 368 },
  { x: 960, y: 368 },
];

/** The exit cottage, as map.ts cottageFor places it (map.test.ts-style check in marsh.test.ts). */
const MARSH_EXIT = MARSH_PATH[MARSH_PATH.length - 1];
export const MARSH_COTTAGE: Rect = { x: MARSH_EXIT.x - 52, y: MARSH_EXIT.y - 61, width: 36, height: 37 };

const cells = (col: number, row: number, cols: number, rows: number): Rect =>
  ({ x: col * CELL, y: row * CELL, width: cols * CELL, height: rows * CELL });

/** The marsh's islands, each a block of whole cells. Layouts take some of them. */
export const MARSH_ISLANDS = {
  /** South-west, under the first lane. */
  west: cells(2, 10, 4, 4),
  /** Inside the loop, under the high lane and west of the long drop. */
  loop: cells(11, 6, 7, 4),
  /** East, between the long drop and the last lane. */
  east: cells(23, 4, 5, 5),
  /** South, out in the open water below the bend: in range of the long guns only. */
  south: cells(10, 12, 5, 3),
} as const satisfies Record<string, Rect>;
export type MarshIslandId = keyof typeof MARSH_ISLANDS;

export interface MarshLayout {
  /** The islands of high ground, in MARSH_ISLANDS. */
  readonly islands: readonly MarshIslandId[];
  /** A cell whose centre is at most this far from the road's centre line is a low bank (unless on an island). */
  readonly bankReach: number;
}

/** Bank and island layouts on the same board. Later levels use the ones with fewer islands. */
export const MARSH_LAYOUTS = {
  four: { islands: ['west', 'loop', 'east', 'south'], bankReach: 100 },
  three: { islands: ['west', 'loop', 'east'], bankReach: 100 },
  two: { islands: ['loop', 'east'], bankReach: 132 },
  one: { islands: ['loop'], bankReach: 132 },
} as const satisfies Record<string, MarshLayout>;
export type MarshLayoutId = keyof typeof MARSH_LAYOUTS;
export const MARSH_LAYOUT_IDS = Object.keys(MARSH_LAYOUTS) as MarshLayoutId[];
/** The layout `resolveMap('marsh')` gives (no level). */
export const DEFAULT_MARSH_LAYOUT: MarshLayoutId = 'four';

/** A level's tide (LevelDef.tide): its bank and island layout and its high-tide waves (1-based, ascending). */
export interface TideDef {
  readonly layout: MarshLayoutId;
  readonly highWaves: readonly number[];
}

function roadDistance(point: Point): number {
  let best = Infinity;
  for (let i = 1; i < MARSH_PATH.length; i++) {
    const a = MARSH_PATH[i - 1], b = MARSH_PATH[i];
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(a.x + dx * t - point.x, a.y + dy * t - point.y));
  }
  return best;
}

const inside = (cell: Cell, r: Rect): boolean =>
  cell.col * CELL >= r.x && cell.col * CELL < r.x + r.width && cell.row * CELL >= r.y && cell.row * CELL < r.y + r.height;
const overlaps = (cell: Cell, r: Rect): boolean =>
  cell.col * CELL < r.x + r.width && r.x < cell.col * CELL + CELL && cell.row * CELL < r.y + r.height && r.y < cell.row * CELL + CELL;

/** What a marsh cell is: road (with its verges), the cottage, an island, a low bank, or water. */
export type MarshGround = 'road' | 'cottage' | 'island' | 'bank' | 'water';

/** The ground of `cell` in `layout`. Road and cottage come first, as grid.ts checks them. */
export function marshGround(layout: MarshLayoutId, cell: Cell): MarshGround {
  const centre = { x: cell.col * CELL + CELL / 2, y: cell.row * CELL + CELL / 2 };
  const distance = roadDistance(centre);
  if (distance < ROAD_CLEARANCE) return 'road';
  if (overlaps(cell, MARSH_COTTAGE)) return 'cottage';
  const { islands, bankReach } = MARSH_LAYOUTS[layout];
  if (islands.some(id => inside(cell, MARSH_ISLANDS[id]))) return 'island';
  return distance <= bankReach ? 'bank' : 'water';
}

function buildMarsh(layout: MarshLayoutId): MapDef {
  const lowBanks: Cell[] = [];
  const water: Rect[] = [];
  for (let row = 0; row < ROWS; row++) {
    // Water as one box per run of water cells in a row (grid.ts refuses any cell a box overlaps).
    let run: number | undefined;
    for (let col = 0; col <= COLS; col++) {
      const ground = col < COLS ? marshGround(layout, { col, row }) : undefined;
      if (ground === 'bank') lowBanks.push({ col, row });
      if (ground === 'water') run ??= col;
      else if (run !== undefined) {
        water.push(cells(run, row, col - run, 1));
        run = undefined;
      }
    }
  }
  return {
    id: 'marsh',
    width: COLS * CELL,
    height: ROWS * CELL,
    path: MARSH_PATH,
    landmarks: [MARSH_COTTAGE],
    water,
    lowBanks,
  };
}

/** The marsh in each layout: one MapDef object per layout, so grid.ts caches each once. */
export const MARSH_MAPS: Readonly<Record<MarshLayoutId, MapDef>> = Object.fromEntries(
  MARSH_LAYOUT_IDS.map(id => [id, buildMarsh(id)]),
) as Record<MarshLayoutId, MapDef>;

const bankCache = new WeakMap<MapDef, ReadonlySet<number>>();

/** True when `cell` is a low bank of `map` (MapDef.lowBanks). False on every board without banks. */
export function isLowBank(map: MapDef, cell: Cell): boolean {
  if (!map.lowBanks?.length) return false;
  let keys = bankCache.get(map);
  if (!keys) {
    keys = new Set(map.lowBanks.map(bank => bank.row * COLS + bank.col));
    bankCache.set(map, keys);
  }
  return keys.has(cell.row * COLS + cell.col);
}

/** True when wave `wave` (1-based) of the level is a high tide. */
export function isHighTideWave(level: { readonly tide?: TideDef } | undefined, wave: number): boolean {
  return level?.tide?.highWaves.includes(wave) ?? false;
}

/** True while a high-tide wave is under way: the low banks are flooded. */
export function isHighTide(state: Pick<GameState, 'level' | 'phase' | 'wave'>): boolean {
  return state.phase === 'wave' && isHighTideWave(state.level, state.wave);
}

/** True when the next wave to start is a high tide (the wave preview's warning). */
export function nextWaveHighTide(state: Pick<GameState, 'level' | 'wave'>): boolean {
  return isHighTideWave(state.level, state.wave + 1);
}

/** True when a tower on `cell` is silenced now: a high tide is under way and the cell is a low bank. */
export function isFlooded(state: Pick<GameState, 'level' | 'phase' | 'wave' | 'map'>, cell: Cell): boolean {
  return state.level?.tide !== undefined && isHighTide(state) && isLowBank(state.map, cell);
}

/**
 * For the bots: how much a tower on `cell` is worth over the waves still to
 * come, as the share of them that are not high tides (1 off the banks, and on
 * every level without a tide).
 */
export function dryShare(state: Pick<GameState, 'level' | 'wave' | 'map'>, cell: Cell): number {
  const tide = state.level?.tide;
  if (!tide || !isLowBank(state.map, cell)) return 1;
  const last = state.level!.waves.length;
  const left = last - state.wave;
  if (left <= 0) return 1;
  const high = tide.highWaves.filter(wave => wave > state.wave).length;
  return (left - high) / left;
}
