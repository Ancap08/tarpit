// Milestone 74: the reward cards, the held-reward chips and their detail box
// drawn in the sideways controls' materials (timber.ts), in the two review
// versions (rewardCards.ts). Flat fills and lines only: no file is added.

import type Phaser from 'phaser';
import type { Rect } from '../input';
import { roundPoints } from './newTheme';
import { A_FRAME, type CardSlots, type RewardStyle } from './rewardCards';
import { drawMaterial, parchment, stud, WOOD } from './timber';

type Graphics = Phaser.GameObjects.Graphics;
export type CardState = 'normal' | 'hover' | 'press';

/** How far a pressed card sinks, in canvas px. */
export const PRESS_DEPTH = 3;

/** Text colours on each surface. */
export const REWARD_INK = { parchment: WOOD.ink, timber: WOOD.cream, banner: WOOD.cream, iron: WOOD.ironInk } as const;

const inset = (r: Rect, by: number): Rect => ({ x: r.x + by, y: r.y + by, width: r.width - 2 * by, height: r.height - 2 * by });
const down = (r: Rect, by: number): Rect => ({ ...r, y: r.y + by });
const fill = (g: Graphics, r: Rect, radius: number, color: number, alpha = 1) => {
  if (r.width > 0 && r.height > 0) g.fillStyle(color, alpha).fillPoints(roundPoints(r, Math.max(0, radius)), true);
};
const dot = (g: Graphics, x: number, y: number, r: number, color: number, alpha = 1) => {
  if (r > 0) g.fillStyle(color, alpha).fillCircle(x, y, r);
};

/** A dark outline, a brass band and a timber face with a faint grain; returns the face. */
function frame(g: Graphics, r: Rect, radius: number, brass: number, band = 2): Rect {
  fill(g, r, radius, WOOD.shadow);
  fill(g, inset(r, 1.5), radius - 1.5, brass);
  const face = inset(r, 1.5 + band);
  fill(g, face, radius - 3.5, WOOD.timber);
  fill(g, { ...face, height: face.height * 0.45 }, radius - 3.5, WOOD.timberLight, 0.45);
  for (let y = face.y + 6, i = 0; y < face.y + face.height - 3; y += 7, i++) {
    const a = face.x + 4 + (i * 37) % 23, b = face.x + face.width - 4 - (i * 29) % 31;
    g.lineStyle(1, i % 2 ? WOOD.timberDark : WOOD.shadow, i % 2 ? 0.55 : 0.28).lineBetween(a, y, b, y);
  }
  return face;
}

/** The soft shadow a raised card casts; none once it is pressed down onto the board. */
function castShadow(g: Graphics, r: Rect, radius: number, state: CardState): void {
  if (state === 'press') return;
  fill(g, { x: r.x + 2, y: r.y + PRESS_DEPTH + 2, width: r.width, height: r.height }, radius, 0x000000, 0.4);
}

/** A pressed card's face sits below its frame: a shadow along its top and left edges. */
function pressedIn(g: Graphics, r: Rect): void {
  g.fillStyle(WOOD.shadow, 0.3).fillRect(r.x + 2, r.y, r.width - 4, 6);
  g.fillStyle(WOOD.shadow, 0.18).fillRect(r.x + 2, r.y + 6, r.width - 4, 4);
  g.fillStyle(WOOD.shadow, 0.2).fillRect(r.x, r.y + 2, 4, r.height - 4);
}

/** A brass medallion with a dark, lit well for a picture. */
export function medallion(g: Graphics, x: number, y: number, r: number, brass: number, state: CardState): void {
  dot(g, x + 1, y + 2, r + 1.5, WOOD.shadow, 0.6);
  dot(g, x, y, r + 1, WOOD.shadow);
  dot(g, x, y, r, brass);
  g.lineStyle(Math.max(1.2, r * 0.05), WOOD.brassBright, 0.85).beginPath().arc(x, y, r - 1.5, Math.PI * 1.08, Math.PI * 1.62).strokePath();
  const well = r - Math.max(4, r * 0.1);
  dot(g, x, y, well + 1, WOOD.shadow);
  dot(g, x, y, well, state === 'press' ? WOOD.backingDown : state === 'hover' ? WOOD.backingLit : WOOD.backing);
  if (state !== 'press') {
    g.fillStyle(state === 'hover' ? 0x7fa08a : 0x4f6f63, 0.5).fillEllipse(x, y + well * 0.12, well * 1.6, well * 1.45);
    g.fillStyle(state === 'hover' ? 0xb6cfa8 : 0x6b8d7e, 0.35).fillEllipse(x, y + well * 0.15, well * 0.95, well * 0.85);
  }
  g.fillStyle(WOOD.shadow, 0.35).fillEllipse(x, y - well * 0.82, well * 1.2, well * 0.3);
}

