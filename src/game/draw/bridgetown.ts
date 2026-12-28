// The toll-bridge town (levels 106 to 115) in the Classic drawing, in grey
// (docs/SCOPE-v5.md, "The Toll-Bridge Town", step 1): plain colours from the
// palette, no new art. draw/map.ts draws the grass, the river and the main
// road; this draws the board's other roads (the South bridge's and, where it
// is open, the ford), a plank deck with rails where each bridge crosses the
// river, stepping stones for the ford, plain blocks for the houses and a cave
// mouth for each road's entrance.
import type Phaser from 'phaser';
import { BRIDGE_HOUSES, BRIDGE_RIVER, BRIDGE_FORD, roadIds, roadPath, type MapDef, type Point, type Rect } from '../../sim';
import { COLORS } from '../palette';

const ROAD = 40;
const DECK = 0x8a6a44;
const PLANK = 0x6e5233;
const RAIL = 0x4a3a28;
const HOUSE_SHADE = 0x5c5a52;

function strip(g: Phaser.GameObjects.Graphics, pts: readonly Point[], width: number, color: number): void {
  const half = width / 2;
  g.fillStyle(color, 1);
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    g.fillRect(Math.min(a.x, b.x) - (a.y === b.y ? 0 : half), Math.min(a.y, b.y) - (a.x === b.x ? 0 : half),
      Math.abs(b.x - a.x) + (a.y === b.y ? 0 : width), Math.abs(b.y - a.y) + (a.x === b.x ? 0 : width));
  }
  for (let i = 1; i < pts.length - 1; i++) g.fillCircle(pts[i].x, pts[i].y, half);
}

/** The horizontal stretches of a road that cross the river, as x from..to at a y. */
function crossings(path: readonly Point[], river: Rect): { y: number; from: number; to: number }[] {
  const out: { y: number; from: number; to: number }[] = [];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    if (a.y !== b.y || a.y < river.y || a.y > river.y + river.height) continue;
    const from = Math.max(Math.min(a.x, b.x), river.x), to = Math.min(Math.max(a.x, b.x), river.x + river.width);
    if (to > from) out.push({ y: a.y, from, to });
  }
  return out;
}

function cave(g: Phaser.GameObjects.Graphics, p: Point): void {
  g.fillStyle(COLORS.spawnRim, 1).fillCircle(p.x, p.y, 30);
  g.fillStyle(COLORS.spawn, 1).fillCircle(p.x, p.y, 23);
}

/** Draw the board's own pieces over the river and the main road (draw/map.ts drawMap). */
export function drawBridgetown(g: Phaser.GameObjects.Graphics, map: MapDef): void {
  const ids = roadIds(map);
  const others = ids.slice(1).map(id => ({ id, path: roadPath(map, id).path }));
  // The other roads, as wide as the main one, edge then strip.
  for (const { path } of others) strip(g, path, ROAD + 4, COLORS.pathEdge);
  for (const { path } of others) strip(g, path, ROAD, COLORS.path);
  for (const id of ids) {
    const path = roadPath(map, id).path;
    for (const { y, from, to } of crossings(path, BRIDGE_RIVER)) {
      if (id === BRIDGE_FORD) {
        // The ford: the water stays, with a line of flat stones across it.
        g.fillStyle(COLORS.water, 1).fillRect(from, y - ROAD / 2 - 2, to - from, ROAD + 4);
        for (let x = from + 8; x < to - 4; x += 16) {
          g.fillStyle(COLORS.stoneShade, 1).fillEllipse(x + 1, y + 2, 13, 10);
          g.fillStyle(COLORS.stone, 1).fillEllipse(x, y, 13, 10);
        }
        continue;
      }
      // A bridge: a plank deck a little wider than the road, planks across it, a rail on each side.
      const half = ROAD / 2 + 4;
      g.fillStyle(DECK, 1).fillRect(from - 4, y - half, to - from + 8, half * 2);
      g.fillStyle(PLANK, 1);
      for (let x = from; x < to + 4; x += 8) g.fillRect(x, y - half, 2, half * 2);
      g.fillStyle(RAIL, 1).fillRect(from - 6, y - half - 3, to - from + 12, 4).fillRect(from - 6, y + half - 1, to - from + 12, 4);
    }
  }
  // The houses beside the bridges, where the level has them: plain blocks with a darker ridge.
  for (const box of map.landmarks ?? []) {
    if (!BRIDGE_HOUSES.some(house => house.x === box.x && house.y === box.y)) continue;
    g.fillStyle(HOUSE_SHADE, 1).fillRect(box.x + 4, box.y + 6, box.width - 6, box.height - 8);
    g.fillStyle(COLORS.cottageWall, 1).fillRect(box.x + 2, box.y + 3, box.width - 6, box.height - 8);
    g.fillStyle(COLORS.cottageRoof, 1).fillRect(box.x + 2, box.y + 3, box.width - 6, (box.height - 8) / 2);
    g.lineStyle(2, RAIL, 1).lineBetween(box.x + 2, box.y + 3 + (box.height - 8) / 2, box.x + box.width - 4, box.y + 3 + (box.height - 8) / 2);
  }
  // A cave mouth at each other road's entrance (draw/map.ts marks the main road's).
  for (const { path } of others) cave(g, path[0]);
}
