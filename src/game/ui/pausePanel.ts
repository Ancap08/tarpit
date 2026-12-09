import Phaser from 'phaser';
import { contains, type Rect } from '../input';
import type { Layout } from '../layout';
import { CAMPAIGN_END, END_TEXT, PAUSE_TEXT } from '../names';
import { COLORS, FONT } from '../palette';
import { Button, CANCEL_UI_PRESS } from './button';
import { menuKeys } from './menuKeys';
import { ink, panel, rule } from './theme';
import { PRINT, line, newInterface, pressFeel, sheet, textMetrics, woodFor } from './newTheme';
import { timberPlate, WOOD } from './timber';
import { PanelMotion } from './panelMotion';

interface Actions {
  muteBounds(): Rect;
  setMuteDepth(depth: number): void;
  onResume(): void;
  onRestart(): void;
  onMenu(): void;
}

export class PausePanel {
  private readonly shade: Phaser.GameObjects.Graphics;
  private readonly blocker: Phaser.GameObjects.Zone;
  private readonly paper: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly buttons: Button[];
  private readonly liftMute?: (shown: boolean) => void;
  private navigate?: (event: KeyboardEvent) => void;
  private confirming = false;
  /** Milestone 64: the panel slides and fades in and out in real time (new interface, not test mode). */
  private readonly motion: PanelMotion;
  private open = false;

