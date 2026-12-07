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
  banner: 0xa9322a, bannerLit: 0xbb3b31, bannerDown: 0x86221b, bannerOff: 0x6b4a45, trim: 0xe0b95a, trimOff: 0x9c8660,
  ink: '#3a2913', inkRed: '#9c2a22', inkGreen: '#2f5d43', inkDim: '#7d745f',
  cream: '#f7e7bd', creamDim: '#cdbb9f', ironInk: '#f0dfb4', ironInkDim: '#98927f',
  coin: 0xa87412, heart: 0xa8322a, flag: 0x2f5d43,
} as const;

/** The parts of a control that are drawn in a world material. */
export type Material = 'card' | 'iron' | 'banner' | 'paper' | 'paint';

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

/** A control in a world material, in its state. `r` is the control's box, already pressed in or shaken. */
export function drawMaterial(g: Graphics, material: Material, r: Rect, s: MaterialState): void {
  const brass = s.refused ? WOOD.refused : s.picked ? WOOD.brassBright : WOOD.brass;
  if (material === 'card') {
    // A timber frame, a plain dark window for the tower's picture, the price on parchment.
    const face = brassEdge(g, r, 8, s.picked || s.refused ? 2.5 : 1.5, brass);
    fill(g, face, 5, WOOD.timberDark);
    const scale = r.height / 80;
    const strip = { x: face.x + 1.5, y: r.y + CARD_STRIP.top * scale, width: face.width - 3, height: (CARD_STRIP.bottom - CARD_STRIP.top) * scale };
    fill(g, { x: face.x + 1.5, y: face.y + 1.5, width: face.width - 3, height: strip.y - face.y - 3 }, 4,
      !s.available ? WOOD.backingOff : s.down ? WOOD.backingDown : s.picked || s.lit ? WOOD.backingLit : WOOD.backing);
    parchment(g, strip, 3, !s.available);
    return;
  }
  if (material === 'iron') {
    // Round when the control is about square, else a plaque.
    const round = Math.abs(r.width - r.height) <= 8;
    const radius = round ? Math.min(r.width, r.height) / 2 : 16;
    const face = brassEdge(g, r, radius, 2.5, brass);
    fill(g, face, radius - 4, !s.available ? WOOD.ironOff : s.down ? WOOD.ironDown : s.picked || s.lit ? WOOD.ironLit : WOOD.iron);
    if (s.available && !s.down) {
      const shine = inset(face, 3);
      g.lineStyle(1.5, WOOD.ironShine, 0.55).strokePoints(roundPoints(shine, radius - 7).slice(15, 20));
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
  // The banner: a painted strip with swallow-tail ends and a gold line along each edge.
  const top = r.y + 3, bottom = r.y + r.height - 6, mid = (top + bottom) / 2, notch = 11;
  const strip = (dy: number) => [
    { x: r.x, y: top + dy }, { x: r.x + r.width, y: top + dy }, { x: r.x + r.width - notch, y: mid + dy },
    { x: r.x + r.width, y: bottom + dy }, { x: r.x, y: bottom + dy }, { x: r.x + notch, y: mid + dy },
  ];
  g.fillStyle(0x000000, 0.4).fillPoints(strip(s.down ? 2 : 4), true);
  g.fillStyle(!s.available ? WOOD.bannerOff : s.down ? WOOD.bannerDown : s.lit ? WOOD.bannerLit : WOOD.banner).fillPoints(strip(0), true);
  g.lineStyle(1, WOOD.shadow, 0.8).strokePoints(strip(0), true);
  const line = s.refused ? WOOD.refused : s.available ? WOOD.trim : WOOD.trimOff;
  for (const y of [top + 6, bottom - 6]) g.lineStyle(2.5, line).lineBetween(r.x + 4, y, r.x + r.width - 4, y);
}

/** The colour of a control's label and icon on its material. */
export function materialInk(material: Material, available: boolean): string {
  if (material === 'card' || material === 'paper') return available ? WOOD.ink : WOOD.inkDim;
  if (material === 'iron') return available ? WOOD.ironInk : WOOD.ironInkDim;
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
