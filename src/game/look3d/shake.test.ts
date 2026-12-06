import { describe, expect, it } from 'vitest';
import { KEG_SHAKE, kegShake } from './shake';

describe('the Keg\'s camera shake (milestone 63)', () => {
  const at = (since: number) => kegShake(since, { x: 0, y: 0 });

  it('is nothing before the Keg and after the shake', () => {
    expect(at(-1)).toEqual({ x: 0, y: 0 });
    expect(at(KEG_SHAKE.ticks)).toEqual({ x: 0, y: 0 });
    expect(at(KEG_SHAKE.ticks + 100)).toEqual({ x: 0, y: 0 });
  });

  it('is small, moves, and eases out', () => {
    let most = 0, moved = 0;
    for (let since = 0; since < KEG_SHAKE.ticks; since += 0.25) {
      const { x, y } = at(since), far = Math.hypot(x, y);
      // Never further than its size, less the ease.
      expect(far).toBeLessThanOrEqual(KEG_SHAKE.px * (1 - since / KEG_SHAKE.ticks) * 1.2 + 1e-9);
      most = Math.max(most, far);
      if (far > 0.5) moved++;
    }
    expect(most).toBeGreaterThan(1.5);
    expect(most).toBeLessThanOrEqual(KEG_SHAKE.px * 1.2);
    expect(moved).toBeGreaterThan(10);
  });

  it('is the same every time', () => {
    expect(at(3.5)).toEqual(at(3.5));
  });
});
