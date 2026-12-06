// The 3D look's models. Each is built by a script in scripts/art
// (m60_archer.py, m60_goblin.py, m60_meadow_kit.py, m62_riverbend_kit.py,
// m62_switchback_kit.py) and exported from Blender as binary glTF. They load
// only with ?look=3d, and of the boards' kits only the one being played.
import { Mesh, type AnimationClip, type Group } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import archerUrl from '../../../assets/art-3d/longbow-archer.glb?url';
import goblinUrl from '../../../assets/art-3d/goblin.glb?url';
import meadowKitUrl from '../../../assets/art-3d/meadow-kit.glb?url';
import riverbendKitUrl from '../../../assets/art-3d/riverbend-kit.glb?url';
import switchbackKitUrl from '../../../assets/art-3d/switchback-kit.glb?url';
import type { KitName, ModelName } from './tables';

/** Figures: fetched on every visit. */
const URLS: Record<ModelName, string> = {
  archer: archerUrl,
  goblin: goblinUrl,
};
/** Boards: only the kit of the board in play is fetched. */
const KIT_URLS: Record<KitName, string> = {
  meadowKit: meadowKitUrl,
  riverbendKit: riverbendKitUrl,
  switchbackKit: switchbackKitUrl,
};

export interface Model {
  scene: Group;
  clips: Map<string, AnimationClip>;
  /** The model's meshes by name (a kit's pieces). */
  pieces: Map<string, Mesh>;
}

export interface Look3dAssets {
  models: Record<ModelName, Model>;
  /** The scenery kit of the board being played. */
  kit: Model;
  /** Bytes of model data fetched, for the review notes. */
  bytes: number;
}

export async function loadAssets(kit: KitName): Promise<Look3dAssets> {
  const loader = new GLTFLoader();
  const names = Object.keys(URLS) as ModelName[];
  const urls = [...names.map((name) => URLS[name]), KIT_URLS[kit]];
  const loaded = await Promise.all(urls.map((url) => loader.loadAsync(url)));
  const made = loaded.map((gltf): Model => {
    const pieces = new Map<string, Mesh>();
    gltf.scene.traverse((node) => {
      if (node instanceof Mesh) pieces.set(node.name, node);
    });
    return { scene: gltf.scene, clips: new Map(gltf.animations.map((clip) => [clip.name, clip])), pieces };
  });
  const models = {} as Record<ModelName, Model>;
  names.forEach((name, i) => (models[name] = made[i]));
  const bytes = urls.reduce((sum, url) => {
    const entry = performance.getEntriesByName(new URL(url, location.href).href).at(-1) as PerformanceResourceTiming | undefined;
    return sum + (entry?.decodedBodySize ?? 0);
  }, 0);
  return { models, kit: made[names.length], bytes };
}
