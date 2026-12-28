import keepSite from './keepSite.json' with { type: 'json' };
import { BRIDGETOWN, bridgetownMap } from './bridgetown';
import { CITADEL } from './citadel';
import { CITADEL_FIVE, CITADEL_FIVE_TIER } from './citadelFive';
import { CITADEL_FOUR, CITADEL_FOUR_TIER } from './citadelFour';
import { CITADEL_THREE, CITADEL_THREE_TIER } from './citadelThree';
import type { TierBoard } from './citadelTier';
import { CITADEL_TWO, CITADEL_TWO_TIER } from './citadelTwo';
import type { Cell } from './grid';
import type { MapDef, MudStretch, Point, Rect, TrailPoint } from './types';
import type { KeepRoads } from './levelTypes';
import { winterMap } from './winter';
import { DEFAULT_MARSH_LAYOUT, MARSH_MAPS, type TideDef } from './marsh';

/** Every map is 960 x 480 px (a 30 x 15 grid of 32 px cells). */
export const MAP_WIDTH = 960;
export const MAP_HEIGHT = 480;

/**
 * Where a map's exit cottage sits relative to its exit point (the path's
 * last waypoint): Meadow's box, chimney and roof eaves included (walls
 * x 912..940, roof x 908..944, chimney top y 131, base y 168, 4 px above the
 * path strip's edge), with Meadow's exit at (960, 192). draw/map.ts draws a
 * cottage inside every landmark box.
 */
export function cottageFor(exit: Point): Rect {
  return { x: exit.x - 52, y: exit.y - 61, width: 36, height: 37 };
}

/** The maps players can pick (milestone 27). */
export type MapId = 'meadow' | 'switchback' | 'riverbend';
/** The boards played as an open field: the Free play maps, the campaign's Mountain Pass and the wood. */
export type FieldMapId = MapId | 'pass' | 'wood' | 'marsh' | 'bridgetown';
/** The citadel's upper tiers (citadelTier.ts): level 32's board (tier two), 33's and 34's (step T2), 35's (step T3). */
export type TierMapId = 'citadel2' | 'citadel3' | 'citadel4' | 'citadel5';
export const TIER_BOARDS: Readonly<Record<TierMapId, TierBoard>> = {
  citadel2: CITADEL_TWO_TIER, citadel3: CITADEL_THREE_TIER, citadel4: CITADEL_FOUR_TIER, citadel5: CITADEL_FIVE_TIER,
};
/** True for an upper tier's board (shaped ground, free placement). */
export function isTierBoard(id: string | undefined): id is TierMapId {
  return id === 'citadel2' || id === 'citadel3' || id === 'citadel4' || id === 'citadel5';
}
/** The citadel's tiers built so far: level 31's board (tier one) and the upper tiers'. */
export type CitadelMapId = 'citadel' | TierMapId;
export const CITADEL_BOARDS: readonly CitadelMapId[] = ['citadel', 'citadel2', 'citadel3', 'citadel4', 'citadel5'];
/** True for a board on the citadel (any tier). */
export function isCitadelBoard(id: string | undefined): id is CitadelMapId {
  return (CITADEL_BOARDS as readonly (string | undefined)[]).includes(id);
}
/** Boards the game draws itself (the Classic drawing): the open fields and the citadel's tiers. */
export type DrawnMapId = FieldMapId | CitadelMapId;
/** Boards a campaign level can name: the Free play maps, the Mountain Pass, the Old Keep and the citadel. */
export type LevelMapId = DrawnMapId | 'keep';
/** The boards with a gate: a level on one is a siege level (levelTypes.ts `isSiegeLevel`). */
export const SIEGE_BOARDS: readonly LevelMapId[] = ['keep', ...CITADEL_BOARDS];

const { otherRoads, ...keepGround } = keepSite;
const keepMap: MapDef = { id: 'keep', width: MAP_WIDTH, height: MAP_HEIGHT, ...keepSite };
const eastKeep: MapDef = { id: 'keep', width: MAP_WIDTH, height: MAP_HEIGHT, ...keepGround };
const [west] = otherRoads;
const westKeep: MapDef = { ...eastKeep, mainRoad: west.id, path: [...west.approach, ...keepMap.path.slice(west.joinIndex)] };

/** Map ids in title-screen order. */
export const MAP_IDS: readonly MapId[] = ['meadow', 'switchback', 'riverbend'];

/** The map a game is created on when none is given. */
export const DEFAULT_MAP: MapId = 'meadow';

