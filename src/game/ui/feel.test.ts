import { describe, expect, it } from 'vitest';
import {
  CHARGE, DENY, DUST, GOLD, MARKER, PANEL, PRESS, PULSE, chargeFlash, chargePop, clipLeft, denyAlpha, denyShown, dustFrame,
  goldCountMs, goldShown, markerAlpha, panelIn, panelOut, pressDepth, pressLiftsAt, pressShown, pulseRing, shakeX,
} from './feel';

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

describe('refusal', () => {
  it('shakes three swings that die out, then is still', () => {
    expect(shakeX(0, DENY.cellPx)).toBe(0);
    const samples = Array.from({ length: DENY.shakeMs }, (_, ms) => shakeX(ms, DENY.cellPx));
    expect(Math.max(...samples.map(Math.abs))).toBeLessThanOrEqual(DENY.cellPx);
    expect(Math.max(...samples.map(Math.abs))).toBeGreaterThan(DENY.cellPx * 0.7);
    // Three swings: the offset changes side twice on the way.
    const sides = samples.filter(x => Math.abs(x) > 1e-9).map(Math.sign);
    expect(sides.filter((side, i) => i > 0 && side !== sides[i - 1])).toHaveLength(DENY.swings - 1);
    // Each swing is smaller than the one before.
    const peak = (from: number, to: number) => Math.max(...samples.slice(from, to).map(Math.abs));
    expect(peak(80, 160)).toBeLessThan(peak(0, 80));
    expect(peak(160, 240)).toBeLessThan(peak(80, 160));
    expect(shakeX(DENY.shakeMs, DENY.cellPx)).toBe(0);
    expect(shakeX(-1, DENY.cellPx)).toBe(0);
  });

  it('the mark is whole through the shake, fades after it and is gone at 400 ms', () => {
    expect(denyAlpha(0)).toBe(1);
    expect(denyAlpha(DENY.shakeMs - 1)).toBe(1);
    expect(denyAlpha(320)).toBeCloseTo(0.5, 6);
    expect(denyAlpha(DENY.ms)).toBeNull();
    expect(denyAlpha(-1)).toBeNull();
    expect(denyShown(0)).toBe(true);
    expect(denyShown(DENY.shakeMs)).toBe(false);
    expect(denyShown(Infinity)).toBe(false);
  });
});

describe('gold count', () => {
  it('takes 200 ms plus 2 ms a coin, 600 ms at most', () => {
    expect(goldCountMs(100, 100)).toBe(GOLD.baseMs);
    expect(goldCountMs(100, 150)).toBe(300);
    expect(goldCountMs(150, 100)).toBe(300);
    expect(goldCountMs(0, 1000)).toBe(GOLD.maxMs);
  });

  it('counts in whole coins from the old figure to the new one and never past either', () => {
    expect(goldShown(100, 150, 0)).toBe(100);
    expect(goldShown(100, 150, 300)).toBe(150);
    expect(goldShown(100, 150, 1e6)).toBe(150);
    let last = 100;
    for (let ms = 0; ms <= 300; ms += 5) {
      const shown = goldShown(100, 150, ms);
      expect(Number.isInteger(shown)).toBe(true);
      expect(shown).toBeGreaterThanOrEqual(last);
      expect(shown).toBeLessThanOrEqual(150);
      last = shown;
    }
    // Ease-out: more than half way by half time.
    expect(goldShown(100, 150, 150)).toBeGreaterThan(125);
    // Falling counts down the same way.
    expect(goldShown(150, 100, 150)).toBeLessThan(125);
    expect(goldShown(150, 100, 300)).toBe(100);
  });
});

