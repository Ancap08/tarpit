import { describe, expect, it } from 'vitest';
import { BOONS, type BoonId, type Rect } from '../../sim';
import { floatingLandscape, CLEAN_LANDSCAPE, cleanPortrait } from '../layout';
import { BOON_NAMES, boonDescription, MONO_ADVANCE, rewardTitle } from '../names';
import { rewardArea, rewardCardsLayout, type Measure } from './rewardCards';

const inside = (outer: Rect, inner: Rect) =>
  inner.x >= outer.x - 1e-6 && inner.y >= outer.y - 1e-6 &&
  inner.x + inner.width <= outer.x + outer.width + 1e-6 && inner.y + inner.height <= outer.y + outer.height + 1e-6;
const overlap = (a: Rect, b: Rect) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** Wrap at word boundaries with a wide monospace advance, as a stand-in for the canvas's measurement. */
function wrapped(text: string, font: number, wrap: number) {
  const advance = font * MONO_ADVANCE;
  const lines: string[] = [];
  for (const word of text.split(' ')) {
    const last = lines[lines.length - 1];
    if (last !== undefined && (last.length + 1 + word.length) * advance <= wrap) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return { width: Math.max(...lines.map(l => l.length * advance)), height: lines.length * (font + 3), lines };
}

const OFFERS: BoonId[][] = [];
const ids = Object.keys(BOONS) as BoonId[];
for (let i = 0; i < ids.length; i += 3) OFFERS.push(ids.slice(i, i + 3));

// Canvas sizes and how many canvas px make one CSS px: the floating layout on three phones, the
// letterboxed landscape on a desktop window, and portrait on a 390 x 844 phone.
const CASES = [
  { name: 'floating 844 x 390', layout: floatingLandscape({ width: 750, height: 390 }), k: 1 / 0.56 },
  { name: 'floating 844 x 340', layout: floatingLandscape({ width: 844, height: 340 }), k: 1 / 0.56 },
  { name: 'floating 667 x 375', layout: floatingLandscape({ width: 667, height: 375 }), k: 1 / 0.56 },
  { name: 'floating 844 x 300', layout: floatingLandscape({ width: 750, height: 300 }), k: 1 / 0.56 },
  { name: 'desktop 1280 x 800', layout: CLEAN_LANDSCAPE, k: 0.845 },
  { name: 'portrait 390 x 844', layout: cleanPortrait({ width: 390, height: 844 }, false), k: 1.556 },
];

describe('reward cards (milestone 74)', () => {
  for (const { name, layout, k } of CASES) {
    for (const keys of [false, true]) {
      it(`${name}, ${keys ? 'with' : 'without'} keys: every card shows its name and effect inside it`, () => {
        const floor = 11.1 * k;
        const area = rewardArea(layout);
        for (const offer of OFFERS) {
          const text = (role: string, i: number) => role === 'title' ? rewardTitle(15) : role === 'name' ? BOON_NAMES[offer[i]] : boonDescription(offer[i]);
          const measure: Measure = (role, i, font, wrap) => wrapped(text(role, i), font, wrap);
          const geo = rewardCardsLayout({ area, portrait: layout.kind === 'portrait', k, floor, keys, count: 3, measure });
          expect(geo.fonts.effect).toBeGreaterThanOrEqual(floor);
          expect(geo.fonts.name).toBeGreaterThanOrEqual(floor);
          expect(inside(area, geo.title.plate), 'the title in the area').toBe(true);
          for (const [i, slots] of geo.cards.entries()) {
            expect(inside(area, slots.card), `card ${i} in the area`).toBe(true);
            expect(overlap(slots.card, geo.title.plate), 'a card under the title').toBe(false);
            for (const other of geo.cards.slice(i + 1)) expect(overlap(slots.card, other.card), 'two cards overlap').toBe(false);
            for (const role of ['name', 'effect'] as const) {
              const slot = slots[role];
              const size = wrapped(text(role, i), geo.fonts[role], slot.width);
              const box = { x: slot.x - size.width * slot.originX, y: slot.y, width: size.width, height: size.height };
              expect(size.lines.every(line => line.length * geo.fonts[role] * MONO_ADVANCE <= slot.width + 1e-6), `${role} wraps inside its slot`).toBe(true);
              expect(inside(slots.parchment, box), `${offer[i]} ${role} on the parchment`).toBe(true);
              if (slots.key) expect(overlap(slots.key, box), `${role} under the key`).toBe(false);
            }
            expect(!!slots.key).toBe(keys);
            if (slots.key) expect(inside(slots.card, slots.key)).toBe(true);
            // The picture is large enough to read: at least 40 CSS px across.
            expect(2 * slots.icon.r / k).toBeGreaterThanOrEqual(40);
          }
        }
      });
    }
  }

  it('keeps off the held-reward chips down the left edge at 667 x 375, staying centred', () => {
    const layout = floatingLandscape({ width: 667, height: 375 });
    const k = 1 / 0.56;
    const area = rewardArea(layout);
    const measure: Measure = (role, i, font, wrap) => wrapped(role === 'title' ? rewardTitle(15) : role === 'name' ? BOON_NAMES[OFFERS[0][i]] : boonDescription(OFFERS[0][i]), font, wrap);
    // Where the floating layout puts held chips when the row beside the stats plate does not fit (boonLayout.ts).
    const chips = [0, 1].map(i => ({ x: 6, y: 88 + i * 84, width: 81, height: 81 }));
    const input = { area, portrait: false, k, floor: 11.1 * k, keys: false, count: 3, measure };
    const free = rewardCardsLayout(input);
    expect(free.cards.some(c => chips.some(r => overlap(r, c.card))), 'the case needs the chips in the way').toBe(true);
    const geo = rewardCardsLayout({ ...input, avoid: chips });
    for (const { card } of geo.cards) for (const chip of chips) expect(overlap(card, chip)).toBe(false);
    const left = geo.cards[0].card.x, right = geo.cards[2].card.x + geo.cards[2].card.width;
    expect(Math.abs(left - (layout.width - right))).toBeLessThanOrEqual(1);
  });
});
