import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MAP_IDS, MAPS, TICKS_PER_SECOND } from '../../sim';
import { guardsPlacement } from '../../sim/blockers';
import { roadIds, roadPath } from '../../sim/roads';
import { GUARD_ACROSS_OFFSET } from '../draw/guards';
import { PATH_WIDTH } from '../draw/map';
import { BARRIER_CHIPS, BARRIER_SHOW, GUARD_SHOW, barrierBeat, barrierCracks, barrierDrop, barrierLean, chipBurstDue, chipPlace, guardLeave, guardMarch, splinterPlace } from './blockers';
import { GUARD_FILE, GUARD_FOOT, guardSpot } from './guardFile';
import { clipSeconds, nodeBounds } from './glb';
import { modelsFor } from './needs';
import { SPIKE_LEVEL } from './scenario';
import { BARRIER_KIND, FIGURE_SIZE, GUARD_KIND } from './tables';

describe('the Guards and the Barricade in the 3D look (milestone 63)', () => {
  it('the Barricade drops in, lands with a beat, cracks a set more at each quarter of its health lost, and leaves splinters', () => {
    expect(barrierDrop(0)).toBe(BARRIER_SHOW.fall);
    for (let since = 1; since < BARRIER_SHOW.drop; since++) expect(barrierDrop(since)).toBeLessThan(barrierDrop(since - 1));
    expect(barrierDrop(BARRIER_SHOW.drop)).toBe(0);
    expect(barrierDrop(-1)).toBe(0);
    expect(barrierBeat(BARRIER_SHOW.drop - 1)).toBe(1);
    expect(barrierBeat(BARRIER_SHOW.drop + 2)).toBeLessThan(1);
    expect(barrierBeat(BARRIER_SHOW.drop + BARRIER_SHOW.beat)).toBe(1);
    expect([1, 0.76, 0.75, 0.51, 0.5, 0.26, 0.25, 0.01].map((share) => barrierCracks(share * 300, 300))).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
    const piece = { x: 0, y: 0, z: 0, spin: 0, scale: 0 };
    for (let i = 0; i < BARRIER_SHOW.pieces; i++) {
      expect(splinterPlace(3.3, i, 0, piece).y).toBe(0);
      expect(splinterPlace(3.3, i, BARRIER_SHOW.flight / 2, piece).y).toBeGreaterThan(0);
      // Lying on the road, within the road's width of where it broke.
      const lying = splinterPlace(3.3, i, BARRIER_SHOW.flight + 40, piece);
      expect(lying.y).toBeCloseTo(0, 9);
      expect(Math.hypot(lying.x, lying.z)).toBeLessThanOrEqual(BARRIER_SHOW.reach);
      expect(lying.scale).toBe(1);
      expect(splinterPlace(3.3, i, BARRIER_SHOW.splinters, piece).scale).toBe(0);
    }
  });

  it('a blow knocks a few chips off the barrier\'s top: up and out, down on the road, then gone', () => {
    // From the top of the barrier as built (the model's height, drawn at its scale and rise).
    const piece = { x: 0, y: 0, z: 0, spin: 0, scale: 0 }, top = barrierSize().height;
    for (let i = 0; i < BARRIER_CHIPS.chips; i++) {
      expect(chipPlace(1.7, i, 0, top, piece)).toMatchObject({ y: top, scale: 1 });
      expect(chipPlace(1.7, i, BARRIER_CHIPS.flight / 4, top, piece).y).toBeGreaterThan(top);
      const landing = chipPlace(1.7, i, BARRIER_CHIPS.flight - 0.001, top, piece);
      expect(landing.y).toBeCloseTo(0, 1);
      expect(Math.hypot(landing.x, landing.z)).toBeLessThanOrEqual(BARRIER_CHIPS.reach);
      expect(chipPlace(1.7, i, BARRIER_CHIPS.flight, top, piece).scale).toBe(0);
      expect(chipPlace(1.7, i, -1, top, piece).scale).toBe(0);
    }
  });

  it('a Barricade under steady blows throws a burst of chips at most every BARRIER_CHIPS.every ticks', () => {
    // The sim strikes every tick of contact: a second of it, a pause, then more.
    const blows = [...Array(TICKS_PER_SECOND).keys(), ...Array.from({ length: 20 }, (_, i) => 100 + i)];
    const bursts: number[] = [];
    let last = -Infinity;
    for (const tick of blows) if (chipBurstDue(tick, last)) bursts.push((last = tick));
    expect(BARRIER_CHIPS.every / TICKS_PER_SECOND).toBe(0.25);
    expect(bursts).toEqual([0, 15, 30, 45, 100, 115]);
    for (let i = 1; i < bursts.length; i++) expect(bursts[i] - bursts[i - 1]).toBeGreaterThanOrEqual(BARRIER_CHIPS.every);
    // The buffered bursts outlast a flight, so a burst is never cut short by the next.
    expect(BARRIER_CHIPS.bursts * BARRIER_CHIPS.every).toBeGreaterThanOrEqual(BARRIER_CHIPS.flight);
  });

  it('the Barricade stands half again a Goblin\'s height and parts from the road by a lighter wood', () => {
    // Height and span from the model as built (the Goblin's is 1 unit, drawn at 30 x FIGURE_SIZE px).
    const { height, span } = barrierSize();
    expect(height).toBeGreaterThan(1.5 * 30 * FIGURE_SIZE);
    // Its span crosses the road and reaches at most 8 px into a build cell on either side.
    expect(span).toBeGreaterThan(PATH_WIDTH);
    expect((span - 32) / 2).toBeLessThanOrEqual(8);
    expect(BARRIER_KIND.light).toBeGreaterThan(1);
  });

  it('the Guards march in over a third of a second and hold the salute as they stand down', () => {
    expect(guardMarch(0)).toBe(GUARD_SHOW.from);
    for (let since = 1; since <= GUARD_SHOW.march; since++) expect(guardMarch(since)).toBeLessThan(guardMarch(since - 1));
    expect(guardMarch(GUARD_SHOW.march)).toBe(0);
    expect(guardMarch(-5)).toBe(0);
    const clip = GUARD_KIND.leaveTicks, at = clip * GUARD_SHOW.saluteAt;
    expect(guardLeave(0, clip)).toBe(0);
    expect(guardLeave(at, clip)).toBeCloseTo(GUARD_SHOW.saluteAt, 9);
    expect(guardLeave(at + GUARD_SHOW.salute / 2, clip)).toBe(GUARD_SHOW.saluteAt);
    expect(guardLeave(at + GUARD_SHOW.salute, clip)).toBeCloseTo(GUARD_SHOW.saluteAt, 9);
    expect(guardLeave(clip + GUARD_SHOW.salute, clip)).toBe(1);
    // With no salute (reduce-motion) it is the clip, start to end.
    expect(guardLeave(clip / 4, clip, 0)).toBeCloseTo(0.25, 9);
    expect(guardLeave(clip, clip, 0)).toBe(1);
  });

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
            const spot = guardSpot(point, slot, { x: 0, y: 0 }, map);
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

/** The standing barrier's height and span on the board (px), read from guard.glb's Barricade node. */
function barrierSize(): { height: number; span: number } {
  const box = nodeBounds(readFileSync(new URL('../../../assets/art-3d/guard.glb', import.meta.url)), BARRIER_KIND.node);
  return { height: (box.max[1] - box.min[1]) * BARRIER_KIND.scale * BARRIER_KIND.rise, span: (box.max[0] - box.min[0]) * BARRIER_KIND.scale };
}
