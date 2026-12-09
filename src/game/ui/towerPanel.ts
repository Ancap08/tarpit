import type Phaser from 'phaser';
import {
  TARGETING_MODES,
  TOWER_DEFS,
  maxTowerLevel,
  towerAt,
  towerLevel,
  towerSellValue,
  towerUndoValue,
  type Cell,
  type GameState,
  type Point,
  type TargetingMode,
  type UpgradePath,
} from '../../sim';
import { placeBeside, type Rect } from '../input';
import { cleanBattlefield, fontPx, type Layout } from '../layout';
import { killsLabel, PANEL_TEXT, PATH_NAMES, TOWER_NAMES, targetingButtonText, towerPanelTitle } from '../names';
import { FONT, TEXT } from '../palette';
import { CLEAN, battleFont, battleWeight, interLoaded, motionClock, pressFeel, rounded, skinFor, textMetrics, woodFor } from './newTheme';
import { WOOD } from './timber';
import { PANEL } from './feel';
import { PanelMotion } from './panelMotion';
import { uiObject } from './devicePixels';
import { drawTowerShape } from '../draw/towers';
import type { TowerIcon } from '../skin/painted';
import { ink, THEME } from './theme';
import { Button } from './button';
import { STACK_GAP, STACK_PAD } from './geometry';
import { DeviceTextFit, minimumTextSize, textInset, textSlot } from './deviceText';
import { getPathChoices, towerPanelSize, UPGRADE_PATHS, type PathChoice } from './towerPanelModel';

export interface TowerPanelHandlers {
  onUpgrade: (path?: UpgradePath) => void;
  onUndoUpgrade: () => void;
  onSell: () => void;
  onTarget: (next: TargetingMode) => void;
  onClose: () => void;
  /** Milestone 64: a press landed on an upgrade that is greyed for want of gold. */
  onShort?: () => void;
}

interface Row {
  key: string;
  button: Button;
  path?: PathChoice;
}

/** The room kept under the panel beside the siege controls (the travel of the arrival before milestone 64; the rise is now PANEL.risePx in feel.ts). */
const ARRIVAL_OFFSET = 17;

/** Use the nearest position whose swept bounds clear every fixed control. */
function clearSiegeControls(preferred: Rect, field: Rect, controls: Rect[], travel: number): Rect | undefined {
  const gap = 4;
  const { width, height } = preferred;
  const minX = field.x + gap, maxX = field.x + field.width - width - gap;
  const minY = field.y + gap, maxY = field.y + field.height - height - travel - gap;
  if (maxX < minX || maxY < minY) return undefined;
  const x = Math.max(minX, Math.min(maxX, preferred.x));
  const y = Math.max(minY, Math.min(maxY, preferred.y));
  const blocked = (left: number, top: number) => controls.some(r =>
    left < r.x + r.width + gap && left + width + gap > r.x &&
    top < r.y + r.height + gap && top + height + travel + gap > r.y);
  if (!blocked(x, y)) return { x, y, width, height };
  const xs = [x], ys = [y];
  for (const control of controls) {
    xs.push(control.x - width - gap, control.x + control.width + gap);
    ys.push(control.y - height - travel - gap, control.y + control.height + gap);
  }
  let best: Point | undefined;
  let distance = Infinity;
  for (const left of xs) for (const top of ys) {
    if (left < minX || left > maxX || top < minY || top > maxY) continue;
    if (blocked(left, top)) continue;
    const candidateDistance = (left - x) ** 2 + (top - y) ** 2;
    if (candidateDistance < distance) {
      best = { x: left, y: top };
      distance = candidateDistance;
    }
  }
  return best && { ...best, width, height };
}

type Extra = Phaser.GameObjects.Text | Phaser.GameObjects.Graphics | Phaser.GameObjects.Image;

