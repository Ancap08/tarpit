import type Phaser from 'phaser';
import type { BoonId, BoonOffer, Rect } from '../../sim';
import { contains } from '../input';
import { cleanBattlefield, type Layout } from '../layout';
import { BOON_NAMES, REWARD_KEYS, boonDescription, rewardTitle } from '../names';
import { COLORS, FONT, TEXT } from '../palette';
import { ink, panel, THEME } from './theme';
import { sound } from '../audio/engine';
import { CANCEL_UI_PRESS } from './button';
import { drawBoonIcon } from './boonIcons';
import { CLEAN, battleFont, battleWeight, pressFeel, skinFor, textMetrics } from './newTheme';
import { PanelMotion } from './panelMotion';
import { heldBoonLayout, rewardLayout } from './boonLayout';
import { minimumTextSize } from './deviceText';
import { invalidateUi } from './devicePixels';
import { rewardArea, rewardCardsLayout, type CardSlots, type Measure } from './rewardCards';
import {
  drawRewardCard, drawRewardChip, drawRewardDetail, drawRewardKey, drawRewardTitle,
  PRESS_DEPTH, REWARD_INK, REWARD_KEY_INK, TITLE_INK, type CardState,
} from './rewardPaint';

const HELD_DEPTH = 5;
const REWARD_DEPTH = 7;
const DETAIL_MS = 2800;

function label(scene: Phaser.Scene, px: number, color: string, bold = false): Phaser.GameObjects.Text {
  const clean = skinFor(scene) === 'battle';
  return scene.add.text(0, 0, '', { fontFamily: clean ? battleFont() : FONT, fontSize: `${px}px`,
    color: clean ? CLEAN.ink : color, fontStyle: clean ? battleWeight(bold) : bold ? 'bold' : 'normal',
    ...(clean ? { metrics: textMetrics(px) } : {}),
  });
}

/** A fixed set of reward choices over the map. GameScene owns selection and the simulation. */
export class BoonReward {
  private readonly view: Phaser.GameObjects.Container;
  private readonly title: Phaser.GameObjects.Text;
  /** The cards' boxes (canvas px), for taps and the test hooks. */
  private geo: { cards: Rect[] };
  private readonly cards: RewardCard[];
  private offer: BoonOffer | null = null;
  private readonly clean: boolean;
  /** The keyboard keys shown now: only their letters, each in its box. */
  private keys: { text: Phaser.GameObjects.Text; box: Rect }[] = [];
  /** Milestone 64: the cards slide and fade in and out (new interface, not test mode). */
  private readonly motion: PanelMotion;
  /** Milestone 74, the new interface: the title's plate, and whether a keyboard is in use. */
  private titlePlate?: Phaser.GameObjects.Graphics;
  private keyboard = false;

  constructor(private readonly scene: Phaser.Scene, private readonly layout: Layout, onPick: (id: BoonId) => void, siege = false,
    /** Milestone 74: boxes the new interface's panel keeps off (the held-reward chips). */
    private readonly avoid: () => readonly Rect[] = () => []) {
    const clean = this.clean = skinFor(scene) === 'battle';
    const m = clean ? cleanBattlefield(layout, siege) : layout.map;
    this.view = scene.add.container(0, 0).setDepth(REWARD_DEPTH).setVisible(false);
    // The floating layout has no strips above and below the field: its veil covers the canvas.
    const v = layout.frame ? { x: 0, y: 0, width: layout.width, height: layout.height } : m;
    const veil = scene.add.rectangle(v.x, v.y, v.width, v.height, COLORS.endVeil, 0.8).setOrigin(0).setName('reward-veil');
    this.view.add(veil);
    if (clean) {
      this.titlePlate = scene.add.graphics();
      this.view.add(this.titlePlate);
    }
    this.title = label(scene, 30, TEXT.hud, true).setOrigin(0.5);
    this.view.add(this.title);
    // The cards and title travel with the view; the veil stays where it is and only fades.
    this.motion = new PanelMotion(scene, clean ? pressFeel(scene) : 'none', () => [], (offset, alpha) => {
      this.view.setY(offset).setAlpha(alpha);
      veil.setY(v.y - offset);
    }, () => this.view.setVisible(false));
    if (clean) {
      this.geo = { cards: [] };
      this.cards = Array.from({ length: REWARD_KEYS.length }, (_, i) => this.cleanCard(i, onPick));
      // A device with a fine pointer has a keyboard to hand; any key pressed shows the keys too.
      this.keyboard = typeof matchMedia === 'function' && matchMedia('(any-pointer: fine)').matches;
      const keyboard = scene.input.keyboard;
      const typed = () => {
        if (this.keyboard) return;
        this.keyboard = true;
        if (this.offer) this.place();
      };
      keyboard?.on('keydown', typed);
      const fit = () => { if (this.offer) this.place(); };
      scene.scale.on('resize', fit);
      scene.events.once('shutdown', () => {
        scene.scale.off('resize', fit);
        keyboard?.off('keydown', typed);
      });
    } else {
      const geo = rewardLayout(layout);
      this.geo = geo;
      this.title.setPosition(geo.title.x, geo.title.y);
      this.cards = geo.cards.map((r, i) => this.legacyCard(geo, r, i, onPick));
    }
  }

