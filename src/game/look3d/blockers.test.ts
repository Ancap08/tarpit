import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TICKS_PER_SECOND } from '../../sim';
import { GUARD_COUNT } from '../../sim/blockers';
import { GUARD_ACROSS_OFFSET, GUARD_ALONG_OFFSET, guardFoot } from '../draw/guards';
import { barrierLean, guardSpot } from './blockers';
import { clipSeconds } from './glb';
import { modelsFor } from './needs';
import { SPIKE_LEVEL } from './scenario';
import { BARRIER_KIND, FIGURE_SIZE, GUARD_KIND } from './tables';

describe('the Guards and the Barricade in the 3D look (milestone 63)', () => {
  it('a guard stands where the other looks stand him', () => {
    expect([GUARD_KIND.across, GUARD_KIND.along]).toEqual([GUARD_ACROSS_OFFSET, GUARD_ALONG_OFFSET]);
    for (let id = 0; id < GUARD_COUNT * 2; id++) {
      for (const angle of [0, Math.PI / 2, -2.1]) {
        const p = { x: 200, y: 120, angle }, flat = guardFoot(p, id), spot = guardSpot(p, id, { x: 0, y: 0 });
        expect(spot.x).toBeCloseTo(flat.x);
        expect(spot.y).toBeCloseTo(flat.y);
      }
    }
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