  constructor(private readonly scene: Phaser.Scene, layout: Layout, campaign: boolean, actions: Actions) {
    const depth = 20; // Above reward cards, held boons and the boss banner.
    const printed = newInterface();
    if (printed) this.liftMute = shown => actions.setMuteDepth(shown ? depth + 1 : 0);
    let mute = actions.muteBounds();
    this.shade = scene.add.graphics().setDepth(depth).setName('pause-veil');
    // The blocker exempts mute and the pause controls, including after a refit.
    this.blocker = scene.add.zone(0, 0, 1, 1).setOrigin(0).setDepth(depth)
      .setInteractive(new Phaser.Geom.Rectangle(), (_area: unknown, x: number, y: number) =>
        !contains(mute, x, y) && !this.buttons.some(button => contains(button.rect, x, y)));
    const fitShade = () => {
      mute = actions.muteBounds();
      const { width, height } = scene.scale;
      this.blocker.setSize(width, height);
      const shade = this.shade.clear().fillStyle(COLORS.endVeil, 0.66);
      if (printed) shade.fillRect(0, 0, width, height);
      else {
        const right = mute.x + mute.width, bottom = mute.y + mute.height;
        shade.fillRect(0, 0, width, mute.y)
          .fillRect(0, bottom, width, height - bottom)
          .fillRect(0, mute.y, mute.x, mute.height)
          .fillRect(right, mute.y, width - right, mute.height);
      }
    };
    fitShade();
    scene.scale.on('resize', fitShade);
    scene.events.once('shutdown', () => scene.scale.off('resize', fitShade));

    const portrait = layout.turned;
    // Milestone 76 (?upright=timber): upright, the sheet is a timber plate with parchment buttons and a red painted Resume.
    const timber = printed && portrait && woodFor(scene);
    const cx = printed ? layout.width / 2 : layout.map.x + layout.map.width / 2;
    const cy = printed ? layout.height / 2 : layout.map.y + layout.map.height / 2;
    const titleSize = printed ? portrait ? 53 : 40 : 36;
    this.title = scene.add.text(cx, 0, PAUSE_TEXT.title, {
      fontFamily: FONT, fontSize: titleSize + 'px', fontStyle: printed ? 'normal' : 'bold', color: timber ? WOOD.cream : printed ? PRINT.ink : ink,
      ...(printed ? { metrics: textMetrics(titleSize) } : {}),
    }).setOrigin(0.5, 0).setDepth(depth + 1);
    const buttonW = printed ? portrait ? Math.min(layout.width - 102, 520) : 184 : portrait ? 260 : 166;
    const buttonH = printed ? portrait ? Math.max(88, Math.ceil(45 * scene.scale.displayScale.y)) : 56 : portrait ? 80 : 56;
    const gap = 12;
    const pad = printed ? portrait ? 24 : 20 : 22;
    const separation = printed ? 2 * gap : 22;
    const width = portrait ? printed ? buttonW + 2 * pad : 328 : 3 * buttonW + 2 * (gap + pad);
    const height = pad * 2 + this.title.height + separation + (portrait ? 3 * buttonH + 2 * gap : buttonH);
    const top = cy - height / 2, left = cx - width / 2;
    this.paper = scene.add.graphics().setDepth(depth);
    if (timber) {
      timberPlate(this.paper, { x: left, y: top, width, height }, 14);
      // A brass rule with a diamond under the title, as on the reward cards.
      const y = top + pad + this.title.height + gap, mid = left + width / 2;
      this.paper.lineStyle(2, WOOD.shadow, 0.6).lineBetween(left + pad, y + 1, left + width - pad, y + 1);
      this.paper.lineStyle(2, WOOD.brass).lineBetween(left + pad, y, left + width - pad, y);
      this.paper.fillStyle(WOOD.brass).fillPoints([{ x: mid, y: y - 6 }, { x: mid + 7, y }, { x: mid, y: y + 6 }, { x: mid - 7, y }], true);
      this.paper.lineStyle(1, WOOD.shadow, 0.7).strokePoints([{ x: mid, y: y - 6 }, { x: mid + 7, y }, { x: mid, y: y + 6 }, { x: mid - 7, y }], true);
    } else if (printed) {
      sheet(this.paper, { x: left, y: top, width, height });
      line(this.paper, left + pad, top + pad + this.title.height + gap, width - 2 * pad);
    } else {
      panel(this.paper, { x: left, y: top, width, height });
      rule(this.paper, cx, top + pad + this.title.height + 8, 110);
    }
    this.title.setY(top + pad);
    const buttonTop = top + pad + this.title.height + separation;
    const rect = (i: number): Rect => ({
      x: portrait ? cx - buttonW / 2 : left + pad + i * (buttonW + gap),
      y: buttonTop + (portrait ? i * (buttonH + gap) : 0),
      width: buttonW, height: buttonH,
    });
    const options = { skin: timber ? 'battle' as const : printed ? 'paper' as const : 'legacy' as const,
      fontSize: portrait ? printed ? '26px' : '22px' : '18px', sound: null };
    this.buttons = [
      new Button(scene, rect(0), PAUSE_TEXT.resume, actions.onResume,
        { ...options, ...(printed ? { primary: true, icon: 'play' } as const : {}) }),
      new Button(scene, rect(1), PAUSE_TEXT.restart, () => {
        if (this.confirming) actions.onRestart();
        else {
          this.confirming = true;
          this.buttons[1].set(PAUSE_TEXT.confirm, true);
        }
      }, printed && !portrait ? { ...options, paperGrow: gap - 4 } : options),
      new Button(scene, rect(2), campaign ? CAMPAIGN_END.map : END_TEXT.menu, actions.onMenu, options),
    ];
    for (const b of this.buttons) b.setDepth(depth + 1);
    const titleY = this.title.y;
    const hide = () => {
      for (const o of [this.shade, this.paper, this.title]) o.setVisible(false);
      for (const b of this.buttons) b.setShown(false);
    };
    // The veil only fades; the sheet, its title and its buttons also travel.
    this.motion = new PanelMotion(scene, printed ? pressFeel(scene) : 'none', () => this.buttons, (offset, alpha) => {
      this.shade.setAlpha(alpha);
      this.paper.setY(offset).setAlpha(alpha);
      this.title.setY(titleY + offset).setAlpha(alpha);
    }, hide);
    hide();
    this.setShown(false);
  }

  setShown(shown: boolean): void {
    if (shown) this.scene.input.emit(CANCEL_UI_PRESS);
    this.liftMute?.(shown);
    this.confirming = false;
    this.buttons[1].set(PAUSE_TEXT.restart, true);
    this.navigate = shown ? menuKeys(this.buttons, 0) : undefined;
    // The blocker and the buttons follow the pause at once; only the picture takes its time.
    this.blocker.setVisible(shown);
    this.blocker.input!.enabled = shown;
    if (shown === this.open) return;
    this.open = shown;
    if (!shown) {
      this.motion.leave();
      return;
    }
    if (this.motion.leaving) this.motion.cut();
    for (const o of [this.shade, this.paper, this.title]) o.setVisible(true);
    for (const b of this.buttons) b.setShown(true);
    this.motion.enter();
  }

  handleKey(event: KeyboardEvent): void {
    this.navigate?.(event);
  }

  /** How far the board behind is dimmed now (0 when closed). */
  get veilAlpha(): number {
    return this.shade.visible ? 0.66 * this.shade.alpha : 0;
  }

  rects(): Record<string, Rect> {
    if (!this.navigate) return {};
    return { 'pause:resume': this.buttons[0].rect, 'pause:restart': this.buttons[1].rect, 'pause:menu': this.buttons[2].rect };
  }
}
