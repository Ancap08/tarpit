// HUD boss bar (milestone 23, docs/SCOPE-v4.md): while the boss lives, a
// 300 x 14 bar centred at the top of the map with a dark trough, a red fill
// proportional to his hp, a 1 px cream border and his hp right-aligned
// inside ("4000 / 4000"), and his name (names.ts BOSS_NAME) in 14 px on a
// dark pill above the bar's left end. Hidden otherwise. The bar sits at
// y 24 rather than flush at the map top so the 18 px name pill fits above
// it (y 4 to 22) inside the canvas.

import type Phaser from 'phaser';
import { uiBounds } from './devicePixels';
import { enemyMaxHp, isBoss, type GameState, type Point } from '../../sim';
import { panel, THEME } from './theme';
import { ENEMY_NAMES, ENEMY_SHORT_NAMES } from '../names';
import { CLEAN_SIEGE_PHONE_HEADER, LANDSCAPE, TAXED_PORTRAIT, type Layout } from '../layout';
import type { Rect } from '../input';
import { CLEAN, battleFont, battleWeight, interLoaded, rounded, skinFor, textMetrics, woodFor } from './newTheme';
import { DeviceTextFit, minimumTextSize, textInset, textSlot } from './deviceText';
import { COLORS, FONT, HUD_FONT, TEXT } from '../palette';

export const BOSS_BAR = { x: 330, y: 24, width: 300, height: 14 } as const;
/** The name pill: 18 px tall, ending 2 px above the bar, flush with its left end. */
export const BOSS_PILL = { y: 4, height: 18, padX: 6 } as const;
export const BOSS_NAME_SIZE = 14;
export const BOSS_HP_SIZE = 11;

/** The bar's geometry: the bar, the name pill above it and the two text sizes. */
export interface BossBarGeometry {
  bar: { x: number; y: number; width: number; height: number };
  pill: { y: number; height: number; padX: number };
  nameSize: number;
  hpSize: number;
}

/**
 * Where the boss bar goes in `layout` (milestone 32b): landscape as above;
 * portrait a 360 px bar 30 px under the map's top edge, with 18 px text
 * (the hp count inside the bar), centred across the 480 px map.
 */
export function bossBarGeometry(layout: Layout): BossBarGeometry {
  if (layout.kind === 'landscape') return { bar: { ...BOSS_BAR }, pill: { ...BOSS_PILL }, nameSize: BOSS_NAME_SIZE, hpSize: BOSS_HP_SIZE };
  const m = layout.map;
  const width = 360;
  const taxed = layout === TAXED_PORTRAIT;
  return {
    bar: { x: m.x + (m.width - width) / 2, y: m.y + (taxed ? 36 : 34), width, height: taxed ? 28 : 22 },
    pill: { y: m.y + 6, height: taxed ? 28 : 26, padX: 6 },
    nameSize: taxed ? 21 : 20,
    hpSize: taxed ? 21 : 20,
  };
}

/** On a turned board the cave enters from the top. Give the boss its own
 * short plate on whichever side of that entrance has more open ground. */
export function cleanBossBarGeometry(layout: Layout, spawn: Point): BossBarGeometry {
  const phone = layout.turned;
  const entrance = layout.toScreen(spawn);
  const room = Math.max(entrance.x, layout.width - entrance.x) - 40;
  const width = phone ? (interLoaded ? Math.max(265, Math.min(310, room)) : 265) : 310;
  const x = phone
    ? entrance.x < layout.width / 2 ? Math.min(layout.width - width - 5, entrance.x + 35) : Math.max(5, entrance.x - 35 - width)
    : (layout.width - width) / 2;
  return {
    // The floating layout (milestone 63) has no header: the boss's plate takes the top edge's middle.
    bar: { x, y: (layout.frame ? 0 : layout.map.y) + (phone ? 40 : 38), width, height: phone ? 28 : 22 },
    pill: { y: (layout.frame ? 0 : layout.map.y) + 6, height: phone ? 34 : 32, padX: 9 },
    nameSize: phone ? (interLoaded ? 21 : 25) : 15,
    hpSize: phone ? 24 : 14,
  };
}

