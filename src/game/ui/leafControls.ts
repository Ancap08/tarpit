// Harvest Fires (docs/SCOPE-v5.md, step 1, in grey): the tap that lights a
// leaf pile. As the pillow windows' controls do (siegeControls.ts), each laid
// pile has a bare button centred on its cell, at least 44 CSS px square, with
// a plain ring drawn round it while it can be lit: in a wave, unlit, with
// nothing else in hand (no tower picked, no Special being aimed, no panel or
// pause). No button is added to the bar, and there is no new sound.
import type Phaser from 'phaser';
import { CELL, type GameState, type Rect } from '../../sim';
import type { Layout } from '../layout';
import { Button } from './button';
import { LEAF_COLORS } from '../draw/leafPiles';

/** The smallest tap target, in CSS px (the game's floor for every control). */
export const LEAF_TARGET_CSS = 44;

export class LeafControls {
  private readonly buttons: Button[];
  private readonly rings: Phaser.GameObjects.Graphics;
  /** Game units per CSS px as the canvas is shown now. */
  private readonly perCss: () => number;
  /** What the rings show, to redraw them only when it changes. */
  private drawn = '';

  constructor(scene: Phaser.Scene, private readonly layout: Layout, state: GameState, light: (index: number) => void) {
    const shownWidth = () => scene.game.canvas.getBoundingClientRect().width;
    this.perCss = () => Math.max(scene.scale.displayScale.x, scene.scale.displayScale.y, shownWidth() > 0 ? scene.scale.width / shownWidth() : 0);
    this.rings = scene.add.graphics().setDepth(3);
    this.buttons = (state.leafPiles ?? []).map((_, index) =>
      new Button(scene, { x: 0, y: 0, width: 1, height: 1 }, '', () => light(index), { bare: true, sound: null }));
    for (const button of this.buttons) button.setShown(false);
  }

  /** Lay each button over its pile (the 3D look's projection may move it) and show those that can be lit now. */
  update(state: GameState, covered: boolean): void {
    const rings: [number, number, number, number][] = [];
    const piles = state.leafPiles ?? [];
    const side = Math.ceil(LEAF_TARGET_CSS * this.perCss());
    for (const [index, button] of this.buttons.entries()) {
      const pile = piles[index];
      const shown = !covered && state.phase === 'wave' && !!pile && !pile.used;
      button.setShown(shown);
      if (!shown) continue;
      const c = this.layout.cellCenter(pile.cell);
      const cell = this.layout.cellRect(pile.cell);
      const size = Math.max(side, Math.ceil(cell.width), Math.ceil(cell.height));
      const x = Math.max(0, Math.min(this.layout.width - size, c.x - size / 2));
      const y = Math.max(0, Math.min(this.layout.height - size, c.y - size / 2));
      const r = button.rect;
      if (r.width !== size || r.height !== size) button.setSize(size, size);
      if (r.x !== x || r.y !== y) button.moveTo(x, y);
      rings.push([c.x, c.y, Math.max(cell.width, CELL) * 0.62, Math.max(2, 3 * this.perCss())]);
    }
    const key = rings.map(r => r.map(v => v.toFixed(1)).join(',')).join(';');
    if (key === this.drawn) return;
    this.drawn = key;
    this.rings.clear();
    for (const [x, y, radius, width] of rings) {
      this.rings.lineStyle(width, LEAF_COLORS.fire, 1);
      this.rings.strokeCircle(x, y, radius);
    }
  }

  /** Shown targets by name (`leaf:<index>`), for the tap guard and the test hooks. */
  rects(): Record<string, Rect> {
    return Object.fromEntries(this.buttons.flatMap((button, index) => button.isShown ? [[`leaf:${index}`, button.rect]] : []));
  }
}
