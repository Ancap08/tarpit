import type Phaser from 'phaser';
import type { Rect } from '../input';
import type { HudMetrics } from '../hud';
import { CLEAN_ACTION_H, CLEAN_BUILD_H, CLEAN_DOCK_GAP, CLEAN_HEADER_INSET, cleanBattlefield, floatingControls, type Layout } from '../layout';
import { HUD_STAT_LABELS } from '../names';
import { CLEAN, feelClock, glyph, interLoaded, line, motionClock, pressFeel, roundPoints, sans } from './newTheme';
import { DENY, denyShown, goldCountMs, goldShown, shakeX, type PressFeel } from './feel';
import { DeviceTextFit, textInset, textSlot } from './deviceText';
import { uiBounds } from './devicePixels';
import { coin, heart, parchment, pennant, stud, WOOD } from './timber';

const PHONE_PAD = 15;
const PHONE_CAPTION = 21;
const PHONE_TITLE = 23;
export const PHONE_TOP_CONTROL_CENTER = 27;

/**
 * Milestone 76, the upright phone in timber: mute and pause
 * are iron discs this large on the header's top row, centred this far down
 * their tap boxes (which reach down over the stats row); the Special
 * button's label sits under its jewel.
 */
const UPRIGHT_DISC = { y: 23, r: 21 } as const;
export const UPRIGHT_SPECIAL_LABEL_Y = 69;
/** How far above the header's bottom edge the room for the "Next" tag ends (inside the brass edge). */
export const UPRIGHT_TAG_FOOT = 8;
/** The parchment behind each upright stat: its height, and how far it starts left of its caption's icon. */
export const UPRIGHT_CHIP_H = 32;
const UPRIGHT_CHIP_LEAD = 5;
/** How far short of the next column each strip ends: the gap between two strips is this less the lead. */
const UPRIGHT_CHIP_TAIL = 9;

/** Milestone 76: the disc a top control of the upright header is drawn in, from its box's top left. */
export function uprightTopPlate(box: Rect): Rect {
  const { y, r } = UPRIGHT_DISC;
  return { x: box.width / 2 - r, y: y - r, width: 2 * r, height: 2 * r };
}

/** The floating layout's stats plate: the Lives number's place from the plate's left edge, and the two rows' centres from its top. */
const FLOAT_GOLD_X = 44;
const FLOAT_LIVES_X = 164;
const FLOAT_WAVE_X = 36;
const FLOAT_ROW_1 = 25;
const FLOAT_ROW_2 = 58;
/** Gold is the hero number; lives and the wave are smaller. */
const FLOAT_GOLD = 30;
const FLOAT_STAT = 22;
/** Where the wave's studs begin, from the plate's left edge. */
const FLOAT_PIPS_X = 104;

/**
 * Milestone 63, the floating layout (layout.ts floatingControls): a small
 * stats plate top left, mute and pause top right, the tower cards bottom
 * left, the wave controls bottom right and the "Next" tag between them.
 */
function floatingHudMetrics(layout: Layout, base: HudMetrics): HudMetrics {
  const float = floatingControls(layout);
  const { stats, middle, cheat, cardsPlate } = float;
  return {
    ...base,
    bands: [stats, { x: 0, y: cardsPlate.y - 2, width: layout.width, height: layout.height - cardsPlate.y + 2 }],
    lines: [],
    statY: stats.y + FLOAT_ROW_1,
    statSize: `${FLOAT_STAT}px`,
    goldX: stats.x + FLOAT_GOLD_X,
    gold: { x: stats.x, y: stats.y, width: FLOAT_LIVES_X - 32, height: 46 },
    preview: { x: middle.x + 10, y: middle.y + 4, width: middle.width - 20, originY: 0 },
    cheat: { x: cheat.x + cheat.width - 6, y: cheat.y + cheat.height / 2, size: '14px', originX: 1 },
    mute: float.mute,
    pause: float.pause,
    special: float.special,
    start: float.start,
    speed: float.speed,
    specialFont: '20px',
    startFont: '24px',
    callFont: '22px',
    menu: { left: float.special.x, top: float.controlsPlate.y, size: base.menu.size, font: '16px' },
    barTop: float.cards[0].y,
    float,
  };
}

