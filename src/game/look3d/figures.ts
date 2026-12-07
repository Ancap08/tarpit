// What the look's animated figures share: towers and enemies (view.ts), the
// gun crews (machines.ts) and the Guards (blockers.ts).
import * as THREE from 'three';
import type { Model } from './assets';
import type { Tint } from './tint';

export interface Clips {
  mixer: THREE.AnimationMixer;
  actions: Map<string, THREE.AnimationAction>;
}

/** The yaw that turns a model facing -Z (Blender's +Y) to the sim direction (dx, dy). */
export function yawTo(dx: number, dy: number): number {
  return Math.atan2(-dx, -dy);
}

export function shadows(root: THREE.Object3D, cast: boolean, receive: boolean): void {
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    node.castShadow = cast;
    node.receiveShadow = receive;
    // A skinned mesh's bounds are its rest pose; these figures are always in view.
    if (node instanceof THREE.SkinnedMesh) node.frustumCulled = false;
  });
}

/** Give a figure its own copy of each material it wears, and return them. */
export function ownSkins(root: THREE.Object3D): THREE.MeshStandardMaterial[] {
  const copies = new Map<THREE.Material, THREE.MeshStandardMaterial>();
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh) || !(node.material instanceof THREE.MeshStandardMaterial)) return;
    let copy = copies.get(node.material);
    if (!copy) {
      copies.set(node.material, copy = node.material.clone());
      copy.userData.base = copy.color.clone();
      // The figure's own: release() gives it back.
      copy.userData.own = true;
    }
    node.material = copy;
  });
  return [...copies.values()];
}

export function paint(skins: readonly THREE.MeshStandardMaterial[], tint: Readonly<Tint>): void {
  for (const skin of skins) {
    const base = skin.userData.base as THREE.Color;
    skin.color.setRGB(base.r * tint.r, base.g * tint.g, base.b * tint.b);
    skin.emissive.setRGB(tint.er, tint.eg, tint.eb);
  }
}

export function clipsFor(root: THREE.Object3D, model: Model): Clips {
  const mixer = new THREE.AnimationMixer(root);
  const actions = new Map<string, THREE.AnimationAction>();
  for (const [name, clip] of model.clips) {
    const action = mixer.clipAction(clip);
    // Every clip is scrubbed by hand (time and weight), never played by the mixer's clock.
    action.timeScale = 0;
    action.setEffectiveWeight(0);
    action.play();
    actions.set(name, action);
  }
  return { mixer, actions };
}

/** Set a clip to a fraction of its length. */
export function scrub(clips: Clips, name: string, fraction: number, weight: number): void {
  const action = clips.actions.get(name);
  if (!action) return;
  action.time = Math.max(0, Math.min(0.999, fraction)) * action.getClip().duration;
  action.setEffectiveWeight(weight);
}

/** Give back what a figure alone holds: its mixer's bindings, its skeletons' bone textures and the materials ownSkins() copied for it. Geometry and the other materials are the model's. */
export function release(figure: Clips, root: THREE.Object3D): void {
  figure.mixer.stopAllAction();
  figure.mixer.uncacheRoot(root);
  const own = new Set<THREE.Material>();
  root.traverse((node) => {
    if (node instanceof THREE.SkinnedMesh) node.skeleton.dispose();
    if (node instanceof THREE.Mesh && !Array.isArray(node.material) && node.material.userData.own) own.add(node.material);
  });
  for (const material of own) material.dispose();
  root.removeFromParent();
}
