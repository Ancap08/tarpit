import { describe, expect, it } from 'vitest';
import { CITADEL_ART_BUDGET_BYTES, LOOK3D_BUDGET_BYTES, SIZE_BUDGET_BYTES, sizeLines } from './size-budget.ts';

const MB = 1024 * 1024;

describe('the size budgets', () => {
  it('counts the 3D look on its own line and the rest without it', () => {
    const lines = sizeLines([
      { path: 'index.html', bytes: 1000 },
      { path: 'assets/index-abc.js', bytes: 2 * MB },
      { path: 'assets/look3d/look3d-abc.js', bytes: 3 * MB },
      { path: 'assets/look3d/goblin-abc.glb', bytes: MB },
      { path: 'assets/keep/gate.webp', bytes: 500 },
      { path: 'assets/keep/keep-abc.js', bytes: 70 },
    ]);
    expect(lines.look3d.bytes).toBe(4 * MB);
    expect(lines.site.bytes).toBe(2 * MB + 1000 + 570);
    expect(lines.keepArt.bytes).toBe(500);
    expect([lines.site.over, lines.look3d.over, lines.keepArt.over]).toEqual([false, false, false]);
  });

  it('the caps are 20 MB for the site and 10 MB for the 3D look', () => {
    expect(SIZE_BUDGET_BYTES).toBe(20 * MB);
    expect(LOOK3D_BUDGET_BYTES).toBe(10 * MB);
  });

  it('fails the 3D look over 10 MB even when the whole site is small', () => {
    const lines = sizeLines([{ path: 'index.html', bytes: 1000 }, { path: 'assets/look3d/kit.glb', bytes: 10 * MB + 1 }]);
    expect(lines.look3d.over).toBe(true);
    expect(lines.site.over).toBe(false);
  });

  it('does not let a large 3D look push the rest over, nor hide the rest behind it', () => {
    const full3d = sizeLines([{ path: 'assets/a.js', bytes: 19 * MB }, { path: 'assets/look3d/kit.glb', bytes: 9 * MB }]);
    expect([full3d.site.over, full3d.look3d.over]).toEqual([false, false]);
    const fat = sizeLines([{ path: 'assets/a.js', bytes: 20 * MB + 1 }, { path: 'assets/look3d/kit.glb', bytes: 10 }]);
    expect([fat.site.over, fat.look3d.over]).toEqual([true, false]);
  });

  it('a file beside the folder is not a 3D file', () => {
    expect(sizeLines([{ path: 'assets/look3d-notes.txt', bytes: 5 }]).look3d.bytes).toBe(0);
  });

  it('counts level 31\'s citadel art (step C5) on its own line, within the 3D look, at round five\'s 754,992 bytes', () => {
    expect(CITADEL_ART_BUDGET_BYTES).toBe(754_992);
    const lines = sizeLines([
      { path: 'assets/look3d/citadel-kit-abc.glb', bytes: 400_000 },
      { path: 'assets/look3d/citadel-t1-abc.glb', bytes: 200_000 },
      { path: 'assets/look3d/pass-kit-abc.glb', bytes: 1_000_000 },
      { path: 'assets/citadel-kit-abc.glb', bytes: 7 },
    ]);
    expect(lines.citadelArt.bytes).toBe(600_000);
    expect(lines.citadelArt.over).toBe(false);
    expect(lines.look3d.bytes).toBe(1_600_000);
    expect(sizeLines([{ path: 'assets/look3d/citadel-kit-abc.glb', bytes: 754_993 }]).citadelArt.over).toBe(true);
  });
});
