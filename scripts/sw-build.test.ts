import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { LOOK3D_ASSET_DIR } from '../src/sw/rules.ts';
import { swManifest } from './sw-build.ts';

const site = mkdtempSync(join(tmpdir(), 'tarpit-sw-'));
afterAll(() => rmSync(site, { recursive: true, force: true }));

function put(path: string, body = path): void {
  mkdirSync(dirname(join(site, path)), { recursive: true });
  writeFileSync(join(site, path), body);
}

// The built sharp Painted layout: the tower bar's pictures (`-icon`) sit in the tower-icons atlas.
const LAYOUT = 'assets/painted/layout-AbCd_1-2.json';
put(LAYOUT, JSON.stringify({ 'cannon-icon': { atlas: 'tower-icons' }, 'longbow-icon': { atlas: 'tower-icons' }, 'cannon-2x': { atlas: 'cannon-2x' } }));
put('assets/painted/tower-icons-Xy9_-abc.webp');
put('assets/painted/cannon-2x-Qw3rTy12.webp');

describe('the service worker precache list', () => {
  it('leaves the 3D look out: its chunk and models are fetched only with ?look=3d', () => {
    for (const path of ['index.html', 'assets/index-abc.js', 'assets/sim-abc.js',
      `${LOOK3D_ASSET_DIR}look3d-abc.js`, `${LOOK3D_ASSET_DIR}goblin-abc.glb`, `${LOOK3D_ASSET_DIR}night/kit-abc.glb`]) put(path);
    const { precache } = swManifest(site);
    expect([...precache].sort()).toEqual(['./', 'assets/index-abc.js', 'assets/sim-abc.js']);
    expect(precache.filter((path) => path.includes('look3d'))).toEqual([]);
  });

  it('still changes its version when a 3D file changes, so a new build replaces the old cache', () => {
    const before = swManifest(site).version;
    writeFileSync(join(site, `${LOOK3D_ASSET_DIR}goblin-abc.glb`), 'changed');
    expect(swManifest(site).version).not.toBe(before);
  });

  it('lists for the background fetch the 3D chunk, then the tower bar\'s pictures, then every 3D model, and nothing else', () => {
    put('assets/painted/meadow-abc.png');
    expect(swManifest(site).look3d).toEqual([
      `${LOOK3D_ASSET_DIR}look3d-abc.js`, LAYOUT, 'assets/painted/tower-icons-Xy9_-abc.webp',
      `${LOOK3D_ASSET_DIR}goblin-abc.glb`, `${LOOK3D_ASSET_DIR}night/kit-abc.glb`,
    ]);
  });

  it('fails the build when a 3D build has no tower pictures to fetch', () => {
    rmSync(join(site, 'assets/painted/tower-icons-Xy9_-abc.webp'));
    expect(() => swManifest(site)).toThrow(/no tower pictures/);
    put('assets/painted/tower-icons-Xy9_-abc.webp');
  });
});
