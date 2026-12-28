// Mud (docs/SCOPE-v5.md, "Mud Season, levels 96 to 105"): marked stretches of
// road (MapDef.mud) where a walker moves at a fixed share of its speed.
//
// The rule, in full:
// - A walker is on mud when its distance along its road at the start of a
//   tick lies in a stretch [from, to). It then moves MUD_PACE of what it
//   would move off the mud that tick.
// - Mud stacks with tar by multiplying: a walker's step is its speed times
//   the level's march factor, times (1 - its tar slow), times MUD_PACE on mud.
//   A walker under a 0.5 tar slow on mud moves 0.5 x 0.6 = 0.3 of its speed.
//   Mud is ground, not a slow: it is not capped by a boss's slow cap, does
//   not count as tarred for burns, and does not end or refresh a tar slow.
// - Flyers ignore mud. A walker driven back by a feather (a run) or held by a
//   flinch is not affected: mud only slows a walker's own forward step.
// - Nothing else changes: building, ranges, shots and specials ignore mud.
// A map without mud takes exactly the code path it took before mud existed.
import { ENEMY_STATS } from './enemies';
import { GRID_COLS, GRID_ROWS, cellCenter, nearestPathPoint, terrainBlock, type Cell } from './grid';
import { positionAlongPath } from './map';
import { distanceOnRoad, roadPath } from './roads';
import type { Enemy, MapDef, Point } from './types';

/** The share of its speed a walker keeps on mud. */
export const MUD_PACE = 0.6;

/** True when `distance` along `road` (undefined: the main road) is inside one of the map's mud stretches. */
export function onMud(map: MapDef, road: string | undefined, distance: number): boolean {
  for (const stretch of map.mud ?? []) {
    const at = stretch.road === road ? distance : distanceOnRoad(map, stretch.road, { road, distance });
    if (at !== undefined && at >= stretch.from && at < stretch.to) return true;
  }
  return false;
}

/**
 * The pace of each enemy this tick on `map`: MUD_PACE for a walker on mud,
 * 1 otherwise. Undefined for a map without mud, so the movement code takes
 * its old path unchanged.
 */
export function mudPace(map: MapDef): ((enemy: Pick<Enemy, 'type' | 'road' | 'distance'>) => number) | undefined {
  if (!map.mud?.length) return undefined;
  return enemy => !ENEMY_STATS[enemy.type].flying && onMud(map, enemy.road, enemy.distance) ? MUD_PACE : 1;
}

/**
 * How much longer a walker stays at a point of the road than off the mud:
 * 1 / MUD_PACE on mud, 1 elsewhere. The bots weigh the road by it.
 */
export function mudTimeWeight(map: MapDef, road: string | undefined, distance: number): number {
  return map.mud?.length && onMud(map, road, distance) ? 1 / MUD_PACE : 1;
}

/**
 * The road cells under mud, in cellKey order: cells of the road strip
 * (grid.ts 'path') whose nearest road point is on mud. For the drawings and
 * the board tests; the rule itself works on trail distance.
 */
export function mudCells(map: MapDef): Cell[] {
  if (!map.mud?.length) return [];
  const cells: Cell[] = [];
  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      const cell = { col, row };
      if (terrainBlock(cell, map) !== 'path') continue;
      const nearest = nearestPathPoint(cellCenter(cell), map);
      if (onMud(map, nearest.road, nearest.along)) cells.push(cell);
    }
  }
  return cells;
}

/** The total length of road under mud on `map`'s main road, in trail px (stretches do not overlap). */
export function mudLength(map: MapDef): number {
  return (map.mud ?? []).reduce((sum, stretch) => sum + stretch.to - stretch.from, 0);
}

/**
 * Each mud stretch as a polyline along its road's centreline: the point at
 * `from`, the road's corners inside the stretch, and the point at `to`. For
 * the drawings in both looks.
 */
export function mudLines(map: MapDef): Point[][] {
  return (map.mud ?? []).map(stretch => {
    const road = roadPath(map, stretch.road);
    const line = [positionAlongPath(road, stretch.from)];
    let along = 0;
    for (let i = 1; i < road.path.length - 1; i++) {
      const a = road.path[i - 1], b = road.path[i];
      along += Math.hypot(b.x - a.x, b.y - a.y);
      if (along > stretch.from && along < stretch.to) line.push({ x: b.x, y: b.y });
    }
    line.push(positionAlongPath(road, stretch.to));
    return line;
  });
}
