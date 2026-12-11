// Shared button: a filled box with a label, hover and pressed tints, and a
// greyed disabled state that ignores clicks, and a "picked" state (brighter
// fill, pale-yellow edge) for the build bar's active tower. Used by the HUD,
// the build bar and the tower panel.
//
// A click is a pointerdown and pointerup on the same button. Pass `right` for
// a two-part label (`text` on the left, `right` on the right, as in
// "Musketeer      50"); otherwise `text` is centred.
//
// Milestone 64 (interface feel), the new interface only: a control answers
// the press itself. It is fully down, and clicks, in the frame the pointer
// lands; it stays down at least PRESS.holdMs so a quick tap is seen, then
// eases back (feel.ts). The action still runs on release, at once, and is
// never delayed by the animation. Reduced motion: the pressed colours and
// the hold, no movement. Test mode: exactly as before.
// A greyed control that is pressed does not go down: it knocks (the
// refusal sound), its edge turns rose and it shakes sideways (DENY in
// feel.ts). Reduced motion: the rose edge, no shake. Test mode: nothing.

import Phaser from 'phaser';
import { sound } from '../audio/engine';
import type { SoundName } from '../audio/recipes';
import type { Rect } from '../input';
import { COLORS, FONT, HUD_FONT, TEXT } from '../palette';
import { DeviceTextFit, textInset, textSlot } from './deviceText';
import { DENY, PRESS, denyShown, pressDepth, pressLiftsAt, pressShown, shakeX, type PressFeel } from './feel';
import { CLEAN, PRINT, battleFont, battleWeight, controlPaint, glyph, motionClock, pressFeel, rounded, skinFor, textMetrics, woodFor, type ControlPaint, type Icon, type Skin } from './newTheme';
import { fitPaperText, paperLabelRoom, paperPadding } from './paperText';
import { drawMaterial, materialInk, WOOD, type CardStrip, type Material } from './timber';

/** Milestone 64: a pressed control in the new interface is lighter than a hovered or picked one, so the press reads on a picked card too. */
const PRESSED_FILL = 0x3a6260;
/** Milestone 64: the edge of a greyed paper control that was pressed (PRINT.red). */
const DENIED_PAPER = 0x953c34;

/** Emitted on the scene input plugin when a pause cancels any unfinished click. */
export const CANCEL_UI_PRESS = 'cancel-ui-press';

export interface ButtonOptions {
  fontSize?: string;
  /** Horizontal inset for paired labels. */
  labelInset?: number;
  /** Right-aligned second label; makes the main label left-aligned. */
  right?: string;
  /** Called with true when the pointer enters and false when it leaves (or the button hides). */
  onHover?: (over: boolean) => void;
  /** Called when a press starts on the button (milestone 30: the speed button's hold), enabled or not. */
  onPress?: () => void;
  /** Milestone 64: called when a press lands on the control while it is greyed (new interface, not test mode). */
  onDenied?: () => void;
  /** Milestone 32b: the label's centre, in px from the button's top (default: the middle). */
  labelY?: number;
  /** Milestone 33: the sound a click plays: 'tap' when left out, none for null (a button whose action has its own sound). */
  sound?: SoundName | null;
  /** A separately illustrated control supplies its own background. */
  bare?: boolean;
  /** Milestone 63, the floating layout: the control is drawn in a world material (timber.ts), not the dark glass. */
  material?: Material;
  /** Milestone 76: the part of the control's box its material is drawn in (from the box's top left), when not the whole box; the whole box is still tapped. */
  plate?: Rect;
  /** Milestone 76: a card's price strip, in px from its top (timber.ts CardStrip). */
  strip?: CardStrip;
  skin?: Skin;
  primary?: boolean;
  icon?: Icon;
  iconY?: number;
  /** If the pair does not fit, keep a fitting price beside this action icon. */
  priceFallback?: Icon;
  upgradeRow?: boolean;
  /** Milestone 76: the upgrade row's coin, where the default gold would not show (on parchment). */
  coinColor?: number;
  /** The owning row fits these labels together with their peers. */
  grouped?: boolean;
  semibold?: boolean;
  wrap?: boolean;
  /** Horizontal room the paper layout can spare on each side of the preferred slot. */
  paperGrow?: number;
  /** Preserve a paper label's existing multiline layout within this width. */
  paperWrapWidth?: number;
}