export function cleanHudMetrics(layout: Layout, base: HudMetrics, siege = false): HudMetrics {
  if (layout.frame) return floatingHudMetrics(layout, base);
  const phone = layout.turned;
  const dockY = layout.map.y + layout.map.height;
  const barTop = dockY + (phone ? CLEAN_DOCK_GAP : 23);
  const controlsY = phone ? barTop + CLEAN_BUILD_H + CLEAN_DOCK_GAP : barTop;
  const height = phone ? CLEAN_ACTION_H : 65;
  const headerBottom = cleanBattlefield(layout, siege).y;
  const head = { x: 8, y: CLEAN_HEADER_INSET, width: layout.width - 16, height: headerBottom - CLEAN_HEADER_INSET };
  const gutter = phone ? PHONE_PAD : 12;
  const buttons = phone ? CLEAN_ACTION_H : 53;
  const controlsX = head.x + head.width - 2 * buttons - (phone ? PHONE_PAD : 6);
  const previewY = siege ? 83 : layout.map.y - 57;
  const [gold] = phoneColumns(head);
  const phoneControls = (fraction: number) => Math.floor(layout.width * fraction);
  const specialW = phoneControls(.31);
  const speedX = layout.width - CLEAN_ACTION_H - 8;
  return {
    ...base,
    bands: [head, { x: 0, y: dockY, width: layout.width, height: layout.height - dockY }],
    lines: [],
    statY: head.y + (phone ? 63 : 66),
    statSize: phone ? '26px' : '29px',
    goldX: phone ? gold.valueX : head.x + gutter,
    gold: phone ? { x: gold.left, y: head.y + 43, width: gold.width, height: 38 }
      : { x: head.x + 5, y: head.y + 29, width: 121, height: 45 },
    preview: phone ? { x: head.x + gutter, y: previewY, width: head.width - 2 * gutter, originY: 0 }
      : { x: 399, y: head.y + (siege ? 49 : 43), width: siege ? controlsX - 407 : 226, originY: 0 },
    cheat: { x: phone ? head.x + head.width - gutter : 933, y: siege ? phone ? 180 : 96 : phone ? previewY + 13 : head.y + 73,
      size: phone ? '21px' : '14px', originX: 1 },
    mute: { x: controlsX, y: head.y + (phone ? 3 : 6), width: buttons, height: buttons },
    pause: { x: controlsX + buttons, y: head.y + (phone ? 3 : 6), width: buttons, height: buttons },
    special: { x: phone ? 8 : 618, y: controlsY, width: phone ? specialW : 133, height },
    start: { x: phone ? specialW + 13 : 757, y: controlsY, width: phone ? speedX - specialW - 18 : 141, height },
    speed: { x: phone ? speedX : 904, y: controlsY, width: phone ? CLEAN_ACTION_H : 54, height },
    specialFont: phone ? '25px' : '15px',
    startFont: phone ? '25px' : '15px',
    callFont: interLoaded ? (phone ? '25px' : '15px') : phone ? '24px' : '14px',
    menu: { left: phone ? 10 : 618, top: dockY, size: base.menu.size, font: phone ? '25px' : '16px' },
    barTop,
  };
}

function phoneColumns(head: HudMetrics['bands'][number]) {
  const measure = head.width - 2 * PHONE_PAD;
  let left = head.x + PHONE_PAD;
  return [
    { share: .30, offset: 88 },
    { share: .24, offset: 90 },
    { share: .32, offset: 96 },
  ].map(({ share, offset }) => {
    const width = Math.floor(measure * share);
    const column = { left, width, valueX: left + offset };
    left += width;
    return column;
  });
}

/** Right-hand slot of the tax row, shared by the tax line and permit tally. */
export function permitSlot(m: HudMetrics): HudMetrics['bands'][number] {
  const width = 164;
  return { x: m.preview.x + m.preview.width - width, y: m.preview.y - 36, width, height: 40 };
}

