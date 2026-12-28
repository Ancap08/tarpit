// The wood's standing trees in the Classic drawing (docs/SCOPE-v5.md, step
// W1, in grey): one plain round crown per tree cell, with a shadow, so a tree
// reads as one cell and a felled tree is simply gone. Redrawn only when a tree
// is felled. No art: the colours are the palette's tree greens.

import type Phaser from 'phaser';
import { CELL, cellCenter, standingTrees, type Cell, type GameState } from '../../sim';
import { COLORS } from '../palette';

/** Crown radius in px: inside the 32 px cell, so neighbouring crowns just touch. */
export const TREE_CROWN = 13;

export function drawTrees(g: Phaser.GameObjects.Graphics, trees: readonly Cell[]): void {
  g.clear();
  g.fillStyle(COLORS.treeShadow, 0.22);
  for (const cell of trees) {
    const c = cellCenter(cell);
    g.fillEllipse(c.x + 3, c.y + 4, TREE_CROWN * 2, TREE_CROWN * 1.7);
  }
  for (const cell of trees) {
    const c = cellCenter(cell);
    g.fillStyle(COLORS.treeDark, 1);
    g.fillCircle(c.x, c.y, TREE_CROWN);
    g.fillStyle(COLORS.treeMid, 1);
    g.fillCircle(c.x - 1.5, c.y - 1.5, TREE_CROWN - 3);
    g.fillStyle(COLORS.treeLight, 1);
    g.fillCircle(c.x - 4, c.y - 4, CELL / 8);
  }
}

/**
 * Redraw the standing trees of `state` on `g` when a tree has been felled
 * since the last drawing (`drawn` felled trees; -1 before the first). A game's
 * felled list only grows, so its length says when to redraw. Returns the new
 * count to pass next time.
 */
export function redrawTrees(g: Phaser.GameObjects.Graphics, state: Pick<GameState, 'map' | 'felled'>, drawn: number): number {
  const felled = state.felled?.length ?? 0;
  if (felled !== drawn) drawTrees(g, standingTrees(state));
  return felled;
}