export class Button {
  private readonly box: Phaser.GameObjects.Rectangle;
  private readonly trim: Phaser.GameObjects.Graphics;
  private readonly chrome?: ControlPaint;
  private readonly label: Phaser.GameObjects.Text;
  private readonly rightLabel: Phaser.GameObjects.Text | null;
  private readonly onHover?: (over: boolean) => void;
  private labelY?: number;
  private readonly labelInset: number;
  private readonly bare: boolean;
  private readonly material?: Material;
  private readonly plate?: Rect;
  private readonly strip?: CardStrip;
  private readonly skin: Skin;
  private readonly primary: boolean;
  private readonly upgradeRow: boolean;
  private readonly coinColor: number;
  private readonly wrap: boolean;
  private readonly textFit?: DeviceTextFit;
  private readonly priceFallback?: Icon;
  private labelsFit = true;
  private priceFits = false;
  private preferredSize: number;
  private readonly paperGrow: number;
  private paperWidth: number;
  private paperFitDirty = true;
  private paperPressRoom = 0;
  private coinLabelWidth = 0;
  private icon?: Icon;
  private readonly iconY?: number;
  private offsetY = 0;
  private readonly clock?: () => number;
  private readonly feel: PressFeel;
  /** Milestone 64: when the current press landed and when it was let go (real ms; null while held). */
  private pressAt = -Infinity;
  private liftAt: number | null = null;
  private depth = 0;
  private compress = 0;
  private settling = false;
  /** This press already clicked on the way down. */
  private clicked = false;
  /** Milestone 64: when a press last landed on the greyed control (real ms), its sideways shake now, and whether its rose edge shows. */
  private denyAt = -Infinity;
  private shake = 0;
  private denied = false;
  /** Milestone 64: a panel fades its controls (PanelMotion) and the Special button's bolt pops. */
  private fade = 1;
  private iconScale = 1;
  private readonly scene: Phaser.Scene;
  private rollAt = -Infinity;
  private r: Rect;
  private enabled = true;
  private locked = false;
  private hover = false;
  private pressed = false;
  private shown = true;
  private picked = false;

  private readonly click: () => void;