export function statColumns(m: HudMetrics): number[] {
  if (m.float) return [m.goldX, m.float.stats.x + FLOAT_LIVES_X, m.float.stats.x + FLOAT_WAVE_X];
  if (m.portrait) return phoneColumns(m.bands[0]).map(column => column.valueX);
  const width = 355;
  return [m.goldX, m.goldX + Math.floor(width * .30), m.goldX + Math.floor(width * .60)];
}

/** A stud for each wave: brass once fought, a green one for this wave, an empty hole for those to come. */
function studRow(g: Phaser.GameObjects.Graphics, left: number, cy: number, pitch: number, radius: number, current: number, total: number): void {
  for (let i = 0; i < total; i++) {
    const cx = left + (i + .5) * pitch;
    if (i + 1 < current) stud(g, cx, cy, radius);
    else if (i + 1 === current) {
      g.fillStyle(WOOD.shadow).fillCircle(cx, cy, radius + 2.2).fillStyle(WOOD.brassBright).fillCircle(cx, cy, radius + 1.2)
        .fillStyle(WOOD.flagLit).fillCircle(cx, cy, radius);
    } else g.fillStyle(WOOD.shadow, 0.75).fillCircle(cx, cy, radius).fillStyle(WOOD.timberDark).fillCircle(cx, cy + 0.6, radius - 0.9);
  }
}

/** Milestone 64: the Gold number while it counts up, and while it counts down or was refused. */
const GOLD_RISING = '#fff3c9';
const GOLD_FALLING = '#ff8d8f';

export class CleanReadouts {
  private readonly name: Phaser.GameObjects.Text;
  private readonly captions: Phaser.GameObjects.Text[];
  private readonly nameFit = new DeviceTextFit();
  private readonly captionFit = new DeviceTextFit();
  private readonly valueFit = new DeviceTextFit();
  private readonly heroFit = new DeviceTextFit();
  private readonly pips: Phaser.GameObjects.Graphics;
  private readonly clock?: () => number;
  private readonly rolls = new Map<Phaser.GameObjects.Text, number>();
  /** The floating layout's stats are on two rows: each number's own resting y. */
  private readonly rest = new Map<Phaser.GameObjects.Text, number>();
  private current = -1;
  private total = -1;
  /** Milestone 64: the Gold number counts to its figure and answers a refusal for want of gold. */
  private readonly feel: PressFeel;
  private readonly feelNow?: () => number;
  private goldFrom = 0;
  private goldTo: number | null = null;
  private goldAt = -Infinity;
  private goldX: number | null = null;
  private shortAt = -Infinity;

