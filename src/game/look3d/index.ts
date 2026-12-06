// Milestone 60: the 3D look's chunk. The main bundle imports this file only
// with import(), and only when the page was opened with ?look=3d.
import type { MapDef } from '../../sim';
import { loadAssets, type Look3dAssets } from './assets';
import { Layout3d } from './camera';
import { SPIKE_LEVEL } from './scenario';
import { BoardView } from './view';

export type { BoardView, UiMarks, ViewState } from './view';

/** What GameScene is started with for a 3D game. */
export interface Look3d {
  level: typeof SPIKE_LEVEL;
  layout(): Layout3d;
  view(canvas: HTMLCanvasElement, layout: Layout3d, map: MapDef): BoardView;
}

/** True when this browser can draw the look (WebGL 2). */
export function supported(): boolean {
  try {
    return !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
}

export async function loadLook3d(): Promise<Look3d> {
  const assets: Look3dAssets = await loadAssets();
  return {
    level: SPIKE_LEVEL,
    layout: () => new Layout3d(),
    view: (canvas, layout, map) => new BoardView(canvas, layout, map, assets),
  };
}
