// The built site's size budgets, as arithmetic on a list of files, so
// scripts/check-size-budget.ts can print them and a unit test can hold them.
//
// - The 3D look's files (dist/assets/look3d/) have their own cap of 10 MB
//   (docs/SCOPE-v5.md, milestone 61, "Limits"). A player downloads them only
//   in the 3D look.
// - Everything else keeps the 20 MB budget (docs/SCOPE-v3.md, "Hard
//   rules"), counted without that folder.
// - The Old Keep's art has its cap of 10,000,000 bytes within that.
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

export interface SizeLine {
  name: string;
  bytes: number;
  budget: number;
  over: boolean;
}

const sum = (files: readonly BuiltFile[]): number => files.reduce((total, file) => total + file.bytes, 0);

/** One line for each budget: the site without the 3D look, the 3D look, and the Old Keep's art. */
export function sizeLines(files: readonly BuiltFile[]): { site: SizeLine; look3d: SizeLine; keepArt: SizeLine } {
  const is3d = (file: BuiltFile) => file.path.startsWith(LOOK3D_ASSET_DIR);
  const isKeepArt = (file: BuiltFile) => (file.path.startsWith('assets/keep/') || file.path.startsWith('assets/act3/')) && !file.path.endsWith('.js');
  const line = (name: string, bytes: number, budget: number): SizeLine => ({ name, bytes, budget, over: bytes > budget });
  return {
    site: line('dist/ without the 3D look', sum(files.filter((file) => !is3d(file))), SIZE_BUDGET_BYTES),
    look3d: line(`3D look (${LOOK3D_ASSET_DIR})`, sum(files.filter(is3d)), LOOK3D_BUDGET_BYTES),
    keepArt: line('Old Keep art', sum(files.filter(isKeepArt)), KEEP_ART_BUDGET_BYTES),
  };
}
