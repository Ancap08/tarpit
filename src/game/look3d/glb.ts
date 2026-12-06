// Milestone 61a: read what a binary glTF file says about itself, without
// three.js or a browser, so tests can check the models as built.

interface Gltf {
  animations?: { name: string; samplers: { input: number }[] }[];
  accessors: { max?: number[]; count: number }[];
  nodes?: { name?: string }[];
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