/** A brass corner plate: a triangle over the frame's corner with a stud in it. */
function cornerPlate(g: Graphics, x: number, y: number, dx: number, dy: number, size: number, brass: number): void {
  const p = (a: number, b: number) => ({ x: x + dx * a, y: y + dy * b });
  g.fillStyle(WOOD.shadow, 0.9).fillPoints([p(0, 0), p(size + 1.5, 0), p(0, size + 1.5)], true);
  g.fillStyle(brass).fillPoints([p(1, 1), p(size, 1), p(1, size)], true);
  g.lineStyle(1, WOOD.brassBright, 0.7).lineBetween(x + dx * 2, y + dy * 2, x + dx * (size - 2), y + dy * 2);
  stud(g, x + dx * size * 0.33, y + dy * size * 0.33, 2.4, brass);
}

/** Version A: a parchment card in a brass-cornered timber frame with the picture in a large medallion. */
function cardA(g: Graphics, s: CardSlots, state: CardState): void {
  const sink = state === 'press' ? PRESS_DEPTH : 0;
  const brass = state === 'normal' ? WOOD.brass : WOOD.brassBright;
  castShadow(g, s.card, 12, state);
  const r = down(s.card, sink);
  frame(g, r, 12, brass, state === 'normal' ? 2 : 3);
  const sheet = down(s.parchment, sink);
  fill(g, inset(sheet, -1), 6, WOOD.shadow, 0.85);
  fill(g, sheet, 5, state === 'press' ? WOOD.parchmentShade : state === 'hover' ? 0xf7edcc : WOOD.parchment);
  if (state !== 'press') fill(g, { ...sheet, y: sheet.y + sheet.height * 0.84, height: sheet.height * 0.16 }, 5, WOOD.parchmentShade, 0.6);
  g.fillStyle(WOOD.parchmentEdge, 0.35).fillRect(sheet.x + 4, sheet.y, sheet.width - 8, 2.5);
  if (state === 'press') pressedIn(g, sheet);
  const c = A_FRAME + 12;
  cornerPlate(g, r.x + 1.5, r.y + 1.5, 1, 1, c, brass);
  cornerPlate(g, r.x + r.width - 1.5, r.y + 1.5, -1, 1, c, brass);
  cornerPlate(g, r.x + 1.5, r.y + r.height - 1.5, 1, -1, c, brass);
  cornerPlate(g, r.x + r.width - 1.5, r.y + r.height - 1.5, -1, -1, c, brass);
  if (s.rule) {
    const y = s.rule.y + sink, mid = (s.rule.x1 + s.rule.x2) / 2;
    g.lineStyle(1.5, WOOD.parchmentEdge, 0.8).lineBetween(s.rule.x1, y, s.rule.x2, y);
    g.fillStyle(WOOD.brass).fillPoints([{ x: mid, y: y - 4.5 }, { x: mid + 5, y }, { x: mid, y: y + 4.5 }, { x: mid - 5, y }], true);
    g.lineStyle(1, WOOD.shadow, 0.6).strokePoints([{ x: mid, y: y - 4.5 }, { x: mid + 5, y }, { x: mid, y: y + 4.5 }, { x: mid - 5, y }], true);
  }
  medallion(g, s.icon.x, s.icon.y + sink, s.icon.r, brass, state);
}

