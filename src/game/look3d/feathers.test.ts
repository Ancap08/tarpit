import { describe, expect, it } from 'vitest';
import { TAR_POOL } from './specials';
import { FEATHERS, featherPlace, sackPlace, type FeatherPlace } from './feathers';

const p: FeatherPlace = { x: 0, y: 0, z: 0, spin: 0, turn: 0, size: 0, lying: false };

describe('tar and feather (milestone 63)', () => {
  it('the sack is thrown from the town side after the pool is out, and bursts over its middle', () => {
    const at = { x: 0, y: 0, z: 0 };
    expect(FEATHERS.burst).toBeGreaterThan(TAR_POOL.flight + TAR_POOL.spread);
    expect(sackPlace(FEATHERS.thrown - 1, 300, -40, at)).toBe(false);
    expect(sackPlace(FEATHERS.thrown, 300, -40, at)).toBe(true);
    expect(at.x).toBe(300);
    expect(at.z).toBe(-40);
    sackPlace(FEATHERS.burst - 0.001, 300, -40, at);
    expect(Math.hypot(at.x, at.z)).toBeLessThan(0.1);
    expect(at.y).toBeCloseTo(FEATHERS.high, 1);
    expect(sackPlace(FEATHERS.burst, 300, -40, at)).toBe(false);
  });

  it('feathers drift down for a second or two and land inside the true radius', () => {
    const radius = 70;
    expect(featherPlace(4, 0, FEATHERS.burst - 1, radius, p)).toBe(false);
    for (let i = 0; i < 70; i++) {
      featherPlace(4, i, FEATHERS.burst + 10, radius, p);
      expect(p.y).toBeGreaterThan(10);
      let last = Infinity;
      for (let since = 30; since <= 130; since += 10) {
        featherPlace(4, i, FEATHERS.burst + since, radius, p);
        expect(p.y).toBeLessThanOrEqual(last);
        last = p.y;
      }
      // Down within two seconds, inside the circle.
      featherPlace(4, i, FEATHERS.burst + FEATHERS.drift + FEATHERS.driftMore, radius, p);
      expect(p.y).toBeCloseTo(1.6, 9);
      expect(Math.hypot(p.x, p.z)).toBeLessThanOrEqual(radius);
    }
    expect(FEATHERS.drift + FEATHERS.driftMore).toBeLessThanOrEqual(120);
  });

  it('one in three lies on the edge and stays; the others sink into the tar', () => {
    const radius = 70, late = FEATHERS.burst + FEATHERS.drift + FEATHERS.driftMore + FEATHERS.sink;
    let lying = 0;
    for (let i = 0; i < 60; i++) {
      featherPlace(9, i, late, radius, p);
      if (p.lying) {
        lying++;
        expect(p.size).toBe(1);
        expect(Math.hypot(p.x, p.z)).toBeGreaterThan(radius * 0.8);
      } else expect(p.size).toBe(0);
    }
    expect(lying).toBe(20);
  });
});
