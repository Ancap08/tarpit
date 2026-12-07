import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ownSkins, release } from './figures';
import { Specials, type Puffer } from './specials';

const disposed = (thing: { addEventListener(type: 'dispose', listener: () => void): void }) => {
  const seen = { done: false };
  thing.addEventListener('dispose', () => { seen.done = true; });
  return seen;
};

describe('what the 3D look gives back when it is done (milestone 63)', () => {
  it('a released figure gives back the materials copied for it, not the model\'s', () => {
    const model = new THREE.MeshStandardMaterial(), root = new THREE.Group();
    root.add(new THREE.Mesh(new THREE.BoxGeometry(), model), new THREE.Mesh(new THREE.BoxGeometry(), model));
    const [own] = ownSkins(root), mixer = new THREE.AnimationMixer(root);
    const modelGone = disposed(model), ownGone = disposed(own);
    release({ mixer, actions: new Map() }, root);
    expect(ownGone.done).toBe(true);
    expect(modelGone.done).toBe(false);
  });

  it('the Specials give back every geometry and material they made, zones and spare pieces too', () => {
    const scene = new THREE.Scene(), puffs: Puffer = { emit() {}, glow() {}, ring() {} } as unknown as Puffer;
    const specials = new Specials(scene, puffs, false);
    const geometries: { done: boolean }[] = [], materials: { done: boolean }[] = [];
    scene.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      geometries.push(disposed(node.geometry));
      for (const material of [node.material].flat() as THREE.Material[]) materials.push(disposed(material));
    });
    expect(geometries.length).toBeGreaterThan(20);
    specials.destroy();
    expect(geometries.every((one) => one.done)).toBe(true);
    expect(materials.every((one) => one.done)).toBe(true);
    expect(scene.children).toHaveLength(0);
  });
});
