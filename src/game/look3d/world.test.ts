import { describe, expect, it } from 'vitest';
import { parseWorld, WORLD } from './world';

describe('the world review switches', () => {
  it('a plain address is the look as it stands, without the grade', () => {
    expect(parseWorld('?look=3d')).toEqual(WORLD);
    expect(WORLD.grade).toBe(false);
  });

  it('was= turns named steps back, and ignores other names', () => {
    expect(parseWorld('?look=3d&was=lighting,ground,nothing')).toEqual({ ...WORLD, lighting: false, ground: false });
    expect(parseWorld('?was=motion')).toEqual({ ...WORLD, motion: false });
  });

  it('grade=1 asks for bloom and the colour grade', () => {
    expect(parseWorld('?grade=1').grade).toBe(true);
    expect(parseWorld('?grade=yes').grade).toBe(false);
  });
});