  constructor(scene: Phaser.Scene, private readonly m: HudMetrics, paint: Phaser.GameObjects.Graphics) {
    this.clock = motionClock(scene);
    this.feel = pressFeel(scene);
    this.feelNow = feelClock(scene);
    const phone = m.portrait;
    const { y, x, width } = m.bands[0];
    const nameX = phone ? x + PHONE_PAD : m.goldX;
    this.name = sans(scene, nameX, y + (phone ? 3 + PHONE_TOP_CONTROL_CENTER : 6), '', phone ? PHONE_TITLE : 14, phone ? CLEAN.ink : CLEAN.subdued, true, 'normal')
      .setOrigin(0, phone ? .5 : 0).setWordWrapWidth(phone ? m.mute.x - nameX - 10 : 355).setName('hud-level-name');
    this.pips = scene.add.graphics();
    uiBounds(this.pips, m.bands[0]);
    if (m.float) {
      // No level name and no captions: an icon and a number each, the wave on its own row with its pips.
      this.name.setVisible(false);
      // Each on its strip of parchment.
      // Gold, the hero: a wide strip with a brass edge and a coin set on its end.
      const goldStrip = { x: x + 16, y: y + 9, width: FLOAT_LIVES_X - 50, height: 32 };
      paint.fillStyle(WOOD.shadow).fillPoints(roundPoints({ ...goldStrip, x: goldStrip.x - 1.5, y: goldStrip.y - 1.5, width: goldStrip.width + 3, height: goldStrip.height + 4 }, 7), true);
      paint.fillStyle(WOOD.brass).fillPoints(roundPoints({ ...goldStrip, x: goldStrip.x - 0.5, y: goldStrip.y - 0.5, width: goldStrip.width + 1, height: goldStrip.height + 1 }, 6), true);
      parchment(paint, { x: goldStrip.x + 1, y: goldStrip.y + 1, width: goldStrip.width - 2, height: goldStrip.height - 2 }, 5);
      coin(paint, x + 23, y + FLOAT_ROW_1, 15);
      // Lives: a smaller strip, a heart on its end.
      parchment(paint, { x: x + FLOAT_LIVES_X - 22, y: y + 12, width: width - FLOAT_LIVES_X + 14, height: 27 }, 5);
      heart(paint, x + FLOAT_LIVES_X - 16, y + FLOAT_ROW_1 + 1, 10);
      // The wave: a pennant, the count on a ribbon, a row of studs for the waves.
      paint.lineStyle(1, WOOD.shadow, 0.5).lineBetween(x + 10, y + 44.5, x + width - 10, y + 44.5);
      paint.lineStyle(1, WOOD.timberLight, 0.5).lineBetween(x + 10, y + 45.5, x + width - 10, y + 45.5);
      parchment(paint, { x: x + 28, y: y + FLOAT_ROW_2 - 12, width: FLOAT_PIPS_X - 36, height: 24 }, 5);
      pennant(paint, x + 14, y + FLOAT_ROW_2, 22);
      glyph(paint, 'wave', x + 19, y + FLOAT_ROW_2, 20, WOOD.flag);
      this.captions = [];
      return;
    }
    const small = phone ? PHONE_CAPTION : 14;
    const labelY = phone ? m.statY : y + 29;
    const columns = phoneColumns(m.bands[0]);
    if (m.timber) {
      // Milestone 76: the level's name in cream on the timber; each stat on its own strip of parchment, its icon in the sideways plate's coin, heart and pennant.
      this.name.setColor(WOOD.cream);
      this.captions = columns.map(({ left, width }, i) => {
        parchment(paint, { x: left - UPRIGHT_CHIP_LEAD, y: m.statY - UPRIGHT_CHIP_H / 2, width: width + UPRIGHT_CHIP_LEAD - UPRIGHT_CHIP_TAIL, height: UPRIGHT_CHIP_H }, 6);
        const cx = left + 24 * .35, cy = m.statY;
        if (i === 0) coin(paint, cx, cy, 10);
        else if (i === 1) heart(paint, cx, cy - 1, 8);
        else pennant(paint, cx - 4, cy, 20);
        return sans(scene, left + 24, labelY, HUD_STAT_LABELS[i], small, WOOD.ink)
          .setOrigin(0, .5).setName(`hud-stat:${i}`);
      });
      return;
    }
    this.captions = statColumns(m).map((valueX, i) => {
      const icon = (['coin', 'heart', 'wave'] as const)[i];
      const color = ([0xffda92, CLEAN.rose, CLEAN.mint] as const)[i];
      const left = phone ? columns[i].left : valueX;
      const shift = phone ? 24 : 16;
      glyph(paint, icon, left + shift * .35, labelY + (phone ? 0 : small / 2 + 1), small * .95, color);
      if (i > 0) {
        const divider = left - (phone ? 10 : 8);
        paint.lineStyle(1, CLEAN.edge).lineBetween(divider, labelY - (phone ? 13 : 0), divider, m.statY + 13);
      }
      return sans(scene, left + shift, labelY, HUD_STAT_LABELS[i], small, CLEAN.subdued)
        .setOrigin(0, phone ? .5 : 0).setName(`hud-stat:${i}`);
    });
    if (phone) line(paint, x + PHONE_PAD, m.statY + 15, width - 2 * PHONE_PAD, CLEAN.edge);
    else paint.lineStyle(1, CLEAN.edge).lineBetween(380, y + 12, 380, y + 77);
  }

  title(level: string, name: string): void {
    const full = name ? `${level} · ${name}` : level;
    if (this.name.text !== full) this.name.setText(full);
    if (this.m.float) return;
    const { m, name: label } = this;
    const head = m.bands[0];
    if (!m.portrait) label.setY(head.y + Math.max(6, textInset(label)));
    const right = m.portrait ? m.mute.x - 8 : 380;
    const height = m.portrait ? m.statY - head.y - 15 : 29;
    const box = { ...head, width: right - head.x, height };
    label.setVisible(this.nameFit.fit(m.portrait ? PHONE_TITLE : 14, [textSlot(label, box, true)]));
  }

