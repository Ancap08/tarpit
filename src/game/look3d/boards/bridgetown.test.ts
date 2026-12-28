// The toll-bridge town in the 3D look (step 1, in grey): what boards.test.ts
// holds every board to, for the four ways the board is laid out. The road
// drawn is every road its enemies walk, nothing buildable is drawn as road,
// and the kit's bridge stands on each bridge road where it crosses the river.
import { describe, expect, it } from 'vitest';
import {
  BRIDGE_FORD, BRIDGETOWN, BRIDGETOWN_FORD, BRIDGETOWN_HOUSES, BRIDGETOWN_HOUSES_FORD, CELL, distanceToPath, GRID_COLS, GRID_ROWS,
  isBuildableTerrain, MAP_HEIGHT, MAP_WIDTH, roadPath, type MapDef, type Point,
} from '../../../sim';
import { roadReach, trailLine } from '../ground';
import { hasBoard } from '../index';
import { BOARDS } from '../tables';
import { BRIDGETOWN_BOARD } from './bridgetown';

const VARIANTS: readonly (readonly [string, MapDef])[] = [
  ['two bridges', BRIDGETOWN], ['with the ford', BRIDGETOWN_FORD], ['with houses', BRIDGETOWN_HOUSES], ['with houses and the ford', BRIDGETOWN_HOUSES_FORD],
];

function lineDistance(p: Point, line: readonly Point[]): number {
  let nearest = Infinity;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (length * length)));
    nearest = Math.min(nearest, Math.hypot(p.x - (a.x + (b.x - a.x) * t), p.y - (a.y + (b.y - a.y) * t)));
  }
  return nearest;
}

describe('the bridgetown board in 3D', () => {
  it('is drawn by the look', () => {
    expect(BOARDS.bridgetown).toBe(BRIDGETOWN_BOARD);
    expect(hasBoard('bridgetown')).toBe(true);
    expect(BRIDGETOWN_BOARD.kit).toBe('riverbendKit');
    for (const cell of BRIDGETOWN_BOARD.cells) expect(isBuildableTerrain(cell, BRIDGETOWN), `${cell.col},${cell.row}`).toBe(true);
  });

  it.each(VARIANTS)('%s: the road drawn is every road its enemies walk', (_name, map) => {
    expect(trailLine(map).slice(1, -1)).toEqual(map.path);
    const painted = BRIDGETOWN_BOARD.paintedRoads!(map);
    expect(painted).toHaveLength(map.otherRoads!.length);
    for (const road of map.otherRoads!) {
      const own = [...road.approach, map.path[road.joinIndex]];
      expect(roadPath(map, road.id).path.slice(0, own.length)).toEqual(own);
      const missed: string[] = [];
      for (let i = 1; i < own.length; i++) {
        const a = own[i - 1], b = own[i], length = Math.hypot(b.x - a.x, b.y - a.y);
        for (let d = 0; d <= length; d += 4) {
          const p = { x: a.x + ((b.x - a.x) * d) / length, y: a.y + ((b.y - a.y) * d) / length };
          if (!painted.some((line) => lineDistance(p, line) < 0.5)) missed.push(`${road.id} at ${Math.round(p.x)},${Math.round(p.y)}`);
        }
      }
      expect(missed).toEqual([]);
      const entry = painted.find((line) => lineDistance(own[0], line) < 0.5)!;
      expect(entry[0].x < 0 || entry[0].x > MAP_WIDTH || entry[0].y < 0 || entry[0].y > MAP_HEIGHT).toBe(true);
    }
  });

  it.each(VARIANTS)('%s: nothing buildable is drawn as road', (_name, map) => {
    const reach = roadReach(BRIDGETOWN_BOARD.ground);
    for (let row = 0; row < GRID_ROWS; row++) for (let col = 0; col < GRID_COLS; col++) {
      if (!isBuildableTerrain({ col, row }, map)) continue;
      let nearest = Infinity;
      for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) nearest = Math.min(nearest, distanceToPath({ x: (col + i / 8) * CELL, y: (row + j / 8) * CELL }, map));
      expect(nearest, `cell ${col},${row}`).toBeGreaterThanOrEqual(reach);
    }
  });

  it.each(VARIANTS)('%s: a bridge on each bridge road over the river, none on the ford', (_name, map) => {
    const laid = BRIDGETOWN_BOARD.scenery(map, 'landscape').find((piece) => piece.piece === 'Bridge')!;
    expect(laid.carriesRoad).toBe(true);
    expect(laid.spots.map((spot) => [spot.x, spot.y])).toEqual([[496, 96], [496, 384]]);
    expect(map.otherRoads!.some((road) => road.id === BRIDGE_FORD)).toBe(map === BRIDGETOWN_FORD || map === BRIDGETOWN_HOUSES_FORD);
  });
});
