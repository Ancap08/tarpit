// Milestone 63, the floating landscape-phone layout's materials (Kyle's pick
// from docs/review/m63-landscape/styles-844x390-sheet.jpg): timber plates
// edged in brass, numbers on parchment, iron buttons and a painted red
// banner for Start Wave. Everything is drawn here with flat fills and lines,
// so it adds no file to the game and bakes like any other control plate.

import type Phaser from 'phaser';
import type { Rect } from '../input';
import { CLEAN, roundPoints } from './newTheme';

type Graphics = Phaser.GameObjects.Graphics;

export const WOOD = {
  shadow: 0x2a1c0c, brass: 0xd2aa52, brassBright: 0xffe9a0, refused: 0xe0453a,
  timber: 0x6f4826, timberLight: 0x8a5e33, timberDark: 0x573618,
  parchment: 0xeddcb0, parchmentShade: 0xdcc894, parchmentDim: 0xbdb091, parchmentEdge: 0x7a5a2c,
  backing: 0x2a3a34, backingLit: 0x3a5249, backingDown: 0x1e2b26, backingOff: 0x252d2a,
  iron: 0x3b3e43, ironLit: 0x4c5056, ironDown: 0x2a2c30, ironOff: 0x34363a, ironShine: 0x767b82,
  banner: 0xa9322a, bannerLit: 0xb23730, bannerDown: 0x86221b, bannerOff: 0x5a2620, trim: 0xe0b95a, trimOff: 0x9c8660,
  ink: '#3a2913', inkRed: '#9c2a22', inkGreen: '#2f5d43', inkDim: '#62584a', inkSoft: '#5a4a30',
  inkLocked: '#4a3f2c', inkRedDeep: '#6e1a14',
  cream: '#f7e7bd', creamBright: '#fff4d6', creamDim: '#cdbb9f', ironInk: '#f0dfb4', ironInkDim: '#aaa38e',
  coin: 0xa87412, heart: 0xa8322a, flag: 0x2f5d43,
  coinRim: 0x8a5a0c, coinFace: 0xf2c244, coinSunk: 0xd9a52c, coinShine: 0xfff0b0,
  heartLit: 0xd8483c, heartShine: 0xffb4a4, heartEdge: 0x5c1410, flagLit: 0x3f7d59,
  gem: 0x38d6cc, gemLit: 0xa8f7ec, gemDeep: 0x17806f, gemOff: 0x2c444a, gemWell: 0x14201f, bolt: 0xfffbe0, boltOff: 0x8d968f,
} as const;

/** The parts of a control that are drawn in a world material. */
export type Material = 'card' | 'iron' | 'forge' | 'banner' | 'paper' | 'paint';

export interface MaterialState {
  available: boolean;
  down: boolean;
  lit: boolean;
  picked: boolean;
  refused: boolean;
}

const inset = (r: Rect, by: number): Rect => ({ x: r.x + by, y: r.y + by, width: r.width - 2 * by, height: r.height - 2 * by });
const fill = (g: Graphics, r: Rect, radius: number, color: number, alpha = 1) => {
  if (r.width > 0 && r.height > 0) g.fillStyle(color, alpha).fillPoints(roundPoints(r, Math.max(0, radius)), true);
};

const dot = (g: Graphics, x: number, y: number, r: number, color: number, alpha = 1) => {
  if (r > 0) g.fillStyle(color, alpha).fillCircle(x, y, r);
};

/** A brass stud: a dome with a point of light. */
export function stud(g: Graphics, x: number, y: number, r = 2.5, brass: number = WOOD.brass): void {
  dot(g, x, y + 0.7, r + 0.8, WOOD.shadow, 0.85);
  dot(g, x, y, r, brass);
  dot(g, x - r * 0.3, y - r * 0.3, r * 0.4, WOOD.brassBright);
}

/** A gold coin, struck with a small diamond. */
export function coin(g: Graphics, x: number, y: number, r: number, dim = false): void {
  dot(g, x, y + 1.2, r, WOOD.shadow, 0.6);
  dot(g, x, y, r, dim ? 0x6b6455 : WOOD.coinRim);
  dot(g, x, y, r - 1.3, dim ? 0xa59c84 : WOOD.coinFace);
  dot(g, x, y, r - 3.2, dim ? 0x958c76 : WOOD.coinSunk);
  const d = r * 0.36;
  g.fillStyle(dim ? 0x6b6455 : WOOD.coinRim).fillPoints([{ x, y: y - d }, { x: x + d * 0.8, y }, { x, y: y + d }, { x: x - d * 0.8, y }], true);
  if (!dim) g.lineStyle(Math.max(1, r * 0.11), WOOD.coinShine, 0.95).beginPath().arc(x, y, r - 2.2, Math.PI * 1.05, Math.PI * 1.55).strokePath();
}

