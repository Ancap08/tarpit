// Milestone 64 (interface feel): "can't build here". A rose square with a
// cross on the cell that refused the tower; it shakes sideways and fades
// (DENY in feel.ts), so a refused tap is not taken for a tap that did
// nothing. Drawing only: it reads no game state and changes none. It ages
// on the game's pausable clock. Test mode never creates this class.
// Reduced motion: the mark and its fade, no shake.

import Phaser from 'phaser';
import type { Cell } from '../../sim';
import type { Layout } from '../layout';
import { DENY, denyAlpha, shakeX } from './feel';

const ROSE = 0xff8d8f;
const SHADE = 0x3a0d12;

export class DenyMark {
  private readonly ink: Phaser.GameObjects.Graphics;
  private readonly live: { col: number; row: number; x: number; y: number; at: number }[] = [];
  private listening = false;

  constructor(private readonly scene: Phaser.Scene, private readonly layout: Layout, private readonly now: () => number, private readonly motion: boolean) {
    this.ink = scene.add.graphics().setName('deny-mark');
  }

  /** How many marks are on screen (a test hook). */
  get count(): number {
    return this.live.length;
  }

  /** `cell` refused a tower. A second refusal on the same cell starts its mark again. */
  show(cell: Cell): void {
    const p = this.layout.cellCenter(cell);
    const old = this.live.findIndex(mark => mark.col === cell.col && mark.row === cell.row);
    if (old >= 0) this.live.splice(old, 1);
    this.live.push({ col: cell.col, row: cell.row, x: p.x, y: p.y, at: this.now() });
    this.draw();
    if (this.listening) return;
    this.listening = true;
    const events = this.scene.events;
    const stop = () => {
      this.listening = false;
      events.off(Phaser.Scenes.Events.POST_UPDATE, step);
      events.off(Phaser.Scenes.Events.SHUTDOWN, stop);
    };
    const step = () => {
      this.draw();
      if (!this.live.length) stop();
    };
    events.on(Phaser.Scenes.Events.POST_UPDATE, step);
    events.once(Phaser.Scenes.Events.SHUTDOWN, stop);
  }

  private draw(): void {
    const g = this.ink.clear();
    const now = this.now();
    const half = DENY.markPx / 2, arm = DENY.markPx / 4;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const { x: cx, y, at } = this.live[i];
      const alpha = denyAlpha(now - at);
      if (alpha === null) {
        this.live.splice(i, 1);
        continue;
      }
      const x = cx + (this.motion ? shakeX(now - at, DENY.cellPx) : 0);
      g.fillStyle(SHADE, 0.45 * alpha).fillRect(x - half, y - half, DENY.markPx, DENY.markPx);
      // A dark line under the rose one keeps the mark readable on bright grass.
      for (const [width, color, a] of [[DENY.linePx + 2, SHADE, 0.6 * alpha], [DENY.linePx, ROSE, alpha]] as const) {
        g.lineStyle(width, color, a).strokeRect(x - half, y - half, DENY.markPx, DENY.markPx);
        g.lineBetween(x - arm, y - arm, x + arm, y + arm).lineBetween(x + arm, y - arm, x - arm, y + arm);
      }
    }
  }
}
