import type Phaser from 'phaser';
import { CELL, type GameState, type Rect } from '../../sim';
import { cellCenter } from '../../sim/grid';
import type { Layout3d } from '../look3d/camera';
import type { Layout } from '../layout';
import { Button } from './button';
import { available, worksCells } from '../../sim/works';

/** The smallest tap target, in CSS px (the game's floor for every control). */
export const WORKS_TARGET_CSS = 44;

export class WorksControls {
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
    this.buttons = worksCells.map((_, index) =>
      new Button(scene, { x: 0, y: 0, width: 1, height: 1 }, '', () => light(index), { bare: true, sound: null }));
    for (const button of this.buttons) button.setShown(false);
  }

  /** Lay each button over its mechanism (the 3D look's projection may move it) and show those that can be lit now. */
  update(state: GameState, covered: boolean): void {
    const rings: [number, number, number, number][] = [];

    const side = Math.ceil(WORKS_TARGET_CSS * this.perCss());
    const camera = (this.layout as Partial<Layout3d>).camera;
    const kind = state.map.works?.kind;
    const height = kind === 'palace' ? 56 : kind === 'kite' ? 98 : kind === 'foundry' ? 60 : 40;
    for (const [index, button] of this.buttons.entries()) {

      const shown = !covered && state.phase === 'wave' && available(state, index);
      button.setShown(shown);
      if (!shown) continue;
      const c = this.layout.cellCenter(worksCells[index]);
      const cell = this.layout.cellRect(worksCells[index]);
      const size = Math.max(side, Math.ceil(cell.width), Math.ceil(cell.height));
      // The mast can sit well above its socket on a rotated phone. Include
      // both the visible control and the gold ring, even after a relayout.
      const top = camera?.project(cellCenter(worksCells[index]), height) ?? c;
      const width = Math.ceil(size + Math.abs(top.x - c.x));
      const h = Math.ceil(size + Math.abs(top.y - c.y));
      const x = Math.max(0, Math.min(this.layout.width - width, Math.min(c.x, top.x) - size / 2));
      const y = Math.max(0, Math.min(this.layout.height - h, Math.min(c.y, top.y) - size / 2));
      const r = button.rect;
      if (r.width !== width || r.height !== h) button.setSize(width, h);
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

  /** Shown targets by name (`works:<index>`), for the tap guard and the test hooks. */
  rects(): Record<string, Rect> {
    return Object.fromEntries(this.buttons.flatMap((button, index) => button.isShown ? [[`works:${index}`, button.rect]] : []));
  }
}
