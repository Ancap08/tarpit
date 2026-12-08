// Milestone 74: the reward cards of the new interface, in the timber, brass
// and parchment of the sideways controls (milestone 63, timber.ts). Two
// treatments are offered for review behind ?rewards=a and ?rewards=b; A is
// the default.
//
// A: a parchment card in a brass-edged timber frame with brass corner
//    studs, the reward's picture in a large brass medallion, a red painted
//    banner for the title.
// B: a wide timber plaque per reward with the picture in a dark lit window
//    on the left, as on the tower cards, and its name and effect on a
//    parchment strip on the right; the title on a parchment scroll.
//
// The geometry is computed from the text as measured, so a card is made
// taller rather than any of its text hidden. Nothing here imports Phaser.

import type { Rect } from '../input';
import { floatingControls, type Layout } from '../layout';

export type RewardStyle = 'a' | 'b';

/** The review switch: ?rewards=b shows version B; anything else, or none, version A. */
export function rewardStyle(search: string): RewardStyle {
  return new URLSearchParams(search).get('rewards') === 'b' ? 'b' : 'a';
}

export interface RewardFonts { title: number; name: number; effect: number; key: number }

/**
 * Font sizes in canvas px for `k` canvas px per CSS px, never under `floor`
 * (the device's 11.1 CSS px minimum): the designed size on a large screen,
 * and on a phone at least 18, 15, 12.6 and 11.5 CSS px.
 */
export function rewardFonts(k: number, floor: number): RewardFonts {
  const size = (design: number, css: number) => Math.max(floor, design, Math.ceil(css * k * 100) / 100);
  return { title: size(30, 18), name: size(23, 15), effect: size(19, 12.6), key: size(16, 11.5) };
}

export type TextRole = 'title' | 'name' | 'effect';
/** The size of text `role` of card `index` (the title's index is 0) at `font` px, wrapped at `wrap` px. */
export type Measure = (role: TextRole, index: number, font: number, wrap: number) => { width: number; height: number };

export interface TextSlot { x: number; y: number; width: number; originX: 0 | 0.5 }

export interface CardSlots {
  card: Rect;
  /** The picture's centre and the radius of its medallion (A) or the half-size of its window (B). */
  icon: { x: number; y: number; r: number; scale: number };
  /** B: the dark window behind the picture. */
  window?: Rect;
  /** A: the parchment inside the frame; B: the strip for the text. */
  parchment: Rect;
  name: TextSlot;
  effect: TextSlot;
  /** A: the brass rule between the name and the effect. */
  rule?: { x1: number; x2: number; y: number };
  /** The keyboard key's box, only when keys are shown. */
  key?: Rect;
}

export interface RewardGeometry {
  style: RewardStyle;
  fonts: RewardFonts;
  title: { plate: Rect; x: number; y: number; wrap: number };
  cards: CardSlots[];
}

export interface RewardLayoutInput {
  /** Where the title and the cards may go. */
  area: Rect;
  /** Cards stacked (portrait) rather than side by side. */
  portrait: boolean;
  style: RewardStyle;
  /** Canvas px per CSS px. */
  k: number;
  /** The smallest text, in canvas px. */
  floor: number;
  keys: boolean;
  count: number;
  measure: Measure;
}

/** A's timber frame and the padding inside it. */
export const A_FRAME = 13;
const A_PAD = 12;
/** B's plaque edge to its window and strip. */
export const B_INSET = 11;
const MARGIN = 12;

const keySize = (fonts: RewardFonts) => Math.ceil(fonts.key * 1.75);

