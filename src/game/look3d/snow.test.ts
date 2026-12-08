// Milestone 70: the Pass's snow is cooled to read white, its rock cast spot
// to spot, each without touching the other (snow.ts).
import { BufferGeometry, Float32BufferAttribute } from 'three';
import { describe, expect, it } from 'vitest';
import { castRock, coolSnow, snowShare } from './snow';

/** Linear colours as the Pass kit has them: its snow, the snow fringe's shade, granite, a juniper and a red rag. */
const SNOW = [0.905, 0.94, 0.987], SHADE = [0.61, 0.69, 0.81], GRANITE = [0.195, 0.216, 0.25], JUNIPER = [0.04, 0.08, 0.05], RAG = [0.47, 0.06, 0.04];
const geometry = () => {
  const g = new BufferGeometry();
  g.setAttribute('color', new Float32BufferAttribute([SNOW, SHADE, GRANITE, JUNIPER, RAG].flat(), 3));
  return g;
};
const colours = (g: BufferGeometry) => Array.from(g.getAttribute('color').array as Float32Array);

describe('the Pass\'s snow', () => {
  it('is the pale cold colours, and only those', () => {
    expect(snowShare(SNOW[0], SNOW[1], SNOW[2])).toBe(1);
    expect(snowShare(SHADE[0], SHADE[1], SHADE[2])).toBeGreaterThan(0.5);
    for (const c of [GRANITE, JUNIPER, RAG]) expect(snowShare(c[0], c[1], c[2])).toBe(0);
    // Pale but warm (a cream trail stone): not snow.
    expect(snowShare(0.8, 0.77, 0.66)).toBe(0);
  });

  it('cooled, the snow takes the tint and the rest is as it was', () => {
    const g = geometry(), before = colours(g);
    expect(coolSnow(g, [0.9, 1, 1.4])).toBe(2);
    const after = colours(g);
    expect(after[0]).toBeCloseTo(SNOW[0] * 0.9, 5);
    expect(after[2]).toBeCloseTo(SNOW[2] * 1.4, 5);
    expect(after.slice(6)).toEqual(before.slice(6));
  });

  it('a rock cast leaves the snow as it was', () => {
    const g = geometry(), before = colours(g);
    castRock(g, [0.8, 0.9, 1.1]);
    const after = colours(g);
    expect(after.slice(0, 3)).toEqual(before.slice(0, 3));
    expect(after[6]).toBeCloseTo(GRANITE[0] * 0.8, 5);
  });
});
