import { describe, expect, it } from 'vitest';
import { DUST, PRESS, dustFrame, pressDepth, pressLiftsAt, pressShown } from './feel';

describe('press timing', () => {
  it('is fully down in the same instant as the press, with no ramp to wait for', () => {
    expect(pressDepth(999, 1000, null)).toBe(0);
    expect(pressDepth(1000, 1000, null)).toBe(1);
    expect(pressShown(pressDepth(1000, 1000, null))).toBe(true);
  });

  it('stays down for as long as the finger does', () => {
    expect(pressDepth(1000 + 5000, 1000, null)).toBe(1);
    expect(pressLiftsAt(1000, null)).toBe(Infinity);
  });

  it('shows a quick tap for the whole hold, then lifts', () => {
    // Down at 1000 and up 20 ms later: still down until the hold is over.
    expect(pressLiftsAt(1000, 1020)).toBe(1000 + PRESS.holdMs);
    expect(pressDepth(1000 + PRESS.holdMs - 1, 1000, 1020)).toBe(1);
    expect(pressDepth(1000 + PRESS.holdMs + 1, 1000, 1020)).toBeLessThan(1);
  });

  it('lifts from the release when the press outlasts the hold', () => {
    expect(pressLiftsAt(1000, 1500)).toBe(1500);
    expect(pressDepth(1499, 1000, 1500)).toBe(1);
  });

  it('eases out: falls all the way, fastest at first, and is at rest after the release time', () => {
    const at = (ms: number) => pressDepth(2000 + ms, 1000, 2000);
    let last = at(0);
    expect(last).toBe(1);
    for (let ms = 10; ms <= PRESS.releaseMs; ms += 10) {
      const depth = at(ms);
      expect(depth).toBeLessThan(last);
      expect(depth).toBeGreaterThanOrEqual(0);
      last = depth;
    }
    expect(at(PRESS.releaseMs)).toBe(0);
    expect(at(PRESS.releaseMs + 500)).toBe(0);
    expect(1 - at(PRESS.releaseMs / 4)).toBeGreaterThan(at(PRESS.releaseMs / 4) - at(PRESS.releaseMs / 2));
    // The pressed colours go before the edge has finished moving back.
    expect(pressShown(at(20))).toBe(true);
    expect(pressShown(at(PRESS.releaseMs / 2))).toBe(false);
  });

  it('without motion the lift is a step, and the hold still shows a quick tap', () => {
    expect(pressDepth(1000 + PRESS.holdMs - 1, 1000, 1010, false)).toBe(1);
    expect(pressDepth(1000 + PRESS.holdMs, 1000, 1010, false)).toBe(0);
  });

  it('keeps its stated numbers: a short hold, a short release, a small inset', () => {
    expect(PRESS.holdMs).toBeGreaterThanOrEqual(80);
    expect(PRESS.holdMs).toBeLessThanOrEqual(150);
    expect(PRESS.releaseMs).toBeLessThanOrEqual(200);
    expect(PRESS.insetPx).toBeLessThanOrEqual(3);
  });
});

describe('placement dust', () => {
  it('starts with the thud and is over on time', () => {
    expect(dustFrame(-1)).toBeNull();
    expect(dustFrame(0)).not.toBeNull();
    expect(dustFrame(DUST.ms - 1)).not.toBeNull();
    expect(dustFrame(DUST.ms)).toBeNull();
    expect(DUST.ms).toBeLessThanOrEqual(500);
  });

  it('the ring grows and fades, and ends before the puffs do', () => {
    const start = dustFrame(0)!.ring!;
    const mid = dustFrame(DUST.ringMs / 2)!.ring!;
    expect(start.rx).toBe(DUST.ring[0]);
    expect(start.alpha).toBe(DUST.ringAlpha);
    expect(mid.rx).toBeGreaterThan(start.rx);
    expect(mid.rx).toBeLessThanOrEqual(DUST.ring[1]);
    expect(mid.ry).toBeCloseTo(mid.rx * DUST.flat);
    expect(mid.alpha).toBeLessThan(start.alpha);
    expect(dustFrame(DUST.ringMs)!.ring).toBeNull();
    expect(dustFrame(DUST.ringMs)!.puffs).toHaveLength(DUST.puffs);
  });

  it('the puffs move outward, grow, thin, and stay near the tower', () => {
    const reach = (ms: number) => dustFrame(ms)!.puffs.map(p => Math.hypot(p.x, (p.y) / DUST.flat));
    const early = dustFrame(40)!.puffs;
    const late = dustFrame(DUST.ms - 20)!.puffs;
    reach(40).forEach((r, i) => expect(reach(300)[i]).toBeGreaterThan(r));
    early.forEach((puff, i) => {
      expect(late[i].radius).toBeGreaterThan(puff.radius);
      expect(late[i].alpha).toBeLessThan(puff.alpha);
      expect(puff.alpha).toBeLessThanOrEqual(DUST.alpha);
    });
    for (const puff of late) {
      // Never more than a cell (32 px) and a bit from the foot of the tower.
      expect(Math.abs(puff.x) + puff.radius).toBeLessThan(40);
      expect(Math.abs(puff.y) + puff.radius).toBeLessThan(40);
      expect(puff.alpha).toBeLessThan(0.01);
    }
  });

  it('is the same every time', () => {
    expect(dustFrame(123)).toEqual(dustFrame(123));
  });

  it('under reduced motion nothing travels: one ring fades in place', () => {
    const a = dustFrame(0, true)!;
    const b = dustFrame(DUST.stillMs / 2, true)!;
    expect(a.puffs).toEqual([]);
    expect(b.puffs).toEqual([]);
    expect(b.ring!.rx).toBe(a.ring!.rx);
    expect(b.ring!.alpha).toBeLessThan(a.ring!.alpha);
    expect(dustFrame(DUST.stillMs, true)).toBeNull();
  });
});