  constructor(scene: Phaser.Scene, rect: Rect, text: string, onClick: () => void, options: ButtonOptions = {}) {
    this.scene = scene;
    this.skin = options.skin ?? skinFor(scene);
    this.feel = this.skin === 'legacy' ? 'none' : pressFeel(scene);
    this.click = () => {
      const cue = options.sound === undefined ? 'tap' : options.sound;
      // The new interface clicks as the control goes down; only its own sound is left for the release.
      const heard = this.skin !== 'legacy' && this.clicked && cue === 'tap';
      this.clicked = false;
      if (cue !== null && !heard) sound.play(cue);
      onClick();
    };
    this.r = { ...rect };
    this.paperWidth = rect.width;
    this.paperGrow = options.paperGrow ?? 0;
    this.onHover = options.onHover;
    this.labelY = options.labelY;
    // In a scene drawn in the world's materials every plated control is: parchment, or red paint for a main action.
    this.material = options.material ?? (this.skin === 'battle' && !options.bare && woodFor(scene) ? options.primary ? 'paint' : 'paper' : undefined);
    this.bare = !this.material && (options.bare ?? false);
    this.plate = options.plate;
    this.strip = options.strip;
    this.labelInset = options.labelInset ?? 10;
    this.primary = options.primary ?? false;
    this.upgradeRow = options.upgradeRow ?? false;
    this.coinColor = options.coinColor ?? 0xffda92;
    this.wrap = options.wrap ?? false;
    this.icon = options.icon;
    this.iconY = options.iconY;
    this.priceFallback = options.priceFallback;
    if (this.skin !== 'legacy') this.clock = motionClock(scene);
    const size = options.fontSize ?? '18px';
    this.preferredSize = parseFloat(size);
    if (this.skin === 'battle' && !options.grouped) {
      this.textFit = new DeviceTextFit();
      const resize = () => { if (this.shown) this.refresh(); };
      scene.scale.on('resize', resize);
      scene.events.once('shutdown', () => scene.scale.off('resize', resize));
    }
    // The banner and the price strips are lettered in the game's own serif.
    const lettered = this.material === 'banner' || this.material === 'card';
    const style = {
      fontFamily: this.skin === 'paper' || lettered ? FONT : this.skin === 'battle' ? battleFont() : HUD_FONT,
      fontSize: size, fontStyle: this.skin === 'battle' && !lettered ? battleWeight(options.semibold ?? false, 'bold') : 'bold', color: TEXT.button,
      ...(this.skin === 'legacy' ? {} : { metrics: textMetrics(parseFloat(size)) }),
      ...(this.skin === 'paper' && options.paperWrapWidth ? { wordWrap: { width: options.paperWrapWidth } } : {}),
    };
    this.box = scene.add.rectangle(0, 0, rect.width, rect.height, COLORS.button).setOrigin(0, 0);
    this.trim = scene.add.graphics();
    if (this.skin !== 'legacy' && !this.bare) this.chrome = controlPaint(scene, this.trim);
    if (options.right === undefined) {
      this.label = scene.add.text(0, 0, text, style).setOrigin(0.5).setAlign('center');
      this.rightLabel = null;
    } else {
      this.label = scene.add.text(0, 0, text, style).setOrigin(0, 0.5);
      this.rightLabel = scene.add.text(0, 0, options.right, this.skin === 'battle' ? { ...style, fontStyle: battleWeight(true) } : style).setOrigin(1, 0.5);
    }
    this.moveTo(rect.x, rect.y);
    this.refresh();
    if (this.skin === 'paper') {
      const resize = () => {
        this.paperFitDirty = true;
        if (this.shown) this.refresh();
      };
      scene.scale.on('resize', resize);
      this.box.once(Phaser.GameObjects.Events.DESTROY, () => scene.scale.off('resize', resize));
    }

    scene.input.on(CANCEL_UI_PRESS, () => {
      this.pressed = false;
      this.letGo();
      this.setHover(false);
    });
    this.box.setInteractive({ useHandCursor: true });
    this.box.on('pointerover', () => this.setHover(true));
    this.box.on('pointerout', () => {
      this.pressed = false;
      this.letGo();
      this.setHover(false);
    });
    this.box.on('pointerdown', () => {
      this.pressed = true;
      if (this.enabled && this.shown) this.pressDown();
      else if (this.shown && !this.locked && this.feel !== 'none') {
        this.denyAt = performance.now();
        sound.play('refuse');
        this.settle();
        options.onDenied?.();
      }
      this.refresh();
      if (this.enabled && this.shown) options.onPress?.();
    });
    this.box.on('pointerup', () => {
      const wasPressed = this.pressed;
      this.pressed = false;
      this.letGo();
      this.refresh();
      if (wasPressed && this.enabled && this.shown) this.click();
      this.clicked = false;
    });
  }

  /** Run the button's action without a pointer (a key): it clicks and shows a short press of its own. */
  activate(): void {
    if (!this.enabled || !this.shown) return;
    this.clicked = false;
    if (this.feel !== 'none') {
      this.pressAt = performance.now();
      this.liftAt = this.pressAt;
      this.settle();
    }
    this.click();
  }

  /** Milestone 64, for tests: how the control is drawn now (depth 0 to 1, the edge inset in px, whether the pressed colours show). */
  get pressState(): { feel: PressFeel; depth: number; inset: number; shown: boolean } {
    const depth = this.pressNow();
    return { feel: this.feel, depth, inset: this.compress, shown: pressShown(depth) && this.enabled && !this.locked };
  }

  /** Milestone 64, for tests: whether the greyed control shows a refused press now, and its sideways shake in px. */
  get denyState(): { denied: boolean; shake: number } {
    return { denied: this.denied, shake: this.shake };
  }

  /** Milestone 64: the press lands. The click sounds now, not on release. */
  private pressDown(): void {
    if (this.skin === 'legacy') return;
    this.clicked = true;
    sound.play('tap');
    if (this.feel === 'none') return;
    this.pressAt = performance.now();
    this.liftAt = null;
    this.settle();
  }

  private letGo(): void {
    if (this.pressAt !== -Infinity && this.liftAt === null) this.liftAt = performance.now();
  }

