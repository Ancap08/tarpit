// Milestone 61a: how fast this device draws the 3D look, measured, and the
// setting chosen from that number. Nothing here knows a device's name.
//
// The gauge keeps the last WINDOW gaps between frames (real milliseconds).
// The ?perf=1 readout shows their median and 95th percentile. The view
// starts on the full setting and steps down to the light one, once and for
// the rest of the visit, when two windows in a row are too slow by their
// median, or three in a row are too slow at all (milestone 70: a window too
// slow only by its 95th percentile can be a short burst across the seam of
// two windows, a Special's volley, and two such windows alone tripped Kyle's
// iPhone).

export type Quality = 'full' | 'light';

export interface QualitySpec {
  /** Sun shadow map, px a side. */
  shadowMap: number;
  /** Most device pixels per CSS pixel drawn. */
  pixelRatio: number;
  /** Trees, bushes and rocks cast shadows (they are drawn a second time for it). */
  sceneryShadows: boolean;
  /** Share of the board's trees that are drawn. */
  trees: number;
}

export const QUALITIES: Record<Quality, QualitySpec> = {
  full: { shadowMap: 2048, pixelRatio: 2, sceneryShadows: true, trees: 1 },
  light: { shadowMap: 1024, pixelRatio: 1.5, sceneryShadows: false, trees: 0.6 },
};

/** Gaps kept. A window is judged when it is full or WINDOW_MS long, whichever comes first, so a slow device is not kept waiting. */
export const WINDOW = 120;
export const WINDOW_MS = 2000;
/** Ignored after a start or a change of setting (shaders compile, textures upload): this many frames or this long, whichever comes first. */
export const WARM_UP = 45;
export const WARM_UP_MS = 1500;
/** A gap this long is the page coming back from the background, not a slow frame. */
const AWAY_MS = 1000;
/** Too slow for 60 frames a second: the scope's target is a 16.7 ms median and at most 33 ms at the 95th percentile. */
export const SLOW_MEDIAN_MS = 19;
/** Slow windows in a row that step down: by the median, or by either figure (a burst can make two windows slow by their 95th). */
export const SLOW_BY_MEDIAN = 2;
export const SLOW_AT_ALL = 3;
export const SLOW_P95_MS = 34;
/** The target's frame, and the slowest display the limits are stretched for (20 frames a second). */
export const TARGET_MS = 1000 / 60;
const SLOWEST_DISPLAY_MS = 50;

/**
 * The limits for a display that shows a frame every `displayMs`. A screen
 * slower than 60 Hz (an iPhone in Low Power Mode shows 30) cannot show the
 * target however fast the device draws, and the light setting would gain
 * nothing: the limits stretch with the display. A faster screen keeps the
 * 60 Hz limits: the target is 60 frames a second, not 120.
 */
export function slowLimits(displayMs: number): { median: number; p95: number } {
  const stretch = Math.max(1, Math.min(SLOWEST_DISPLAY_MS, displayMs) / TARGET_MS);
  return { median: SLOW_MEDIAN_MS * stretch, p95: SLOW_P95_MS * stretch };
}

/** The interval of a run of frame gaps with little drawn: a low one, so a hitch while loading does not count. */
export function displayInterval(gaps: readonly number[]): number {
  const real = gaps.filter((gap) => gap > 2 && gap < 200).sort((a, b) => a - b);
  return real.length < 8 ? TARGET_MS : real[Math.floor(real.length * 0.2)];
}

/**
 * Measure this display's own frame interval: frames asked for with nothing
 * to draw, before the look starts drawing. Resolves with 16.7 when the page
 * is hidden or no frames come.
 */
export function measureDisplay(frames = 24, giveUpMs = 1200): Promise<number> {
  return new Promise((resolve) => {
    const gaps: number[] = [];
    let last = -1, done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve(displayInterval(gaps));
    };
    const step = (now: number) => {
      if (done) return;
      if (last >= 0) gaps.push(now - last);
      last = now;
      if (gaps.length >= frames) finish();
      else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    setTimeout(finish, giveUpMs);
  });
}

export class SpeedGauge {
  private readonly gaps = new Float32Array(WINDOW);
  private readonly sorted = new Float32Array(WINDOW);
  private count = 0;
  private next = 0;
  private last = -1;
  private warmUp = WARM_UP;
  private warmUpMs = WARM_UP_MS;
  private sinceCheck = 0;
  private sinceCheckMs = 0;
  private slowWindows = 0;
  /** Of the slow windows in a row, how many at the end were slow by their median. */
  private medianWindows = 0;
  median = 0;
  p95 = 0;
  private limits = slowLimits(TARGET_MS);

  /** `displayMs`: this display's own frame interval (measureDisplay), 16.7 when not measured. */
  constructor(private displayMs = TARGET_MS) {
    this.limits = slowLimits(displayMs);
  }

  /** The display's frame interval the limits are judged against. */
  get display(): number {
    return this.displayMs;
  }

  /** Call once a drawn frame with a real clock (performance.now()). Returns true when the device is too slow for its setting. */
  frame(now: number): boolean {
    const gap = this.last < 0 ? 0 : now - this.last;
    this.last = now;
    if (gap <= 0 || gap > AWAY_MS) return false;
    if (this.warmUp > 0 && this.warmUpMs > 0) {
      this.warmUp--;
      this.warmUpMs -= gap;
      return false;
    }
    this.gaps[this.next] = gap;
    this.next = (this.next + 1) % WINDOW;
    if (this.count < WINDOW) this.count++;
    this.sinceCheckMs += gap;
    if (++this.sinceCheck < WINDOW && this.sinceCheckMs < WINDOW_MS) return false;
    this.sinceCheck = this.sinceCheckMs = 0;
    this.measure();
    // A window of frames faster than the display was thought to be: it is a faster display (Low Power Mode went off).
    if (this.median < this.displayMs * 0.75) {
      this.displayMs = Math.max(TARGET_MS, this.median);
      this.limits = slowLimits(this.displayMs);
    }
    const byMedian = this.median > this.limits.median, slow = byMedian || this.p95 > this.limits.p95;
    this.slowWindows = slow ? this.slowWindows + 1 : 0;
    this.medianWindows = byMedian ? this.medianWindows + 1 : 0;
    return this.medianWindows >= SLOW_BY_MEDIAN || this.slowWindows >= SLOW_AT_ALL;
  }

  /** Recompute the median and 95th percentile of the gaps held. */
  measure(): void {
    if (!this.count) return;
    const sorted = this.sorted.subarray(0, this.count);
    sorted.set(this.gaps.subarray(0, this.count));
    sorted.sort();
    this.median = sorted[Math.floor(this.count / 2)];
    this.p95 = sorted[Math.min(this.count - 1, Math.floor(this.count * 0.95))];
  }

  get samples(): number {
    return this.count;
  }

  /** Start measuring afresh (the setting changed). */
  reset(): void {
    this.count = this.next = this.sinceCheck = this.sinceCheckMs = this.slowWindows = this.medianWindows = 0;
    this.warmUp = WARM_UP;
    this.warmUpMs = WARM_UP_MS;
    this.last = -1;
    this.median = this.p95 = 0;
  }
}