  /** The old interface's card: a paper panel, a round tile for the picture, the key in its box. */
  private legacyCard(geo: ReturnType<typeof rewardLayout>, r: Rect, i: number, onPick: (id: BoonId) => void): RewardCard {
    const { scene, layout } = this;
    const { icon: g, name: n, description: d } = geo;
    const origin = layout.kind === 'portrait' ? 0 : 0.5;
    const card = scene.add.rectangle(r.x, r.y, r.width, r.height, THEME.paper).setOrigin(0)
      .setStrokeStyle(2, COLORS.menuEdge).setInteractive({ useHandCursor: true });
    const print = scene.add.graphics();
    const paint = (state: CardState) => {
      print.clear();
      panel(print, r, state === 'press' ? COLORS.rewardPressed : state === 'hover' ? COLORS.rewardHover : THEME.paper);
    };
    paint('normal');
    const centerX = r.x + g.x;
    const centerY = r.y + g.y;
    const tile = scene.add.circle(centerX, centerY, 19 * g.scale, COLORS.button).setStrokeStyle(1.5, COLORS.menuEdge);
    const icon = scene.add.graphics().setPosition(centerX, centerY).setScale(g.scale);
    const name = label(scene, n.font, ink, true).setOrigin(origin, 0.5).setPosition(r.x + n.x, r.y + n.y);
    const effect = label(scene, d.font, ink).setOrigin(origin, 0.5).setPosition(r.x + d.x, r.y + d.y)
      .setAlign(layout.kind === 'portrait' ? 'left' : 'center').setWordWrapWidth(geo.textWidth, true);
    this.view.add([card, print, tile, icon, name, effect]);
    if (layout.kind === 'landscape') {
      const keyX = r.x + 22;
      const keyY = r.y + 22;
      const key = label(scene, 14, TEXT.hud, true).setOrigin(0.5).setPosition(keyX, keyY).setText(REWARD_KEYS[i]);
      this.view.add([scene.add.rectangle(keyX, keyY, 23, 23, COLORS.hudBar).setStrokeStyle(1, COLORS.menuEdge), key]);
    }
    this.listen(card, i, paint, onPick);
    return { card, icon, name, effect, paint };
  }

