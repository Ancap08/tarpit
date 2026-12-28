// The wood in Classic (docs/SCOPE-v5.md, step W1): a felled tree is no longer
// drawn, and a fresh game (Play again) draws every tree again.
import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { buildTower, cellCenter, createGame, standingTrees, WOOD_LEVELS, type Cell } from '../../sim';
import { redrawTrees, TREE_CROWN } from './trees';

/** A stand-in for Phaser's Graphics that records the crowns drawn since the last clear(). */
function recorder() {
  const crowns: { x: number; y: number }[] = [];
  let clears = 0;
  const g = {
    clear() { crowns.length = 0; clears++; return g; },
    fillStyle() { return g; },
    fillEllipse() { return g; },
    fillCircle(x: number, y: number, r: number) { if (r === TREE_CROWN) crowns.push({ x, y }); return g; },
  };
  return { g: g as unknown as Phaser.GameObjects.Graphics, crowns, clears: () => clears };
}

const level = WOOD_LEVELS[0];
const TREE: Cell = { col: 10, row: 4 };
const at = (cell: Cell) => ({ x: cellCenter(cell).x, y: cellCenter(cell).y });

describe('Classic trees', () => {
  it('draws one crown per standing tree, and no crown on a felled cell', () => {
    const state = createGame({ level });
    const total = standingTrees(state).length;
    expect(total).toBe(314);
    const r = recorder();
    let drawn = redrawTrees(r.g, state, -1);
    expect(drawn).toBe(0);
    expect(r.crowns).toHaveLength(total);
    expect(r.crowns).toContainEqual(at(TREE));
    // Nothing felled since: no redraw.
    expect(redrawTrees(r.g, state, drawn)).toBe(0);
    expect(r.clears()).toBe(1);

    expect(buildTower(state, TREE, 'musketeer')).toMatchObject({ ok: true, gold: 190 });
    drawn = redrawTrees(r.g, state, drawn);
    expect(drawn).toBe(1);
    expect(r.clears()).toBe(2);
    expect(r.crowns).toHaveLength(total - 1);
    expect(r.crowns).not.toContainEqual(at(TREE));
  });

  it('draws every tree again for a fresh game after a restart', () => {
    const played = createGame({ level });
    buildTower(played, TREE, 'musketeer');
    buildTower(played, { col: 11, row: 4 }, 'longbow');
    expect(played.felled).toHaveLength(2);
    const again = createGame({ level });
    expect(again.felled).toBeUndefined();
    const r = recorder();
    redrawTrees(r.g, again, -1);
    expect(r.crowns).toHaveLength(314);
    expect(r.crowns).toContainEqual(at(TREE));
  });
});
