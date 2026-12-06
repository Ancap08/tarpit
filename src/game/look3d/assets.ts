// The 3D look's models. Each is built by a script in scripts/art
// (m60_archer.py, m60_goblin.py, m60_meadow_kit.py) and exported from
// Blender as binary glTF. They load only with ?look=3d.
import { Mesh, type AnimationClip, type Group } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import archerUrl from '../../../assets/art-3d/longbow-archer.glb?url';
import archerRealisticUrl from '../../../assets/art-3d/longbow-archer-realistic.glb?url';
import goblinUrl from '../../../assets/art-3d/goblin.glb?url';
import kitUrl from '../../../assets/art-3d/meadow-kit.glb?url';
import gunsUrl from '../../../assets/art-3d/tower-guns.glb?url';
import potsUrl from '../../../assets/art-3d/tower-pots.glb?url';
import type { ModelName } from './tables';

const URLS: Record<ModelName, string> = {
  // cast: figures, machines and shots
  archer: archerUrl,
  archerRealistic: archerRealisticUrl,
  goblin: goblinUrl,
  towerGuns: gunsUrl,
  towerPots: potsUrl,
  // boards: scenery kits
  meadowKit: kitUrl,
};

export interface Model {
  scene: Group;
  clips: Map<string, AnimationClip>;
  /** The model's meshes by name (a kit's pieces). */
  pieces: Map<string, Mesh>;
}

export interface Look3dAssets {
  /** The models this visit draws (needs.ts); a model it does not is absent. */
  models: Partial<Record<ModelName, Model>>;
  /** Bytes of model data fetched, for the review notes. */
  bytes: number;
}

/** Fetch `names` and no other model: what the level in play can show (needs.ts). */
export async function loadAssets(names: readonly ModelName[]): Promise<Look3dAssets> {
  const loader = new GLTFLoader();
  const loaded = await Promise.all(names.map((name) => loader.loadAsync(URLS[name])));
  const models: Partial<Record<ModelName, Model>> = {};
  names.forEach((name, i) => {
    const pieces = new Map<string, Mesh>();
    loaded[i].scene.traverse((node) => {
      if (node instanceof Mesh) pieces.set(node.name, node);
    });
    models[name] = { scene: loaded[i].scene, clips: new Map(loaded[i].animations.map((clip) => [clip.name, clip])), pieces };
  });
  const bytes = names.reduce((sum, name) => {
    const entry = performance.getEntriesByName(new URL(URLS[name], location.href).href).at(-1) as PerformanceResourceTiming | undefined;
    return sum + (entry?.decodedBodySize ?? 0);
  }, 0);
  return { models, bytes };
}