  /** Milestone 74: a card in the sideways controls' materials, laid out by place() once its text is known. */
  private cleanCard(i: number, onPick: (id: BoonId) => void): RewardCard {
    const { scene } = this;
    const card = scene.add.rectangle(0, 0, 1, 1, 0, 0).setOrigin(0).setInteractive({ useHandCursor: true });
    const print = scene.add.graphics();
    const icon = scene.add.graphics();
    const name = label(scene, 23, ink, true).setColor(REWARD_INK);
    const effect = label(scene, 19, ink).setColor(REWARD_INK);
    const keyMark = scene.add.graphics();
    const keyText = label(scene, 16, ink, true).setOrigin(0.5).setText(REWARD_KEYS[i]).setColor(REWARD_KEY_INK);
    this.view.add([card, print, icon, name, effect, keyMark, keyText]);
    const result: RewardCard = { card, icon, name, effect, keyMark, keyText, paint: () => undefined };
    let shown: CardState = 'normal';
    result.paint = (state: CardState) => {
      shown = state;
      const slots = result.slots;
      if (!slots) return;
      const sink = state === 'press' ? PRESS_DEPTH : 0;
      drawRewardCard(print.clear(), slots, state);
      // The new interface's overlay repaints an object only when told it changed (devicePixels.ts).
      invalidateUi(print);
      icon.setPosition(slots.icon.x, slots.icon.y + sink);
      name.setPosition(slots.name.x, slots.name.y + sink);
      effect.setPosition(slots.effect.x, slots.effect.y + sink);
      keyMark.clear().setY(sink);
      if (slots.key) {
        drawRewardKey(keyMark, slots.key);
        keyText.setPosition(slots.key.x + slots.key.width / 2, slots.key.y + slots.key.height / 2 + sink);
      }
    };
    result.repaint = () => result.paint(shown);
    this.listen(card, i, result.paint, onPick);
    return result;
  }

  private listen(card: Phaser.GameObjects.Rectangle, i: number, paint: (state: CardState) => void, onPick: (id: BoonId) => void): void {
    const { scene, clean } = this;
    let pressed = false;
    scene.input.on(CANCEL_UI_PRESS, () => {
      if (pressed && clean) paint('normal');
      pressed = false;
    });
    card.on('pointerover', () => paint('hover'));
    card.on('pointerout', () => {
      pressed = false;
      paint('normal');
    });
    card.on('pointerdown', (_pointer: Phaser.Input.Pointer, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
      event.stopPropagation();
      pressed = true;
      // Milestone 64: the new interface clicks as a card goes down.
      if (clean) sound.play('tap');
      paint('press');
    });
    card.on('pointerup', (pointer: Phaser.Input.Pointer, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
      event.stopPropagation();
      const id = this.offer?.options[i];
      const pick = pressed && id !== undefined;
      pressed = false;
      // A finger lifted leaves nothing to hover over; a mouse still is.
      paint(clean && !pointer.wasTouch ? 'hover' : 'normal');
      if (pick) onPick(id);
    });
    if (card.input) card.input.enabled = false;
  }

  update(offer: BoonOffer | null | undefined): void {
    const next = offer ?? null;
    if (next === this.offer) return;
    this.offer = next;
    // The cards take taps from the first frame in and none from the first frame out.
    this.cards.forEach(({ card }, i) => {
      if (card.input) card.input.enabled = next?.options[i] !== undefined;
    });
    if (!next) {
      this.motion.leave();
      return;
    }
    if (this.motion.leaving) this.motion.cut();
    this.view.setVisible(true);
    this.motion.enter();
    this.title.setText(rewardTitle(next.wave));
    next.options.forEach((id, i) => {
      const { icon, name, effect } = this.cards[i];
      icon.clear();
      drawBoonIcon(icon, id);
      name.setText(BOON_NAMES[id]);
      effect.setText(boonDescription(id));
    });
    if (this.clean) {
      for (const card of this.cards) card.paint('normal');
      this.place();
    }
  }

