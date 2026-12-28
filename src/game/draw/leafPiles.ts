// Harvest Fires' leaf piles in the Classic drawing (docs/SCOPE-v5.md, step 1,
// in grey): a plain round heap on each laid pile's cell, ash grey once burnt,
// and while a pile burns its road stretches drawn as a flat orange band along
// the road. No art and no sound. Redrawn each frame a pile is new, lit or out.

import type Phaser from 'phaser';
import { cellCenter, positionAlongPath, type GameState, type LeafPile, type MapDef, type Point, type RoadStretch } from '../../sim';

/** Plain colours: the heap, its rim, a burnt heap, and the burning road. */
export const LEAF_COLORS = { heap: 0xc8742c, rim: 0x6e3a12, ash: 0x8a8580, fire: 0xff7a1a } as const;
/** The heap's radius in px, inside its 32 px cell; the burning band's width, the road strip's 40 px less a margin. */
export const LEAF_HEAP = 12;
export const LEAF_BAND = 30;

/** Points along the road over one stretch, every 8 px and at both ends. */
export function stretchPoints(map: MapDef, stretch: RoadStretch): Point[] {
  const points: Point[] = [];
  for (let d = stretch.from; d < stretch.to; d += 8) points.push(positionAlongPath(map, d));
  points.push(positionAlongPath(map, stretch.to));
  return points;
}

/** A short key of what the drawing shows, to redraw only when it changes. */
export function leafKey(piles: readonly LeafPile[]): string {
  return piles.map(p => (p.burnTicksLeft > 0 ? 'b' : p.used ? 'u' : 'o')).join('');
}

export function drawLeafPiles(g: Phaser.GameObjects.Graphics, state: Pick<GameState, 'map' | 'leafPiles'>): void {
  g.clear();
  for (const pile of state.leafPiles ?? []) {
    if (pile.burnTicksLeft > 0) {
      g.lineStyle(LEAF_BAND, LEAF_COLORS.fire, 0.55);
      for (const stretch of pile.stretches) g.strokePoints(stretchPoints(state.map, stretch), false);
    }
  }
  for (const pile of state.leafPiles ?? []) {
    const c = cellCenter(pile.cell);
    g.fillStyle(pile.used ? LEAF_COLORS.ash : LEAF_COLORS.heap, 1);
    g.fillCircle(c.x, c.y, LEAF_HEAP);
    g.lineStyle(2, pile.burnTicksLeft > 0 ? LEAF_COLORS.fire : LEAF_COLORS.rim, 1);
    g.strokeCircle(c.x, c.y, LEAF_HEAP);
  }
}