export interface BossBarInfo {
  name: string;
  /** "4000 / 4000": hp rounded up, so a live boss never shows 0. */
  hpText: string;
  /** Fill fraction in [0, 1]. */
  fraction: number;
}

/** What the boss bar shows, or null while no boss is alive. */
export function bossBarInfo(state: GameState): BossBarInfo | null {
  const boss = state.enemies.find(isBoss);
  if (!boss) return null;
  const max = boss.maxHp ?? enemyMaxHp(boss.type, state.difficulty);
  const hp = Math.max(0, boss.hp);
  return { name: ENEMY_NAMES[boss.type], hpText: `${Math.ceil(hp)} / ${max}`, fraction: Math.min(1, hp / max) };
}

/** The HUD's boss label text (hudText().boss): name and hp, or null when hidden. */
export function bossLabel(info: BossBarInfo | null): string | null {
  return info === null ? null : `${info.name} ${info.hpText}`;
}

export class BossBar {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly name: Phaser.GameObjects.Text;
  private readonly hp: Phaser.GameObjects.Text;
  private info: BossBarInfo | null = null;
  private readonly geo: BossBarGeometry;
  private readonly clean: boolean;
  private paintKey = '';
  private readonly nameFit = new DeviceTextFit();
  private readonly hpFit = new DeviceTextFit();
  private plate?: Rect;
  private nameScale = 0;

  constructor(scene: Phaser.Scene, layout: Layout = LANDSCAPE, spawn: Point = { x: 0, y: 240 }, siege = false) {
    this.clean = skinFor(scene) === 'battle';
    const modern = this.clean;
    const geo = modern ? cleanBossBarGeometry(layout, spawn) : bossBarGeometry(layout);
    if (modern && siege && layout.turned) {
      geo.bar.x = layout.width - geo.bar.width - 12;
      geo.bar.y += CLEAN_SIEGE_PHONE_HEADER - layout.map.y;
      geo.pill.y += CLEAN_SIEGE_PHONE_HEADER - layout.map.y;
    }
    const { bar: BOSS_BAR, pill: BOSS_PILL } = geo;
    this.geo = geo;
    this.g = scene.add.graphics();
    this.name = scene.add
      .text(BOSS_BAR.x + BOSS_PILL.padX, BOSS_PILL.y + BOSS_PILL.height / 2, '', {
        fontFamily: modern ? battleFont() : FONT,
        ...(modern ? { metrics: textMetrics(geo.nameSize) } : {}),
        fontSize: `${geo.nameSize}px`,
        fontStyle: modern ? battleWeight(true) : 'bold',
        color: TEXT.bossName,
      })
      .setOrigin(0, 0.5);
    this.hp = scene.add
      .text(BOSS_BAR.x + BOSS_BAR.width - 4, BOSS_BAR.y + BOSS_BAR.height / 2, '', {
        fontFamily: modern ? battleFont() : HUD_FONT,
        ...(modern ? { metrics: textMetrics(geo.hpSize) } : {}),
        fontSize: `${geo.hpSize}px`,
        fontStyle: modern ? battleWeight(true) : 'bold',
        color: TEXT.bossHp,
      })
      .setOrigin(1, 0.5);
    if (layout === TAXED_PORTRAIT) {
      const metrics = { ascent: 21, descent: 5, fontSize: 26 };
      this.name.setStyle({ metrics });
      this.hp.setStyle({ metrics });
    }
    this.setVisible(false);
  }

  private setVisible(on: boolean): void {
    this.g.setVisible(on);
    this.name.setVisible(on);
    this.hp.setVisible(on);
  }

