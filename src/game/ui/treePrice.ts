// The wood (docs/SCOPE-v5.md, step W1): the price a player is shown before
// the tap that builds. Beside a standing tree it is the total, tower and tree;
// an open cell shows no extra price and its touch Build button stays plain.
import { buildPrice, standingTree, type Cell, type GameState, type TowerType } from '../../sim';
import { PANEL_TEXT, WOOD_TEXT } from '../names';

/** The price beside `cell` with `type` picked: the total on a standing tree, or null (no tag) elsewhere. */
export function treePriceTag(state: GameState, cell: Cell, type: TowerType): string | null {
  return standingTree(state, cell) ? WOOD_TEXT.price(buildPrice(state, cell, type)) : null;
}

/** The touch Build button's label for `cell`: it carries the total on a standing tree. */
export function treeBuildLabel(state: GameState, cell: Cell, type: TowerType): string {
  return standingTree(state, cell) ? WOOD_TEXT.build(buildPrice(state, cell, type)) : PANEL_TEXT.build;
}
