import type Phaser from 'phaser';
import { CELL, type GameState, type Rect } from '../../sim';
import type { Layout } from '../layout';
import { Button } from './button';
import { focus, lights, readyIn } from '../../sim/beacons';

/** The smallest tap target, in CSS px (the game's floor for every control). */
export const BEACON_TARGET_CSS = 44;

export class BeaconControls {
  private readonly buttons: Button[];
  private readonly rings: Phaser.GameObjects.Graphics;
  /** Game units per CSS px as the canvas is shown now. */
  private readonly perCss: () => number;
  /** What the rings show, to redraw them only when it changes. */
  private drawn = '';

  constructor(scene: Phaser.Scene, private readonly layout: Layout, light: (index: number) => void) {
    const shownWidth = () => scene.game.canvas.getBoundingClientRect().width;
    this.perCss = () => Math.max(scene.scale.displayScale.x, scene.scale.displayScale.y, shownWidth() > 0 ? scene.scale.width / shownWidth() : 0);
    this.rings = scene.add.graphics().setDepth(3);
    this.buttons = lights.map((_, index) =>
      new Button(scene, { x: 0, y: 0, width: 1, height: 1 }, '', () => light(index), { bare: true, sound: null }));
    for (const button of this.buttons) button.setShown(false);
  }

  /** Lay each button over its light (the 3D look's projection may move it) and show those that can be lit now. */
  update(state: GameState, covered: boolean): void {
    const rings: [number, number, number, number][] = [];

    const side = Math.ceil(BEACON_TARGET_CSS * this.perCss());
    for (const [index, button] of this.buttons.entries()) {

      const shown = !covered && state.phase === 'wave' && index !== focus(state) && !readyIn(state);
      button.setShown(shown);
      if (!shown) continue;
      const c = this.layout.cellCenter(lights[index]);
      const cell = this.layout.cellRect(lights[index]);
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
      this.rings.lineStyle(width, 0xffdb68, 1);
      this.rings.strokeCircle(x, y, radius);
    }
  }

  /** Shown targets by name (`beacon:<index>`), for the tap guard and the test hooks. */
  rects(): Record<string, Rect> {
    return Object.fromEntries(this.buttons.flatMap((button, index) => button.isShown ? [[`beacon:${index}`, button.rect]] : []));
  }
}
