import { describe, expect, it } from 'vitest';
import { MAPS, pathLength, projectOntoTrail, resolveMap, roadIds, roadPath, trailPointAt } from '../../sim';
import { Trails, type TrailSpot } from './trails';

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
