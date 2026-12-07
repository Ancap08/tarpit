import { describe, expect, it } from 'vitest';
import { SPECIAL_DEFS } from '../../sim';
import { NO_TINT, enemyTint } from './tint';
import { underPool } from './tufts';
import { ZONE_LINGER_TICKS } from '../../sim/specials';
import {
  DETAIL, KEG, TAR_POOL, barrelPlace, debrisPlace, kegLight, kegRing, poolEdge, poolSpread, poolWet, softSpot, tarOnFeet, zoneAge, zoneFade,
  type Piece,
} from './specials';

const piece = (): Piece => ({ x: 0, y: 0, z: 0, spin: 0, scale: 0 });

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

  it('tar clings to feet for the sim\'s linger after the pool, and grass in the pool lies flat', () => {
    expect(tarOnFeet(ZONE_LINGER_TICKS)).toBe(1);
    expect(tarOnFeet(TAR_POOL.bootsOff)).toBe(1);
    expect(tarOnFeet(TAR_POOL.bootsOff / 2)).toBeCloseTo(0.5, 9);
    expect(tarOnFeet(0)).toBe(0);
    expect(TAR_POOL.bootsOff).toBeLessThan(ZONE_LINGER_TICKS);
    const radius = SPECIAL_DEFS.tarBarrel.radius, pool = { x: 300, y: 200, radius, edge: (a: number) => poolEdge(7, a) };
    expect(underPool(300, 200, [pool])).toBe(true);
    expect(underPool(300 + radius * 0.7, 200, [pool])).toBe(true);
    expect(underPool(300 + radius + 6, 200, [pool])).toBe(false);
    expect(underPool(300, 200, [])).toBe(false);
  });

  it('the Keg lights those near it for a few ticks, as a tint that is not taken for a hit', () => {
    const radius = SPECIAL_DEFS.keg.radius;
    expect(kegLight(0, 0, radius)).toBe(1);
    expect(kegLight(0, radius, radius)).toBeGreaterThan(0.5);
    expect(kegLight(0, radius * KEG.lightReach, radius)).toBe(0);
    expect(kegLight(KEG.light, 0, radius)).toBe(0);
    expect(kegLight(-1, 0, radius)).toBe(0);
    for (let since = 1; since < KEG.light; since++) expect(kegLight(since, 40, radius)).toBeLessThan(kegLight(since - 1, 40, radius));
    // Warm, and under the blue by which a hit's flash is known (view.ts tints()).
    const lit = enemyTint(-1, false, false, 0, 1, { ...NO_TINT }, 1);
    expect(lit.er).toBeGreaterThan(lit.eg);
    expect(lit.eg).toBeGreaterThan(lit.eb);
    expect(lit.eb).toBeLessThan(0.04);
    expect(enemyTint(-1, false, false, 0, 1, { ...NO_TINT })).toEqual(NO_TINT);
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

  it('the barrel is in the air until it lands, and the pool spreads from there to the whole radius', () => {
    const p = { x: 0, y: 0, z: 0 };
    // Thrown from the town's side: it starts there and ends at the zone's middle.
    expect(barrelPlace(0, 400, -120, p)).toBe(true);
    expect(p.x).toBeCloseTo(400, 9);
    expect(p.z).toBeCloseTo(-120, 9);
    expect(barrelPlace(TAR_POOL.flight - 1, 400, -120, p)).toBe(true);
    expect(Math.hypot(p.x, p.z)).toBeLessThan(30);
    expect(barrelPlace(TAR_POOL.flight, 400, -120, p)).toBe(false);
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
    expect(DETAIL.light.archers).toBeLessThan(DETAIL.full.archers);
    // The Fire Arrows' showpiece is the full setting's; the light one keeps the archers and the volley.
    expect([DETAIL.full.show, DETAIL.light.show]).toEqual([true, false]);
    expect([DETAIL.full.arrows, DETAIL.light.arrows]).toEqual([60, 24]);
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