  /**
   * Milestone 74: lay the title and cards out for the text as it measures at
   * this size of the canvas on the page. Every card says what its reward does:
   * a card grows rather than hide its text.
   */
  private place(): void {
    const { scene, layout, cards } = this;
    const count = this.offer?.options.length ?? cards.length;
    const floor = minimumTextSize(this.title);
    const { x, y } = scene.scale.displayScale;
    const measure: Measure = (role, i, font, wrap) => {
      const text = role === 'title' ? this.title : role === 'name' ? cards[i].name : cards[i].effect;
      if (parseFloat(String(text.style.fontSize)) !== font) text.setStyle({ fontSize: font, metrics: textMetrics(font) });
      text.setWordWrapWidth(Math.max(1, wrap), true);
      return { width: text.width, height: text.height };
    };
    const geometry = rewardCardsLayout({
      area: rewardArea(layout), portrait: layout.kind === 'portrait',
      k: Math.max(x, y), floor, keys: this.keyboard, count, measure, avoid: this.avoid(),
    });
    this.geo = { cards: geometry.cards.map(({ card }) => card) };
    const { title, fonts } = geometry;
    drawRewardTitle(this.titlePlate!.clear(), title.plate);
    this.title.setColor(TITLE_INK).setPosition(title.x, title.y);
    this.keys = [];
    cards.forEach((card, i) => {
      const slots = geometry.cards[i];
      card.slots = slots;
      if (!slots) return;
      card.card.setPosition(slots.card.x, slots.card.y).setSize(slots.card.width, slots.card.height);
      card.card.input?.hitArea.setTo(0, 0, slots.card.width, slots.card.height);
      card.icon.setScale(slots.icon.scale);
      card.name.setOrigin(slots.name.originX, 0).setAlign(slots.name.originX ? 'center' : 'left');
      card.effect.setOrigin(slots.effect.originX, 0).setAlign(slots.effect.originX ? 'center' : 'left');
      if (slots.effect.originX) balance(card.effect, slots.effect.width);
      card.keyMark!.setVisible(!!slots.key);
      card.keyText!.setVisible(!!slots.key).setStyle({ fontSize: fonts.key, metrics: textMetrics(fonts.key) });
      if (slots.key) this.keys.push({ text: card.keyText!, box: slots.key });
      card.repaint!();
    });
  }

  /** How far the board behind is dimmed now (0 when closed). */
  get veilAlpha(): number {
    return this.view.visible ? 0.8 * this.view.alpha : 0;
  }

  rects(): Record<string, Rect> {
    return Object.fromEntries(this.offer?.options.map((id, i) => [`reward:${id}`, { ...this.geo.cards[i] }]) ?? []);
  }
}

/**
 * A centred effect that wraps leaves no lone word on its last line: the
 * narrowest wrap that keeps the same number of lines evens them out. The
 * text keeps its height, so the card's layout stands.
 */
function balance(text: Phaser.GameObjects.Text, width: number): void {
  text.setWordWrapWidth(width, true);
  const height = text.height;
  if (height < 2 * parseFloat(String(text.style.fontSize))) return;
  let fits = width;
  for (let wrap = width - 8; wrap >= width * 0.55; wrap -= 8) {
    text.setWordWrapWidth(wrap, true);
    if (text.height !== height) break;
    fits = wrap;
  }
  text.setWordWrapWidth(fits, true);
}

interface RewardCard {
  card: Phaser.GameObjects.Rectangle;
  icon: Phaser.GameObjects.Graphics;
  name: Phaser.GameObjects.Text;
  effect: Phaser.GameObjects.Text;
  paint: (state: CardState) => void;
  repaint?: () => void;
  slots?: CardSlots;
  keyMark?: Phaser.GameObjects.Graphics;
  keyText?: Phaser.GameObjects.Text;
}

/** Milestone 76: the held-reward detail box's text is at least this many CSS px on every page, both ways up. */
export const REWARD_DETAIL_MIN_CSS = 13;

/** Held boons stay in the HUD. Hover or tap an icon to briefly see its effect. */
export class HeldBoons {
  private geo: ReturnType<typeof heldBoonLayout>;
  private readonly icons: { view: Phaser.GameObjects.Container; icon: Phaser.GameObjects.Graphics; box: Phaser.GameObjects.Rectangle; backing?: Phaser.GameObjects.Graphics }[];
  private readonly detail: Phaser.GameObjects.Container;
  private readonly name: Phaser.GameObjects.Text;
  private readonly effect: Phaser.GameObjects.Text;
  private ids: readonly BoonId[] = [];
  private readonly clean: boolean;
  private hovered: BoonId | null = null;
  private tapped: BoonId | null = null;
  private timer: Phaser.Time.TimerEvent | null = null;
  private readonly detailBacking: Phaser.GameObjects.Graphics;
  /** Milestone 74: where the detail box is laid out before it is sized to its text. */
  private detailBase: Rect;

