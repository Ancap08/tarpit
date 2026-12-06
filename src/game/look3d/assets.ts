// Milestone 60: the 3D look's models. Each is built by a script in
// scripts/art (m60_archer.py, m60_goblin.py, m60_meadow_kit.py) and exported
// from Blender as binary glTF. They load only with ?look=3d.
import type { AnimationClip, Group, Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import archerUrl from '../../../assets/art-3d/longbow-archer.glb?url';
import goblinUrl from '../../../assets/art-3d/goblin.glb?url';
import kitUrl from '../../../assets/art-3d/meadow-kit.glb?url';

export interface Figure {
  scene: Group;
  clips: Map<string, AnimationClip>;
}

export interface Look3dAssets {
  archer: Figure;
  goblin: Figure;
  kit: Map<string, Object3D>;
  /** Bytes of model data fetched, for the review notes. */
  bytes: number;
}

export async function loadAssets(): Promise<Look3dAssets> {
  const loader = new GLTFLoader();
  const [archer, goblin, kit] = await Promise.all([archerUrl, goblinUrl, kitUrl].map((url) => loader.loadAsync(url)));
  const figure = (gltf: { scene: Group; animations: AnimationClip[] }): Figure =>
    ({ scene: gltf.scene, clips: new Map(gltf.animations.map((clip) => [clip.name as string, clip])) });
  const pieces = new Map<string, Object3D>();
  kit.scene.traverse((node: Object3D) => {
    if (node.isMesh) pieces.set(node.name as string, node);
  });
  const bytes = [archerUrl, goblinUrl, kitUrl].reduce((sum, url) => {
    const entry = performance.getEntriesByName(new URL(url, location.href).href).at(-1) as PerformanceResourceTiming | undefined;
    return sum + (entry?.decodedBodySize ?? 0);
  }, 0);
  return { archer: figure(archer), goblin: figure(goblin), kit: pieces, bytes };
}
