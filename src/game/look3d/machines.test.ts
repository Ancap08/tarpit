import { describe, expect, it } from 'vitest';
import { TICKS_PER_SECOND, TOWER_DEFS, TOWER_PATHS, type TowerType } from '../../sim';
import { popScale } from './fx';
import { kickAt, swingAt } from './machines';
import { LOOK_AHEAD_TICKS, MACHINE_KINDS, SHOT_KINDS, TOWER_KINDS } from './tables';

const TYPES = Object.keys(TOWER_DEFS) as TowerType[];

describe('the tables of milestone 61b', () => {
  it('draw every tower: a figure or a machine, never both', () => {
    for (const type of TYPES) expect(Number(!!TOWER_KINDS[type]) + Number(!!MACHINE_KINDS[type]), type).toBe(1);
  });

  it.each(Object.entries(MACHINE_KINDS))('%s readies, fires and settles inside its fastest firing interval', (type, kind) => {
    const fastest = Math.max(TOWER_DEFS[type as TowerType].base.fireRate, TOWER_PATHS[type as TowerType].A.fireRate, TOWER_PATHS[type as TowerType].B.fireRate);
    const interval = Math.round(TICKS_PER_SECOND / fastest);
    // The swing before the shot and the return after it fit between two shots, so no motion is cut.
    expect(kind.windTicks + kind.settleTicks).toBeLessThanOrEqual(interval);
    expect(kind.lateFlightTicks).toBeLessThan(kind.flightTicks);
    expect(SHOT_KINDS[kind.shot]).toBeDefined();
  });

  it('sees far enough ahead for the slowest shot to land on the sim\'s tick', () => {
    for (const kind of Object.values(MACHINE_KINDS)) expect(LOOK_AHEAD_TICKS).toBeGreaterThanOrEqual(kind.windTicks + kind.flightTicks);
    for (const kind of Object.values(TOWER_KINDS)) expect(LOOK_AHEAD_TICKS).toBeGreaterThanOrEqual(kind.drawTicks + kind.flightTicks);
  });
});

describe('how a machine moves when it fires', () => {
  it('a kick is still before the shot, out two ticks after it, and back by the end', () => {
    expect(kickAt(-1, 20)).toBe(0);
    expect(kickAt(0, 20)).toBe(0);
    expect(kickAt(2, 20)).toBe(1);
    expect(kickAt(11, 20)).toBeGreaterThan(0);
    expect(kickAt(11, 20)).toBeLessThan(kickAt(5, 20));
    expect(kickAt(20, 20)).toBe(0);
  });

  it('a swing builds to the shot, holds a moment and returns', () => {
    expect(swingAt(9, 8, 16)).toBe(0);
    expect(swingAt(8, 8, 16)).toBe(0);
    expect(swingAt(4, 8, 16)).toBeGreaterThan(0);
    expect(swingAt(4, 8, 16)).toBeLessThan(swingAt(1, 8, 16));
    expect(swingAt(0, 8, 16)).toBe(1);
    expect(swingAt(-2, 8, 16)).toBe(1);
    expect(swingAt(-10, 8, 16)).toBeLessThan(1);
    expect(swingAt(-16, 8, 16)).toBe(0);
  });
});

describe('a tower built, upgraded or sold', () => {
  it('pops up when built and ends at its own size', () => {
    expect(popScale('build', 0)).toBeCloseTo(0.5);
    expect(popScale('build', 10.2)).toBeCloseTo(1.15);
    expect(popScale('build', 17)).toBeCloseTo(1);
    expect(popScale('build', 400)).toBeCloseTo(1);
  });

  it('swells when upgraded and returns', () => {
    expect(popScale('upgrade', 0)).toBeCloseTo(1);
    expect(popScale('upgrade', 9.5)).toBeCloseTo(1.2);
    expect(popScale('upgrade', 19)).toBeCloseTo(1);
  });

  it('swells, then shrinks to nothing when sold', () => {
    expect(popScale('sell', 0)).toBeCloseTo(1);
    expect(popScale('sell', 14 / 3)).toBeCloseTo(1.15);
    expect(popScale('sell', 14)).toBeCloseTo(0);
  });
});