  constructor(private readonly scene: Phaser.Scene, private readonly layout: Layout) {
    this.clean = skinFor(scene) === 'battle';
    this.geo = heldBoonLayout(layout, scene.scale.parentSize, this.clean);
    this.icons = this.geo.slots.map((r, i) => {
      const view = scene.add.container(r.x, r.y).setDepth(HELD_DEPTH).setVisible(false);
      const box = scene.add.rectangle(0, 0, r.width, r.height, COLORS.button).setOrigin(0)
        .setStrokeStyle(1.5, COLORS.menuEdge).setInteractive({ useHandCursor: true });
      const icon = scene.add.graphics().setPosition(r.width / 2, r.height / 2).setScale(this.iconScale(r));
      const backing = this.clean ? scene.add.graphics() : undefined;
      if (backing) {
        box.setFillStyle(0, 0).setStrokeStyle();
        drawRewardChip(backing, { ...r, x: 0, y: 0 }, false);
        view.add(backing);
      }
      view.add([box, icon]);
      if (box.input) box.input.enabled = false;
      let pressed = false;
      scene.input.on(CANCEL_UI_PRESS, () => { pressed = false; });
      box.on('pointerover', (pointer: Phaser.Input.Pointer) => {
        if (pointer.wasTouch) return;
        this.hovered = this.ids[i] ?? null;
        this.refresh();
        this.startTimer(scene);
      });
      box.on('pointerout', () => {
        pressed = false;
        if (this.hovered === this.ids[i]) this.hovered = null;
        this.refresh();
      });
      box.on('pointerdown', (_pointer: Phaser.Input.Pointer, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
        event.stopPropagation();
        pressed = true;
        if (this.clean && this.ids[i] !== undefined) sound.play('tap');
      });
      box.on('pointerup', (pointer: Phaser.Input.Pointer, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
        if (!pressed) return;
        event.stopPropagation();
        pressed = false;
        const id = this.ids[i];
        if (id === undefined) return;
        if (pointer.wasTouch && this.tapped === id) {
          this.dismiss();
          return;
        }
        this.tapped = id;
        this.refresh();
        this.startTimer(scene);
      });
      return { view, icon, box, backing };
    });
    const r = this.geo.tooltip;
    this.detailBase = { ...r };
    const bg = this.detailBacking = scene.add.graphics();
    if (!this.clean) panel(bg, { ...r, x: 0, y: 0 });
    this.name = label(scene, this.clean && layout.turned ? 24 : 20, ink, true).setOrigin(0, 0.5).setPosition(14, r.height * 0.3);
    this.effect = label(scene, this.clean && layout.turned ? 23 : this.geo.descriptionFont, ink).setOrigin(0, 0.5).setPosition(14, r.height * 0.68)
      .setWordWrapWidth(r.width - 28, true);
    this.detail = scene.add.container(r.x, r.y, [bg, this.name, this.effect]).setDepth(HELD_DEPTH).setVisible(false);
    scene.scale.on('resize', this.fit, this);
    scene.events.once('shutdown', () => {
      scene.scale.off('resize', this.fit, this);
      this.dismiss();
      // On rotation the next layout already owns the canvas size.
      if (scene.scale.height === layout.height && scene.scale.width !== layout.width) {
        scene.scale.setGameSize(layout.width, layout.height);
      }
    });
  }

  get tooltip(): BoonId | null {
    return this.hovered ?? this.tapped;
  }

  dismiss(): void {
    this.timer?.remove(false);
    this.timer = null;
    if (this.tooltip === null) return;
    this.hovered = null;
    this.tapped = null;
    this.refresh();
  }

  update(ids: readonly BoonId[]): void {
    if (ids.length === this.ids.length && ids.every((id, i) => id === this.ids[i])) return;
    this.ids = [...ids];
    this.fit();
    this.dismiss();
    this.icons.forEach(({ view, icon, box }, i) => {
      const id = ids[i];
      view.setVisible(id !== undefined);
      if (box.input) box.input.enabled = id !== undefined;
      if (id === undefined) return;
      icon.clear();
      drawBoonIcon(icon, id);
    });
  }

  contains(x: number, y: number): boolean {
    return (this.tooltip !== null && contains(this.geo.tooltip, x, y)) ||
      this.ids.some((_, i) => contains(this.geo.slots[i], x, y));
  }

