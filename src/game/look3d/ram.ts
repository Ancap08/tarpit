// Step T3 of the citadel's tiers: level 35's ram in the 3D look, in grey. No
// art file has a ram (batch three makes the art), so it is built here of plain
// shaded shapes: a timber shed on four wheels with a log slung under its roof,
// its iron head forward. It has no clips: it rolls (the walk scrub finds no
// clip and leaves it be), climbs the siege ramp on the drawn ground as every
// figure does, and keeps facing the gate when feathered and rolling back,
// since a figure faces along its road (view.ts). Units: the Goblin is 1 tall;
// it faces -Z, as the models do.
import * as THREE from 'three';
import type { Model } from './assets';

const TIMBER = 0x7a5a3c, ROOF = 0x5b4632, IRON = 0x5d6066, WHEEL = 0x4a3a2a;

/** The ram's dimensions, model units: long along Z, its log's head past the front. */
export const RAM_SIZE = { width: 1.1, length: 1.9, height: 1.25, head: 0.45 } as const;

export function ramModel(): Model {
  const scene = new THREE.Group();
  scene.name = 'ram';
  const mat = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: color === IRON ? 0.4 : 0 });
  const add = (geometry: THREE.BufferGeometry, color: number, x: number, y: number, z: number, name: string) => {
    const mesh = new THREE.Mesh(geometry, mat(color));
    mesh.position.set(x, y, z);
    mesh.name = name;
    scene.add(mesh);
    return mesh;
  };
  const { width: w, length: l, height: h, head } = RAM_SIZE;
  // The bed on its axles, and the four wheels.
  add(new THREE.BoxGeometry(w, 0.12, l), TIMBER, 0, 0.32, 0, 'bed');
  for (const x of [-w / 2 - 0.04, w / 2 + 0.04]) for (const z of [-l * 0.32, l * 0.32]) {
    add(new THREE.CylinderGeometry(0.26, 0.26, 0.1, 12), WHEEL, x, 0.26, z, 'wheel').rotation.z = Math.PI / 2;
  }
  // The shed's four posts and its pitched roof.
  for (const x of [-w / 2 + 0.06, w / 2 - 0.06]) for (const z of [-l / 2 + 0.08, l / 2 - 0.08]) {
    add(new THREE.BoxGeometry(0.08, h - 0.5, 0.08), TIMBER, x, 0.38 + (h - 0.5) / 2, z, 'post');
  }
  for (const side of [-1, 1]) {
    const pane = add(new THREE.BoxGeometry(w * 0.62, 0.06, l), ROOF, side * w * 0.26, h - 0.02, 0, 'roof');
    pane.rotation.z = -side * 0.55;
  }
  // The log under the roof, its iron head past the front (-Z).
  const log = add(new THREE.CylinderGeometry(0.13, 0.13, l + head, 10), TIMBER, 0, 0.78, -head / 2, 'log');
  log.rotation.x = Math.PI / 2;
  const iron = add(new THREE.CylinderGeometry(0.18, 0.15, 0.22, 10), IRON, 0, 0.78, -(l / 2 + head) + 0.02, 'head');
  iron.rotation.x = Math.PI / 2;
  return { scene, clips: new Map(), pieces: new Map(), placed: new Map() };
}
