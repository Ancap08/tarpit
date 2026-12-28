// The price shown before the tap on level 66 (docs/SCOPE-v5.md, step W1):
// the total beside a standing tree, nothing extra on open ground.
import { describe, expect, it } from 'vitest';
import { buildTower, createGame, sellTower, WOOD_LEVELS } from '../../sim';
import { PANEL_TEXT } from '../names';
import { treeBuildLabel, treePriceTag } from './treePrice';

const TREE = { col: 10, row: 4 };
const CLEARING = { col: 12, row: 7 };

describe('the price shown on the wood', () => {
  it('is the total beside a tree and nothing extra on an open cell', () => {
    const state = createGame({ level: WOOD_LEVELS[0] });
    expect(treePriceTag(state, TREE, 'musketeer')).toBe('60 gold with the tree');
    expect(treePriceTag(state, TREE, 'longbow')).toBe('50 gold with the tree');
    expect(treeBuildLabel(state, TREE, 'musketeer')).toBe('Build · 60');
    expect(treePriceTag(state, CLEARING, 'musketeer')).toBeNull();
    expect(treeBuildLabel(state, CLEARING, 'musketeer')).toBe(PANEL_TEXT.build);
  });

  it('drops the tree from the price once the tree is felled', () => {
    const state = createGame({ level: WOOD_LEVELS[0] });
    expect(buildTower(state, TREE, 'musketeer')).toMatchObject({ ok: true, gold: 190 });
    sellTower(state, TREE);
    expect(treePriceTag(state, TREE, 'musketeer')).toBeNull();
    expect(treeBuildLabel(state, TREE, 'musketeer')).toBe(PANEL_TEXT.build);
  });
});
