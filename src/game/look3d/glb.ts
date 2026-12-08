// Milestone 61a: read what a binary glTF file says about itself, without
// three.js or a browser, so tests can check the models as built.

interface Gltf {
  animations?: { name: string; samplers: { input: number }[] }[];
  accessors: { min?: number[]; max?: number[]; count: number }[];
  meshes?: { primitives: { attributes: Record<string, number> }[] }[];
  nodes?: { name?: string; mesh?: number; children?: number[]; translation?: number[]; rotation?: number[]; scale?: number[] }[];
}

/** The JSON chunk of a .glb file. */
export function glbJson(bytes: Uint8Array): Gltf {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, true) !== 0x46546c67) throw new Error('not a .glb file');
  const length = view.getUint32(12, true);
  if (view.getUint32(16, true) !== 0x4e4f534a) throw new Error('.glb: the first chunk is not JSON');
  return JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + length))) as Gltf;
}

/** Each clip's length in seconds, by name. */
export function clipSeconds(bytes: Uint8Array): Map<string, number> {
  const gltf = glbJson(bytes);
  return new Map((gltf.animations ?? []).map((clip) =>
    [clip.name, Math.max(...clip.samplers.map((sampler) => gltf.accessors[sampler.input].max?.[0] ?? 0))]));
}

/**
 * The box a named node's own mesh fills, in its parent's units, from the position accessors' bounds. Only for a node
 * with a mesh, no children and no rotation (as the models are built); anything else throws rather than guess.
 */
export function nodeBounds(bytes: Uint8Array, name: string): { min: [number, number, number]; max: [number, number, number] } {
  const gltf = glbJson(bytes);
  const node = (gltf.nodes ?? []).find((one) => one.name === name);
  if (!node) throw new Error(`.glb: no node ${name}`);
  if (node.mesh === undefined || node.children?.length || node.rotation) throw new Error(`.glb: node ${name} is not a plain mesh`);
  const scale = node.scale ?? [1, 1, 1], move = node.translation ?? [0, 0, 0];
  const min: [number, number, number] = [Infinity, Infinity, Infinity], max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (const primitive of gltf.meshes?.[node.mesh]?.primitives ?? []) {
    const accessor = gltf.accessors[primitive.attributes.POSITION];
    if (!accessor?.min || !accessor.max) throw new Error(`.glb: node ${name} has no position bounds`);
    for (let k = 0; k < 3; k++) {
      const a = accessor.min[k] * scale[k] + move[k], b = accessor.max[k] * scale[k] + move[k];
      min[k] = Math.min(min[k], a, b);
      max[k] = Math.max(max[k], a, b);
    }
  }
  if (min[0] === Infinity) throw new Error(`.glb: node ${name} has no mesh data`);
  return { min, max };
}
