import { describe, expect, it } from 'vitest';
import { SPECIAL_DEFS } from '../../sim';
import {
  DETAIL, KEG, TAR_POOL, VOLLEY, arrowPlace, barrelPlace, debrisPlace, kegRing, poolEdge, poolSpread, poolWet, softSpot, volleyArrow, zoneAge, zoneFade,
  type Piece, type VolleyArrow,
} from './specials';

const piece = (): Piece => ({ x: 0, y: 0, z: 0, spin: 0, scale: 0 });
const arrow = (): VolleyArrow => ({ x: 0, z: 0, start: 0, land: 0 });

describe('the Specials in the 3D look (milestone 63)', () => {
  it('the Keg\'s ground ring runs out to the true radius and no further', () => {
    const radius = SPECIAL_DEFS.keg.radius;
    let last = 0;
    for (let since = 0; since <= KEG.ring + 20; since++) {
      const r = kegRing(since, radius);
      expect(r).toBeGreaterThanOrEqual(last);
      expect(r).toBeLessThanOrEqual(radius + 1e-9);
      last = r;
    }
    expect(kegRing(KEG.ring, radius)).toBeCloseTo(radius, 9);
    expect(kegRing(0, radius)).toBeLessThan(radius * 0.2);
  });

  it('the Keg\'s pieces fly up, come down near the blast, lie, and are gone', () => {
    const radius = 90;
    for (let i = 0; i < KEG.pieces; i++) {
      let high = 0;
      for (let since = 0; since < KEG.debris; since++) {
        const p = debrisPlace(4.2, i, since, radius, piece());
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(Math.hypot(p.x, p.z)).toBeLessThanOrEqual(radius * 1.05 + 1e-9);
        high = Math.max(high, p.y);
      }
      expect(high).toBeGreaterThan(12);
      expect(debrisPlace(4.2, i, KEG.debris - 30, radius, piece()).y).toBeCloseTo(0, 6);
      expect(debrisPlace(4.2, i, KEG.debris, radius, piece()).scale).toBe(0);
      expect(debrisPlace(4.2, i, 5, radius, piece()).scale).toBe(1);
    }
    expect(debrisPlace(4.2, 3, 40, radius, piece())).toEqual(debrisPlace(4.2, 3, 40, radius, piece()));
  });

  it.each([DETAIL.full.arrows, DETAIL.light.arrows])('a volley of %i arrows lands inside the zone, spread over it, within its first seconds', (count) => {
    const radius = SPECIAL_DEFS.fireArrows.radius;
    const quarters = new Set<number>();
    let inner = 0;
    for (let i = 0; i < count; i++) {
      const a = volleyArrow(7, i, count, radius, arrow());
      const far = Math.hypot(a.x, a.z);
      expect(far).toBeLessThanOrEqual(radius * VOLLEY.inside + 1e-9);
      expect(a.start).toBeGreaterThanOrEqual(0);
      expect(a.land).toBe(a.start + VOLLEY.flight);
      expect(a.land).toBeLessThanOrEqual(VOLLEY.spread + VOLLEY.flight);
      quarters.add((a.x > 0 ? 1 : 0) + (a.z > 0 ? 2 : 0));
      if (far < radius * 0.5) inner++;
    }
    expect(quarters.size).toBe(4);
    expect(inner).toBeGreaterThan(count * 0.15);
    expect(inner).toBeLessThan(count * 0.5);
    // The first arrow leaves at once, and the volley is over long before the zone ends.
    expect(volleyArrow(7, 0, count, radius, arrow()).start).toBe(0);
    expect(VOLLEY.spread + VOLLEY.flight).toBeLessThan(SPECIAL_DEFS.fireArrows.zoneTicks / 4);
  });

  it('an arrow comes from off the board, arcs, and stays where it struck', () => {
    const a = volleyArrow(3, 5, 24, 90, arrow()), p = { x: 0, y: 0, z: 0 };
    expect(arrowPlace(a, a.start - 1, p)).toBe(false);
    expect(arrowPlace(a, a.start, p)).toBe(true);
    expect(Math.hypot(p.x - a.x, p.z - a.z)).toBeGreaterThan(300);
    expect(p.y).toBeGreaterThan(100);
    arrowPlace(a, a.start + VOLLEY.flight / 2, p);
    expect(p.y).toBeGreaterThan(VOLLEY.apex);
    arrowPlace(a, a.land, p);
    expect(p).toEqual({ x: a.x, y: 0, z: a.z });
    arrowPlace(a, a.land + 400, p);
    expect(p).toEqual({ x: a.x, y: 0, z: a.z });
  });

  it('the barrel is in the air until it lands, and the pool spreads from there to the whole radius', () => {
    const p = { x: 0, y: 0, z: 0 };
    expect(barrelPlace(0, p)).toBe(true);
    expect(Math.hypot(p.x, p.z)).toBeGreaterThan(200);
    expect(barrelPlace(TAR_POOL.flight - 1, p)).toBe(true);
    expect(Math.hypot(p.x, p.z)).toBeLessThan(30);
    expect(barrelPlace(TAR_POOL.flight, p)).toBe(false);
    expect(poolSpread(TAR_POOL.flight - 1)).toBe(0);
    let last = 0;
    for (let age = TAR_POOL.flight; age <= TAR_POOL.flight + TAR_POOL.spread; age++) {
      const s = poolSpread(age);
      expect(s).toBeGreaterThanOrEqual(last);
      last = s;
    }
    expect(poolSpread(TAR_POOL.flight + TAR_POOL.spread)).toBeCloseTo(1, 9);
    expect(poolSpread(SPECIAL_DEFS.tarBarrel.zoneTicks)).toBe(1);
    // In a second the pool is whole: the sim slows from the first tick.
    expect(TAR_POOL.flight + TAR_POOL.spread).toBeLessThan(60);
  });

  it('the pool\'s edge is uneven and never past the true radius', () => {
    for (const id of [0, 1, 2, 17]) {
      let least = 1, most = 0;
      for (let i = 0; i < 360; i++) {
        const e = poolEdge(id, (i / 360) * Math.PI * 2);
        least = Math.min(least, e);
        most = Math.max(most, e);
      }
      expect(most).toBeLessThanOrEqual(1);
      expect(least).toBeGreaterThanOrEqual(0.8);
      expect(most - least).toBeGreaterThan(0.08);
    }
  });

  it('a zone shows for all its time: it dries, then fades over its last second', () => {
    const total = SPECIAL_DEFS.tarBarrel.zoneTicks;
    expect(zoneFade(total)).toBe(1);
    expect(zoneFade(TAR_POOL.fade)).toBe(1);
    expect(zoneFade(TAR_POOL.fade / 2)).toBeCloseTo(0.5, 9);
    expect(zoneFade(0)).toBe(0);
    expect(poolWet(total)).toBe(1);
    expect(poolWet(TAR_POOL.dry)).toBe(1);
    expect(poolWet(TAR_POOL.fade)).toBe(0);
    expect(poolWet((TAR_POOL.dry + TAR_POOL.fade) / 2)).toBeCloseTo(0.5, 9);
    expect(zoneAge({ id: 0, type: 'tarBarrel', x: 0, y: 0, radius: 100, ticksLeft: total - 30 }, 500, 500.5)).toBeCloseTo(30.5, 9);
    expect(zoneAge({ id: 0, type: 'fireArrows', x: 0, y: 0, radius: 90, ticksLeft: SPECIAL_DEFS.fireArrows.zoneTicks }, 9, 9)).toBe(0);
  });

  it('the light setting draws less of everything', () => {
    expect(DETAIL.light.puffs).toBeLessThan(DETAIL.full.puffs);
    expect(DETAIL.light.arrows).toBeLessThan(DETAIL.full.arrows);
    expect(DETAIL.light.debris).toBeLessThan(DETAIL.full.debris);
    expect(DETAIL.light.emberEvery).toBeGreaterThan(DETAIL.full.emberEvery);
    expect(DETAIL.light.sheen).toBe(false);
    expect(DETAIL.full.debris).toBeLessThanOrEqual(KEG.pieces);
  });

  it('the soft spot is solid in the middle and clear at its edge', () => {
    const size = 16, data = softSpot(0.5, size).image.data as Uint8Array;
    const alpha = (x: number, y: number) => data[(y * size + x) * 4 + 3];
    expect(alpha(8, 8)).toBe(255);
    expect(alpha(0, 0)).toBe(0);
    expect(alpha(0, 8)).toBeLessThan(40);
    expect(alpha(5, 8)).toBe(255);
  });
});