  fitStats(values: Phaser.GameObjects.Text[]): void {
    const { m, captions } = this;
    const head = m.bands[0];
    if (m.float) {
      const rows = [head.y + FLOAT_ROW_1, head.y + FLOAT_ROW_1, head.y + FLOAT_ROW_2];
      const boxes = [
        { x: head.x + FLOAT_GOLD_X - 4, y: head.y + 2, width: FLOAT_LIVES_X - FLOAT_GOLD_X - 28, height: 46 },
        { x: head.x + FLOAT_LIVES_X - 4, y: head.y + 4, width: head.width - FLOAT_LIVES_X - 2, height: 42 },
        { x: head.x + FLOAT_WAVE_X - 4, y: head.y + 38, width: FLOAT_PIPS_X - FLOAT_WAVE_X - 2, height: head.height - 38 },
      ];
      values.forEach((label, i) => {
        this.rest.set(label, rows[i]);
        if (!this.rolls.has(label)) label.setY(rows[i]);
      });
      const slots = values.map((label, i) => textSlot(label, boxes[i], false, rows[i]));
      values[0].setVisible(this.heroFit.fit(FLOAT_GOLD, slots.slice(0, 1)));
      const show = this.valueFit.fit(FLOAT_STAT, slots.slice(1));
      for (const label of values.slice(1)) label.setVisible(show);
      return;
    }
    if (m.portrait) {
      const columns = phoneColumns(head);
      const captionSlots = captions.map((label, i) => {
        const { left, valueX } = columns[i];
        return textSlot(label, { x: left, y: m.statY - 23, width: valueX - left + 1, height: 46 });
      });
      const valueSlots = values.map((label, i) => {
        const { left, width, valueX } = columns[i];
        return textSlot(label, { x: valueX - 7, y: m.statY - 20, width: left + width - valueX + 5, height: 40 }, false, m.statY);
      });
      const showCaptions = this.captionFit.fit(PHONE_CAPTION, captionSlots);
      const showValues = this.valueFit.fit(parseInt(m.statSize), valueSlots);
      captions.forEach(label => label.setVisible(showCaptions));
      values.forEach(label => label.setVisible(showValues));
      return;
    }
    const columns = statColumns(m);
    const left = [head.x, columns[1] - 8, columns[2] - 8];
    const right = [...left.slice(1), 380];
    const captionBottom = m.statY - 16;
    const valueBottom = head.y + 88;
    const slots = (labels: Phaser.GameObjects.Text[], y: number, bottom: number, anchor?: number) => labels.map((label, i) =>
      textSlot(label, { x: left[i], y, width: right[i] - left[i], height: bottom - y }, false, anchor));
    const showCaptions = this.captionFit.fit(14, slots(captions, head.y, captionBottom));
    const showValues = this.valueFit.fit(parseInt(m.statSize), slots(values, captionBottom - 9, valueBottom, m.statY));
    for (const label of captions) label.setVisible(showCaptions);
    for (const label of values) {
      label.setVisible(showValues);
      label.setY(Math.min(label.y, valueBottom - textInset(label) - label.height / 2));
    }
  }

  count(label: Phaser.GameObjects.Text, value: string): void {
    const now = this.clock?.();
    if (label.text !== value) {
      if (now !== undefined && label.text) this.rolls.set(label, now);
      label.setText(value);
    }
    const started = this.rolls.get(label);
    if (started === undefined || now === undefined) return;
    const t = Math.min(1, (now - started) / 145);
    label.setY((this.rest.get(label) ?? this.m.statY) + (this.m.portrait ? 2 : 5) * (1 - t)).setAlpha(.55 + .45 * t);
    if (t === 1) this.rolls.delete(label);
  }

