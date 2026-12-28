// The marsh in the Classic drawing (docs/SCOPE-v5.md, "The Marsh Causeway",
// step 1, in grey): one plain square per cell off the road and the cottage:
// water, a pale low bank, or an island of high ground. On a high-tide wave
// the banks are drawn flooded, a paler water striped with the bank colour, so
// a tower standing there reads as standing in the tide. Redrawn only when the
// tide turns. No art: plain colours.

import type Phaser from 'phaser';
import { CELL, GRID_COLS, GRID_ROWS, isBuildableTerrain, isHighTide, isLowBank, terrainBlock, type Cell, type GameState, type MapDef } from '../../sim';

/** Plain marsh colours: open water, a dry low bank, a flooded low bank, an island. */
export const MARSH_COLORS = {
  water: 0x3d6e7a,
  bank: 0xc9cfa2,
  flooded: 0x6f9aa3,
  island: 0x7e8f5a,
  edge: 0x2f4e52,
} as const;

export type MarshCell = 'water' | 'bank' | 'island';

/** What is drawn on `cell`: water, a low bank or an island; undefined on the road and the cottage. */
export function marshCell(map: MapDef, cell: Cell): MarshCell | undefined {
  if (isLowBank(map, cell)) return 'bank';
  if (terrainBlock(cell, map) === 'water') return 'water';
  return isBuildableTerrain(cell, map) ? 'island' : undefined;
}

export function drawMarsh(g: Phaser.GameObjects.Graphics, map: MapDef, flooded: boolean): void {
  g.clear();
  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      const kind = marshCell(map, { col, row });
      if (!kind) continue;
      const x = col * CELL, y = row * CELL;
      const fill = kind === 'bank' ? (flooded ? MARSH_COLORS.flooded : MARSH_COLORS.bank) : MARSH_COLORS[kind];
      g.fillStyle(fill, 1);
      g.fillRect(x, y, CELL, CELL);
      if (kind === 'bank' && flooded) {
        // Two pale ripples across a flooded bank.
        g.fillStyle(MARSH_COLORS.bank, 0.45);
        g.fillRect(x + 5, y + 9, CELL - 10, 2);
        g.fillRect(x + 9, y + 21, CELL - 14, 2);
      }
    }
  }
  // A thin dark line round each island and bank cell where it meets water.
  g.lineStyle(1, MARSH_COLORS.edge, 0.6);
  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      const kind = marshCell(map, { col, row });
      if (!kind || kind === 'water') continue;
      const x = col * CELL, y = row * CELL;
      const wet = (c: number, r: number) => marshCell(map, { col: c, row: r }) === 'water';
      if (wet(col, row - 1)) g.lineBetween(x, y, x + CELL, y);
      if (wet(col, row + 1)) g.lineBetween(x, y + CELL, x + CELL, y + CELL);
      if (wet(col - 1, row)) g.lineBetween(x, y, x, y + CELL);
      if (wet(col + 1, row)) g.lineBetween(x + CELL, y, x + CELL, y + CELL);
    }
  }
}

/**
 * Redraw the marsh on `g` when the tide has turned since the last drawing
 * (`drawn`: the tide last drawn, undefined before the first). Returns the tide
 * to pass next time.
 */
export function redrawMarsh(g: Phaser.GameObjects.Graphics, state: Pick<GameState, 'map' | 'level' | 'phase' | 'wave'>, drawn: boolean | undefined): boolean {
  const flooded = isHighTide(state);
  if (flooded !== drawn) drawMarsh(g, state.map, flooded);
  return flooded;
}
