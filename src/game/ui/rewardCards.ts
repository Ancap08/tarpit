// Milestone 74: the reward cards of the new interface, in the timber, brass
// and parchment of the sideways controls (milestone 63, timber.ts), as Kyle
// picked them (docs/review/m74): a parchment card in a timber frame with
// brass corner plates, the reward's picture in a large brass medallion, the
// name, a brass rule and the effect; the title on the red painted banner of
// Start Wave. Side by side on a landscape page, stacked rows upright.
//
// The geometry is computed from the text as measured, so a card is made
// taller rather than any of its text hidden. Nothing here imports Phaser.

import type { Rect } from '../input';
import { floatingControls, type Layout } from '../layout';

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
  /** The picture's centre, its medallion's radius, and the picture's scale. */
  icon: { x: number; y: number; r: number; scale: number };
  /** The parchment inside the frame. */
  parchment: Rect;
  name: TextSlot;
  effect: TextSlot;
  /** The brass rule between the name and the effect. */
  rule: { x1: number; x2: number; y: number };
  /** The keyboard key's box, only when keys are shown. */
  key?: Rect;
}

export interface RewardGeometry {
  fonts: RewardFonts;
  title: { plate: Rect; x: number; y: number; wrap: number };
  cards: CardSlots[];
}

export interface RewardLayoutInput {
  /** Where the title and the cards may go. */
  area: Rect;
  /** Cards stacked (portrait) rather than side by side. */
  portrait: boolean;
  /** Canvas px per CSS px. */
  k: number;
  /** The smallest text, in canvas px. */
  floor: number;
  keys: boolean;
  count: number;
  measure: Measure;
  /** Boxes the panel must stay clear of (the held-reward chips): it narrows, centred, to keep off them. */
  avoid?: readonly Rect[];
}

/** The timber frame and the padding inside it. */
export const A_FRAME = 13;
const A_PAD = 12;
const MARGIN = 12;
/** Upright, the cards line up with the header and the dock, 8 px in from each side (cleanHud.ts). */
const PORTRAIT_SIDE = 8;

const keySize = (fonts: RewardFonts) => Math.ceil(fonts.key * 1.75);
const overlap = (a: Rect, b: Rect) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

export function rewardCardsLayout(input: RewardLayoutInput): RewardGeometry {
  const geometry = fitted(input);
  const avoid = input.avoid ?? [];
  const blocked = (g: RewardGeometry) => avoid.filter(r => overlap(r, g.title.plate) || g.cards.some(c => overlap(r, c.card)));
  const hit = blocked(geometry);
  if (hit.length === 0) return geometry;
  // Step in from the side each blocking box is on, by the same amount on both sides so the panel stays centred.
  const { area } = input;
  const middle = area.x + area.width / 2;
  const inset = Math.max(...hit.map(r => r.x + r.width / 2 < middle ? r.x + r.width + 8 - area.x : area.x + area.width - (r.x - 8)));
  return fitted({ ...input, area: { ...area, x: area.x + inset, width: area.width - 2 * inset } });
}

function fitted(input: RewardLayoutInput): RewardGeometry {
  const { k, floor } = input;
  // Try the full size first; when the cards would not fit the area, a smaller picture, then closer spacing, then smaller text.
  const base = rewardFonts(k, floor);
  const radius = Math.round(Math.min(52, Math.max(34, 26 * k)));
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
  const { area, portrait, keys, count, measure, k } = input;
  const key = keys ? keySize(fonts) : 0;
  const tallest = (role: TextRole, font: number, wrap: number) =>
    Math.max(...Array.from({ length: count }, (_, i) => measure(role, i, font, wrap).height));
  const cardGap = portrait ? tight ? 8 : 14 : 18;
  const width = portrait
    ? Math.floor(Math.min(640, area.width - 2 * PORTRAIT_SIDE))
    : Math.floor(Math.min(Math.max(280, 190 * k), (area.width - 2 * MARGIN - (count - 1) * cardGap) / count));

  // One card's slots, relative to its top-left corner, and its height.
  let height: number;
  let rel: Omit<CardSlots, 'card'>;
  if (!portrait) {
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
  } else {
    const textX = A_FRAME + A_PAD + 2 * r + 18;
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
  }

  // The title's banner, above the cards; the whole block is centred in the area.
  const titleWrap = Math.min(area.width - 2 * MARGIN, portrait ? width : count * width) - 2 * 30;
  const titleText = measure('title', 0, fonts.title, titleWrap);
  const plateH = Math.ceil(titleText.height + 30);
  const plateW = Math.ceil(titleText.width + 2 * 44);
  const titleGap = tight ? 7 : portrait ? 16 : 12;
  const block = portrait ? count * height + (count - 1) * cardGap : height;
  const total = plateH + titleGap + block;
  const top = Math.round(area.y + Math.max(0, (area.height - total) / 2));
  const centerX = area.x + area.width / 2;
  const rowWidth = portrait ? width : count * width + (count - 1) * cardGap;
  const left = Math.round(centerX - rowWidth / 2);
  const cardsTop = top + plateH + titleGap;
  const cards = Array.from({ length: count }, (_, i): CardSlots => {
    const x = portrait ? left : left + i * (width + cardGap);
    const y = portrait ? cardsTop + i * (height + cardGap) : cardsTop;
    const move = (s: TextSlot): TextSlot => ({ ...s, x: x + s.x, y: y + s.y });
    return {
      card: { x, y, width, height },
      icon: { ...rel.icon, x: x + rel.icon.x, y: y + rel.icon.y },
      parchment: { ...rel.parchment, x: x + rel.parchment.x, y: y + rel.parchment.y },
      name: move(rel.name),
      effect: move(rel.effect),
      rule: { x1: x + rel.rule.x1, x2: x + rel.rule.x2, y: y + rel.rule.y },
      ...(rel.key ? { key: { ...rel.key, x: x + rel.key.x, y: y + rel.key.y } } : {}),
    };
  });
  const plate = { x: Math.round(centerX - plateW / 2), y: top, width: plateW, height: plateH };
  // The banner's cloth sits a little above its box's middle (timber.ts, the banner's shadow below).
  return { fonts, title: { plate, x: centerX, y: top + plateH / 2 - 1.5, wrap: titleWrap }, cards };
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