/** Riverbend's river: x 416..544, y 160..480 (milestone 27). */
export const RIVER: Rect = { x: 416, y: 160, width: 128, height: 320 };

function defineMap(id: MapId, path: readonly Point[], water?: readonly Rect[]): MapDef {
  const exit = path[path.length - 1];
  return {
    id,
    width: MAP_WIDTH,
    height: MAP_HEIGHT,
    path,
    // The spawn cave sits on the path's cells already; only the cottage is a landmark.
    landmarks: [cottageFor(exit)],
    ...(water ? { water } : {}),
  };
}

/** Every map, by id, from docs/DESIGN.md "Maps". */
export const MAPS: Readonly<Record<MapId, MapDef>> = {
  meadow: defineMap('meadow', [
    { x: 0, y: 240 },
    { x: 160, y: 240 },
    { x: 160, y: 96 },
    { x: 420, y: 96 },
    { x: 420, y: 384 },
    { x: 680, y: 384 },
    { x: 680, y: 192 },
    { x: 960, y: 192 },
  ]),
  // Four lanes 96 px apart, joined by two U-turns and a step down: one row
  // of cells between two lanes reaches both. Length 1728 px.
  switchback: defineMap('switchback', [
    { x: 0, y: 96 },
    { x: 560, y: 96 },
    { x: 560, y: 192 },
    { x: 320, y: 192 },
    { x: 320, y: 288 },
    { x: 560, y: 288 },
    { x: 560, y: 384 },
    { x: 960, y: 384 },
  ]),
  // An arch (up, across, down) with a river down the middle under it:
  // columns 13 to 16, rows 5 to 14 (40 cells), off the bottom edge, its top
  // end drawn as a pool with rounded corners. Length 1536 px.
  riverbend: defineMap(
    'riverbend',
    [
      { x: 0, y: 384 },
      { x: 300, y: 384 },
      { x: 300, y: 96 },
      { x: 660, y: 96 },
      { x: 660, y: 384 },
      { x: 960, y: 384 },
    ],
    [RIVER],
  ),
};

// The Mountain Pass (milestone 67): a campaign board, not in MAP_IDS and so
// not in Free play. The road coils three times up the western slope (lanes
// 64 px apart, no cell between them), climbs to the crest, runs east along
// it above the tarn, drops through the gorge and leaves to the east.
// Length 2016 px. The crags are fenced off: a cell under one takes no tower.
const PASS_CELL = 32;
const cells = (col: number, row: number, cols: number, rows: number): Rect =>
  ({ x: col * PASS_CELL, y: row * PASS_CELL, width: cols * PASS_CELL, height: rows * PASS_CELL });

/** The tarn: x 416..640, y 192..480 (columns 13 to 19, rows 6 to 14). */
export const PASS_TARN: Rect = { x: 416, y: 192, width: 224, height: 288 };

/** The crags, each a block of whole cells. Together they leave the shelf, the crest and the gorge's west bank. */
export const PASS_CRAGS: readonly Rect[] = [
  cells(0, 0, 9, 6), // the north-west heights above the shelf
  cells(9, 0, 17, 1), // the skyline behind the crest
  cells(26, 0, 4, 8), // the north-east wall
  cells(24, 4, 2, 4), // the gorge's east wall
  cells(0, 8, 1, 4), // the outside of the coil's western bend
  cells(0, 14, 11, 1), // the drop below the first lane
  cells(11, 9, 2, 6), // the scree between the coil and the tarn
  cells(24, 13, 6, 2), // the south-east corner
];

/** High ground: the ridge along the north side of the crest road. */
export const PASS_HIGH_GROUND: readonly Cell[] = Array.from({ length: 11 }, (_, i) => ({ col: 11 + i, row: 1 }));

const passPath: readonly Point[] = [
  { x: 0, y: 416 },
  { x: 320, y: 416 },
  { x: 320, y: 352 },
  { x: 64, y: 352 },
  { x: 64, y: 288 },
  { x: 320, y: 288 },
  { x: 320, y: 96 },
  { x: 736, y: 96 },
  { x: 736, y: 320 },
  { x: 960, y: 320 },
];

function inRect(col: number, row: number, r: Rect): boolean {
  const x = col * PASS_CELL;
  const y = row * PASS_CELL;
  return x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height;
}

