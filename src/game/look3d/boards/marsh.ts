// The marsh (levels 86 to 95) in the 3D look, in grey (docs/SCOPE-v5.md, "The
// Marsh Causeway", step 1): Meadow's kit, ground, cameras and the town around
// the board. The board's own cells (water, low banks, islands) and the tide
// over the banks are drawn by marshTide.ts as plain flat squares.
import type { BoardKind } from '../tables';
import { MEADOW } from './meadow';

export const MARSH_BOARD: BoardKind = {
  ...MEADOW,
  // Island and bank cells beside the road, in range of it, on every layout (sim/marsh.ts).
  cells: [{ col: 11, row: 6 }, { col: 14, row: 6 }, { col: 17, row: 6 }, { col: 10, row: 5 }, { col: 18, row: 5 }, { col: 14, row: 9 }],
};