  update(state: GameState): void {
    const info = bossBarInfo(state);
    const previousName = this.info?.name;
    this.info = info;
    if (info === null) {
      this.setVisible(false);
      return;
    }
    if (!this.clean && this.name.text !== info.name) {
      this.name.setText(info.name);
      this.name.setScale(Math.min(1, this.geo.pill.height / this.name.height));
    }
    if (this.hp.text !== info.hpText) {
      this.hp.setText(info.hpText);
      if (!this.clean) this.hp.setScale(Math.min(1, this.geo.bar.height / this.hp.height));
    }
    const { x, y, width, height } = this.geo.bar;
    const BOSS_PILL = this.geo.pill;
    const g = this.g;
    if (this.clean) {
      const pad = textInset(this.hp);
      // Expand the plate around the existing anchors when a short display
      // has too little vertical room for the minimum CSS font and its gutter.
      const minHeight = (size: number) => Math.max(size, minimumTextSize(this.hp)) + 3 + 2 * pad;
      const grow = Math.max(0, Math.ceil(minHeight(this.geo.hpSize) - height));
      const pillGrow = Math.max(0, Math.ceil(minHeight(this.geo.nameSize) - BOSS_PILL.height));
      const panelTop = BOSS_PILL.y - pillGrow / 2;
      const nameBox = { x, y: panelTop, width, height: BOSS_PILL.height + pillGrow };
      const hpBox = { x: x + 24, y: y - grow / 2, width: width - 24, height: height + grow };
      this.hp.setX(x + width - Math.max(4, pad));
      if (info.name !== previousName || pad !== this.nameScale) {
        this.nameScale = pad;
        this.name.setText(info.name);
        const slot = textSlot(this.name, nameBox);
        let fits = this.nameFit.fit(this.geo.nameSize, [slot]);
        if (!fits) {
          this.name.setText(ENEMY_SHORT_NAMES[state.enemies.find(isBoss)!.type]);
          fits = this.nameFit.fit(this.geo.nameSize, [slot]);
        }
        this.name.setVisible(fits);
      }
      const showHp = this.hpFit.fit(this.geo.hpSize, [textSlot(this.hp, hpBox)]);
      const fill = Math.round(width * info.fraction);
      const key = `${info.name}:${fill}:${showHp ? this.hp.width : 0}:${grow}:${pillGrow}`;
      if (key !== this.paintKey) {
        this.paintKey = key;
        g.clear();
        this.plate = { x, y: panelTop, width, height: y + height + grow / 2 - panelTop };
        uiBounds(g, this.plate);
        rounded(g, this.plate, CLEAN.panel, CLEAN.edge, 12);
        const length = Math.max(12, width - (showHp ? this.hp.width : 0) - 25);
        g.fillStyle(woodFor(g.scene) ? 0x2a1c0c : CLEAN.raised).fillRoundedRect(x + 9, y + height / 2 - 3, length, 6, 3);
        if (fill > 0) g.fillStyle(CLEAN.rose).fillRoundedRect(x + 9, y + height / 2 - 3, Math.max(2, length * info.fraction), 6, 3);
      }
      this.g.setVisible(true);
      this.hp.setVisible(showHp);
      return;
    }
    g.clear();
    // Name pill, sized to the name.
    panel(g, { x, y: BOSS_PILL.y, width: Math.ceil(this.name.displayWidth) + 2 * BOSS_PILL.padX, height: BOSS_PILL.height }, THEME.red);
    // Border, trough, fill.
    g.fillStyle(COLORS.bossBarEdge, 1);
    g.fillRect(x - 1, y - 1, width + 2, height + 2);
    g.fillStyle(COLORS.bossBarBg, 1);
    g.fillRect(x, y, width, height);
    const fill = Math.round(width * info.fraction);
    if (fill > 0) {
      g.fillStyle(COLORS.bossBarFill, 1);
      g.fillRect(x, y, fill, height);
    }
    this.setVisible(true);
  }

  /** The label text while shown, else null. */
  label(): string | null {
    return bossLabel(this.info);
  }
}