const passSites: Cell[] = [];
for (let row = 0; row < MAP_HEIGHT / PASS_CELL; row++) {
  for (let col = 0; col < MAP_WIDTH / PASS_CELL; col++) {
    if (!PASS_CRAGS.some(crag => inRect(col, row, crag))) passSites.push({ col, row });
  }
}

/** The Mountain Pass. Every cell off the crags is a build site; the road, the tarn and the cottage still block theirs. */
export const PASS: MapDef = {
  id: 'pass',
  width: MAP_WIDTH,
  height: MAP_HEIGHT,
  path: passPath,
  buildSites: passSites,
  highSites: PASS_HIGH_GROUND,
  landmarks: [cottageFor(passPath[passPath.length - 1])],
  water: [PASS_TARN],
};

export const PASS_GOAT_ROAD = 'goat';

/**
 * The Pass with its goat track open: a second road in from the west edge,
 * through the crags, that joins the main road where the crest begins and so
 * skips the coil. It runs over crag cells only, so the build mask is the Pass's.
 */
export const PASS_GOAT_TRACK: MapDef = {
  ...PASS,
  otherRoads: [{
    id: PASS_GOAT_ROAD,
    approach: [{ x: 0, y: 160 }, { x: 160, y: 160 }, { x: 160, y: 96 }],
    joinIndex: 6,
  }],
};

// The wood (levels from 66, docs/SCOPE-v5.md): one winding road through
// trees, west to east, with four clearings beside its bends. Every cell off
// the road and the cottage that is not in a clearing holds a tree
// (MapDef.trees). Length 1664 px.
const woodPath: readonly Point[] = [
  { x: 0, y: 96 },
  { x: 288, y: 96 },
  { x: 288, y: 384 },
  { x: 544, y: 384 },
  { x: 544, y: 160 },
  { x: 768, y: 160 },
  { x: 768, y: 352 },
  { x: 960, y: 352 },
];

/** The wood's four clearings, each a block of whole cells: open ground from the start. */
export const WOOD_CLEARINGS: readonly Rect[] = [
  cells(3, 5, 4, 2), // west, under the first lane and beside the drop
  cells(12, 7, 2, 2), // in the first loop, between the drop, the low lane and the climb
  cells(19, 8, 3, 3), // in the second loop, under the high lane
  cells(25, 6, 3, 3), // north of the last lane, before the cottage
];

const woodTrees: Cell[] = [];
for (let row = 0; row < MAP_HEIGHT / PASS_CELL; row++) {
  for (let col = 0; col < MAP_WIDTH / PASS_CELL; col++) {
    if (!WOOD_CLEARINGS.some(clearing => inRect(col, row, clearing))) woodTrees.push({ col, row });
  }
}

/** The wood with its charcoal road closed (level 66). */
export const WOOD: MapDef = {
  id: 'wood',
  width: MAP_WIDTH,
  height: MAP_HEIGHT,
  path: woodPath,
  landmarks: [cottageFor(woodPath[woodPath.length - 1])],
  trees: woodTrees,
};

export const WOOD_CHARCOAL_ROAD = 'charcoal';

/**
 * The wood with the charcoal burners' road open, for later levels: a track in
 * from the north edge, through trees only, that joins the main road on its
 * high lane. No level opens it yet. A tree cell under the track is road while
 * it is open (grid.ts checks the road first).
 */
export const WOOD_CHARCOAL: MapDef = {
  ...WOOD,
  otherRoads: [{ id: WOOD_CHARCOAL_ROAD, approach: [{ x: 672, y: 0 }, { x: 672, y: 160 }], joinIndex: 5 }],
};

const mudBoards = new WeakMap<readonly MudStretch[], MapDef>();

/**
 * The board a level is played on: its own board when it names one (a wooded
 * variant, woodLevels.ts). A Pass level that sends a group by a named road
 * opens the goat track. A level with mud plays on its board with that mud
 * (mud.ts), the board found as below.
 */