  /** How far down the control is drawn: the timed press, or the raw pointer state where nothing is timed. */
  private pressNow(): number {
    if (this.feel === 'none') return this.pressed ? 1 : 0;
    if (this.pressAt === -Infinity) return 0;
    return pressDepth(performance.now(), this.pressAt, this.liftAt, this.feel === 'full');
  }

  /**
   * Redraw each frame until the press has eased back; then stop listening.
   * Before the scene's own update, so an owner that restyles a label each
   * frame (the build bar's prices) still has the last word.
   */
  private settle(): void {
    if (this.settling) return;
    this.settling = true;
    const events = this.scene.events;
    const stop = () => {
      this.settling = false;
      events.off(Phaser.Scenes.Events.PRE_UPDATE, step);
      events.off(Phaser.Scenes.Events.SHUTDOWN, stop);
    };
    const step = () => {
      if (!this.box.scene) {
        stop();
        return;
      }
      const depth = this.pressNow();
      // A control hidden in mid-press has already dropped it.
      const over = this.pressAt === -Infinity || (depth === 0 && performance.now() >= pressLiftsAt(this.pressAt, this.liftAt));
      if (over) this.pressAt = -Infinity;
      const denying = denyShown(performance.now() - this.denyAt);
      if (!denying) this.denyAt = -Infinity;
      if (depth !== this.depth || denying || this.denied) this.refresh();
      if (over && !denying) stop();
    };
    events.on(Phaser.Scenes.Events.PRE_UPDATE, step);
    events.once(Phaser.Scenes.Events.SHUTDOWN, stop);
  }

  get rect(): Rect {
    return { ...this.r };
  }

  /** How far the button takes taps beyond its drawn box on each side (setReach). */
  private pad = { top: 0, bottom: 0, left: 0, right: 0 };

  /**
   * Step T3 recheck: take taps this far beyond the drawn box (a tier's tax chip is drawn a cell across its wall spot
   * and takes taps over the wall on either side, to a 44 px target).
   */
  setReach(pad: { top: number; bottom: number; left: number; right: number }): void {
    this.pad = { ...pad };
    this.applyReach();
  }

  private applyReach(): void {
    const { width, height } = this.r, pad = this.pad;
    if (!this.box.input || !(pad.top || pad.bottom || pad.left || pad.right)) return;
    this.box.input.customHitArea = true;
    (this.box.input.hitArea as Phaser.Geom.Rectangle).setTo(-pad.left, -pad.top, width + pad.left + pad.right, height + pad.top + pad.bottom);
  }

  /** The area that takes taps: the drawn box and its reach. */
  get reach(): Rect {
    const { x, y, width, height } = this.r, p = this.pad;
    return { x: x - p.left, y: y - p.top, width: width + p.left + p.right, height: height + p.top + p.bottom };
  }

  get text(): string {
    return this.rightLabel?.text ? `${this.label.text}  ${this.rightLabel.text}` : this.label.text;
  }

  /** The label text objects (milestone 30: the HUD slides the recharge fill under them). */
  get labelObjects(): Phaser.GameObjects.Text[] {
    return this.rightLabel ? [this.label, this.rightLabel] : [this.label];
  }

  get isEnabled(): boolean {
    return this.enabled;
  }

  /** A closed campaign stop still responds with its unlock condition. */
  setLocked(locked: boolean): void {
    if (this.locked === locked) return;
    this.locked = locked;
    this.refresh();
  }

  /** Update the label(s) and whether the button responds to clicks. */
  set(text: string, enabled: boolean, right?: string): void {
    const changed = this.label.text !== text;
    const rightChanged = !!this.rightLabel && right !== undefined && this.rightLabel.text !== right;
    if (changed) {
      if (this.clock && /^\d+$/.test(text) && this.label.text) this.rollAt = this.clock();
      this.label.setText(text);
    }
    if (this.rightLabel && right !== undefined && this.rightLabel.text !== right) {
      if (this.clock && this.rightLabel.text) this.rollAt = this.clock();
      this.rightLabel.setText(right);
    }
    if (this.enabled !== enabled) {
      this.enabled = enabled;
      if (this.skin === 'paper') this.paperFitDirty ||= changed || rightChanged;
      this.refresh();
    } else if (this.skin === 'paper' && (changed || rightChanged)) {
      this.paperFitDirty = true;
      this.refresh();
    } else if ((changed || (this.textFit && rightChanged)) && (this.icon || this.priceFallback)) this.refresh();
    else if (this.textFit && (changed || rightChanged)) this.fitText();
    this.updateRoll();
  }