  rects(): Record<string, Rect> {
    return Object.fromEntries(this.ids.map((id, i) => [`boon:${id}`, { ...this.geo.slots[i] }]));
  }

  /** Refit the actual input boxes on a pick, rotation or same-orientation resize. */
  private fit(): void {
    const scale = this.scene.scale;
    if (scale.height !== this.layout.height) return;
    const geo = heldBoonLayout(this.layout, scale.parentSize, this.clean);
    this.geo = geo;
    this.detailBase = { ...geo.tooltip };
    this.icons.forEach(({ view, icon, box }, i) => {
      const r = geo.slots[i];
      view.setPosition(r.x, r.y);
      box.setSize(r.width, r.height);
      icon.setPosition(r.width / 2, r.height / 2).setScale(this.iconScale(r));
    });
    this.paintChips();
    const width = this.ids.length > 0 ? geo.canvasWidth : this.layout.width;
    if (scale.width !== width) scale.setGameSize(width, this.layout.height);
    if (this.clean && this.tooltip !== null) this.refresh();
  }

  private startTimer(scene: Phaser.Scene): void {
    this.timer?.remove(false);
    this.timer = scene.time.delayedCall(DETAIL_MS, () => this.dismiss());
  }

  /** A's medallion holds its picture a little smaller than the old tile did. */
  private iconScale(r: Rect): number {
    return r.width / (this.clean ? 52 : 46);
  }

  /** Milestone 74: the chips in the review version's material; the one whose detail shows is lit. */
  private paintChips(): void {
    if (!this.clean) return;
    const shown = this.tooltip;
    this.icons.forEach(({ backing }, i) => {
      const r = this.geo.slots[i];
      drawRewardChip(backing!.clear(), { ...r, x: 0, y: 0 }, shown !== null && shown === this.ids[i]);
      invalidateUi(backing!);
    });
  }

  private refresh(): void {
    const id = this.tooltip;
    this.detail.setVisible(id !== null);
    for (const [i, { box }] of this.icons.entries()) {
      if (this.clean) continue;
      const active = id !== null && id === this.ids[i];
      box.setFillStyle(active ? COLORS.buttonHover : COLORS.button)
        .setStrokeStyle(1.5, active ? COLORS.buttonEdgePicked : COLORS.menuEdge);
    }
    this.paintChips();
    if (id === null) return;
    this.name.setText(BOON_NAMES[id]);
    this.effect.setText(boonDescription(id));
    if (this.clean) this.sizeDetail();
  }

  /**
   * Milestone 74: the detail box is sized to its text and never hides it. In
   * landscape it keeps its bottom edge (it sits above the dock), in portrait
   * its top.
   */
  private sizeDetail(): void {
    const { name, effect, layout } = this;
    const base = this.detailBase;
    // Milestone 76: the detail box is read at a glance mid-wave, so its text is larger than the device's smallest.
    const floor = minimumTextSize(name, REWARD_DETAIL_MIN_CSS);
    const font = (size: number) => Math.max(floor, size);
    const nameFont = font(layout.turned ? 24 : 20);
    const effectFont = font(layout.turned ? 23 : this.geo.descriptionFont);
    const side = 20;
    name.setStyle({ fontSize: nameFont, metrics: textMetrics(nameFont) }).setColor(REWARD_INK).setOrigin(0)
      .setWordWrapWidth(base.width - 2 * side, true).setPosition(side, 15);
    effect.setStyle({ fontSize: effectFont, metrics: textMetrics(effectFont) }).setColor(REWARD_INK).setOrigin(0)
      .setPosition(side, name.y + name.height + 5);
    // At the larger size an effect can take two lines; they are evened so no word is left alone.
    balance(effect, base.width - 2 * side);
    const height = Math.ceil(Math.max(base.height, effect.y + effect.height + 15));
    const box = { ...base, height, y: layout.kind === 'landscape' ? base.y + base.height - height : base.y };
    this.geo.tooltip = box;
    this.detail.setPosition(box.x, box.y);
    drawRewardDetail(this.detailBacking.clear(), { ...box, x: 0, y: 0 });
    invalidateUi(this.detailBacking);
  }
}
