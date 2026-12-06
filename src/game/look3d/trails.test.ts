import { describe, expect, it } from 'vitest';
import { MAPS, pathLength, projectOntoTrail, resolveMap, roadIds, roadPath, trailPointAt } from '../../sim';
import { between, Trails, type TrailSpot } from './trails';

const spot = (): TrailSpot => ({ x: 0, y: 0, angle: 0 });

describe('road sampling without allocation', () => {
  it.each(Object.values(MAPS))('agrees with the sim along $id', (map) => {
    const trails = new Trails(map);
    const out = spot();
    for (let d = 0; d <= pathLength(map); d += 7.3) {
      const want = trailPointAt(map, d);
      trails.at(undefined, d, out);
      expect(out.x).toBeCloseTo(want.x, 9);
      expect(out.y).toBeCloseTo(want.y, 9);
      expect(out.angle).toBe(want.angle);
    }
  });

  it('follows each road of a board with more than one (enemy.road)', () => {
    const keep = resolveMap('keep');
    const trails = new Trails(keep);
    const out = spot();
    const ids = roadIds(keep);
    expect(ids.length).toBeGreaterThan(1);
    for (const id of ids) {
      const road = roadPath(keep, id);
      for (let d = 0; d <= pathLength(road); d += 11) {
        const want = trailPointAt(road, d);
        trails.at(id, d, out);
        expect(out.x).toBeCloseTo(want.x, 9);
        expect(out.y).toBeCloseTo(want.y, 9);
      }
    }
  });

  it('finds the nearest road point as the sim does', () => {
    const map = MAPS.meadow;
    const trails = new Trails(map);
    const out = spot();
    for (let x = 10; x < 960; x += 83) {
      for (let y = 10; y < 480; y += 61) {
        const want = projectOntoTrail(map, { x, y });
        trails.nearest(undefined, x, y, out);
        expect(out.x).toBeCloseTo(want.x, 9);
        expect(out.y).toBeCloseTo(want.y, 9);
        expect(out.angle).toBe(want.angle);
      }
    }
  });

  it('returns the object it was given', () => {
    const out = spot();
    expect(new Trails(MAPS.meadow).at(undefined, 50, out)).toBe(out);
  });
});

describe('where an enemy is drawn between two ticks (verifier finding, milestone 61a)', () => {
  it('is between where it was a tick ago and where it is now', () => {
    expect(between(100, 102, 0)).toBe(100);
    expect(between(100, 102, 0.5)).toBe(101);
    expect(between(100, 102, 1)).toBe(102);
  });

  it('never runs past the sim: an enemy that stopped stands still, one that slowed does not overshoot', () => {
    // Walking 2 px a tick, then held by a barricade at 104.
    const ticks = [100, 102, 104, 104, 104];
    let furthest = 0;
    for (let i = 1; i < ticks.length; i++) {
      for (const alpha of [0, 0.25, 0.5, 0.75, 0.999]) {
        const drawn = between(ticks[i - 1], ticks[i], alpha);
        expect(drawn).toBeLessThanOrEqual(ticks[i]);
        expect(drawn).toBeGreaterThanOrEqual(furthest);
        furthest = drawn;
      }
    }
    expect(furthest).toBe(104);
  });

  it('is continuous from one tick to the next at 120 frames a second', () => {
    // The end of one tick's frames is the start of the next tick's.
    expect(between(100, 102, 1)).toBe(between(102, 103, 0));
  });

  it('follows an enemy thrown back (tarred and feathered) without a jump', () => {
    expect(between(104, 102.5, 0.5)).toBeCloseTo(103.25);
  });

  it('holds an alpha outside a tick to that tick', () => {
    expect(between(100, 102, 1.7)).toBe(102);
    expect(between(100, 102, -0.2)).toBe(100);
  });
});
