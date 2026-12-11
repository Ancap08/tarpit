// The 3D look's models. Each is built by a script in scripts/art
// (m61b_archer.py, m63_musketeer.py, m63_guard.py, m63_crew.py, m63_goblin.py, m63_wolf.py, m63_troll.py, m63_shieldbearer.py, m63_harpy.py, m63_grumblefoot.py, m63_grumblemaw.py, m63_town.py, m63_stoker.py, m61b_guns.py, m61b_pots.py, m60_meadow_kit.py,
// m62_riverbend_kit.py, m62_switchback_kit.py, m70_pass_kit.py, c5_citadel_art.py) and exported from Blender as binary glTF. They load
// only with ?look=3d: of the boards' kits only the one being played, and of
// the cast only what the level can show.
import { Mesh, type AnimationClip, type BufferAttribute, type Group } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import archerUrl from '../../../assets/art-3d/longbow-archer.glb?url';
import crewUrl from '../../../assets/art-3d/crew.glb?url';
import goblinUrl from '../../../assets/art-3d/goblin.glb?url';
import meadowKitUrl from '../../../assets/art-3d/meadow-kit.glb?url';
import riverbendKitUrl from '../../../assets/art-3d/riverbend-kit.glb?url';
import switchbackKitUrl from '../../../assets/art-3d/switchback-kit.glb?url';
import passKitUrl from '../../../assets/art-3d/pass-kit.glb?url';
import citadelKitUrl from '../../../assets/art-3d/citadel-kit.glb?url';
import citadelTierOneUrl from '../../../assets/art-3d/citadel-t1.glb?url';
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
import { ramModel } from './ram';
import type { KitName, ModelName } from './tables';

/** Cast: figures, machines and shots. A visit fetches those its level can show (needs.ts). The ram is built in code (ram.ts). */
const URLS: Record<Exclude<ModelName, 'ram'>, string> = {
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
  citadelKit: citadelKitUrl,
};
/**
 * Citadel step C5: a kit whose board lays its pieces from a file of its own (a tier's layout: its own
 * pieces and where each shared piece stands, scripts/art/c5_citadel_art.py). Fetched with the kit.
 */
const LAYOUT_URLS: Partial<Record<KitName, string>> = {
  citadelKit: citadelTierOneUrl,
};

export interface Model {
  scene: Group;
  clips: Map<string, AnimationClip>;
  /** The model's meshes by name (a kit's pieces). */
  pieces: Map<string, Mesh>;
  /**
   * A layout's placed copies (citadel step C5): for each shared piece, its copies' translations, rotations and
   * scales, read from the accessors its node's extras name (glb_pack.py). Empty for every other model.
   */
  placed: Map<string, { translation: BufferAttribute; rotation: BufferAttribute; scale: BufferAttribute }>;
}

export interface Look3dAssets {
  /** The models this visit draws (needs.ts); a model it does not is absent. */
  models: Partial<Record<ModelName, Model>>;
  /** The scenery kit of the board being played. */
  kit: Model;
  /** The kit's layout file, for a kit that has one (the citadel's tier one, step C5). */
  layout?: Model;
  /** Bytes of model data fetched, for the review notes. */
  bytes: number;
}

/** Fetch `names` (what the level in play can show, needs.ts) and the board's `kit`, and no other model. */
export async function loadAssets(wanted: readonly ModelName[], kit: KitName, withLayout = true): Promise<Look3dAssets> {
  const loader = new GLTFLoader();
  const names = wanted.filter((name): name is Exclude<ModelName, 'ram'> => name !== 'ram');
  // Step T1 of the citadel's tiers: tier two (level 32) is drawn in grey and fetches the kit without tier one's layout.
  const layoutUrl = withLayout ? LAYOUT_URLS[kit] : undefined;
  const urls = [...names.map((name) => URLS[name]), KIT_URLS[kit], ...(layoutUrl ? [layoutUrl] : [])];
  const loaded = await Promise.all(urls.map((url) => loader.loadAsync(url)));
  const made = await Promise.all(loaded.map(async (gltf): Promise<Model> => {
    const pieces = new Map<string, Mesh>();
    const placing: Promise<void>[] = [];
    const placed: Model['placed'] = new Map();
    gltf.scene.traverse((node) => {
      if (node instanceof Mesh) pieces.set(node.name, node);
      const extras = node.userData as { piece?: string; TRANSLATION?: number; ROTATION?: number; SCALE?: number };
      if (extras.piece && extras.TRANSLATION !== undefined && extras.ROTATION !== undefined && extras.SCALE !== undefined) {
        const piece = extras.piece;
        const read = (index: number) => gltf.parser.getDependency('accessor', index) as Promise<BufferAttribute>;
        placing.push(Promise.all([read(extras.TRANSLATION), read(extras.ROTATION), read(extras.SCALE)])
          .then(([translation, rotation, scale]) => void placed.set(piece, { translation, rotation, scale })));
      }
    });
    await Promise.all(placing);
    return { scene: gltf.scene, clips: new Map(gltf.animations.map((clip) => [clip.name, clip])), pieces, placed };
  }));
  const models: Partial<Record<ModelName, Model>> = {};
  names.forEach((name, i) => (models[name] = made[i]));
  if (wanted.includes('ram')) models.ram = ramModel();
  const bytes = urls.reduce((sum, url) => {
    const entry = performance.getEntriesByName(new URL(url, location.href).href).at(-1) as PerformanceResourceTiming | undefined;
    return sum + (entry?.decodedBodySize ?? 0);
  }, 0);
  return { models, kit: made[names.length], ...(layoutUrl ? { layout: made[names.length + 1] } : {}), bytes };
}
