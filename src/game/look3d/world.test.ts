import { describe, expect, it } from 'vitest';
import { parseWorld, stepDown, WORLD } from './world';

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