  /** Change the label size (both labels), e.g. for a longer label in the same slot. */
  setFontSize(size: string): void {
    if (this.textFit || this.skin === 'paper') {
      const preferred = parseFloat(size);
      if (preferred !== this.preferredSize) {
        this.preferredSize = preferred;
        this.paperFitDirty = true;
        this.refresh();
      }
      return;
    }
    for (const t of [this.label, this.rightLabel]) {
      if (t && t.style.fontSize !== size) {
        if (this.skin === 'legacy') t.setFontSize(size);
        else t.setStyle({ fontSize: size, metrics: textMetrics(parseFloat(size)) });
      }
    }
  }

  get isPicked(): boolean {
    return this.picked;
  }

  /** Show the button as the active pick (highlighted) or not. */
  setPicked(picked: boolean): void {
    if (this.picked === picked) return;
    this.picked = picked;
    this.refresh();
  }

  setWidth(width: number): void {
    this.setSize(width, this.r.height);
  }

  setSize(width: number, height: number): void {
    if ((this.skin === 'paper' ? this.paperWidth : this.r.width) === width && this.r.height === height) return;
    this.paperWidth = width;
    this.paperFitDirty = true;
    this.r.width = width;
    this.r.height = height;
    this.box.setSize(width, height);
    this.applyReach();
    if (this.skin !== 'legacy') {
      this.positionLabels();
      this.refresh();
      return;
    }
    this.moveTo(this.r.x, this.r.y);
  }

  setLabelCenter(y: number | undefined): void {
    if (y === this.labelY) return;
    this.labelY = y;
    this.paperFitDirty = true;
    this.refresh();
  }

  setIcon(icon: Icon | undefined): void {
    if (icon === this.icon) return;
    this.icon = icon;
    this.paperFitDirty = true;
    this.positionLabels();
    this.refresh();
  }

  get visualOffset(): number {
    return this.offsetY;
  }

  /** Milestone 64: fade every part of the control (a panel sliding in or out). */
  setAlpha(alpha: number): void {
    if (alpha === this.fade) return;
    this.fade = alpha;
    // The baked plate is drawn from `trim`, so `trim` itself keeps its alpha.
    for (const object of [this.chrome ? this.chrome.image : this.trim, this.label, this.rightLabel]) object?.setAlpha(alpha);
  }

  /** Milestone 64: the control stays on screen but takes no more input (its panel is leaving). setShown() ends it. */
  retire(): void {
    if (this.box.input) this.box.input.enabled = false;
    this.pressed = false;
    this.clicked = false;
    this.letGo();
    this.setHover(false);
  }

  /** Milestone 64: draw the icon this many times its size (the bolt's pop when the charge is ready). */
  setIconScale(scale: number): void {
    if (scale === this.iconScale) return;
    this.iconScale = scale;
    this.refresh();
  }

  /** Visual translation only. The pointer target stays at its final position. */
  setVisualOffset(y: number): void {
    if (y === this.offsetY) return;
    this.offsetY = y;
    if (this.chrome) {
      this.chrome.shift(y);
      this.positionLabels();
    } else this.refresh();
  }

  private updateRoll(): void {
    if (!this.clock || this.rollAt === -Infinity) return;
    const progress = Math.min(1, (this.clock() - this.rollAt) / 130);
    const label = this.rightLabel ?? this.label;
    label.setAlpha(this.fade * (.5 + .5 * progress));
    const middle = this.r.y + this.offsetY + (this.labelY ?? this.r.height / 2);
    label.setY(this.downwardY(label, middle, (this.feel === 'none' ? (this.pressed && this.enabled ? 2 : 0) : this.compress) + 3 * (1 - progress)));
    if (progress === 1) this.rollAt = -Infinity;
  }

