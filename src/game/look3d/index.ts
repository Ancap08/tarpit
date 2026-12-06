// The 3D look's chunk. The main bundle imports this file only with
// import(), and only when the page was opened with ?look=3d.
import type { KeepSky, LevelDef, MapDef } from '../../sim';
import type { Layout } from '../layout';
import { loadAssets, type Look3dAssets } from './assets';
import { Layout3d } from './camera';
import { CAST_LEVEL } from './castScenario';
import { measureDisplay, type Quality } from './gauge';
import { modelsFor } from './needs';
import { SPIKE_LEVEL } from './scenario';
import { skyFor } from './sky';
import { applyStudy, parseStudy } from './study';
import { ENEMY_KINDS, TOWER_KINDS } from './tables';
import { BoardView } from './view';

export type { BoardView, CastState, UiMarks, ViewState } from './view';
export type { Layout3d } from './camera';
export type { Quality } from './gauge';
export type { AimMark } from './fx';

/** What GameScene is started with for a 3D game. */
export interface Look3d {
  level: LevelDef;
  /** `base` seen through the camera for its orientation. `scene` is the part of the canvas the picture covers. */
  layout(base: Layout, scene?: { x: number; y: number; width: number; height: number }): Layout3d;
  view(canvas: HTMLCanvasElement, layout: Layout3d, map: MapDef, keepSky: KeepSky | undefined, steady: boolean, perf?: { load(): void }): BoardView;
}

/** True when this browser can draw the look (WebGL 2). */
export function supported(): boolean {
  try {
    return !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
}

/** `night` asks for the spike under the night light (?look=3d&sky=night), for review: no Meadow level is a night level yet. */
export async function loadLook3d(night = false): Promise<Look3d> {
  // The figure study (?figure= and ?scale=): read once for the visit, stored nowhere.
  // ?towers=all: the scenario with all six towers (milestone 61b), while they are being built.
  const scenario = new URLSearchParams(location.search).get('towers') === 'all' ? CAST_LEVEL : SPIKE_LEVEL;
  const study = parseStudy(location.search);
  applyStudy(study, TOWER_KINDS, ENEMY_KINDS);
  // Only what this level can show is fetched; the display's own frame interval is measured meanwhile, before anything is drawn.
  const [assets, displayMs]: [Look3dAssets, number] = await Promise.all([loadAssets(modelsFor(scenario)), measureDisplay()]);
  // The setting chosen for this visit (by measured speed, or pinned from the ?perf=1 readout). Never stored.
  const chosen: { quality: Quality; pinned: boolean } = { quality: 'full', pinned: false };
  return {
    level: night ? { ...scenario, keepSky: 'night storm' } : scenario,
    layout: (base, scene) => new Layout3d(base, scene),
    view: (canvas, layout, map, keepSky, steady, perf) => new BoardView(canvas, layout, map, assets, {
      sky: skyFor(keepSky),
      quality: chosen.quality,
      pinned: chosen.pinned,
      onQuality: (quality, pinned) => {
        chosen.quality = quality;
        chosen.pinned = pinned;
      },
      steady,
      displayMs,
      perf,
    }),
  };
}