/** A red heart; `s` is half its width. */
export function heart(g: Graphics, x: number, y: number, s: number): void {
  const shape = (k: number, color: number) => {
    g.fillStyle(color).fillCircle(x - 0.5 * s, y - 0.3 * s, 0.55 * k).fillCircle(x + 0.5 * s, y - 0.3 * s, 0.55 * k)
      .fillPoints([{ x: x - s - (k - s) * 1.2, y: y - 0.06 * s }, { x: x + s + (k - s) * 1.2, y: y - 0.06 * s }, { x, y: y + 1.05 * s + (k - s) * 1.6 }], true);
  };
  shape(s + 1.3, WOOD.heartEdge);
  shape(s, WOOD.heartLit);
  g.fillStyle(WOOD.heart, 0.55).fillPoints([{ x, y: y - 0.06 * s }, { x: x + s, y: y - 0.06 * s }, { x, y: y + 1.05 * s }], true);
  dot(g, x - 0.52 * s, y - 0.42 * s, 0.19 * s, WOOD.heartShine);
}

/** A small green pennant on its pole, for the wave. */
export function pennant(g: Graphics, x: number, y: number, h: number): void {
  const top = y - h / 2, w = h * 0.78;
  g.fillStyle(WOOD.shadow).fillRect(x - 1.5, top - 1, 3, h + 2);
  g.fillStyle(WOOD.brass).fillRect(x - 0.8, top, 1.6, h);
  dot(g, x, top - 0.5, 2, WOOD.brass);
  const flag = (dx: number, dy: number, color: number, alpha = 1) => g.fillStyle(color, alpha).fillPoints([
    { x: x + 1 + dx, y: top + 1.5 + dy }, { x: x + 1 + w + dx, y: top + 1.5 + dy }, { x: x + 1 + w * 0.68 + dx, y: top + 1.5 + h * 0.28 + dy },
    { x: x + 1 + w + dx, y: top + 1.5 + h * 0.56 + dy }, { x: x + 1 + dx, y: top + 1.5 + h * 0.56 + dy },
  ], true);
  flag(0.8, 1, WOOD.shadow, 0.6);
  flag(0, 0, WOOD.flag);
  g.fillStyle(WOOD.flagLit).fillRect(x + 1, top + 1.5, w * 0.7, h * 0.2);
}

/** A light line along the top and left of a box and a dark one along its bottom and right: the box stands proud. */
function bevel(g: Graphics, r: Rect, light: number, dark: number, alpha = 0.7): void {
  const x2 = r.x + r.width, y2 = r.y + r.height;
  g.lineStyle(1, light, alpha).lineBetween(r.x + 2, r.y + 0.5, x2 - 2, r.y + 0.5).lineBetween(r.x + 0.5, r.y + 2, r.x + 0.5, y2 - 2);
  g.lineStyle(1, dark, alpha).lineBetween(r.x + 2, y2 - 0.5, x2 - 2, y2 - 0.5).lineBetween(x2 - 0.5, r.y + 2, x2 - 0.5, y2 - 2);
}

/** Where the Special button's jewel sits in its box, and its size. */
export const GEM = { x: 56, y: 26, r: 16, socket: 20.5 } as const;

/** A dark outline with a brass band inside it; returns the box left for the face. */
function brassEdge(g: Graphics, r: Rect, radius: number, band: number, brass: number = WOOD.brass): Rect {
  fill(g, r, radius, WOOD.shadow);
  fill(g, inset(r, 1.5), radius - 1.5, brass);
  return inset(r, 1.5 + band);
}

/** A timber plate: planks with a faint grain, edged in brass. */
export function timberPlate(g: Graphics, r: Rect, radius = 10): void {
  const face = brassEdge(g, r, radius, 2);
  fill(g, face, radius - 3.5, WOOD.timber);
  // The upper half catches the light.
  fill(g, { ...face, height: face.height * 0.45 }, radius - 3.5, WOOD.timberLight, 0.45);
  for (let y = face.y + 6, i = 0; y < face.y + face.height - 3; y += 7, i++) {
    const a = face.x + 4 + (i * 37) % 23, b = face.x + face.width - 4 - (i * 29) % 31;
    g.lineStyle(1, i % 2 ? WOOD.timberDark : WOOD.shadow, i % 2 ? 0.55 : 0.28).lineBetween(a, y, b, y);
  }
}