  moveTo(x: number, y: number): void {
    if (this.skin !== 'legacy' && this.r.x === x && this.r.y === y && this.label.x !== 0) return;
    this.r.x = x;
    this.r.y = y;
    this.box.setPosition(x, y);
    this.positionLabels();
    if (this.skin !== 'legacy') {
      this.refresh();
      return;
    }
    const { width, height } = this.r;
    const edge = this.trim.clear();
    edge.lineStyle(1, COLORS.buttonEdge, 0.65).strokeRect(x + 4, y + 4, width - 8, height - 8);
    if (height >= 70 && width >= 180) {
      edge.fillStyle(COLORS.buttonEdge);
      for (const dx of [8, width - 8]) {
        for (const dy of [8, height - 8]) edge.fillCircle(x + dx, y + dy, 2);
      }
    }
  }

  private positionLabels(): void {
    const { y } = this.r;
    const x = this.r.x + this.shake;
    const shift = this.skin !== 'legacy' && this.icon ? Math.min(this.rightLabel ? 24 : 13, this.r.width * .075) : 0;
    let mid = this.labelY ?? this.r.height / 2;
    if (this.skin === 'paper' && this.labelY !== undefined) {
      const edge = paperPadding(this.label.scene).y + this.label.height / 2;
      mid = Math.max(edge, Math.min(mid, this.r.height - edge));
    }
    mid += y + this.offsetY;
    if (this.rightLabel) {
      const inset = this.upgradeRow ? this.labelInset : this.labelInset + shift;
      this.label.setPosition(x + inset, mid);
      this.rightLabel.setPosition(x + this.r.width - (this.upgradeRow ? 12 : this.labelInset), mid);
    } else {
      this.label.setPosition(x + this.r.width / 2 + (this.label.text ? shift : 0), mid);
    }
  }

  private slots() {
    const box = { ...this.r, y: this.r.y + this.offsetY };
    const mid = box.y + (this.labelY ?? box.height / 2);
    const left = textSlot(this.label, box, this.wrap, mid);
    if (!this.rightLabel) return [left];
    const right = textSlot(this.rightLabel, box, false, mid);
    left.width = Math.min(left.width, this.rightLabel.x - this.label.x - (this.upgradeRow ? 29 : 2 * textInset(this.label)));
    left.alongside = this.rightLabel;
    return [left, right];
  }

  private fitText(): void {
    const slots = this.slots();
    this.labelsFit = this.textFit!.fit(this.preferredSize, slots);
    this.priceFits = false;
    if (!this.labelsFit && this.priceFallback && this.rightLabel) {
      const [, price] = slots;
      const iconRight = this.r.x + this.labelInset + this.iconSize();
      const width = Math.min(price.width, this.rightLabel.x - iconRight - textInset(this.rightLabel));
      this.priceFits = this.rightLabel.width <= width && this.rightLabel.height <= price.height;
    }
    this.showLabels();
  }

  private fitPaper(): void {
    this.paperFitDirty = false;
    const labels = this.labelObjects.filter(label => label.text);
    const center = this.r.x + this.r.width / 2;
    const place = (growth: number) => {
      this.r.width = this.paperWidth + 2 * growth;
      this.r.x = center - this.r.width / 2;
      this.positionLabels();
      const rect = { ...this.r, y: this.r.y + this.offsetY };
      const room = labels.map(label => paperLabelRoom(label, rect));
      const x = Math.min(...room.map(room => room.x));
      const y = Math.min(...room.map(room => room.y));
      // Leave clearance when the pressed edge moves in and the text moves down.
      this.paperPressRoom = Math.max(0, Math.min(x, y / 2));
      return { x, y };
    };
    if (!labels.length) place(0);
    else fitPaperText(labels, this.preferredSize, () => {
      let { x, y } = place(0);
      if (x < 0 && this.paperGrow) {
        // An icon's offset can grow by .075 per added unit of width.
        const growth = Math.min(this.paperGrow, Math.ceil(-x / (this.icon ? .85 : 1)));
        ({ x, y } = place(growth));
      }
      return x >= -1e-7 && y >= -1e-7;
    });
    this.box.setPosition(this.r.x, this.r.y).setSize(this.r.width, this.r.height);
    this.applyReach();
  }

