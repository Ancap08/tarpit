// Milestone 70: the Pass lays its rock by footprints (pass.ts, FOOTPRINTS);
// they must be the kit's own, or a piece could reach further than its
// placement allowed for. The hiding tests for the Pass are in boards.test.ts.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { glbJson } from '../glb';
import { FOOTPRINTS } from './pass';

describe('the Pass kit', () => {
  const bytes = readFileSync(new URL('../../../../assets/art-3d/pass-kit.glb', import.meta.url));
  const gltf = glbJson(bytes) as unknown as {
    nodes: { name: string; mesh?: number }[];
    meshes: { primitives: { attributes: { POSITION: number } }[] }[];
    accessors: { min: number[]; max: number[] }[];
  };

  it.each(Object.keys(FOOTPRINTS))('%s is in the kit with the footprint pass.ts lays it by', (name) => {
    const node = gltf.nodes.find((n) => n.name === name && n.mesh !== undefined);
    expect(node, name).toBeDefined();
    const boxes = gltf.meshes[node!.mesh!].primitives.map((p) => gltf.accessors[p.attributes.POSITION]);
    const min = [0, 1, 2].map((i) => Math.min(...boxes.map((b) => b.min[i]))), max = [0, 1, 2].map((i) => Math.max(...boxes.map((b) => b.max[i])));
    const height = max[1] - Math.min(0, min[1]);
    // Y is up in the file; the footprint is X across and Z deep, per unit of height.
    expect((max[0] - min[0]) / height).toBeCloseTo(FOOTPRINTS[name].w, 1);
    expect((max[2] - min[2]) / height).toBeCloseTo(FOOTPRINTS[name].d, 1);
    expect(FOOTPRINTS[name].w).toBeGreaterThanOrEqual((max[0] - min[0]) / height - 0.02);
  });
});