/** A strip of parchment for a number or a line of text. */
export function parchment(g: Graphics, r: Rect, radius = 4, dim = false): void {
  fill(g, r, radius, WOOD.parchmentEdge);
  const face = inset(r, 1);
  fill(g, face, radius - 1, dim ? WOOD.parchmentDim : WOOD.parchment);
  if (!dim) fill(g, { x: face.x, y: face.y + face.height * 0.6, width: face.width, height: face.height * 0.4 }, radius - 1, WOOD.parchmentShade, 0.7);
}

/** Where a tower card's price strip is, from the card's top, and the picture's window over it. */
export const CARD_STRIP = { top: 52, bottom: 76 } as const;

/**
 * Milestone 76, the upright phone: where a tower card's price strip is, in px
 * from the card's top, when not CARD_STRIP scaled to the card's height (the
 * upright card also carries the tower's name over its picture).
 */
export interface CardStrip {
  top: number;
  bottom: number;
}

/** A control in a world material, in its state. `r` is the control's box, already pressed in or shaken. */
export function drawMaterial(g: Graphics, material: Material, r: Rect, s: MaterialState, cardStrip?: CardStrip): void {
  const brass = s.refused ? WOOD.refused : s.picked ? WOOD.brassBright : WOOD.brass;
  if (material === 'card') {
    // A timber frame that stands proud, a sunk window lit from the middle for the tower's picture, a price tag on parchment.
    const lit = s.picked || s.lit;
    const face = brassEdge(g, r, 8, s.picked || s.refused ? 3 : 1.5, brass);
    fill(g, face, 5, s.picked ? WOOD.timber : WOOD.timberDark);
    bevel(g, face, WOOD.timberLight, WOOD.shadow, s.available ? 0.8 : 0.4);
    const scale = r.height / 80;
    const tagTop = r.y + (cardStrip ? cardStrip.top : CARD_STRIP.top * scale), tagBottom = r.y + (cardStrip ? cardStrip.bottom : CARD_STRIP.bottom * scale);
    const well = { x: face.x + 3, y: face.y + 3, width: face.width - 6, height: tagTop - face.y - 5 };
    fill(g, inset(well, -1), 5, WOOD.shadow);
    fill(g, well, 4, !s.available ? WOOD.backingOff : s.down ? WOOD.backingDown : lit ? WOOD.backingLit : WOOD.backing);
    if (s.available && !s.down) {
      // Lit from the middle, so the tower stands out; darker under the frame's top edge.
      const cx = well.x + well.width / 2, cy = well.y + well.height * 0.56;
      g.fillStyle(s.picked ? 0x7fa08a : 0x4f6f63, s.picked ? 0.55 : 0.45).fillEllipse(cx, cy, well.width * 0.86, well.height * 0.8);
      g.fillStyle(s.picked ? 0xb6cfa8 : 0x6b8d7e, s.picked ? 0.4 : 0.3).fillEllipse(cx, cy + 1, well.width * 0.5, well.height * 0.5);
    }
    g.fillStyle(WOOD.shadow, 0.45).fillRect(well.x + 2, well.y, well.width - 4, 2.5);
    g.fillStyle(WOOD.shadow, 0.22).fillRect(well.x + 2, well.y + 2.5, well.width - 4, 2);
    // The tag: parchment with clipped corners, hung on two studs, a coin at its left end.
    const tag = { x: face.x + 4, y: tagTop, width: face.width - 8, height: tagBottom - tagTop };
    const clipped = (t: Rect, c: number) => [
      { x: t.x + c, y: t.y }, { x: t.x + t.width - c, y: t.y }, { x: t.x + t.width, y: t.y + c }, { x: t.x + t.width, y: t.y + t.height - c },
      { x: t.x + t.width - c, y: t.y + t.height }, { x: t.x + c, y: t.y + t.height }, { x: t.x, y: t.y + t.height - c }, { x: t.x, y: t.y + c },
    ];
    g.fillStyle(WOOD.shadow, 0.5).fillPoints(clipped({ ...tag, y: tag.y + 1.5 }, 4), true);
    g.fillStyle(WOOD.parchmentEdge).fillPoints(clipped(tag, 4), true);
    g.fillStyle(!s.available ? WOOD.parchmentDim : s.picked ? 0xf7edcc : WOOD.parchment).fillPoints(clipped(inset(tag, 1), 3.5), true);
    if (s.available) g.fillStyle(WOOD.parchmentShade, 0.7).fillPoints(clipped({ x: tag.x + 1, y: tag.y + tag.height * 0.62, width: tag.width - 2, height: tag.height * 0.38 - 1 }, 3), true);
    coin(g, tag.x + 10, tag.y + tag.height / 2, 5.5, !s.available);
    const studBrass = s.available ? brass : WOOD.trimOff;
    stud(g, face.x + 4, face.y + 4, 2, studBrass);
    stud(g, face.x + face.width - 4, face.y + 4, 2, studBrass);
    return;
  }
  if (material === 'iron' || material === 'forge') {
    // Forged iron ringed in brass: round when the control is about square, else a plaque.
    const round = material === 'iron' && Math.abs(r.width - r.height) <= 8;
    if (round) {
      // A true disc (a rounded box with so large a corner shows its flats).
      const cx = r.x + r.width / 2, cy = r.y + r.height / 2, R = Math.min(r.width, r.height) / 2;
      dot(g, cx, cy, R, WOOD.shadow);
      dot(g, cx, cy, R - 1.5, brass);
      dot(g, cx, cy, R - 4, WOOD.shadow, 0.55);
      dot(g, cx, cy, R - 4.6, !s.available ? WOOD.ironOff : s.down ? WOOD.ironDown : s.picked || s.lit ? WOOD.ironLit : WOOD.iron);
      if (s.available && !s.down) {
        g.fillStyle(WOOD.ironLit, 0.5).fillEllipse(cx, cy - R * 0.3, R * 1.5, R * 0.95);
        g.lineStyle(1.5, WOOD.ironShine, 0.6).beginPath().arc(cx, cy, R - 7.5, Math.PI * 1.1, Math.PI * 1.6).strokePath();
      }
      g.lineStyle(1, s.available ? WOOD.brass : WOOD.trimOff, s.available ? 0.55 : 0.35).strokeCircle(cx, cy, R - 9.5);
      return;
    }
    const radius = 18;
    const face = brassEdge(g, r, radius, 2.5, brass);
    const iron = !s.available ? WOOD.ironOff : s.down ? WOOD.ironDown : s.picked || s.lit ? WOOD.ironLit : WOOD.iron;
    fill(g, face, radius - 4, iron);
    if (s.available && !s.down) {
      // Lighter above, as hammered metal catches the light.
      fill(g, { ...face, height: face.height * 0.5 }, radius - 4, WOOD.ironLit, 0.5);
      g.lineStyle(1.5, WOOD.ironShine, 0.6).strokePoints(roundPoints(inset(face, 3), radius - 7).slice(15, 20));
    }
    // A fine brass line inside the ring ties the iron controls to the banner's trim.
    g.lineStyle(1, s.available ? WOOD.brass : WOOD.trimOff, s.available ? 0.55 : 0.35).strokePoints(roundPoints(inset(face, 4.5), radius - 8.5), true);
    if (material === 'forge') {
      const k = r.height / 80, cx = r.x + GEM.x * (r.width / 112), cy = r.y + GEM.y * k;
      const rivet = s.available ? brass : WOOD.trimOff;
      for (const [dx, dy] of [[12, 12], [r.width - 12, 12], [12, r.height - 12], [r.width - 12, r.height - 12]]) stud(g, r.x + dx, r.y + dy, 2.2, rivet);
      // The jewel's socket: a brass collar round a dark well. The jewel itself is drawn by the HUD.
      dot(g, cx, cy + 1, (GEM.socket + 1.5) * k, WOOD.shadow, 0.9);
      dot(g, cx, cy, GEM.socket * k, s.available ? brass : WOOD.trimOff);
      g.lineStyle(1, WOOD.brassBright, s.available ? 0.8 : 0.25).beginPath().arc(cx, cy, (GEM.socket - 1.2) * k, Math.PI * 1.05, Math.PI * 1.7).strokePath();
      dot(g, cx, cy, (GEM.r + 1.5) * k, WOOD.shadow);
      dot(g, cx, cy, GEM.r * k, WOOD.gemWell);
    }
    return;
  }
  if (material === 'paper' || material === 'paint') {
    // A panel's button: a parchment plaque, or a painted red one for the panel's main action.
    const face = brassEdge(g, r, 9, s.picked || s.refused ? 2 : 1, brass);
    if (material === 'paper') {
      fill(g, face, 7, !s.available ? WOOD.parchmentDim : s.down ? WOOD.parchmentShade : s.lit ? 0xf7edcc : WOOD.parchment);
      if (s.available && !s.down) fill(g, { x: face.x, y: face.y + face.height * 0.62, width: face.width, height: face.height * 0.38 }, 7, WOOD.parchmentShade, 0.6);
    } else {
      fill(g, face, 7, !s.available ? WOOD.bannerOff : s.down ? WOOD.bannerDown : s.lit ? WOOD.bannerLit : WOOD.banner);
      g.lineStyle(1.5, s.available ? WOOD.trim : WOOD.trimOff, 0.9).strokePoints(roundPoints(inset(face, 3), 5), true);
    }
    return;
  }
  // The banner: painted cloth with swallow-tail ends, a gold line and a row of stitches along each edge, a fold near each end.
  const top = r.y + 3, bottom = r.y + r.height - 6, mid = (top + bottom) / 2, notch = 11;
  const strip = (dy: number) => [
    { x: r.x, y: top + dy }, { x: r.x + r.width, y: top + dy }, { x: r.x + r.width - notch, y: mid + dy },
    { x: r.x + r.width, y: bottom + dy }, { x: r.x, y: bottom + dy }, { x: r.x + notch, y: mid + dy },
  ];
  g.fillStyle(0x000000, 0.4).fillPoints(strip(s.down ? 2 : 4), true);
  g.fillStyle(!s.available ? WOOD.bannerOff : s.down ? WOOD.bannerDown : s.lit ? WOOD.bannerLit : WOOD.banner).fillPoints(strip(0), true);
  const left = r.x + notch + 5, right = r.x + r.width - notch - 5;
  if (!s.down) {
    // The cloth is lighter where it bellies out and darker in the folds.
    g.fillStyle(0xffffff, s.available ? 0.1 : 0.05).fillRect(left + 16, top + 9, right - left - 32, (bottom - top) * 0.3);
    for (const [x, w, a] of [[left + 4, 7, 0.13], [left + 13, 3, 0.07], [right - 11, 7, 0.13], [right - 16, 3, 0.07]]) {
      g.fillStyle(0x000000, a).fillPoints([{ x, y: top + 1 }, { x: x + w, y: top + 1 }, { x: x + w - 3, y: bottom - 1 }, { x: x - 3, y: bottom - 1 }], true);
    }
  }
  g.lineStyle(1, WOOD.shadow, 0.8).strokePoints(strip(0), true);
  const line = s.refused ? WOOD.refused : s.available ? WOOD.trim : WOOD.trimOff;
  for (const y of [top + 5, bottom - 5]) g.lineStyle(2, line).lineBetween(r.x + 5, y, r.x + r.width - 5, y);
  // Stitches inside each gold line.
  g.fillStyle(s.available ? 0xf7e7bd : WOOD.trimOff, s.available ? 0.75 : 0.5);
  for (const y of [top + 9.5, bottom - 10.5]) for (let x = left + 2; x < right - 5; x += 8) g.fillRect(x, y, 4.5, 1.2);
  // Not yet available, it is the same banner unlit: deep red, dull brass, its studs still on.
  for (const x of [r.x + notch + 4, r.x + r.width - notch - 4]) stud(g, x, mid, 2.4, s.refused ? WOOD.refused : s.available ? WOOD.trim : WOOD.trimOff);
}

/** The colour of a control's label and icon on its material. */
export function materialInk(material: Material, available: boolean): string {
  if (material === 'card' || material === 'paper') return available ? WOOD.ink : WOOD.inkDim;
  if (material === 'iron' || material === 'forge') return available ? WOOD.ironInk : WOOD.ironInkDim;
  // The red banner's and plaque's words (Start Wave): a lighter cream than the timber's, 5.5:1 on the lit banner (F4;
  // the timber's cream measured 4.48:1 drawn at 12.5 px).
  if (material === 'banner' || material === 'paint') return available ? WOOD.creamBright : WOOD.creamDim;
  return available ? WOOD.cream : WOOD.creamDim;
}

/** In a scene drawn in these materials, the dark glass's panel becomes a timber plate and its raised tile a darker wood. */
export function woodPlate(g: Graphics, r: Rect, color: number, radius: number): boolean {
  if (color === CLEAN.panel) {
    timberPlate(g, r, Math.min(radius, 12));
    return true;
  }
  if (color === CLEAN.raised) {
    fill(g, r, Math.min(radius, 9), WOOD.shadow);
    fill(g, inset(r, 1), Math.min(radius, 9) - 1, WOOD.timberDark);
    return true;
  }
  return false;
}
