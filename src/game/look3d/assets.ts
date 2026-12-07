// The 3D look's models. Each is built by a script in scripts/art
// (m61b_archer.py, m63_musketeer.py, m63_guard.py, m63_crew.py, m63_goblin.py, m63_wolf.py, m63_troll.py, m63_shieldbearer.py, m63_harpy.py, m63_grumblefoot.py, m63_grumblemaw.py, m63_town.py, m63_stoker.py, m61b_guns.py, m61b_pots.py, m60_meadow_kit.py,
// m62_riverbend_kit.py, m62_switchback_kit.py, m70_pass_kit.py) and exported from Blender as binary glTF. They load
// only with ?look=3d: of the boards' kits only the one being played, and of
// the cast only what the level can show.
import { Mesh, type AnimationClip, type Group } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import archerUrl from '../../../assets/art-3d/longbow-archer.glb?url';
import crewUrl from '../../../assets/art-3d/crew.glb?url';
import goblinUrl from '../../../assets/art-3d/goblin.glb?url';
import meadowKitUrl from '../../../assets/art-3d/meadow-kit.glb?url';
import riverbendKitUrl from '../../../assets/art-3d/riverbend-kit.glb?url';
import switchbackKitUrl from '../../../assets/art-3d/switchback-kit.glb?url';
import passKitUrl from '../../../assets/art-3d/pass-kit.glb?url';
import grumblefootUrl from '../../../assets/art-3d/grumblefoot.glb?url';
import grumblemawUrl from '../../../assets/art-3d/grumblemaw.glb?url';
import guardUrl from '../../../assets/art-3d/guard.glb?url';
import harpyUrl from '../../../assets/art-3d/harpy.glb?url';
import musketeerUrl from '../../../assets/art-3d/musketeer.glb?url';
import shieldbearerUrl from '../../../assets/art-3d/shieldbearer.glb?url';
import stokerUrl from '../../../assets/art-3d/stoker.glb?url';
import townUrl from '../../../assets/art-3d/town.glb?url';
import trollUrl from '../../../assets/art-3d/troll.glb?url';
import wolfUrl from '../../../assets/art-3d/wolf.glb?url';
import gunsUrl from '../../../assets/art-3d/tower-guns.glb?url';
import potsUrl from '../../../assets/art-3d/tower-pots.glb?url';
import type { KitName, ModelName } from './tables';

/** Cast: figures, machines and shots. A visit fetches those its level can show (needs.ts). */
const URLS: Record<ModelName, string> = {
  archer: archerUrl,
  crew: crewUrl,
  goblin: goblinUrl,
  grumblefoot: grumblefootUrl,
  grumblemaw: grumblemawUrl,
  guard: guardUrl,
  harpy: harpyUrl,
  musketeer: musketeerUrl,
  shieldbearer: shieldbearerUrl,
  stoker: stokerUrl,
  town: townUrl,
  towerGuns: gunsUrl,
  towerPots: potsUrl,
  troll: trollUrl,
  wolf: wolfUrl,
};
/** Boards: only the kit of the board in play is fetched. */
const KIT_URLS: Record<KitName, string> = {
  meadowKit: meadowKitUrl,
  riverbendKit: riverbendKitUrl,
  switchbackKit: switchbackKitUrl,
  passKit: passKitUrl,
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
  /** The scenery kit of the board being played. */
  kit: Model;
  /** Bytes of model data fetched, for the review notes. */
  bytes: number;
}

/** Fetch `names` (what the level in play can show, needs.ts) and the board's `kit`, and no other model. */
export async function loadAssets(names: readonly ModelName[], kit: KitName): Promise<Look3dAssets> {
  const loader = new GLTFLoader();
  const urls = [...names.map((name) => URLS[name]), KIT_URLS[kit]];
  const loaded = await Promise.all(urls.map((url) => loader.loadAsync(url)));
  const made = loaded.map((gltf): Model => {
    const pieces = new Map<string, Mesh>();
    gltf.scene.traverse((node) => {
      if (node instanceof Mesh) pieces.set(node.name, node);
    });
    return { scene: gltf.scene, clips: new Map(gltf.animations.map((clip) => [clip.name, clip])), pieces };
  });
  const models: Partial<Record<ModelName, Model>> = {};
  names.forEach((name, i) => (models[name] = made[i]));
  const bytes = urls.reduce((sum, url) => {
    const entry = performance.getEntriesByName(new URL(url, location.href).href).at(-1) as PerformanceResourceTiming | undefined;
    return sum + (entry?.decodedBodySize ?? 0);
  }, 0);
  return { models, kit: made[names.length], bytes };
}