export class TowerPanel {
  private readonly backing: Phaser.GameObjects.Rectangle;
  private readonly upgrade: Button;
  private readonly undo: Button;
  private readonly sell: Button;
  private readonly target: Button;
  private readonly closeButton: Button;
  private readonly pathTitleY: number;
  private readonly pathButtons: Record<UpgradePath, Button>;
  private readonly allButtons: Button[];
  private readonly titleText: Phaser.GameObjects.Text;
  private readonly killsText: Phaser.GameObjects.Text;
  private readonly pathText: Record<UpgradePath, { description: Phaser.GameObjects.Text; reason: Phaser.GameObjects.Text }>;
  private at: Cell | null = null;
  private mode: TargetingMode = 'first';
  private activeRows: Row[] = [];
  private placed: Rect | null = null;
  private readonly clean: boolean;
  /** Milestone 76: upright, the panel's words are cream on its timber. */
  private readonly timber: boolean;
  /** Milestone 76: its buttons are parchment (both ways up on a phone), so the words on them are in ink. */
  private readonly parchment: boolean;
  private readonly paper?: Phaser.GameObjects.Graphics;
  private readonly illustration?: Phaser.GameObjects.Graphics;
  private readonly portraits?: Map<string, Phaser.GameObjects.Image>;
  private portrait?: Phaser.GameObjects.Image;
  private readonly pathHeading?: Phaser.GameObjects.Text;
  private readonly clock?: () => number;
  private openedAt = -Infinity;
  /** Milestone 64: the panel slides and fades in and out (new interface, not test mode). */
  private readonly motion: PanelMotion;
  /** What the panel draws besides its buttons, and where each stood when the panel began to leave. */
  private leaveBase: { object: Extra; y: number }[] = [];
  private leaveFrom = 0;
  /** The upgrade choices that are greyed for want of gold (a press on one shakes the Gold number). */
  private readonly shortPaths = new Set<UpgradePath>();
  private paintKey = '';
  private currentTitle: string | null = null;
  private readonly titleFit = new DeviceTextFit();
  private readonly metaFit = new DeviceTextFit();
  private readonly headingFit = new DeviceTextFit();
  private readonly pathFit = new DeviceTextFit();
  private readonly descriptionFit = new DeviceTextFit();
  private readonly reasonFit = new DeviceTextFit();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly layout: Layout,
    handlers: TowerPanelHandlers,
    private readonly towerIcon?: TowerIcon,
  ) {
    this.clean = skinFor(scene) === 'battle';
    this.parchment = this.clean && woodFor(scene);
    this.timber = this.parchment && layout.turned;
    this.clock = motionClock(scene);
    const f = (px: number) => fontPx(layout, layout.kind === 'portrait' ? Math.max(this.clean ? 24 : 20, px) : px);
    const rect = { x: 0, y: 0, width: 1, height: 1 };
    const portrait = layout.kind === 'portrait';
    this.backing = scene.add.rectangle(0, 0, 1, 1, THEME.paper)
      .setOrigin(0).setStrokeStyle(2, THEME.brass).setVisible(false);
    if (this.clean) {
      this.paper = scene.add.graphics().setName('clean-tower-panel').setVisible(false);
      this.illustration = scene.add.graphics().setVisible(false);
      if (towerIcon) this.portraits = new Map();
    }
    this.upgrade = new Button(scene, rect, PANEL_TEXT.upgrade, () => handlers.onUpgrade(), { fontSize: f(16), right: '', primary: this.clean, onDenied: () => handlers.onShort?.() });
    this.undo = new Button(scene, rect, PANEL_TEXT.undoUpgrade, handlers.onUndoUpgrade, { fontSize: f(14), right: '' });
    this.sell = new Button(scene, rect, PANEL_TEXT.sell, handlers.onSell, {
      fontSize: f(16), right: '', labelInset: 6, priceFallback: this.clean ? 'remove' : undefined,
    });
    this.target = new Button(scene, rect, targetingButtonText('first'), () => handlers.onTarget(nextMode(this.mode)), {
      fontSize: f(this.clean ? 14 : 13), icon: this.clean ? 'target' : undefined,
      wrap: this.clean && interLoaded && portrait,
    });
    this.closeButton = new Button(scene, rect, this.clean ? '' : '×', handlers.onClose, {
      fontSize: portrait ? '30px' : '24px', icon: this.clean ? 'close' : undefined,
    });
    this.pathTitleY = this.clean ? (portrait ? 23 : 20) : portrait ? 20 : 15;
    const pathButton = (path: UpgradePath) => new Button(scene, rect, '', () => handlers.onUpgrade(path), {
      right: '',
      fontSize: portrait ? (this.clean ? '26px' : '22px') : '17px',
      icon: this.clean ? path === 'A' ? 'target' : 'volley' : undefined,
      upgradeRow: this.clean,
      coinColor: this.parchment ? WOOD.coin : undefined,
      grouped: this.clean, semibold: true,
      labelInset: this.clean ? (portrait ? 72 : 58) : undefined,
      labelY: this.pathTitleY,
      sound: null,
      onDenied: () => { if (this.shortPaths.has(path)) handlers.onShort?.(); },
    });
    this.pathButtons = { A: pathButton('A'), B: pathButton('B') };
    this.allButtons = [this.upgrade, this.undo, this.sell, this.target, this.closeButton, this.pathButtons.A, this.pathButtons.B];
    for (const button of this.allButtons) button.setShown(false);

    const caption = (size: string, color: string, bold = false, semibold = bold) => scene.add.text(0, 0, '', {
      fontFamily: this.clean ? battleFont() : FONT, fontSize: size, color, fontStyle: this.clean ? battleWeight(semibold, bold ? 'bold' : 'normal') : bold ? 'bold' : 'normal',
      ...(this.clean ? { metrics: textMetrics(parseFloat(size)) } : {}),
    }).setOrigin(0, 0.5).setVisible(false);
    this.titleText = caption(portrait ? (this.clean ? '29px' : '22px') : this.clean ? '23px' : '17px',
      this.timber ? WOOD.cream : this.clean ? CLEAN.ink : ink, true);
    // On the timber plate (both ways up) the small captions are cream: the dark glass's mint was 4.3:1 on timber.
    if (this.clean) this.pathHeading = caption(f(14), this.parchment ? WOOD.cream : CLEAN.subdued, true, false).setText(PANEL_TEXT.chooseUpgrade);
    this.killsText = caption(f(14), this.parchment ? WOOD.cream : this.clean ? CLEAN.subdued : ink, true, false);
    const pathCaption = () => ({
      description: caption(portrait ? (this.clean ? '23px' : '20px') : '15px', this.clean ? CLEAN.subdued : TEXT.button).setOrigin(0).setWordWrapCallback((line, label) =>
        label.basicWordWrap(line.replace('. ', '.\n'), label.context, label.style.wordWrapWidth ?? Infinity)),
      reason: caption(portrait ? (this.clean ? '23px' : '20px') : '14px', this.parchment ? WOOD.inkRedDeep : this.clean ? CLEAN.gold : TEXT.buttonDisabled).setOrigin(0),
    });
    this.pathText = { A: pathCaption(), B: pathCaption() };
    this.motion = new PanelMotion(scene, this.clean ? pressFeel(scene) : 'none',
      () => this.allButtons, (offset, alpha) => this.placeMotion(offset, alpha), () => this.hideAll(), true);
  }

  /** How far the rise has come, 0 to 1; 1 where nothing travels (reduced motion, test mode, the old interface). */
  get arrival(): number {
    return this.clock ? Math.min(1, (this.clock() - this.openedAt) / PANEL.inMs) : 1;
  }

  private extras(): Extra[] {
    const texts = Object.values(this.pathText).flatMap(({ description, reason }) => [description, reason]);
    return [this.paper, this.illustration, this.portrait, this.pathHeading, this.titleText, this.killsText, ...texts]
      .filter(object => object !== undefined);
  }

  private placeMotion(offset: number, alpha: number): void {
    for (const object of this.extras()) object.setAlpha(alpha);
    // Coming in, update() places everything from the motion's offset. Going out, nothing else moves these.
    if (this.motion.leaving) for (const { object, y } of this.leaveBase) object.setY(y + offset - this.leaveFrom);
  }

  get cell(): Cell | null {
    return this.at;
  }

  get rect(): Rect | null {
    return this.placed;
  }

  open(cell: Cell, state: GameState): void {
    this.motion.enter();
    this.at = cell;
    this.placed = null;
    this.openedAt = this.clock?.() ?? -Infinity;
    this.update(state);
  }

  /** Closed at once for every rule and tap; in the new interface the picture drops and fades out behind it. */
  close(): void {
    if (this.at === null) return;
    this.at = null;
    this.placed = null;
    this.activeRows = [];
    this.currentTitle = null;
    this.leaveFrom = this.motion.pose.offset;
    this.leaveBase = this.extras().map(object => ({ object, y: object.y }));
    this.motion.leave();
  }

  private hideAll(): void {
    this.backing.setVisible(false);
    this.paper?.setVisible(false);
    this.illustration?.setVisible(false);
    this.portrait?.setVisible(false);
    this.pathHeading?.setVisible(false);
    for (const button of this.allButtons) button.setShown(false);
    this.titleText.setVisible(false);
    this.killsText.setVisible(false);
    for (const { description, reason } of Object.values(this.pathText)) {
      description.setVisible(false);
      reason.setVisible(false);
    }
  }

  /** Refresh affordability, and refit the panel when its rows or display scale change. */
  update(state: GameState, siegeControls?: { reserved: Rect[]; quartering?: Rect }): void {
    if (this.at === null) return;
    const tower = towerAt(state, this.at);
    if (!tower) return;
    const level = towerLevel(tower);
    const undo = state.phase === 'setup' ? towerUndoValue(tower) : 0;
    const rows: Row[] = [];
    if (level === 1 && level < maxTowerLevel(state)) {
      const cost = TOWER_DEFS[tower.type].upgradeCost;
      this.upgrade.set(PANEL_TEXT.upgrade, state.gold >= cost, String(cost));
      rows.push({ key: 'upgrade', button: this.upgrade });
    }
    const paths = getPathChoices(tower, state);
    this.shortPaths.clear();
    for (const path of paths) {
      if (path.disabledReason !== null && path.price > state.gold) this.shortPaths.add(path.path);
      const button = this.pathButtons[path.path];
      button.set(path.name, path.disabledReason === null, String(path.price));
      rows.push({ key: `path:${path.path}`, button, path });
    }
    if (undo > 0) {
      this.undo.set(PANEL_TEXT.undoUpgrade, true, `+${undo}`);
      rows.push({ key: 'undo', button: this.undo });
    }
    this.sell.set(tower.locked ? PANEL_TEXT.sell : PANEL_TEXT.remove, true, `+${towerSellValue(tower)}`);
    this.mode = tower.targeting;
    this.target.set(targetingButtonText(tower.targeting), true);
    const sell = { key: 'sell', button: this.sell }, target = { key: 'target', button: this.target };
    if (this.clean) rows.push(target, sell);
    else rows.push(sell, target);
    this.activeRows = rows;

    const portrait = this.layout.kind === 'portrait';
    const scale = portrait || this.scene.sys.game.device.input.touch
      ? Math.max(this.scene.scale.displayScale.x, this.scene.scale.displayScale.y)
      : 0;
    const legacy = towerPanelSize(this.layout, level, rows.length, paths.length, scale);
    const pad = this.clean ? (portrait ? 14 : 12) : STACK_PAD;
    const rowGap = this.clean ? (portrait ? 10 : 7) : STACK_GAP;
    const map = this.layout.map;
    const centre = this.layout.cellCenter(this.at);
    const edge = centre.x < map.x + 38 ? -1 : centre.x > map.x + map.width - 38 ? 1 : 0;
    const atCap = !!state.level && level >= maxTowerLevel(state);
    const separateCap = this.clean && interLoaded && atCap;
    // A tall upgrade choice drawer may sit beside the selected edge tower.
    const edgeWidth = interLoaded ? (paths.length ? 438 : 456) : 418;
    const normalWidth = this.clean ? (portrait ? (edge ? edgeWidth : 456) : 382) : legacy.width;
    // Quartering leaves a clear lane on the left of the portrait field.
    const width = portrait && siegeControls?.quartering
      ? Math.min(normalWidth, siegeControls.quartering.x - 8) : normalWidth;
    const close = this.clean ? Math.max(45, legacy.close) : legacy.close;
    const rowHeight = this.clean ? Math.max(45, legacy.rowHeight) : legacy.rowHeight;
    const pathHeight = this.clean ? Math.max(rowHeight, portrait ? 104 : 80) : legacy.pathHeight;
    const metaSize = portrait ? 24 : 14;
    const capLine = separateCap ? textMetrics(Math.max(metaSize, minimumTextSize(this.killsText))).fontSize : 0;
    const titleAreaHeight = portrait ? 104 : 79 + (separateCap ? 6 : 0);
    const header = this.clean ? titleAreaHeight + (paths.length ? 34 : 0) : legacy.header;
    const buttonWidth = this.clean ? width - 2 * pad : legacy.buttonWidth;
    const rowCount = this.clean ? rows.length - 1 : rows.length - (level > 1 ? 1 : 0);
    const baseHeight = this.clean ? 2 * pad + header + (rowCount - 1) * rowGap
      + (rowCount - paths.length) * rowHeight + paths.length * pathHeight : legacy.height;
    // Both headings use the same type. Measure it before placing the wrapped captions.
    const captionGap = (this.clean ? 2.25 : 2) * this.scene.scale.displayScale.y;
    const titleHeight = this.clean ? (portrait ? 29 : 20) : this.pathButtons.A.labelObjects[0].height;
    const descriptionTop = Math.ceil(this.pathTitleY + titleHeight / 2 + captionGap);
    const extraHeight = { A: 0, B: 0 };
    const wrap = buttonWidth - (this.clean ? (portrait ? 83 : 69) : 20);
    const captionSize = portrait ? 23 : 15;
    const reasonSize = portrait ? 23 : 14;
    for (const choice of paths) {
      const { description, reason } = this.pathText[choice.path];
      if (!this.clean && description.style.wordWrapWidth !== wrap) description.setWordWrapWidth(wrap);
      if (description.text !== choice.description) description.setText(choice.description);
      if (this.clean && reason.text !== (choice.disabledReason ?? '')) reason.setText(choice.disabledReason ?? '');
    }
    const showDescriptions = !this.clean || this.descriptionFit.fit(captionSize, paths.map(({ path }) =>
      ({ label: this.pathText[path].description, width: wrap, height: 3 * (captionSize + 4), wrap: true })));
    const showReasons = !this.clean || this.reasonFit.fit(reasonSize, paths.map(({ path }) =>
      ({ label: this.pathText[path].reason, width: wrap, height: 2 * (reasonSize + 4), wrap: true })));
    for (const choice of paths) {
      const { description, reason } = this.pathText[choice.path];
      const reasonHeight = this.clean ? showReasons && choice.disabledReason ? reason.height + captionGap : 0
        : reason.getTextMetrics().fontSize + captionGap;
      const contentHeight = descriptionTop + (showDescriptions ? description.height : 0) + reasonHeight + captionGap;
      extraHeight[choice.path] = Math.max(0, Math.ceil(contentHeight) - pathHeight);
    }
    const height = baseHeight + extraHeight.A + extraHeight.B;
    if (this.placed?.width !== width || this.placed.height !== height) {
      const m = this.layout.map;
      const bottom = m.y + m.height - height - 8;
      const location = this.clean && portrait
        ? {
          x: edge === 1 ? m.x + 9 : edge === -1 ? m.x + m.width - width - 9 : m.x + (m.width - width) / 2,
          y: centre.y + 20 < bottom ? bottom : Math.max(m.y + 8, centre.y - height - 26),
        }
        : placeBeside(centre, width, height, state.map, this.layout);
      this.placed = { ...location, width, height };
      if (!this.clean) this.backing.setPosition(location.x, location.y).setSize(width, height).setVisible(true);
    }
    let travel = ARRIVAL_OFFSET;
    if (siegeControls) {
      const { reserved } = siegeControls;
      const field = cleanBattlefield(this.layout, true);
      const roomy = { ...field, height: this.layout.height - field.y };
      const place = clearSiegeControls(this.placed, field, reserved, travel);
      if (place) this.placed = place;
      else {
        travel = 0;
        this.placed = clearSiegeControls(this.placed, field, reserved, travel)
          ?? clearSiegeControls(this.placed, roomy, reserved, travel) ?? this.placed;
      }
    }
    const { x, y } = this.placed;
    const left = x + pad;
    const offset = this.clean && travel ? this.motion.pose.offset : 0;
    if (this.paper) {
      const key = `${x}:${y}:${width}:${height}:${tower.type}:${level}`;
      if (this.paintKey !== key) {
        this.paintKey = key;
        const g = this.paper.clear();
        rounded(g, this.placed, CLEAN.panel, CLEAN.edge, 29);
        g.fillStyle(this.timber ? WOOD.brass : 0x72918a).fillRect(x + width / 2 - 26, y + 7, 52, 3);
        const tile = { x: left, y: y + 24, width: portrait ? 71 : 54, height: portrait ? 62 : 48 };
        const art = this.illustration!.clear();
        rounded(art, tile, CLEAN.raised, CLEAN.raised, 13);
        if (!this.towerIcon) drawTowerShape(art, tower.type,
          { x: tile.x + tile.width / 2, y: tile.y + tile.height / 2 }, -Math.PI / 2, level > 1);
      }
      this.paper.setY(offset).setVisible(true);
      this.illustration!.setY(offset).setVisible(true);
      if (this.portraits) {
        this.portrait?.setVisible(false);
        let image = this.portraits.get(tower.type);
        if (!image) {
          image = uiObject(this.towerIcon!(tower.type, portrait ? 61 : 46, portrait ? 51 : 40));
          this.scene.children.moveAbove(image, this.illustration!);
          this.portraits.set(tower.type, image);
        }
        this.portrait = image.setPosition(left + (portrait ? 35.5 : 27), y + offset + (portrait ? 55 : 48)).setVisible(true);
      }
      this.pathHeading!.setPosition(left + 4, y + offset + pad + header - 17);
      this.pathHeading!.setVisible(paths.length > 0 && this.headingFit.fit(portrait ? 24 : 14,
        [textSlot(this.pathHeading!, { x, y: y + offset, width, height: pad + header + textInset(this.pathHeading!) })]));
    }
    this.closeButton.setSize(close, close);
    this.closeButton.moveTo(x + width - pad - close, y + pad);
    this.closeButton.setVisualOffset(offset);
    this.closeButton.setShown(true);

    this.currentTitle = level > 1 ? towerPanelTitle(tower.type, level, tower.path) : null;
    const name = tower.path ? PATH_NAMES[tower.type][tower.path] : TOWER_NAMES[tower.type];
    const title = this.clean && (level < 3 || interLoaded) ? name : towerPanelTitle(tower.type, level, tower.path);
    if (this.titleText.text !== title) this.titleText.setText(title);
    const titleX = this.clean ? left + (portrait ? 82 : 65) : left;
    this.titleText.setPosition(titleX, y + pad + (this.clean ? 49 + capLine : portrait ? 13 : 9) + offset)
      .setVisible(this.clean || level > 1);
    const titleWidth = width - (titleX - x) - close - pad - 5;
    const kills = killsLabel(tower.kills ?? 0, atCap, separateCap ? '\n' : undefined);
    const meta = this.clean ? PANEL_TEXT.towerMeta(level, kills) : kills;
    if (this.killsText.text !== meta) this.killsText.setText(meta);
    this.killsText.setPosition(titleX, y + pad + (this.clean ? 19 + capLine / 2 : level > 1 ? (portrait ? 39 : 29) : header / 2 - 2) + offset)
      .setVisible(true);
    if (this.clean) {
      const area = { x, y: y + offset, width: titleX - x + titleWidth, height: pad + titleAreaHeight };
      const top = this.killsText.y + (portrait ? 13.5 : 8.5) + capLine / 2 - textInset(this.titleText);
      const titleBox = { ...area, y: top, height: y + offset + area.height - top };
      this.titleText.setVisible(this.titleFit.fit(portrait ? 29 : 23, [textSlot(this.titleText, titleBox, true)]));
      this.killsText.setVisible(this.metaFit.fit(metaSize, [textSlot(this.killsText, area)]));
    }

    // Below Close, Sell and Target can share the panel's full inner width.
    const innerWidth = width - 2 * pad;
    const sellShare = this.clean && interLoaded && portrait ? 0.46 : 0.43;
    const split = this.clean || level > 1 ? Math.round(innerWidth * sellShare) : 0;
    let top = y + pad + header;
    for (const { key, button, path } of rows) {
      const h = path ? pathHeight + extraHeight[path.path] : rowHeight;
      const isFirst = split > 0 && key === (this.clean ? 'target' : 'sell');
      const isSecond = split > 0 && key === (this.clean ? 'sell' : 'target');
      const firstWidth = this.clean ? innerWidth - split - rowGap : split;
      button.setSize(isFirst ? firstWidth : isSecond ? innerWidth - firstWidth - rowGap : buttonWidth, h);
      button.moveTo(isSecond ? left + firstWidth + rowGap : left, top);
      button.setVisualOffset(offset);
      if (path) {
        const { description, reason } = this.pathText[path.path];
        const hint = path.disabledReason ?? '';
        // On parchment: the soft ink on a choice you can take, a darker ink on the dimmed one you cannot (4.8:1).
        const color = this.parchment ? button.isEnabled ? WOOD.inkSoft : WOOD.inkLocked : this.clean ? CLEAN.subdued : button.isEnabled ? TEXT.button : TEXT.buttonDisabled;
        if (description.style.color !== color) description.setColor(color);
        if (reason.text !== hint) reason.setText(hint);
        description.setPosition(left + (this.clean ? (portrait ? 72 : 58) : 10), top + descriptionTop + offset);
        reason.setPosition(left + (this.clean ? (portrait ? 72 : 58) : 10), description.y + (showDescriptions ? description.height : 0) + captionGap);
      }
      if (!isFirst) top += h + rowGap;
    }
    for (const b of this.allButtons) b.setShown(b === this.closeButton || rows.some((row) => row.button === b));
    if (this.clean) Button.fitGroup(this.pathFit, paths.map(choice => this.pathButtons[choice.path]));
    for (const path of UPGRADE_PATHS) {
      const choice = rows.find((row) => row.path?.path === path)?.path;
      const { description, reason } = this.pathText[path];
      description.setVisible(choice !== undefined && showDescriptions);
      reason.setVisible(choice !== undefined && choice.disabledReason !== null && showReasons);
    }
    this.motion.reapply();
  }

  rects(): Record<string, Rect> {
    if (!this.placed) return {};
    return Object.fromEntries([
      ['panel:close', this.closeButton.rect],
      ...this.activeRows.map(({ key, button }) => [`panel:${key}`, button.rect]),
    ]);
  }

  get upgradeText(): string | null {
    return this.activeRows.find(({ key }) => key === 'upgrade' || key === 'undo')?.button.text ?? null;
  }

  get choices(): PathChoice[] {
    return this.activeRows.flatMap(({ path }) => path ? [path] : []);
  }

  get title(): string | null {
    return this.clean ? this.currentTitle : this.placed && this.titleText.visible ? this.titleText.text : null;
  }

  get sellText(): string | null {
    return this.placed ? this.sell.text : null;
  }

  get killsLine(): string | null {
    return this.placed ? (this.clean ? this.killsText.text.split(' · ').at(-1)! : this.killsText.text) : null;
  }

  get targetText(): string | null {
    return this.placed ? this.target.text : null;
  }
}

/** The mode after `mode` in the cycle first -> last -> strongest -> first. */
export function nextMode(mode: TargetingMode): TargetingMode {
  return TARGETING_MODES[(TARGETING_MODES.indexOf(mode) + 1) % TARGETING_MODES.length];
}
