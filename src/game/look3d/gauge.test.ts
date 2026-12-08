import { describe, expect, it } from 'vitest';
import { displayInterval, SLOW_MEDIAN_MS, slowLimits, SpeedGauge, TARGET_MS, WARM_UP, WINDOW, WINDOW_MS } from './gauge';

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

  it('steps down when one frame in ten is long, though the median is fine: after three windows, not two', () => {
    expect(run(new SpeedGauge(), WARM_UP + 1 + 2 * WINDOW, (i) => (i % 10 === 9 ? 50 : 16.7)).slow).toBe(false);
    expect(run(new SpeedGauge(), WARM_UP + 1 + 3 * WINDOW, (i) => (i % 10 === 9 ? 50 : 16.7)).slow).toBe(true);
  });

  // Milestone 70, Kyle's iPhone on the Pass: about ten slow frames across the seam of two windows made both slow by their
  // 95th percentile, and two such bursts took the phone from full to light.
  it.each([[40, 10], [40, 12], [50, 8], [50, 12], [36, 25]])('a burst of %d ms frames, %d of them, across a window seam does not step down', (ms, n) => {
    // The seam of the first two windows after warm-up falls at about frame WARM_UP + WINDOW: start the burst on either side of it.
    for (let start = WARM_UP + WINDOW - n; start <= WARM_UP + WINDOW + 2; start++) {
      expect(run(new SpeedGauge(), 1200, (i) => (i >= start && i < start + n ? ms : 16.7)).slow, `from frame ${start}`).toBe(false);
    }
  });

  it('two bursts seconds apart do not step down', () => {
    const seam = WARM_UP + WINDOW - 5;
    for (const apart of [60, 120, 180, 300]) {
      const burst = (i: number) => (i >= seam && i < seam + 10) || (i >= seam + apart && i < seam + apart + 10);
      expect(run(new SpeedGauge(), 1500, (i) => (burst(i) ? 45 : 16.7)).slow, `${apart} frames apart`).toBe(false);
    }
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

describe('a display slower than 60 Hz (verifier finding, milestone 61a)', () => {
  it('reads the display\'s interval from frames with nothing drawn, ignoring hitches', () => {
    expect(displayInterval([33.3, 33.4, 33.2, 120, 33.3, 33.3, 66.7, 33.3, 33.4, 33.3])).toBeCloseTo(33.3, 0);
    expect(displayInterval([16.6, 16.7, 16.7, 16.8, 16.7, 50, 16.7, 16.7, 16.6])).toBeCloseTo(16.7, 0);
    // Too few frames to say: the target's own.
    expect(displayInterval([33, 33])).toBeCloseTo(TARGET_MS);
  });

  it('an iPhone in Low Power Mode holding its 30 frames a second keeps the full setting', () => {
    expect(run(new SpeedGauge(33.3), 1500, () => 33.3).slow).toBe(false);
  });

  it('the same frames on a 60 Hz display are too slow', () => {
    expect(run(new SpeedGauge(16.7), 1500, () => 33.3).slow).toBe(true);
  });

  it('a 30 Hz display that drops every other frame is too slow', () => {
    expect(run(new SpeedGauge(33.3), 1500, () => 66.7).slow).toBe(true);
  });

  it('a faster display keeps the 60 Hz limits', () => {
    expect(slowLimits(8.3)).toEqual(slowLimits(TARGET_MS));
    expect(slowLimits(33.3).median).toBeCloseTo(SLOW_MEDIAN_MS * 2, 0);
  });

  it('when frames come faster than the display was thought to show, the limits follow', () => {
    const gauge = new SpeedGauge(33.3);
    const { now } = run(gauge, 600, () => 16.7);
    expect(gauge.display).toBeCloseTo(16.7, 0);
    // Now 33 ms frames are slow again.
    expect(run(gauge, 600, () => 33.3, now).slow).toBe(true);
  });
});
