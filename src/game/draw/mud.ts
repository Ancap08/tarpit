// Mud Season's mud in the flat looks (docs/SCOPE-v5.md, "Mud Season", step 1,
// in grey): a plain dark-brown band down the middle of the road over each mud
// stretch, with rounded ends and corners and two darker ruts, so the slow
// ground reads at a glance. Drawn once: mud never changes during a game. No
// art. The colours stay here, not in palette.ts, while the chapter is built
// beside the others (they join the palette when the chapter joins the road).
import type Phaser from 'phaser';
import { mudLines, type MapDef, type Point } from '../../sim';

/** The band's width in px: inside the 40 px road strip, so the road's edges still show. */
export const MUD_BAND = 30;
export const MUD_COLORS = { band: 0x6a4a2c, rut: 0x3f2a1a } as const;

function stroke(g: Phaser.GameObjects.Graphics, line: readonly Point[], width: number, color: number, alpha: number): void {
  g.lineStyle(width, color, alpha);
  g.strokePoints(line as Point[], false, false);
  g.fillStyle(color, alpha);
  for (const p of line) g.fillCircle(p.x, p.y, width / 2);
}

export function drawMud(g: Phaser.GameObjects.Graphics, map: MapDef): void {
  g.clear();
  for (const line of mudLines(map)) {
    stroke(g, line, MUD_BAND, MUD_COLORS.band, 0.92);
    // Two ruts, 7 px either side of the centreline.
    for (const side of [-7, 7]) {
      const rut = line.map((p, i) => {
        const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
        const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        return { x: p.x - (b.y - a.y) / len * side, y: p.y + (b.x - a.x) / len * side };
      });
      g.lineStyle(3, MUD_COLORS.rut, 0.8);
      g.strokePoints(rut, false, false);
    }
  }
}