describe('Start Wave pulse', () => {
  it('waits, then sends a ring out every 1.4 s', () => {
    expect(pulseRing(0)).toBeNull();
    expect(pulseRing(PULSE.waitMs - 1)).toBeNull();
    expect(pulseRing(PULSE.waitMs)).toEqual({ grow: 0, alpha: PULSE.alpha, breath: 0 });
    const late = pulseRing(PULSE.waitMs + PULSE.ringMs - 1)!;
    expect(late.grow).toBeCloseTo(PULSE.growPx, 1);
    expect(late.alpha).toBeLessThan(0.01);
    expect(pulseRing(PULSE.waitMs + PULSE.ringMs)).toBeNull();
    expect(pulseRing(PULSE.waitMs + PULSE.everyMs - 1)).toBeNull();
    expect(pulseRing(PULSE.waitMs + PULSE.everyMs)).toEqual({ grow: 0, alpha: PULSE.alpha, breath: 0 });
  });

  it('breathes the button once with each ring, and rests between rings', () => {
    const at = (t: number) => pulseRing(PULSE.waitMs + t * PULSE.ringMs)!.breath;
    expect(at(0.5)).toBeCloseTo(1, 6);
    expect(at(0.25)).toBeCloseTo(at(0.75), 6);
    expect(at(0.25)).toBeGreaterThan(0.5);
    expect(at(0.999)).toBeLessThan(0.01);
    // The gap with nothing drawn is shorter than a ring.
    expect(PULSE.everyMs - PULSE.ringMs).toBeLessThan(PULSE.ringMs);
  });

  it('is wide and bright enough to see: a 4 px ring that travels 18 px', () => {
    expect(PULSE.linePx).toBeGreaterThanOrEqual(4);
    expect(PULSE.growPx).toBeGreaterThanOrEqual(16);
    expect(PULSE.alpha).toBeGreaterThanOrEqual(0.9);
    expect(PULSE.stillPx).toBeGreaterThanOrEqual(4);
  });
});

describe('the charge coming back', () => {
  it('flashes from 60% to nothing over 300 ms', () => {
    expect(chargeFlash(0)).toBe(CHARGE.flash);
    expect(chargeFlash(150)).toBeCloseTo(CHARGE.flash / 2, 6);
    expect(chargeFlash(CHARGE.flashMs)).toBe(0);
    expect(chargeFlash(Infinity)).toBe(0);
  });

  it('pops the bolt to 1.25 times and back in 220 ms', () => {
    expect(chargePop(0)).toBe(1);
    expect(chargePop(CHARGE.popMs / 2)).toBeCloseTo(CHARGE.pop, 6);
    expect(chargePop(CHARGE.popMs)).toBe(1);
    expect(chargePop(Infinity)).toBe(1);
  });

  it('the fill takes the part of the outline left of its edge', () => {
    const square = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }];
    expect(clipLeft(square, 4)).toEqual([{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 10 }, { x: 0, y: 10 }]);
    expect(clipLeft(square, -1)).toEqual([]);
    expect(clipLeft(square, 10)).toEqual(square);
    // A slanted edge is cut where it crosses.
    expect(clipLeft([{ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }], 5)).toEqual([{ x: 0, y: 0 }, { x: 5, y: 5 }, { x: 5, y: 10 }, { x: 0, y: 10 }]);
  });
});

describe('panels', () => {
  it('rise 14 px and fade in over 180 ms, and are at rest after', () => {
    expect(panelIn(0)).toEqual({ offset: PANEL.risePx, alpha: 0 });
    const half = panelIn(PANEL.inMs / 2);
    expect(half.alpha).toBeCloseTo(0.875, 6);
    expect(half.offset).toBeCloseTo(PANEL.risePx * 0.125, 6);
    expect(panelIn(PANEL.inMs)).toEqual({ offset: 0, alpha: 1 });
    expect(panelIn(1e6)).toEqual({ offset: 0, alpha: 1 });
  });

  it('drop 8 px and fade out over 120 ms, slowly at first', () => {
    expect(panelOut(0)).toEqual({ offset: 0, alpha: 1 });
    const half = panelOut(PANEL.outMs / 2)!;
    expect(half.alpha).toBeCloseTo(0.875, 6);
    expect(half.offset).toBeCloseTo(PANEL.dropPx * 0.125, 6);
    expect(panelOut(PANEL.outMs)).toBeNull();
  });

  it('reduced motion: a 100 ms fade and no travel', () => {
    expect(panelIn(0, false)).toEqual({ offset: 0, alpha: 0 });
    expect(panelIn(50, false)).toEqual({ offset: 0, alpha: 0.5 });
    expect(panelIn(PANEL.stillMs, false)).toEqual({ offset: 0, alpha: 1 });
    expect(panelOut(50, false)).toEqual({ offset: 0, alpha: 0.5 });
    expect(panelOut(PANEL.stillMs, false)).toBeNull();
  });
});

describe('build-site markers', () => {
  it('fade out and back over 120 ms and stop at the ends', () => {
    expect(markerAlpha(1, 0, MARKER.fadeMs / 2)).toBeCloseTo(0.5, 6);
    expect(markerAlpha(0.5, 0, MARKER.fadeMs)).toBe(0);
    expect(markerAlpha(0, 1, MARKER.fadeMs / 4)).toBeCloseTo(0.25, 6);
    expect(markerAlpha(0.9, 1, MARKER.fadeMs)).toBe(1);
  });
});
