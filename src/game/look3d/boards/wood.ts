// The wood (levels from 66) in the 3D look, in grey (docs/SCOPE-v5.md, step
// W1): Meadow's kit, ground and cameras, its trees and the town around the
// board as on Meadow. The trees on the board's own cells are the rule's
// (MapDef.trees), drawn by grove.ts as plain cones that go when felled.
import type { BoardKind } from '../tables';
import { MEADOW } from './meadow';

export const WOOD_BOARD: BoardKind = {
  ...MEADOW,
  // Clearing cells beside the road, in range of it (map.ts WOOD_CLEARINGS).
  cells: [{ col: 4, row: 5 }, { col: 6, row: 6 }, { col: 12, row: 7 }, { col: 13, row: 8 }, { col: 20, row: 9 }, { col: 26, row: 7 }],
};
