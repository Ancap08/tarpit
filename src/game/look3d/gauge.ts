// Milestone 61a: how fast this device draws the 3D look, measured, and the
// setting chosen from that number. Nothing here knows a device's name.
//
// The gauge keeps the last WINDOW gaps between frames (real milliseconds).
// The ?perf=1 readout shows their median and 95th percentile. The view
// starts on the full setting and steps down to the light one, once and for
// the rest of the visit, when two windows in a row are too slow.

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
export const SLOW_P95_MS = 34;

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
  median = 0;
  p95 = 0;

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
    this.slowWindows = this.median > SLOW_MEDIAN_MS || this.p95 > SLOW_P95_MS ? this.slowWindows + 1 : 0;
    return this.slowWindows >= 2;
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
    this.count = this.next = this.sinceCheck = this.sinceCheckMs = this.slowWindows = 0;
    this.warmUp = WARM_UP;
    this.warmUpMs = WARM_UP_MS;
    this.last = -1;
    this.median = this.p95 = 0;
  }
}