export function rewardCardsLayout(input: RewardLayoutInput): RewardGeometry {
  const { k, floor } = input;
  // Try the full size first; when the cards would not fit the area, a smaller picture, then smaller text.
  const base = rewardFonts(k, floor);
  const radius = Math.round(Math.min(52, Math.max(34, 26 * k)));
  // The last tries also close up the spacing, for the shortest phone pages.
  const attempts: [number, number, boolean][] = [[1, 1, false], [0.85, 1, false], [0.72, 1, false], [0.72, 1, true], [0.62, 0.92, true], [0.55, 0, true]];
  let geometry: RewardGeometry | undefined;
  for (const [pictureScale, textScale, tight] of attempts) {
    const shrink = (size: number) => Math.max(floor, Math.floor(size * textScale * 100) / 100);
    const fonts: RewardFonts = { title: shrink(base.title), name: shrink(base.name), effect: shrink(base.effect), key: shrink(base.key) };
    geometry = place(input, fonts, Math.max(24, Math.round(radius * pictureScale)), tight);
    const last = geometry.cards[geometry.cards.length - 1].card;
    if (last.y + last.height <= input.area.y + input.area.height && geometry.title.plate.y >= input.area.y) return geometry;
  }
  return geometry!;
}

function place(input: RewardLayoutInput, fonts: RewardFonts, r: number, tight: boolean): RewardGeometry {
  const { area, portrait, style, keys, count, measure, k } = input;
  const key = keys ? keySize(fonts) : 0;
  const tallest = (role: TextRole, font: number, wrap: number) =>
    Math.max(...Array.from({ length: count }, (_, i) => measure(role, i, font, wrap).height));
  const rows = portrait || style === 'b';
  const cardGap = rows ? tight ? 6 : 10 : 18;
  const pad = tight ? 5 : 12;
  let width: number;
  if (!rows) width = Math.floor(Math.min(Math.max(280, 190 * k), (area.width - 2 * MARGIN - (count - 1) * cardGap) / count));
  else if (portrait) width = Math.floor(Math.min(560, area.width - 2 * MARGIN));
  else width = Math.floor(Math.min(Math.max(560, 470 * k), area.width - 2 * MARGIN));

  // One card's slots, relative to its top-left corner, and its height.
  let height: number;
  let rel: Omit<CardSlots, 'card'>;
  if (style === 'a' && !rows) {
    const textW = width - 2 * (A_FRAME + A_PAD);
    const nameH = tallest('name', fonts.name, textW);
    const effectH = tallest('effect', fonts.effect, textW);
    const iconY = A_FRAME + 10 + r;
    const nameY = iconY + r + 10;
    const ruleY = nameY + nameH + 7;
    const effectY = ruleY + 8;
    height = Math.ceil(effectY + effectH + A_PAD + A_FRAME + 2);
    rel = {
      icon: { x: width / 2, y: iconY, r, scale: (r - 7) / 16 },
      parchment: inset({ x: 0, y: 0, width, height }, A_FRAME),
      name: { x: width / 2, y: nameY, width: textW, originX: 0.5 },
      effect: { x: width / 2, y: effectY, width: textW, originX: 0.5 },
      rule: { x1: width / 2 - Math.min(textW / 2, 90), x2: width / 2 + Math.min(textW / 2, 90), y: ruleY },
      ...(keys ? { key: { x: A_FRAME + 6, y: A_FRAME + 6, width: key, height: key } } : {}),
    };
  } else if (style === 'a') {
    const textX = A_FRAME + A_PAD + 2 * r + 16;
    const textW = width - textX - A_FRAME - A_PAD - (keys ? key + 6 : 0);
    const nameH = tallest('name', fonts.name, textW);
    const effectH = tallest('effect', fonts.effect, textW);
    const content = nameH + 15 + effectH;
    height = Math.ceil(Math.max(2 * r + 2 * (A_FRAME + A_PAD), content + 2 * (A_FRAME + A_PAD)));
    const top = (height - content) / 2;
    rel = {
      icon: { x: A_FRAME + A_PAD + r, y: height / 2, r, scale: (r - 7) / 16 },
      parchment: inset({ x: 0, y: 0, width, height }, A_FRAME),
      name: { x: textX, y: top, width: textW, originX: 0 },
      effect: { x: textX, y: top + nameH + 15, width: textW, originX: 0 },
      rule: { x1: textX, x2: textX + Math.min(textW, 180), y: top + nameH + 7 },
      ...(keys ? { key: { x: width - A_FRAME - 6 - key, y: A_FRAME + 6, width: key, height: key } } : {}),
    };
  } else {
    const side = 2 * r + 14;
    const stripX = B_INSET + side + 8;
    const textX = stripX + 14;
    const textW = width - textX - B_INSET - 14;
    const nameH = tallest('name', fonts.name, textW);
    const effectH = tallest('effect', fonts.effect, textW);
    const content = nameH + 5 + effectH;
    height = Math.ceil(Math.max(side + 2 * B_INSET, content + 2 * pad + 2 * B_INSET));
    const window = { x: B_INSET, y: B_INSET, width: side, height: height - 2 * B_INSET };
    const top = (height - content) / 2;
    rel = {
      icon: { x: window.x + side / 2, y: height / 2, r: side / 2, scale: (Math.min(side, window.height) / 2 - 8) / 16 },
      window,
      parchment: { x: stripX, y: B_INSET, width: width - stripX - B_INSET, height: height - 2 * B_INSET },
      name: { x: textX, y: top, width: textW, originX: 0 },
      effect: { x: textX, y: top + nameH + 5, width: textW, originX: 0 },
      ...(keys ? { key: { x: window.x + 4, y: window.y + 4, width: key, height: key } } : {}),
    };
  }

  // The title's plate, above the cards; the whole block is centred in the area.
  const titleWrap = Math.min(area.width - 2 * MARGIN, Math.max(width, rows ? width : count * width)) - 2 * 30;
  const titleText = measure('title', 0, fonts.title, titleWrap);
  const plateH = Math.ceil(titleText.height + (style === 'a' ? 30 : tight ? 10 : 18));
  const plateW = Math.ceil(titleText.width + (style === 'a' ? 2 * 44 : 2 * 34));
  const titleGap = tight ? 7 : 12;
  const block = rows ? count * height + (count - 1) * cardGap : height;
  const total = plateH + titleGap + block;
  const top = Math.round(area.y + Math.max(0, (area.height - total) / 2));
  const centerX = area.x + area.width / 2;
  const rowWidth = rows ? width : count * width + (count - 1) * cardGap;
  const left = Math.round(centerX - rowWidth / 2);
  const cardsTop = top + plateH + titleGap;
  const cards = Array.from({ length: count }, (_, i): CardSlots => {
    const x = rows ? left : left + i * (width + cardGap);
    const y = rows ? cardsTop + i * (height + cardGap) : cardsTop;
    const move = (s: TextSlot): TextSlot => ({ ...s, x: x + s.x, y: y + s.y });
    const shift = (b: Rect): Rect => ({ ...b, x: x + b.x, y: y + b.y });
    return {
      card: { x, y, width, height },
      icon: { ...rel.icon, x: x + rel.icon.x, y: y + rel.icon.y },
      ...(rel.window ? { window: shift(rel.window) } : {}),
      parchment: shift(rel.parchment),
      name: move(rel.name),
      effect: move(rel.effect),
      ...(rel.rule ? { rule: { x1: x + rel.rule.x1, x2: x + rel.rule.x2, y: y + rel.rule.y } } : {}),
      ...(rel.key ? { key: shift(rel.key) } : {}),
    };
  });
  const plate = { x: Math.round(centerX - plateW / 2), y: top, width: plateW, height: plateH };
  // The banner's cloth sits a little above its box's middle (timber.ts, the banner's shadow below).
  return { style, fonts, title: { plate, x: centerX, y: top + (style === 'a' ? plateH / 2 - 1.5 : plateH / 2), wrap: titleWrap }, cards };
}

function inset(r: Rect, by: number): Rect {
  return { x: r.x + by, y: r.y + by, width: r.width - 2 * by, height: r.height - 2 * by };
}

/** Where the new interface's reward panel may go: the field, clear of the floating layout's corner plates and dock. */
export function rewardArea(layout: Layout): Rect {
  if (layout.frame) {
    const float = floatingControls(layout);
    const top = Math.max(layout.map.y, float.stats.y + float.stats.height, float.topPlate.y + float.topPlate.height) + 8;
    return { x: 0, y: top, width: layout.width, height: float.cardsPlate.y - 8 - top };
  }
  if (layout.kind === 'portrait') return { x: 0, y: layout.map.y, width: layout.width, height: layout.map.height };
  return layout.map;
}
