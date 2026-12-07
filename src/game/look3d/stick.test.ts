import { describe, expect, it } from 'vitest';
import { STICK_EACH, STICK_FADE_TICKS, STICK_MOST, STICK_TICKS, stickSlot, stuckOpacity } from './stick';

describe('arrows that stick (milestone 63)', () => {
  it('a stuck arrow stays whole, then fades to nothing', () => {
    expect(stuckOpacity(0)).toBe(1);
    expect(stuckOpacity(STICK_TICKS)).toBe(1);
    expect(stuckOpacity(STICK_TICKS + STICK_FADE_TICKS / 2)).toBeCloseTo(0.5);
    expect(stuckOpacity(STICK_TICKS + STICK_FADE_TICKS)).toBe(0);
    expect(stuckOpacity(STICK_TICKS + 999)).toBe(0);
  });

  it('a new arrow takes a free place, or a new one while there is room', () => {
    const a = {}, b = {};
    expect(stickSlot([], a)).toBe(0);
    expect(stickSlot([{ host: a, since: 1 }], b)).toBe(1);
    expect(stickSlot([{ host: a, since: 1 }, { host: null, since: 0 }], b)).toBe(1);
  });

  it('an enemy carries at most STICK_EACH: its oldest gives way', () => {
    const a = {}, b = {};
    const arrows = [{ host: b, since: 0 }, ...Array.from({ length: STICK_EACH }, (_, i) => ({ host: a, since: 10 - i }))];
    expect(stickSlot(arrows, a)).toBe(STICK_EACH);
  });

  it('a full board gives up its oldest arrow', () => {
    const arrows = Array.from({ length: STICK_MOST }, (_, i) => ({ host: { i }, since: i === 7 ? 1 : 100 + i }));
    expect(stickSlot(arrows, {})).toBe(7);
  });
});
