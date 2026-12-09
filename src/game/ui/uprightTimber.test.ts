// Milestone 76: the upright phone in timber (?upright=timber). Which pages
// take it, and where the header's iron discs sit in their tap boxes.

import { describe, expect, it } from 'vitest';
import type { HudMetrics } from '../hud';
import { cleanPortrait, uprightPhone, uprightTimberRequested } from '../layout';
import { UPRIGHT_CHIP_H, cleanHudMetrics, uprightTopPlate } from './cleanHud';

const PHONES = [{ width: 390, height: 844 }, { width: 360, height: 640 }, { width: 430, height: 932 }, { width: 390, height: 664 }];

describe('the review switch', () => {
  it('is asked for with upright=timber and nothing else', () => {
    expect(uprightTimberRequested('?ui=new&upright=timber')).toBe(true);
    expect(uprightTimberRequested('?ui=new')).toBe(false);
    expect(uprightTimberRequested('?upright=teal')).toBe(false);
  });

  it('applies to an upright phone, not to a tablet held upright or a phone on its side', () => {
    for (const phone of PHONES) expect(uprightPhone(phone), `${phone.width} x ${phone.height}`).toBe(true);
    expect(uprightPhone({ width: 768, height: 1024 })).toBe(false);
    expect(uprightPhone({ width: 844, height: 390 })).toBe(false);
    expect(uprightPhone({ width: 0, height: 0 })).toBe(false);
  });
});

describe('the header\'s iron discs', () => {
  for (const phone of PHONES) {
    it(`${phone.width} x ${phone.height}: inside the tap box and the header, above the stats' parchment`, () => {
      const layout = cleanPortrait(phone, false);
      const m = cleanHudMetrics(layout, { menu: { size: 'small' } } as unknown as HudMetrics);
      const head = m.bands[0];
      for (const box of [m.mute, m.pause]) {
        const plate = uprightTopPlate(box);
        const disc = { x: box.x + plate.x, y: box.y + plate.y, width: plate.width, height: plate.height };
        expect(plate.width).toBe(plate.height);
        expect(disc.x).toBeGreaterThanOrEqual(box.x);
        expect(disc.x + disc.width).toBeLessThanOrEqual(box.x + box.width);
        // Inside the header's brass edge, and clear of the parchment the stats are written on.
        expect(disc.y).toBeGreaterThanOrEqual(head.y + 3.5);
        expect(disc.y + disc.height).toBeLessThanOrEqual(m.statY - UPRIGHT_CHIP_H / 2);
        // The tap box itself is unchanged and still at least 44 CSS px.
        expect(Math.min(box.width, box.height) * phone.width / layout.width).toBeGreaterThanOrEqual(44);
      }
    });
  }
});
