// The built site's size budgets, as arithmetic on a list of files, so
// scripts/check-size-budget.ts can print them and a unit test can hold them.
//
// - The 3D look's files (dist/assets/look3d/) have their own cap of 10 MB
//   (docs/SCOPE-v5.md, milestone 61, "Limits"). A player downloads them only
//   in the 3D look.
// - Everything else keeps the 20 MB budget (docs/SCOPE-v3.md, "Hard
//   rules"), counted without that folder.
// - The Old Keep's art has its cap of 10,000,000 bytes within that.
// - Citadel step C5: level 31's art (the shared citadel kit and tier one's
//   layout, scripts/art/c5_citadel_art.py) has its own line within the 3D
//   look's: at most round five's measured 754,992 bytes for level 31
//   (docs/review/citadel-stills/round-5/README.md, "Bytes"). Its parts are
//   held to round five's figures by src/game/look3d/citadel/art.test.ts.
import { LOOK3D_ASSET_DIR } from '../src/sw/rules.ts';

export interface BuiltFile {
  /** Path inside dist/, with forward slashes. */
  path: string;
  bytes: number;
}

/** 20 MB, the default budget from docs/SCOPE-v3.md, for everything but the 3D look's files. */
export const SIZE_BUDGET_BYTES = 20 * 1024 * 1024;
/** 10 MB for the 3D look's files (docs/SCOPE-v5.md, milestone 61). */
export const LOOK3D_BUDGET_BYTES = 10 * 1024 * 1024;
export const KEEP_ART_BUDGET_BYTES = 10_000_000;
/** Level 31's art files: round five's upper bound for level 31 (kit, tier one's own, Pass pieces, two peak kinds). */
export const CITADEL_ART_BUDGET_BYTES = 754_992;

export interface SizeLine {
  name: string;
  bytes: number;
  budget: number;
  over: boolean;
}

const sum = (files: readonly BuiltFile[]): number => files.reduce((total, file) => total + file.bytes, 0);

/** One line for each budget: the site without the 3D look, the 3D look, the Old Keep's art and level 31's citadel art. */
export function sizeLines(files: readonly BuiltFile[]): { site: SizeLine; look3d: SizeLine; keepArt: SizeLine; citadelArt: SizeLine } {
  const is3d = (file: BuiltFile) => file.path.startsWith(LOOK3D_ASSET_DIR);
  const isCitadelArt = (file: BuiltFile) => is3d(file) && /\/citadel-(kit|t1)-[^/]*\.glb$/.test(file.path);
  const isKeepArt = (file: BuiltFile) => (file.path.startsWith('assets/keep/') || file.path.startsWith('assets/act3/')) && !file.path.endsWith('.js');
  const line = (name: string, bytes: number, budget: number): SizeLine => ({ name, bytes, budget, over: bytes > budget });
  return {
    site: line('dist/ without the 3D look', sum(files.filter((file) => !is3d(file))), SIZE_BUDGET_BYTES),
    look3d: line(`3D look (${LOOK3D_ASSET_DIR})`, sum(files.filter(is3d)), LOOK3D_BUDGET_BYTES),
    keepArt: line('Old Keep art', sum(files.filter(isKeepArt)), KEEP_ART_BUDGET_BYTES),
    citadelArt: line('Citadel level 31 art', sum(files.filter(isCitadelArt)), CITADEL_ART_BUDGET_BYTES),
  };
}
