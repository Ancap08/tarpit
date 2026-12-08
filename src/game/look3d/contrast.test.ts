import { describe, expect, it } from 'vitest';
import { CONTACT_DARK, contactShade } from './contact';
import { contrastOf, deltaE, lab } from './contrast';

const frame = (pixels: [number, number, number][]) => new Uint8Array(pixels.flatMap(([r, g, b]) => [r, g, b, 255]));

describe('the contrast measure (milestone 63)', () => {
  it('puts sRGB colours in L*a*b*', () => {
    expect(lab(255, 255, 255)[0]).toBeCloseTo(100, 1);
    expect(lab(0, 0, 0)[0]).toBeCloseTo(0, 5);
    const red = lab(255, 0, 0);
    expect(red[0]).toBeCloseTo(53.24, 1);
    expect(red[1]).toBeCloseTo(80.09, 1);
    expect(red[2]).toBeCloseTo(67.2, 1);
  });

  it('is nothing between a colour and itself, and 100 between black and white', () => {
    expect(deltaE([90, 140, 60], [90, 140, 60])).toBe(0);
    expect(deltaE([0, 0, 0], [255, 255, 255])).toBeCloseTo(100, 1);
  });

  it('counts only the pixels the figure covers, and measures them in the frame as drawn', () => {
    const grass: [number, number, number] = [90, 140, 60];
    const ground = frame([grass, grass, grass, grass]);
    // The figure alone covers pixels 1 and 2; drawn in full, its shadow also darkens pixel 3.
    const bare = frame([grass, [200, 60, 40], [90, 142, 100], grass]);
    const full = frame([grass, [200, 60, 40], grass, [40, 70, 30]]);
    const seen = contrastOf(ground, bare, full);
    expect(seen.pixels).toBe(2);
    expect(seen.deltaE).toBeCloseTo(deltaE([200, 60, 40], grass) / 2, 6);
    expect(seen.plain).toBe(0.5);
    expect(seen.groundL).toBeCloseTo(lab(...grass)[0], 6);
  });

  it('answers zero for a frame with no figure in it', () => {
    const ground = frame([[10, 20, 30]]);
    expect(contrastOf(ground, ground, ground)).toEqual({ pixels: 0, deltaE: 0, plain: 0, figureL: 0, groundL: 0 });
  });
});

describe('the contact patch', () => {
  it('is darkest under the figure and gone at its edge, with no step between', () => {
    expect(contactShade(0)).toBe(CONTACT_DARK);
    expect(contactShade(0.35)).toBe(CONTACT_DARK);
    expect(contactShade(1)).toBe(0);
    for (let r = 0; r < 1; r += 0.05) {
      const drop = contactShade(r) - contactShade(r + 0.05);
      expect(drop).toBeGreaterThanOrEqual(0);
      expect(drop).toBeLessThan(CONTACT_DARK * 0.15);
    }
  });
});
