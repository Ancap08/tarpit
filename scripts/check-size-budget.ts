// `npm run check:size` (after `npm run build`): fail if the built site in
// dist/ is over a size budget (scripts/size-budget.ts): 20 MB for the site
// without the 3D look's files (docs/SCOPE-v3.md, "Hard rules"), 10 MB for
// the 3D look's files (docs/SCOPE-v5.md, milestone 61) and the Old Keep's
// art cap, and level 31's citadel art (step C5). Prints each total and the ten largest files.
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sizeLines, type BuiltFile } from './size-budget.ts';

const dist = fileURLToPath(new URL('../dist', import.meta.url));

function walk(dir: string): BuiltFile[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? walk(p) : [{ path: relative(dist, p).split(sep).join('/'), bytes: statSync(p).size }];
  });
}

const mb = (n: number) => `${(n / 1024 / 1024).toFixed(2)} MB`;

if (!existsSync(dist)) {
  console.error('check:size: dist/ is missing; run `npm run build` first');
  process.exit(1);
}
const files = walk(dist).sort((a, b) => b.bytes - a.bytes);
const { site, look3d, keepArt, citadelArt } = sizeLines(files);
console.log(`check:size: ${keepArt.name} ${keepArt.bytes} bytes of ${keepArt.budget}`);
console.log(`check:size: ${citadelArt.name} ${citadelArt.bytes} bytes of ${citadelArt.budget}`);
console.log(`check:size: ${look3d.name} is ${mb(look3d.bytes)} (${look3d.bytes} bytes); budget ${mb(look3d.budget)}`);
console.log(`check:size: ${site.name} is ${mb(site.bytes)} (${site.bytes} bytes) in ${files.length} files in all; budget ${mb(site.budget)}`);
console.log('Largest files:');
for (const f of files.slice(0, 10)) console.log(`  ${mb(f.bytes).padStart(9)}  ${f.path}`);
if (!citadelArt.bytes) {
  console.error('check:size: the citadel art files (citadel-kit, citadel-t1) are missing from the 3D look');
  process.exit(1);
}
for (const line of [keepArt, citadelArt, look3d, site]) {
  if (line.over) console.error(`check:size: ${line.name} is over budget by ${mb(line.bytes - line.budget)}`);
}
if (keepArt.over || citadelArt.over || look3d.over || site.over) process.exit(1);
