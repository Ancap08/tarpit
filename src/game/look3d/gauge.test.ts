import { describe, expect, it } from 'vitest';
import { SpeedGauge, WARM_UP, WINDOW, WINDOW_MS } from './gauge';

/** Feed `frames` frames `gap(i)` ms apart; returns whether the gauge ever said "too slow". */
function run(gauge: SpeedGauge, frames: number, gap: (i: number) => number, from = 0): { slow: boolean; now: number } {
  let now = from, slow = false;
  for (let i = 0; i < frames; i++) {
    now += gap(i);
    slow = gauge.frame(now) || slow;
  }
  return { slow, now };
}

describe('the frame-time gauge', () => {
  it('reports the median and 95th percentile of the gaps', () => {
    const gauge = new SpeedGauge();
    // After warm-up: 9 frames in 10 at 16.7 ms, 1 in 10 at 30 ms.
    run(gauge, WARM_UP + 1 + WINDOW, (i) => (i % 10 === 9 ? 30 : 16.7));
    expect(gauge.median).toBeCloseTo(16.7, 1);
    expect(gauge.p95).toBeCloseTo(30, 1);
  });

  it('keeps the full setting on a device that holds 60 frames a second', () => {
    expect(run(new SpeedGauge(), 2000, () => 16.7).slow).toBe(false);
  });

  it('keeps the full setting at 120 frames a second', () => {
    expect(run(new SpeedGauge(), 2000, () => 8.3).slow).toBe(false);
  });

  it('steps down when the median says the device cannot hold 60', () => {
    expect(run(new SpeedGauge(), WARM_UP + 1 + 2 * WINDOW, () => 22).slow).toBe(true);
  });

  it('steps down when one frame in ten is long, though the median is fine', () => {
    expect(run(new SpeedGauge(), WARM_UP + 1 + 2 * WINDOW, (i) => (i % 10 === 9 ? 50 : 16.7)).slow).toBe(true);
  });

  it('needs two slow windows in a row: one bad stretch is forgiven', () => {
    const gauge = new SpeedGauge();
    // Warm-up, then one window of slow frames (25 ms: a window is two seconds, 80 frames).
    const first = run(gauge, WARM_UP + 1 + WINDOW_MS / 25, () => 25);
    expect(first.slow).toBe(false);
    expect(gauge.median).toBeCloseTo(25, 1);
    expect(run(gauge, 3 * WINDOW, () => 16.7, first.now).slow).toBe(false);
  });

  it('does not keep a very slow device waiting: six frames a second is judged within seven seconds', () => {
    const gauge = new SpeedGauge();
    let now = 0, at = -1;
    for (let i = 0; i < 100 && at < 0; i++) {
      now += 160;
      if (gauge.frame(now)) at = now;
    }
    expect(at).toBeGreaterThan(0);
    expect(at).toBeLessThan(7000);
  });

  it('ignores the gap when the page comes back from the background', () => {
    const gauge = new SpeedGauge();
    expect(run(gauge, 1000, (i) => (i % 50 === 49 ? 5000 : 16.7)).slow).toBe(false);
    expect(gauge.p95).toBeLessThan(17);
  });

  it('measures afresh after a reset', () => {
    const gauge = new SpeedGauge();
    const before = run(gauge, WARM_UP + 1 + 2 * WINDOW, () => 25);
    expect(before.slow).toBe(true);
    gauge.reset();
    expect(gauge.samples).toBe(0);
    expect(run(gauge, 2000, () => 16.7, before.now + 16.7).slow).toBe(false);
  });
});