export function levelMap(level: { map: LevelMapId; board?: MapDef; keepRoads?: KeepRoads; winter?: boolean; tide?: TideDef; mud?: readonly MudStretch[]; bridgeHouses?: boolean; waves: readonly { groups: readonly { road?: string }[] }[] }): MapDef {
  if (level.mud?.length) {
    let board = mudBoards.get(level.mud);
    if (!board) mudBoards.set(level.mud, board = { ...levelMap({ ...level, mud: undefined }), mud: level.mud });
    return board;
  }
  if (level.board) return level.board;
  // Hard Winter (winter.ts): the board's winter map; a group sent by a named road opens the shortcut across the ice.
  if (level.winter) return winterMap(resolveMap(level.map), level.waves.some(wave => wave.groups.some(group => group.road !== undefined)));
  // The Marsh Causeway (marsh.ts): the marsh in the level's layout.
  if (level.map === 'marsh') return MARSH_MAPS[level.tide?.layout ?? DEFAULT_MARSH_LAYOUT];
  if (level.map === 'pass' && level.waves.some(wave => wave.groups.some(group => group.road !== undefined))) return PASS_GOAT_TRACK;
  if (level.map === 'wood' && level.waves.some(wave => wave.groups.some(group => group.road !== undefined))) return WOOD_CHARCOAL;
  if (level.map === 'bridgetown') return bridgetownMap(level);
  return resolveMap(level.map, level.keepRoads);
}

/** True for a registered map id (title selection, test hooks). */
export function isMapId(value: unknown): value is MapId {
  return typeof value === 'string' && (MAP_IDS as readonly string[]).includes(value);
}

/** The map with this id, or the map itself when given one (a test may pass its own MapDef). */
export function resolveMap(map: LevelMapId | MapDef | undefined, keepRoads?: KeepRoads): MapDef {
  if (map === undefined) return MAPS[DEFAULT_MAP];
  if (map === 'keep') return keepRoads === 'east' ? eastKeep : keepRoads === 'west' ? westKeep : keepMap;
  if (map === 'pass') return PASS;
  if (map === 'wood') return WOOD;
  if (map === 'marsh') return MARSH_MAPS[DEFAULT_MARSH_LAYOUT];
  if (map === 'bridgetown') return BRIDGETOWN;
  if (map === 'citadel') return CITADEL;
  if (map === 'citadel2') return CITADEL_TWO;
  if (map === 'citadel3') return CITADEL_THREE;
  if (map === 'citadel4') return CITADEL_FOUR;
  if (map === 'citadel5') return CITADEL_FIVE;
  return typeof map === 'string' ? MAPS[map] : map;
}

function segmentLength(a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  // The Euclidean length of one nonzero coordinate is its magnitude.
  if (dx === 0) return Math.abs(dy);
  if (dy === 0) return Math.abs(dx);
  return Math.hypot(dx, dy);
}

/** Total length of the path polyline, in pixels. */
export function pathLength(map: MapDef): number {
  let total = 0;
  for (let i = 1; i < map.path.length; i++) {
    total += segmentLength(map.path[i - 1], map.path[i]);
  }
  return total;
}

/**
 * Point at `distance` pixels along the path, by linear interpolation.
 * Distances below 0 clamp to the spawn; past the end clamp to the exit.
 */
export function positionAlongPath(map: MapDef, distance: number): Point {
  const path = map.path;
  if (distance <= 0) return { x: path[0].x, y: path[0].y };
  let remaining = distance;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const len = segmentLength(a, b);
    if (remaining <= len) {
      const t = len === 0 ? 0 : remaining / len;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    remaining -= len;
  }
  const end = path[path.length - 1];
  return { x: end.x, y: end.y };
}

/** Point and tangent at a known trail distance, using the incoming tangent at corners. */
export function trailPointAt(map: MapDef, distance: number): TrailPoint {
  let start = 0;
  for (let i = 1; i < map.path.length; i++) {
    const a = map.path[i - 1];
    const b = map.path[i];
    const length = segmentLength(a, b);
    if (length === 0) continue;
    if (distance <= start + length) {
      const t = (distance - start) / length;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, distance, angle: Math.atan2(b.y - a.y, b.x - a.x) };
    }
    start += length;
  }
  return { ...map.path[map.path.length - 1], distance, angle: 0 };
}

/** Nearest point along a polyline, preferring the first segment on a tie. */
export function projectOntoTrail(map: MapDef, point: Point): TrailPoint {
  let best: TrailPoint = { ...map.path[0], distance: 0, angle: 0 };
  let bestGap = Infinity;
  let distance = 0;
  for (let i = 1; i < map.path.length; i++) {
    const a = map.path[i - 1];
    const b = map.path[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = segmentLength(a, b);
    if (length === 0) continue;
    const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy)));
    const x = a.x + t * dx;
    const y = a.y + t * dy;
    const gap = (point.x - x) ** 2 + (point.y - y) ** 2;
    if (gap < bestGap) {
      best = { x, y, distance: distance + t * length, angle: Math.atan2(dy, dx) };
      bestGap = gap;
    }
    distance += length;
  }
  return best;
}
