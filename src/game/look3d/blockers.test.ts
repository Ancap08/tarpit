import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MAP_IDS, MAPS, TICKS_PER_SECOND } from '../../sim';
import { guardsPlacement } from '../../sim/blockers';
import { roadIds, roadPath } from '../../sim/roads';
import { GUARD_ACROSS_OFFSET } from '../draw/guards';
import { PATH_WIDTH } from '../draw/map';
import { barrierLean } from './blockers';
import { GUARD_FILE, GUARD_FOOT, guardSpot } from './guardFile';
import { clipSeconds } from './glb';
import { modelsFor } from './needs';
import { SPIKE_LEVEL } from './scenario';
import { BARRIER_KIND, FIGURE_SIZE, GUARD_KIND } from './tables';

describe('the Guards and the Barricade in the 3D look (milestone 63)', () => {
  // The road as drawn is PATH_WIDTH wide about its centre line.
  const toRoad = (path: readonly { x: number; y: number }[], x: number, y: number) => Math.min(...path.slice(1).map((b, i) => {
    const a = path[i], length = Math.hypot(b.x - a.x, b.y - a.y);
    const t = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / (length * length)));
    return Math.hypot(x - (a.x + (b.x - a.x) * t), y - (a.y + (b.y - a.y) * t));
  }));

  it.each(MAP_IDS)('on %s every guard\'s whole footprint is on the road, wherever the squad is placed, bends included', (id) => {
    const map = MAPS[id], foot = GUARD_KIND.scale * GUARD_FOOT;
    let squads = 0, worst = 0;
    for (const road of roadIds(map)) {
      const path = roadPath(map, road).path;
      // Aim at every 6 px of the road: the sim snaps the squad to it.
      for (let s = 1; s < path.length; s++) {
        const a = path[s - 1], b = path[s], steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 6);
        for (let k = 0; k <= steps; k++) {
          const placed = guardsPlacement(map, { x: a.x + ((b.x - a.x) * k) / steps, y: a.y + ((b.y - a.y) * k) / steps });
          if (!placed.ok) continue;
          squads++;
          placed.points.forEach((point, slot) => {
            const spot = guardSpot(point, slot, { x: 0, y: 0 });
            worst = Math.max(worst, toRoad(path, spot.x, spot.y) + foot);
          });
        }
      }
    }
    expect(squads).toBeGreaterThan(50);
    expect(worst).toBeLessThanOrEqual(PATH_WIDTH / 2);
  });

  it('the four stand as a staggered file: alternately left and right of the middle, one behind another', () => {
    const p = { x: 200, y: 120, angle: 0 };
    const spots = [0, 1, 2, 3].map((id) => guardSpot(p, id, { x: 0, y: 0 }));
    expect(spots.map((spot) => Math.sign(spot.y - p.y))).toEqual([-1, 1, -1, 1]);
    for (let i = 1; i < 4; i++) expect(spots[i].x).toBeLessThan(spots[i - 1].x);
    expect([GUARD_KIND.across, GUARD_KIND.along]).toEqual([GUARD_FILE.across, GUARD_FILE.along]);
    // The flat looks' two files (10 px a side) would put a figure of this size off the road.
    expect(GUARD_ACROSS_OFFSET + GUARD_KIND.scale * GUARD_FOOT).toBeGreaterThan(PATH_WIDTH / 2);
    expect(guardSpot(p, 5, { x: 0, y: 0 })).toEqual(spots[1]);
  });

  it('a guard is a figure at the figures\' size; the barrier keeps the road\'s', () => {
    expect(GUARD_KIND.scale).toBeCloseTo(32 * FIGURE_SIZE);
    expect(BARRIER_KIND.scale).toBe(32);
  });

  const clips = clipSeconds(readFileSync(new URL('../../../assets/art-3d/guard.glb', import.meta.url)));
  it.each([[GUARD_KIND.clips.strike, GUARD_KIND.strikeTicks], [GUARD_KIND.clips.fall, GUARD_KIND.fallTicks], [GUARD_KIND.clips.leave, GUARD_KIND.leaveTicks]] as const)(
    '%s is played at the speed it was made (within 10%%)', (name, ticks) => {
      const made = clips.get(name)! * TICKS_PER_SECOND;
      expect(ticks / made).toBeGreaterThan(0.9);
      expect(ticks / made).toBeLessThan(1.1);
    });

  it('the model has every clip a guard plays', () => {
    expect([...clips.keys()].sort()).toEqual(Object.values(GUARD_KIND.clips).sort());
  });

  it('a struck barrier shudders a little and comes to rest', () => {
    expect(barrierLean(-1)).toBe(0);
    expect(barrierLean(BARRIER_KIND.shakeTicks)).toBe(0);
    expect(Math.abs(barrierLean(0))).toBeCloseTo(BARRIER_KIND.shake);
    for (let since = 0; since < BARRIER_KIND.shakeTicks; since += 0.5) expect(Math.abs(barrierLean(since))).toBeLessThanOrEqual(BARRIER_KIND.shake);
  });

  it('their model is fetched only by a level that allows them', () => {
    expect(modelsFor(SPIKE_LEVEL)).not.toContain('guard');
    expect(modelsFor({ ...SPIKE_LEVEL, allowedSpecials: ['guards'] })).toContain('guard');
    expect(modelsFor({ ...SPIKE_LEVEL, allowedSpecials: ['barricade'] })).toContain('guard');
  });
});
