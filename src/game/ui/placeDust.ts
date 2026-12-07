// Milestone 64 (interface feel): the dust under a tower as it is set down,
// in the new interface on the flat boards (Classic and Painted). A ring
// runs out along the ground and a few puffs roll away and thin; the timing
// and sizes are feel.ts dustFrame(). Drawing only: it reads no game state
// and changes none. It ages on the game's pausable clock, so a pause holds
// it. Test mode never creates this class. Reduced motion: one ring that
// fades where it is.

import Phaser from 'phaser';
import type { Cell } from '../../sim';
import type { Layout } from '../layout';
import { dustFrame } from './feel';

const DUST_COLOR = 0xe6d8b6;
const DUST_SHADE = 0x8d7c5c;
/** The tower's foot is a little below its cell's centre on the screen. */
const FOOT_Y = 9;
/** At most this many puffs at once; a new one past it replaces the oldest. */
const MAX_LIVE = 6;

export class PlaceDust {
  private readonly ink: Phaser.GameObjects.Graphics;
  private readonly live: { x: number; y: number; at: number; reduced: boolean }[] = [];
  private readonly reduce = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : undefined;
  private listening = false;

  constructor(private readonly scene: Phaser.Scene, private readonly layout: Layout, private readonly now: () => number) {
    this.ink = scene.add.graphics().setName('place-dust');
  }

  /** How many puffs are still on screen (a test hook). */
  get count(): number {
    return this.live.length;
  }

  /** A tower landed on `cell`. */
  puff(cell: Cell): void {
    const p = this.layout.cellCenter(cell);
    if (this.live.length >= MAX_LIVE) this.live.shift();
    this.live.push({ x: p.x, y: p.y + FOOT_Y, at: this.now(), reduced: this.reduce?.matches ?? false });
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
    for (let i = this.live.length - 1; i >= 0; i--) {
      const { x, y, at, reduced } = this.live[i];
      const frame = dustFrame(now - at, reduced);
      if (!frame) {
        this.live.splice(i, 1);
        continue;
      }
      if (frame.ring) {
        const { rx, ry, alpha } = frame.ring;
        g.lineStyle(3, DUST_SHADE, alpha * 0.5).strokeEllipse(x, y + 1, rx * 2, ry * 2, 24);
        g.lineStyle(2, DUST_COLOR, alpha).strokeEllipse(x, y, rx * 2, ry * 2, 24);
      }
      for (const puff of frame.puffs) {
        g.fillStyle(DUST_SHADE, puff.alpha * 0.35).fillCircle(x + puff.x, y + puff.y + 1.5, puff.radius);
        g.fillStyle(DUST_COLOR, puff.alpha).fillCircle(x + puff.x, y + puff.y, puff.radius * 0.9);
      }
    }
  }
}
