// Citadel step C5: tier one's art files as built (scripts/art/c5_citadel_art.py),
// held to the sizes the owner approved: round five measured level 31 at
// 754,992 bytes as an upper bound (docs/review/citadel-stills/round-5/README.md,
// "Bytes": citadel kit pieces 163,744; tier one's own 168,396 against a 250,000
// cap; Mountain Pass pieces 297,116; two backdrop peak kinds 125,736), and the
// scope's caps (docs/SCOPE-v5.md: a shared citadel kit of at most 0.9 MB and at
// most 0.25 MB of a tier's own). The exact sizes are pinned: a re-export that
// changes them changes this test, on purpose.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { glbJson } from '../glb';

const read = (name: string) => readFileSync(new URL(`../../../../assets/art-3d/${name}`, import.meta.url));
const KIT = read('citadel-kit.glb'), LAYOUT = read('citadel-t1.glb'), PASS = read('pass-kit.glb');

type Doc = {
  meshes: { name: string; primitives: { attributes: Record<string, number>; indices?: number }[] }[];
  accessors: { bufferView: number; count: number }[];
  bufferViews: { byteLength: number }[];
  nodes: { name?: string; mesh?: number; extras?: { piece?: string; count?: number } }[];
};
const doc = (bytes: Uint8Array) => glbJson(bytes) as unknown as Doc;

/** Bytes of each mesh's vertex and index data, by the kind its name gives (kit/, pass/, peak/, own/). */
function bytesByKind(bytes: Uint8Array): Record<string, number> {
  const d = doc(bytes), out: Record<string, number> = {};
  for (const mesh of d.meshes) {
    const kind = mesh.name.split('/')[0];
    for (const p of mesh.primitives) {
      for (const a of [...Object.values(p.attributes), ...(p.indices === undefined ? [] : [p.indices])]) {
        out[kind] = (out[kind] ?? 0) + d.bufferViews[d.accessors[a].bufferView].byteLength;
      }
    }
  }
  return out;
}

describe('the citadel art files (step C5)', () => {
  it('are the sizes last built, inside round five\'s 754,992 bytes for level 31', () => {
    expect({ kit: KIT.byteLength, layout: LAYOUT.byteLength }).toEqual({ kit: 408_532, layout: 190_524 });
    expect(KIT.byteLength + LAYOUT.byteLength).toBeLessThanOrEqual(754_992);
  });

  it('each part is inside round five\'s figure for it, and the scope\'s caps', () => {
    const kit = bytesByKind(KIT), own = bytesByKind(LAYOUT);
    expect(Object.keys(kit).sort()).toEqual(['kit', 'pass', 'peak']);
    expect(Object.keys(own)).toEqual(['own']);
    expect(kit.kit).toBeLessThanOrEqual(163_744);
    expect(kit.pass).toBeLessThanOrEqual(297_116);
    expect(kit.peak).toBeLessThanOrEqual(125_736);
    // Tier one's own pieces, and the placements, in their file.
    expect(own.own).toBeLessThanOrEqual(168_396);
    expect(LAYOUT.byteLength).toBeLessThanOrEqual(250_000);
    // The shared kit with its copied Pass subset.
    expect(KIT.byteLength).toBeLessThanOrEqual(900_000);
  });

  it('copies only the Pass pieces tier one places, and the Pass kit\'s own geometry for each', () => {
    const kit = doc(KIT), layout = doc(LAYOUT), pass = doc(PASS);
    const placed = new Set(layout.nodes.filter((n) => n.extras?.piece).map((n) => n.extras!.piece!));
    const pieces = kit.nodes.filter((n) => n.mesh !== undefined).map((n) => n.name!);
    // Every piece in the kit is placed, and every placed piece is in the kit.
    expect([...placed].sort()).toEqual([...pieces].sort());
    const copied = kit.meshes.filter((m) => /^(pass|peak)\//.test(m.name)).map((m) => m.name.split('/')[1]).sort();
    expect(copied).toEqual(['AlpinePine', 'Boulder', 'DeadPine', 'HouseA', 'HouseB', 'MountainCrag', 'PeakHorn', 'PeakSaddle', 'Shrub', 'SnowBoulder', 'SnowPine']);
    // The same triangles as the piece in pass-kit.glb: a copy, not a remake (Blender's import and export may split vertices).
    const triangles = (d: Doc, mesh: number) => d.meshes[mesh].primitives.reduce((sum, p) => sum + d.accessors[p.indices!].count / 3, 0);
    for (const name of copied) {
      const here = kit.nodes.find((n) => n.name === name)!, there = pass.nodes.find((n) => n.name === name)!;
      expect(triangles(kit, here.mesh!), name).toBe(triangles(pass, there.mesh!));
    }
  });

  it('places every copy with its count, and draws in few meshes', () => {
    const layout = doc(LAYOUT);
    const placements = layout.nodes.filter((n) => n.extras?.piece);
    expect(placements.reduce((sum, n) => sum + n.extras!.count!, 0)).toBe(514);
    // One instanced mesh a piece, and tier one's own pieces and the tiers behind (each with its painted ground).
    expect(placements).toHaveLength(26);
    expect(layout.meshes.map((m) => m.name).sort()).toEqual(['own/ground', 'own/tier1', 'own/tier2', 'own/tier3', 'own/tier4', 'own/tier5']);
  });
});
