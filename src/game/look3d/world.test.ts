import { describe, expect, it } from 'vitest';
import { SpeedGauge } from './gauge';
import { parseWorld, stepDown, WORLD, type Load } from './world';

describe('the world review switches', () => {
  it('a plain address is the look as it stands, with bloom and the grade', () => {
    expect(parseWorld('?look=3d')).toEqual(WORLD);
    expect(WORLD.grade).toBe(true);
  });

  it('was= turns named steps back, and ignores other names', () => {
    expect(parseWorld('?look=3d&was=lighting,ground,nothing')).toEqual({ ...WORLD, lighting: false, ground: false });
    expect(parseWorld('?was=motion')).toEqual({ ...WORLD, motion: false });
  });

  it('bleed=1 asks for the full-bleed study', () => {
    expect(parseWorld('?bleed=1').bleed).toBe(1);
    expect(parseWorld('?bleed=2').bleed).toBe(2);
    expect(parseWorld('?bleed=3').bleed).toBe(0);
    expect(WORLD.bleed).toBe(0);
  });

  it('grade=0 turns bloom and the colour grade off, and nothing else does', () => {
    expect(parseWorld('?grade=0').grade).toBe(false);
    expect(parseWorld('?grade=1').grade).toBe(true);
    expect(parseWorld('?grade=no').grade).toBe(true);
  });
});

describe('a device measured too slow', () => {
  it('loses bloom and the grade first, and keeps the full setting', () => {
    expect(stepDown({ quality: 'full', graded: true })).toEqual({ quality: 'full', graded: false });
  });

  it('is given the light setting only when it is still too slow without them', () => {
    expect(stepDown({ quality: 'full', graded: false })).toEqual({ quality: 'light', graded: false });
    expect(stepDown(stepDown({ quality: 'full', graded: true }))).toEqual({ quality: 'light', graded: false });
  });

  it('is never graded on the light setting', () => {
    expect(stepDown({ quality: 'light', graded: false }).graded).toBe(false);
  });
});

describe('the gauge and the step down together, as the view runs them (milestone 70)', () => {
  /** Frames `gap(i)` ms apart through a gauge; each trip steps the load down and measures afresh, as view.ts does. */
  function play(frames: number, gap: (i: number) => number): Load[] {
    const gauge = new SpeedGauge();
    let load: Load = { quality: 'full', graded: true }, now = 0;
    const seen = [load];
    for (let i = 0; i < frames && load.quality === 'full'; i++) {
      now += gap(i);
      if (!gauge.frame(now)) continue;
      load = stepDown(load);
      seen.push(load);
      gauge.reset();
    }
    return seen;
  }

  it('sustained jank steps full to full without the grade, then to light', () => {
    // One frame in eight at 45 ms: the median holds, the 95th does not.
    expect(play(3000, (i) => (i % 8 === 7 ? 45 : 16.7))).toEqual([
      { quality: 'full', graded: true }, { quality: 'full', graded: false }, { quality: 'light', graded: false },
    ]);
    // Every frame slow.
    expect(play(3000, () => 24).map((l) => l.quality + (l.graded ? '+grade' : ''))).toEqual(['full+grade', 'full', 'light']);
  });

  it('a Special-sized burst now and then keeps the full setting with its grade', () => {
    // Fourteen 45 ms frames every four seconds or so, for a minute.
    expect(play(3600, (i) => (i % 240 >= 226 ? 45 : 16.7))).toEqual([{ quality: 'full', graded: true }]);
  });
});