  /**
   * Milestone 64: the Gold number counts in whole coins from the figure it
   * shows to `value` (GOLD in feel.ts), brighter while rising and rose while
   * falling. Only the picture counts: every rule and every greyed control
   * follows the true figure at once. Reduced motion: the figure changes at
   * once and keeps the colour for the same time. Test mode: as before.
   */
  gold(label: Phaser.GameObjects.Text, value: number): void {
    const now = this.feelNow?.();
    if (now === undefined) {
      this.count(label, String(value));
      return;
    }
    this.goldX ??= label.x;
    if (this.goldTo === null) {
      this.goldFrom = this.goldTo = value;
      label.setText(String(value));
    } else if (value !== this.goldTo) {
      this.goldFrom = Number(label.text);
      this.goldTo = value;
      this.goldAt = now;
      // Silent by Kyle's choice. A sound for a gain or a spend would be asked for here, once per change.
    }
    const age = now - this.goldAt;
    const counting = age < goldCountMs(this.goldFrom, this.goldTo);
    const figure = String(this.feel === 'full' ? goldShown(this.goldFrom, this.goldTo, age) : this.goldTo);
    if (label.text !== figure) label.setText(figure);
    // On the floating layout's parchment: green while rising, red while falling, ink at rest.
    const wood = !!this.m.float || !!this.m.timber;
    const color = denyShown(now - this.shortAt) ? wood ? WOOD.inkRed : GOLD_FALLING
      : counting ? this.goldTo > this.goldFrom ? wood ? WOOD.inkGreen : GOLD_RISING : wood ? WOOD.inkRed : GOLD_FALLING : wood ? WOOD.ink : CLEAN.gold;
    if (label.style.color !== color) label.setColor(color);
    label.setX(this.goldX);
  }

  /** The Gold number's sideways shake, put on after the stats were fitted at their resting place. */
  goldShake(label: Phaser.GameObjects.Text): void {
    const now = this.feelNow?.();
    if (now === undefined || this.goldX === null || this.feel !== 'full') return;
    label.setX(this.goldX + shakeX(now - this.shortAt, DENY.goldPx));
  }

  /** A press landed on something greyed for want of gold: the Gold number turns rose and shakes. */
  short(): void {
    const now = this.feelNow?.();
    if (now !== undefined) this.shortAt = now;
  }

  waves(current: number, total: number): void {
    if (current === this.current && total === this.total) return;
    this.current = current;
    this.total = total;
    this.pips.clear();
    if (!total) return;
    const { x, y, width } = this.m.bands[0];
    if (this.m.float) {
      // A stud for each wave: brass once fought, a green one for this wave, an empty hole for those to come.
      const left = x + FLOAT_PIPS_X, room = x + width - 8 - left;
      const pitch = Math.min(11, room / total), radius = Math.max(1.5, Math.min(3.4, pitch * 0.36));
      studRow(this.pips, left, y + FLOAT_ROW_2, pitch, radius, current, total);
      return;
    }
    const phone = this.m.portrait;
    if (this.m.timber) {
      // Milestone 76: the floating plate's studs, in the phone's row after the wave.
      const column = phoneColumns(this.m.bands[0])[2];
      const left = column.left + column.width + 4;
      const pitch = Math.min(17, (x + width - PHONE_PAD - left) / total), radius = Math.max(1.5, Math.min(4.6, pitch * 0.34));
      studRow(this.pips, left, this.m.statY, pitch, radius, current, total);
      return;
    }
    const stat = statColumns(this.m)[2];
    const waveColumn = phoneColumns(this.m.bands[0])[2];
    const left = phone ? waveColumn.left + waveColumn.width + 4 : stat;
    const pitch = Math.min(phone ? 17 : 8, ((phone ? x + width - PHONE_PAD : 367) - left) / total);
    for (let i = 0; i < total; i++) {
      const color = i + 1 < current ? 0x64998d : i + 1 === current ? CLEAN.mint : phone ? 0x5c7b72 : 0x365653;
      if (phone && total <= 8) this.pips.fillStyle(color).fillCircle(left + (i + .5) * pitch, this.m.statY, Math.min(4.6, pitch * .34));
      else this.pips.fillStyle(color).fillRect(left + i * pitch, phone ? this.m.statY - 2 : y + 83, pitch - 2, phone ? 4 : 2);
    }
  }
}
