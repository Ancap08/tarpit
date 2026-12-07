import { describe, expect, it } from 'vitest';
import { HitGate, thinBars } from './barThin';

describe('health bars over a crowd in the 3D look (milestone 63)', () => {
  it('bars apart are all kept', () => {
    const bars = [0, 1, 2].map((id) => ({ id, x: id * 40, y: 100, fraction: 0.5 }));
    expect(thinBars(bars, 24, 4)).toHaveLength(3);
  });

  it('of bars that would lie over one another the most hurt is kept, and none kept overlaps another', () => {
    // Ten in a staircase, as a crowd on the road shows them.
    const bars = Array.from({ length: 10 }, (_, id) => ({ id, x: 200 + id * 9, y: 80 - id * 2, fraction: 1 - id * 0.08 }));
    const kept = thinBars(bars, 24, 4);
    expect(kept.length).toBeLessThan(bars.length);
    expect(kept[0].id).toBe(9);
    for (const a of kept) for (const b of kept) if (a !== b) expect(Math.abs(a.x - b.x) >= 26 || Math.abs(a.y - b.y) >= 6).toBe(true);
  });

  it('the choice does not depend on the order given', () => {
    const bars = Array.from({ length: 8 }, (_, id) => ({ id, x: 100 + (id % 4) * 10, y: 50 + Math.floor(id / 4) * 3, fraction: 0.5 }));
    expect(thinBars([...bars].reverse(), 24, 4).map((bar) => bar.id).sort()).toEqual(thinBars(bars, 24, 4).map((bar) => bar.id).sort());
  });
});

describe('damage numbers over a crowd in the 3D look (milestone 63)', () => {
  it('of numbers raised close together at once one is shown; apart, or later, each is', () => {
    const gate = new HitGate();
    expect(gate.pass(100, 100, 0)).toBe(true);
    expect(gate.pass(110, 104, 0)).toBe(false);
    expect(gate.pass(125, 100, 16)).toBe(false);
    expect(gate.pass(160, 100, 16)).toBe(true);
    expect(gate.pass(100, 140, 16)).toBe(true);
    expect(gate.pass(104, 100, 259)).toBe(false);
    expect(gate.pass(104, 100, 260)).toBe(true);
    // A clock that starts again (a new game) does not hold numbers back.
    expect(gate.pass(104, 100, 5)).toBe(true);
  });
});
