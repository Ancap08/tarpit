// Milestone 74: the reward cards, the held-reward chips and their detail box
// drawn in the sideways controls' materials (timber.ts), as Kyle picked them
// (rewardCards.ts). Flat fills and lines only: no file is added.

import type Phaser from 'phaser';
import type { Rect } from '../input';
import { roundPoints } from './newTheme';
import { A_FRAME, type CardSlots } from './rewardCards';
import { drawMaterial, stud, WOOD } from './timber';

type Graphics = Phaser.GameObjects.Graphics;
export type CardState = 'normal' | 'hover' | 'press';

/** How far a pressed card sinks, in canvas px. */
export const PRESS_DEPTH = 3;
const PRESSED_PARCHMENT = 0xe4d3a6;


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
  g.fillStyle(WOOD.shadow, 0.24).fillRect(r.x + 2, r.y, r.width - 4, 5);
  g.fillStyle(WOOD.shadow, 0.1).fillRect(r.x + 2, r.y + 5, r.width - 4, 4);
  g.fillStyle(WOOD.shadow, 0.14).fillRect(r.x, r.y + 2, 3, r.height - 4);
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

/** A parchment card in a brass-cornered timber frame with the picture in a large medallion. */
function card(g: Graphics, s: CardSlots, state: CardState): void {
  const sink = state === 'press' ? PRESS_DEPTH : 0;
  const brass = state === 'normal' ? WOOD.brass : WOOD.brassBright;
  castShadow(g, s.card, 12, state);
  const r = down(s.card, sink);
  frame(g, r, 12, brass, state === 'normal' ? 2 : 3);
  const sheet = down(s.parchment, sink);
  fill(g, inset(sheet, -1), 6, WOOD.shadow, 0.85);
  // Pressed, the parchment dims a step rather than to the shade's brown, so it stays a card and not a hole.
  fill(g, sheet, 5, state === 'press' ? PRESSED_PARCHMENT : state === 'hover' ? 0xf7edcc : WOOD.parchment);
  if (state !== 'press') fill(g, { ...sheet, y: sheet.y + sheet.height * 0.84, height: sheet.height * 0.16 }, 5, WOOD.parchmentShade, 0.6);
  g.fillStyle(WOOD.parchmentEdge, 0.35).fillRect(sheet.x + 4, sheet.y, sheet.width - 8, 2.5);
  if (state === 'press') pressedIn(g, sheet);
  const c = A_FRAME + 12;
  cornerPlate(g, r.x + 1.5, r.y + 1.5, 1, 1, c, brass);
  cornerPlate(g, r.x + r.width - 1.5, r.y + 1.5, -1, 1, c, brass);
  cornerPlate(g, r.x + 1.5, r.y + r.height - 1.5, 1, -1, c, brass);
  cornerPlate(g, r.x + r.width - 1.5, r.y + r.height - 1.5, -1, -1, c, brass);
  const y = s.rule.y + sink, mid = (s.rule.x1 + s.rule.x2) / 2;
  const diamond = [{ x: mid, y: y - 4.5 }, { x: mid + 5, y }, { x: mid, y: y + 4.5 }, { x: mid - 5, y }];
  g.lineStyle(1.5, WOOD.parchmentEdge, 0.8).lineBetween(s.rule.x1, y, s.rule.x2, y);
  g.fillStyle(WOOD.brass).fillPoints(diamond, true);
  g.lineStyle(1, WOOD.shadow, 0.6).strokePoints(diamond, true);
  medallion(g, s.icon.x, s.icon.y + sink, s.icon.r, brass, state);
}

export function drawRewardCard(g: Graphics, slots: CardSlots, state: CardState): void {
  card(g, slots, state);
}

/** A keyboard key's mark: an iron disc ringed in brass. Its letter is in REWARD_KEY_INK. */
export function drawRewardKey(g: Graphics, r: Rect): void {
  const cx = r.x + r.width / 2, cy = r.y + r.height / 2, R = Math.min(r.width, r.height) / 2;
  dot(g, cx, cy + 1, R + 0.5, WOOD.shadow, 0.7);
  dot(g, cx, cy, R, WOOD.shadow);
  dot(g, cx, cy, R - 1, WOOD.brass);
  dot(g, cx, cy, R - 3, WOOD.iron);
  g.fillStyle(WOOD.ironLit, 0.6).fillEllipse(cx, cy - R * 0.3, R * 1.3, R * 0.8);
}

export const REWARD_KEY_INK = WOOD.ironInk;

/** The title's plate: the red painted banner of Start Wave. Its text is in TITLE_INK. */
export function drawRewardTitle(g: Graphics, r: Rect): void {
  drawMaterial(g, 'banner', r, { available: true, down: false, lit: false, picked: false, refused: false });
}

export const TITLE_INK = WOOD.cream;

/** A held reward's chip: a small medallion, lit while its detail shows. */
export function drawRewardChip(g: Graphics, r: Rect, lit: boolean): void {
  medallion(g, r.x + r.width / 2, r.y + r.height / 2, Math.min(r.width, r.height) / 2 - 1.5, lit ? WOOD.brassBright : WOOD.brass, lit ? 'hover' : 'normal');
}

/** The detail box of a held reward: parchment in a brass-cornered timber frame. Its text is in REWARD_INK. */
export function drawRewardDetail(g: Graphics, r: Rect): void {
  fill(g, { ...r, x: r.x + 2, y: r.y + 3 }, 10, 0x000000, 0.4);
  frame(g, r, 10, WOOD.brass);
  const sheet = inset(r, 7);
  fill(g, inset(sheet, -1), 5, WOOD.shadow, 0.85);
  fill(g, sheet, 4, WOOD.parchment);
  fill(g, { ...sheet, y: sheet.y + sheet.height * 0.62, height: sheet.height * 0.38 }, 4, WOOD.parchmentShade, 0.55);
  for (const [x, y, dx, dy] of [[r.x + 1.5, r.y + 1.5, 1, 1], [r.x + r.width - 1.5, r.y + 1.5, -1, 1], [r.x + 1.5, r.y + r.height - 1.5, 1, -1], [r.x + r.width - 1.5, r.y + r.height - 1.5, -1, -1]]) {
    cornerPlate(g, x, y, dx, dy, 14, WOOD.brass);
  }
}

/** The text on parchment: dark ink. */
export const REWARD_INK = WOOD.ink;