/** Version B: a timber plaque, the picture in a dark lit window on the left, the text on a parchment strip. */
function cardB(g: Graphics, s: CardSlots, state: CardState): void {
  const sink = state === 'press' ? PRESS_DEPTH : 0;
  const brass = state === 'normal' ? WOOD.brass : WOOD.brassBright;
  castShadow(g, s.card, 10, state);
  const r = down(s.card, sink);
  frame(g, r, 10, brass, state === 'normal' ? 2 : 3);
  const w = down(s.window!, sink);
  fill(g, inset(w, -1.5), 6, WOOD.shadow);
  fill(g, inset(w, -0.5), 5.5, brass);
  fill(g, inset(w, 1.5), 4, state === 'press' ? WOOD.backingDown : state === 'hover' ? WOOD.backingLit : WOOD.backing);
  if (state !== 'press') {
    const cx = w.x + w.width / 2, cy = w.y + w.height * 0.55;
    g.fillStyle(state === 'hover' ? 0x7fa08a : 0x4f6f63, 0.5).fillEllipse(cx, cy, w.width * 0.86, w.height * 0.8);
    g.fillStyle(state === 'hover' ? 0xb6cfa8 : 0x6b8d7e, 0.32).fillEllipse(cx, cy + 1, w.width * 0.5, w.height * 0.5);
  }
  g.fillStyle(WOOD.shadow, 0.45).fillRect(w.x + 3, w.y + 1.5, w.width - 6, 2.5);
  const strip = down(s.parchment, sink);
  g.fillStyle(WOOD.shadow, 0.45).fillPoints(roundPoints({ ...strip, y: strip.y + 1.5 }, 5), true);
  fill(g, strip, 5, WOOD.parchmentEdge);
  const sheet = inset(strip, 1);
  fill(g, sheet, 4, state === 'press' ? WOOD.parchmentShade : state === 'hover' ? 0xf7edcc : WOOD.parchment);
  if (state !== 'press') fill(g, { ...sheet, y: sheet.y + sheet.height * 0.8, height: sheet.height * 0.2 }, 4, WOOD.parchmentShade, 0.6);
  g.fillStyle(WOOD.parchmentEdge, 0.35).fillRect(sheet.x + 3, sheet.y, sheet.width - 6, 2.5);
  if (state === 'press') pressedIn(g, sheet);
  for (const [x, y] of [[r.x + 6, r.y + 6], [r.x + r.width - 6, r.y + 6], [r.x + 6, r.y + r.height - 6], [r.x + r.width - 6, r.y + r.height - 6]]) {
    stud(g, x, y, 2.3, brass);
  }
}

export function drawRewardCard(g: Graphics, style: RewardStyle, slots: CardSlots, state: CardState): void {
  if (style === 'a') cardA(g, slots, state);
  else cardB(g, slots, state);
}

/** A keyboard key's mark: A, an iron disc ringed in brass; B, a brass tab. Its letter's colour is REWARD_KEY_INK. */
export function drawRewardKey(g: Graphics, style: RewardStyle, r: Rect): void {
  if (style === 'a') {
    const cx = r.x + r.width / 2, cy = r.y + r.height / 2, R = Math.min(r.width, r.height) / 2;
    dot(g, cx, cy + 1, R + 0.5, WOOD.shadow, 0.7);
    dot(g, cx, cy, R, WOOD.shadow);
    dot(g, cx, cy, R - 1, WOOD.brass);
    dot(g, cx, cy, R - 3, WOOD.iron);
    g.fillStyle(WOOD.ironLit, 0.6).fillEllipse(cx, cy - R * 0.3, R * 1.3, R * 0.8);
    return;
  }
  fill(g, { ...r, y: r.y + 1 }, 5, WOOD.shadow, 0.6);
  fill(g, r, 5, WOOD.shadow);
  fill(g, inset(r, 1), 4, WOOD.brass);
  fill(g, { ...inset(r, 1), height: r.height * 0.45 }, 4, WOOD.brassBright, 0.45);
}

export const REWARD_KEY_INK: Record<RewardStyle, string> = { a: WOOD.ironInk, b: WOOD.ink };