  static fitGroup(fitter: DeviceTextFit, buttons: Button[]): void {
    if (!buttons.length) return;
    const fits = fitter.fit(buttons[0].preferredSize, buttons.flatMap(button => button.slots()));
    for (const button of buttons) {
      const changed = button.labelsFit !== fits;
      button.labelsFit = fits;
      button.showLabels();
      if (button.icon && (changed || button.upgradeRow && button.coinLabelWidth !== button.rightLabel?.width)) button.refresh();
    }
  }

  private showLabels(): void {
    this.label.setVisible(this.shown && this.labelsFit);
    this.rightLabel?.setVisible(this.shown && (this.labelsFit || this.priceFits));
  }

  private iconSize(): number {
    return Math.min(28, this.r.height * .48);
  }

  private downwardY(label: Phaser.GameObjects.Text, middle: number, down: number): number {
    if (this.skin !== 'battle' || !down) return middle + down;
    return Math.max(middle, Math.min(middle + down,
      this.r.y + this.offsetY + this.r.height - textInset(label) - label.height * (1 - label.originY)));
  }

  setDepth(depth: number): void {
    for (const object of [this.box, this.trim, this.chrome?.image, this.label, this.rightLabel]) object?.setDepth(depth);
  }

  /** Whether the button is shown (setShown), whether or not its label fits. */
  get isShown(): boolean {
    return this.shown;
  }

  setShown(shown: boolean): void {
    if (this.shown === shown) return;
    this.shown = shown;
    for (const o of [this.box, this.trim, this.chrome?.image, this.label, this.rightLabel]) o?.setVisible(shown);
    this.showLabels();
    if (this.box.input) this.box.input.enabled = shown;
    if (!shown) {
      // A hidden button gets no pointerout, so clear hover and press here.
      this.pressed = false;
      this.pressAt = -Infinity;
      this.denyAt = -Infinity;
      this.clicked = false;
      this.setHover(false);
    } else this.refresh();
  }

  private setHover(over: boolean): void {
    const changed = this.hover !== over;
    this.hover = over;
    this.refresh();
    if (changed) this.onHover?.(over);
  }

  private refresh(): void {
    const available = this.enabled && !this.locked;
    if (this.skin !== 'legacy') {
      this.refreshModern(available);
      return;
    }
    this.trim.setVisible(this.shown && available && !this.bare);
    let fill: number = COLORS.button;
    if (!available) fill = COLORS.buttonDisabled;
    else if (this.pressed) fill = COLORS.buttonPressed;
    else if (this.picked) fill = COLORS.buttonPicked;
    else if (this.hover) fill = COLORS.buttonHover;
    this.box.setFillStyle(fill, this.bare ? 0 : 1);
    if (!available || this.bare) this.box.setStrokeStyle();
    else if (this.picked) this.box.setStrokeStyle(3, COLORS.buttonEdgePicked);
    else this.box.setStrokeStyle(2, COLORS.buttonEdge);
    const color = available ? TEXT.button : TEXT.buttonDisabled;
    this.label.setColor(color);
    this.rightLabel?.setColor(color);
  }

