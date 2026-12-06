// Milestone 64 (interface feel): a panel of the new interface slides and
// fades in and out (PANEL in feel.ts). In: it rises and fades in. Out: it
// drops and fades. Its controls work from the first frame in and take no
// input from the first frame out (Button.retire); nothing waits for either.
// Reduced motion: a short fade, no travel. Test mode and the old interface:
// the owner shows and hides the panel at once, as before.
//
// The owner keeps its own logic (what is open, its rects) and tells this
// class only that the panel came or went. This class ages the motion once a
// frame in real time (so the pause panel moves while the game is held), fades and shifts the panel's Buttons, and calls `place` with the
// offset (px below rest) and alpha for everything else the panel draws.
// `hide` is called when the panel has gone: the owner hides its objects.

import Phaser from 'phaser';
import type { Button } from './button';
import { panelIn, panelOut, type PanelPose, type PressFeel } from './feel';

const REST: PanelPose = { offset: 0, alpha: 1 };

export class PanelMotion {
  private phase: 'rest' | 'in' | 'out' = 'rest';
  private at = 0;
  /** Where the panel was when it began to leave, so a panel closed in mid-rise does not jump. */
  private from: PanelPose = REST;
  private listening = false;
  private now: PanelPose = REST;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly feel: PressFeel,
    private readonly buttons: () => readonly Button[],
    private readonly place: (offset: number, alpha: number) => void,
    private readonly hide: () => void,
    /** The owner lays its controls out itself each frame from `pose` (the tower panel); this class then only fades them. */
    private readonly ownOffsets = false,
  ) {}

  /** The panel's pose now. */
  get pose(): PanelPose {
    return this.now;
  }

  get leaving(): boolean {
    return this.phase === 'out';
  }

  /** The owner laid the panel out again in mid-motion (a new object, a control shown): put the pose back on everything. */
  reapply(): void {
    if (this.phase !== 'rest') this.apply(this.now);
  }

  /** The panel was shown (its objects are visible and laid out). */
  enter(): void {
    if (this.phase === 'out') this.finish();
    if (this.feel === 'none') return;
    this.phase = 'in';
    this.at = performance.now();
    this.apply(panelIn(0, this.feel === 'full'));
    this.listen();
  }

  /** The panel was closed: it leaves on its own and then `hide` runs. With no motion, `hide` runs now. */
  leave(): void {
    if (this.phase === 'out') return;
    if (this.feel === 'none') {
      this.hide();
      return;
    }
    this.from = this.now;
    this.phase = 'out';
    this.at = performance.now();
    for (const button of this.buttons()) button.retire();
    this.listen();
  }

  /** Hide at once, whatever was in progress. */
  cut(): void {
    this.finish();
  }

  private finish(): void {
    this.phase = 'rest';
    this.hide();
    this.apply(REST);
  }

  private apply(pose: PanelPose): void {
    this.now = pose;
    for (const button of this.buttons()) {
      if (!this.ownOffsets || this.phase !== 'in') button.setVisualOffset(pose.offset);
      button.setAlpha(pose.alpha);
    }
    this.place(pose.offset, pose.alpha);
  }

  private listen(): void {
    if (this.listening) return;
    this.listening = true;
    const events = this.scene.events;
    const stop = () => {
      this.listening = false;
      events.off(Phaser.Scenes.Events.PRE_UPDATE, step);
      events.off(Phaser.Scenes.Events.SHUTDOWN, stop);
    };
    const step = () => {
      const age = performance.now() - this.at;
      const motion = this.feel === 'full';
      if (this.phase === 'in') {
        const pose = panelIn(age, motion);
        this.apply(pose);
        if (pose.alpha >= 1 && pose.offset === 0) this.phase = 'rest';
      } else if (this.phase === 'out') {
        const out = panelOut(age, motion);
        if (out) this.apply({ offset: this.from.offset + out.offset, alpha: this.from.alpha * out.alpha });
        else this.finish();
      }
      if (this.phase === 'rest') stop();
    };
    events.on(Phaser.Scenes.Events.PRE_UPDATE, step);
    events.once(Phaser.Scenes.Events.SHUTDOWN, stop);
  }
}
