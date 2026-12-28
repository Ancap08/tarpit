// Hard Winter's ice in the Classic drawing (docs/SCOPE-v5.md "Hard Winter",
// step 1, in grey): each ice box (MapDef.ice) as a pale flat sheet with a
// darker rim and a few cracks, so it reads as frozen water and not as grass;
// and the shortcut across the ice, when a level opens it, as a blue-grey road
// with a dashed centre line and a mark at its entrance. Drawn once: ice never
// changes in a game. No art.

import type Phaser from 'phaser';
import type { MapDef, Point, Rect } from '../../sim';
import { PATH_WIDTH } from './map';

/** Plain colours for the grey step. */
export const ICE_COLORS = {
  sheet: 0xd6e8f0,
  rim: 0x8fb0c2,
  crack: 0xa9c6d4,
  road: 0x7f95a6,
  roadEdge: 0x5d7080,
  dash: 0xeef6fa,
} as const;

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

function sheet(g: Phaser.GameObjects.Graphics, box: Rect): void {
  g.fillStyle(ICE_COLORS.rim, 1).fillRect(box.x, box.y, box.width, box.height);
  g.fillStyle(ICE_COLORS.sheet, 1).fillRect(box.x + 3, box.y + 3, box.width - 6, box.height - 6);
  // Cracks: a short zigzag in every 96 px block, the same on every visit.
  g.lineStyle(1.5, ICE_COLORS.crack, 1);
  for (let y = box.y + 20; y < box.y + box.height - 12; y += 96) {
    for (let x = box.x + 16; x < box.x + box.width - 24; x += 96) {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 14, y + 10);
      g.lineTo(x + 10, y + 26);
      g.lineTo(x + 26, y + 36);
      g.strokePath();
    }
  }
}

/** The shortcut's centre line: its approach and the waypoint it joins. */
export function shortcutLines(map: Pick<MapDef, 'otherRoads' | 'path'>): Point[][] {
  return (map.otherRoads ?? []).map(road => [...road.approach, map.path[road.joinIndex]]);
}

/** Draw the map's ice and, on an ice map, its open shortcut. Nothing on a map without ice. */
export function drawIce(g: Phaser.GameObjects.Graphics, map: MapDef): void {
  g.clear();
  if (!map.ice?.length) return;
  for (const box of map.ice) sheet(g, box);
  for (const line of shortcutLines(map)) {
    strip(g, line, PATH_WIDTH + 4, ICE_COLORS.roadEdge);
    strip(g, line, PATH_WIDTH - 2, ICE_COLORS.road);
    // A dashed centre line marks it as a road across the ice.
    g.fillStyle(ICE_COLORS.dash, 1);
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], length = Math.hypot(b.x - a.x, b.y - a.y);
      for (let d = 8; d < length - 8; d += 24) {
        const t = d / length;
        g.fillCircle(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, 3);
      }
    }
    // The entrance: a dark half disc on the board's edge.
    const start = line[0];
    g.fillStyle(ICE_COLORS.roadEdge, 1).fillCircle(start.x, start.y, 26);
    g.fillStyle(0x2c3a44, 1).fillCircle(start.x, start.y, 19);
  }
}