  private refreshModern(available: boolean): void {
    const paper = this.skin === 'paper';
    if (paper && this.paperFitDirty) this.fitPaper();
    const active = this.primary && available;
    const depth = this.depth = this.pressNow();
    const down = pressShown(depth) && available;
    const room = paper ? Math.min(PRESS.insetPx, this.paperPressRoom) : PRESS.insetPx;
    const compress = this.compress = available && this.clock ? depth * room : 0;
    // Milestone 64: a press on the greyed control. Nothing sinks; the edge turns rose and the control shakes.
    const denyAge = performance.now() - this.denyAt;
    const denied = this.denied = !available && denyShown(denyAge);
    const shake = this.shake = denied && this.feel === 'full' ? shakeX(denyAge, DENY.controlPx) : 0;
    const { y, width, height } = this.r;
    const x = this.r.x + shake;
    this.positionLabels();
    if (this.textFit && this.shown) this.fitText();
    const fill = paper
      ? active ? (down ? 0x16372f : PRINT.green) : !available ? 0xf0eadd : this.picked || this.hover ? PRINT.inset : PRINT.sheet
      : !available ? CLEAN.panel : active ? (down ? 0x7bc7b1 : CLEAN.mint)
        : down && this.feel !== 'none' ? PRESSED_FILL : this.picked || this.hover || down ? 0x2b4949 : CLEAN.raised;
    const color = this.material ? materialInk(this.material, available)
      : paper ? active ? '#fff9eb' : available ? PRINT.ink : PRINT.muted
      : active ? CLEAN.mintDark : available ? CLEAN.ink : CLEAN.subdued;
    this.box.setFillStyle();
    // Milestone 64: a control with its own picture has no plate to press, so a soft one shows under it while it is down.
    const plate = down && this.bare && !paper && this.feel !== 'none';
    this.trim.setVisible(!this.chrome && this.shown && (!!this.icon || plate));
    this.chrome?.image.setVisible(this.shown);
    if (this.shown) {
      // The baked plate keeps room for the shake on either side.
      const paint = this.chrome ? this.chrome.begin(denied ? { ...this.r, x: this.r.x - DENY.controlPx, width: width + 2 * DENY.controlPx } : this.r) : this.trim.clear();
      const offset = this.chrome ? 0 : this.offsetY;
      const edge = denied ? paper ? DENIED_PAPER : CLEAN.rose
        : paper ? active || this.picked && available ? PRINT.green : PRINT.edge : this.picked ? CLEAN.mint : CLEAN.edge;
      if (plate) rounded(paint, { x: x + 1, y: y + offset + 1, width: width - 2, height: height - 2 }, PRESSED_FILL, CLEAN.edge, 14);
      if (this.material) {
        const p = this.plate ?? { x: 0, y: 0, width, height };
        drawMaterial(paint, this.material, { x: x + p.x + compress, y: y + offset + p.y + compress, width: p.width - 2 * compress, height: p.height - 2 * compress },
          { available, down, lit: this.hover, picked: this.picked, refused: denied }, this.strip);
      } else if (!this.bare || paper && (this.picked || this.hover || down)) rounded(paint, { x: x + compress, y: y + offset + compress, width: width - 2 * compress, height: height - 2 * compress }, fill, edge, paper ? 12 : 16);
      if (this.upgradeRow && this.icon && this.rightLabel) {
        const tile = this.labelInset - 20;
        const tileX = x + 9, tileY = y + offset + height / 2 - tile / 2;
        rounded(paint, { x: tileX, y: tileY, width: tile, height: tile }, this.material ? WOOD.bannerDown : 0x274c47, this.material ? WOOD.trim : 0x3f6861, 9);
        glyph(paint, this.icon, tileX + tile / 2, tileY + tile / 2, tile * .56, this.material ? WOOD.trim : CLEAN.mint);
        if (this.labelsFit) {
          this.coinLabelWidth = this.rightLabel.width;
          const coinX = x + width - 12 - this.rightLabel.width - 12;
          glyph(paint, 'coin', coinX, y + offset + (this.labelY ?? height / 2), 19, this.coinColor);
        }
      } else if (!this.labelsFit && this.priceFallback) {
        const size = this.iconSize();
        glyph(paint, this.priceFallback, x + this.labelInset + size / 2, y + offset + height / 2 + compress,
          size, Number.parseInt(color.slice(1), 16));
      } else if (this.icon) {
        const label = this.labelsFit ? this.label.text : '';
        const size = this.iconSize();
        const iconX = label ? this.rightLabel ? x + this.labelInset / 1.3 : x + (width - this.label.width) / 2 - size * .35 : x + width / 2;
        glyph(paint, this.icon, iconX, y + offset + (this.iconY ?? this.labelY ?? height / 2) + compress, size * this.iconScale, Number.parseInt(color.slice(1), 16));
      }
    }
    if (this.shown) this.chrome?.finish(this.offsetY);
    if (this.label.style.color !== color) this.label.setColor(color);
    this.label.setY(this.downwardY(this.label, this.label.y, compress));
    const priceColor = !paper && !this.material && available && !active ? CLEAN.gold : color;
    if (this.rightLabel && this.rightLabel.style.color !== priceColor) this.rightLabel.setColor(priceColor);
    if (this.rightLabel) this.rightLabel.setY(this.downwardY(this.rightLabel, this.rightLabel.y, compress));
  }
}
