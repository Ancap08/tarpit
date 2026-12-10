// The 3D look's chunk. The main bundle imports this file only with
// import(): for ?look=3d's review scenario, and (milestone 65) for a game in
// the 3D look, the title's choice or the default.
import { isMapId, levelMap, type Cell, type DrawnMapId, type FieldMapId, type KeepSky, type LevelDef, type MapDef } from '../../sim';
import type { Layout } from '../layout';
import { loadAssets, type Look3dAssets } from './assets';
import { Layout3d } from './camera';
import { castLevel } from './castScenario';
import { paradeLevel } from './paradeScenario';
import { raisedGround } from './rise';
import { measureDisplay, type Quality } from './gauge';
import { modelsFor } from './needs';
import { spikeLevel } from './scenario';
import { skyFor } from './sky';
import { BOARDS } from './tables';
import { BoardView } from './view';
import { boardOf, viewOf } from './citadel/board';
import { sidewaysName } from './citadel/sideways';
import { CITADEL_RELIEF } from './citadel/relief';
import { parseWorld } from './world';

export type { BoardView, CastState, UiMarks, ViewState } from './view';
export type { Layout3d } from './camera';
export type { Quality } from './gauge';
export type { AimMark } from './fx';
export type { Contrast } from './contrast';

/** What GameScene is started with for a 3D game. */
export interface Look3d {
  level: LevelDef;
  /** Milestone 65: true for a review scenario (?look=3d), false for a campaign level or free play, whose results are kept. */
  scenario: boolean;
  /** The board's six build cells beside its road: the ?perf=1 load builds on them. */
  cells: readonly Cell[];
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

/**
 * The board asked for by ?board=: a map the look has a table entry for, or
 * Meadow. `pass` (the Mountain Pass, a campaign board outside MAP_IDS) is
 * reachable here for review from milestone 70.
 */
export function boardFor(asked: string | null): FieldMapId {
  return (isMapId(asked) || asked === 'pass') && BOARDS[asked] ? asked : 'meadow';
}

/**
 * `night` asks for the spike under the night light (?look=3d&sky=night), for
 * review: no level on these boards is a night level yet. `asked` is the
 * board (?board=riverbend); without one it is Meadow. `camera` names a
 * landscape angle under review (?camera=a, milestone 63); without one it is
 * the board's own.
 */
export async function loadLook3d(night = false, asked: string | null = null, camera: string | null = null): Promise<Look3d> {
  const id = boardFor(asked);
  // ?towers=all: the scenario with all six towers (milestone 61b), on the same board.
  const query = new URLSearchParams(location.search);
  // ?enemies=all: that scenario with every enemy the look can draw (milestone 63).
  const level = query.get('enemies') === 'all' ? paradeLevel(id) : query.get('towers') === 'all' ? castLevel(id) : spikeLevel(id);
  return build(night ? { ...level, keepSky: 'night storm' } : level, id, modelsFor(level), camera, true);
}

/** True when the look has a board for `map` (not the Old Keep, milestone 65; the citadel from its step C3, in grey). */
export function hasBoard(map: string): map is DrawnMapId {
  return map === 'citadel' || ((isMapId(map) || map === 'pass') && !!BOARDS[map as FieldMapId]);
}

/**
 * Milestone 65: a game in the 3D look, a campaign `level` or free play on
 * `map` (no level: every tower, enemy and special may appear, so all their
 * models are fetched). The review switches still apply (?camera=, ?was=, ...).
 */
export async function loadLook3dGame(level: LevelDef | undefined, map: DrawnMapId): Promise<Look3d> {
  const id = level && level.map !== 'keep' ? level.map : map;
  if (!hasBoard(id)) throw new Error(`The 3D look has no board for ${id}`);
  const camera = new URLSearchParams(location.search).get('camera');
  // The citadel is played only as level 31, never in free play.
  if (level) return build(level, id, modelsFor(level), camera, false);
  if (id === 'citadel') throw new Error('The citadel has no free play');
  const models = [...new Set([...modelsFor(castLevel(id)), ...modelsFor(paradeLevel(id))])].sort();
  return build({ ...spikeLevel(id), map: id }, id, models, camera, false);
}

async function build(level: LevelDef, id: DrawnMapId, models: ReturnType<typeof modelsFor>, camera: string | null, scenario: boolean): Promise<Look3d> {
  const board = boardOf(id)!;
  // Citadel step C3: its ground at several heights; upright, its own camera (cameraOf).
  const relief = id === 'citadel' ? CITADEL_RELIEF : undefined;
  // Level 31 on a phone on its side: the camera under review asked for by &lcam= (citadel/sideways.ts), read once, stored nowhere.
  const lcam = sidewaysName(new URLSearchParams(location.search).get('lcam'));
  // Milestone 63's review switches (?was=, ?grade= and ?bleed=): read once, stored nowhere.
  const world = parseWorld(location.search);
  // Only the board's kit and what this level can show is fetched; the display's own frame interval is measured meanwhile, before anything is drawn.
  const [assets, displayMs]: [Look3dAssets, number] = await Promise.all([loadAssets(models, board.kit), measureDisplay()]);
  // The setting chosen for this visit (by measured speed, or pinned from the ?perf=1 readout). Never stored.
  const chosen: { quality: Quality; pinned: boolean } = { quality: 'full', pinned: false };
  // Milestone 70: the board's raised ground, if it has any, on the map this level is played on.
  const raised = relief ? undefined : raisedGround(board, levelMap(level));
  return {
    level,
    scenario,
    cells: board.cells,
    layout: (base, scene) => {
      const { spec, view } = viewOf(id, base, camera, lcam);
      return new Layout3d(base, scene, spec, raised, relief, view);
    },
    view: (canvas, layout, map, keepSky, steady, perf) => new BoardView(canvas, layout, map, assets, {
      sky: skyFor(keepSky),
      world,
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