/** The title's plate: A, the red painted banner of Start Wave; B, a parchment scroll with rolled ends. */
export function drawRewardTitle(g: Graphics, style: RewardStyle, r: Rect): void {
  if (style === 'a') {
    drawMaterial(g, 'banner', r, { available: true, down: false, lit: false, picked: false, refused: false });
    return;
  }
  fill(g, { ...r, x: r.x + 2, y: r.y + 4 }, 6, 0x000000, 0.4);
  parchment(g, r, 6);
  for (const x of [r.x, r.x + r.width - 12]) {
    fill(g, { x, y: r.y - 3, width: 12, height: r.height + 6 }, 5, WOOD.parchmentEdge);
    fill(g, { x: x + 1, y: r.y - 2, width: 10, height: r.height + 4 }, 4, WOOD.parchmentShade);
    g.fillStyle(WOOD.parchment, 0.8).fillRect(x + 3, r.y, 2.5, r.height);
  }
  g.lineStyle(1, WOOD.parchmentEdge, 0.7).lineBetween(r.x + 20, r.y + r.height - 6, r.x + r.width - 20, r.y + r.height - 6);
}

export const TITLE_INK: Record<RewardStyle, string> = { a: REWARD_INK.banner, b: REWARD_INK.parchment };

/** A held reward's chip: A, a small medallion; B, a small window in a brass edge. `lit` while its detail shows. */
export function drawRewardChip(g: Graphics, style: RewardStyle, r: Rect, lit: boolean): void {
  const brass = lit ? WOOD.brassBright : WOOD.brass;
  if (style === 'a') {
    medallion(g, r.x + r.width / 2, r.y + r.height / 2, Math.min(r.width, r.height) / 2 - 1.5, brass, lit ? 'hover' : 'normal');
    return;
  }
  fill(g, r, 8, WOOD.shadow);
  fill(g, inset(r, 1.5), 6.5, brass);
  const w = inset(r, lit ? 4.5 : 3.5);
  fill(g, w, 5, lit ? WOOD.backingLit : WOOD.backing);
  g.fillStyle(lit ? 0x7fa08a : 0x4f6f63, 0.5).fillEllipse(w.x + w.width / 2, w.y + w.height * 0.55, w.width * 0.86, w.height * 0.8);
  g.fillStyle(WOOD.shadow, 0.45).fillRect(w.x + 2, w.y, w.width - 4, 2);
}

/**
 * The detail box of a held reward. A: parchment in a brass-cornered timber frame, all its text in ink.
 * B: a timber plate with the name in cream on the wood and the effect on a parchment strip below it
 * (`split` is where the strip begins, from the box's top).
 */
export function drawRewardDetail(g: Graphics, style: RewardStyle, r: Rect, split: number): void {
  if (style === 'a') {
    fill(g, { ...r, x: r.x + 2, y: r.y + 3 }, 10, 0x000000, 0.4);
    frame(g, r, 10, WOOD.brass);
    const sheet = inset(r, 7);
    fill(g, inset(sheet, -1), 5, WOOD.shadow, 0.85);
    fill(g, sheet, 4, WOOD.parchment);
    fill(g, { ...sheet, y: sheet.y + sheet.height * 0.62, height: sheet.height * 0.38 }, 4, WOOD.parchmentShade, 0.55);
    for (const [x, y, dx, dy] of [[r.x + 1.5, r.y + 1.5, 1, 1], [r.x + r.width - 1.5, r.y + 1.5, -1, 1], [r.x + 1.5, r.y + r.height - 1.5, 1, -1], [r.x + r.width - 1.5, r.y + r.height - 1.5, -1, -1]]) {
      cornerPlate(g, x, y, dx, dy, 14, WOOD.brass);
    }
    return;
  }
  fill(g, { ...r, x: r.x + 2, y: r.y + 3 }, 10, 0x000000, 0.4);
  frame(g, r, 10, WOOD.brass);
  parchment(g, { x: r.x + 8, y: r.y + split, width: r.width - 16, height: r.height - split - 8 }, 5);
}

export const DETAIL_INK: Record<RewardStyle, { name: string; effect: string }> = {
  a: { name: REWARD_INK.parchment, effect: REWARD_INK.parchment },
  b: { name: REWARD_INK.timber, effect: REWARD_INK.parchment },
};
