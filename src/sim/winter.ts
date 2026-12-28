// Hard Winter (levels 76 to 85, docs/SCOPE-v5.md "Hard Winter"): the four
// old boards in winter. The one new thing is ice: a winter board's water is
// frozen (MapDef.ice in place of MapDef.water), and a frozen cell is open
// ground a tower can stand on, at the tower's own price. A board without
// water (Meadow, Switchback) gets a frozen pond beside its road. On some
// levels a marked shortcut across the ice is an extra road that enemies use
// (MapDef.otherRoads, id WINTER_ICE_ROAD); it is open on a level that sends a
// group by it (map.ts levelMap), as the wood's charcoal road is.
//
// The winter maps keep their board's id, road, landmarks, crags and high
// ground: they share the old boards' roads and scenery. The old maps do not
// change. This file imports no values from map.ts (map.ts imports it), so a
// winter map is made from the old one it is given, once, and cached.
import type { MapDef, Point, Rect } from './types';

export const WINTER_ICE_ROAD = 'ice';

/** The boards that have a winter: the three Free play maps and the Mountain Pass. */
export type WinterBoardId = 'meadow' | 'switchback' | 'riverbend' | 'pass';
export const WINTER_BOARDS: readonly WinterBoardId[] = ['meadow', 'switchback', 'riverbend', 'pass'];

const CELL_PX = 32;
const block = (col: number, row: number, cols: number, rows: number): Rect =>
  ({ x: col * CELL_PX, y: row * CELL_PX, width: cols * CELL_PX, height: rows * CELL_PX });

interface WinterPlan {
  /** A frozen pond for a board with no water of its own. */
  readonly pond?: Rect;
  /** The shortcut across the ice: an entrance on the board's edge, joining the main road at path[joinIndex]. */
  readonly shortcut: { readonly approach: readonly Point[]; readonly joinIndex: number };
}

/**
 * Each board's winter. Meadow: a pond south-west of the first bend, and a
 * shortcut in from the west edge across it to the foot of the long drop.
 * Switchback: a pond in the south-west corner, and a shortcut in from the
 * west edge across it to the last lane. Riverbend: the river frozen, and a
 * shortcut in from the west edge along the bottom row, across the river to
 * the foot of the arch. The Pass: the tarn frozen, and a shortcut in from
 * the south edge up the tarn to the foot of the gorge.
 */
export const WINTER_PLANS: Readonly<Record<WinterBoardId, WinterPlan>> = {
  meadow: { pond: block(3, 10, 7, 4), shortcut: { approach: [{ x: 0, y: 384 }], joinIndex: 4 } },
  switchback: { pond: block(2, 10, 6, 4), shortcut: { approach: [{ x: 0, y: 384 }], joinIndex: 6 } },
  riverbend: { shortcut: { approach: [{ x: 0, y: 448 }, { x: 660, y: 448 }], joinIndex: 4 } },
  pass: { shortcut: { approach: [{ x: 528, y: 480 }, { x: 528, y: 320 }], joinIndex: 8 } },
};

export function isWinterBoard(id: string): id is WinterBoardId {
  return (WINTER_BOARDS as readonly string[]).includes(id);
}

const cache = new WeakMap<MapDef, { closed?: MapDef; open?: MapDef }>();

/**
 * The winter version of an old board: its water (or, without water, its
 * pond) as ice, and with `shortcut` the ice road open. The same object for
 * the same board and shortcut, so the grid's per-map masks are made once.
 */
export function winterMap(base: MapDef, shortcut: boolean): MapDef {
  if (!isWinterBoard(base.id)) throw new RangeError(`No winter for ${base.id}`);
  const plan = WINTER_PLANS[base.id];
  let entry = cache.get(base);
  if (!entry) cache.set(base, entry = {});
  const known = shortcut ? entry.open : entry.closed;
  if (known) return known;
  const { water, ...rest } = base;
  const ice = [...(water ?? []), ...(plan.pond ? [plan.pond] : [])];
  const made: MapDef = {
    ...rest,
    ice,
    ...(shortcut ? { otherRoads: [{ id: WINTER_ICE_ROAD, approach: plan.shortcut.approach, joinIndex: plan.shortcut.joinIndex }] } : {}),
  };
  if (shortcut) entry.open = made;
  else entry.closed = made;
  return made;
}

/** True when the cell's 32 px square overlaps the map's ice (touching edges do not count). */
export function onIce(cell: { col: number; row: number }, map: Pick<MapDef, 'ice'>): boolean {
  const x = cell.col * CELL_PX, y = cell.row * CELL_PX;
  return (map.ice ?? []).some(r => x < r.x + r.width && r.x < x + CELL_PX && y < r.y + r.height && r.y < y + CELL_PX);
}
