// Citadel step C3: level 31's board in the 3D look. It is kept out of
// tables.ts BOARDS: its ground stands at several heights (relief.ts) and, from
// step C5, its art is laid from a layout file of its own (art.ts), not from
// scenery() and the painted flat patch, so the rules every BOARDS entry is held
// to (boards.test.ts) are not its rules; e2e/look3d-citadel-art.spec.ts holds
// its own. index.ts and view.ts reach it through boardOf().
import type { Rect } from '../../../sim';
import type { Layout } from '../../layout';
import type { CameraSpec } from '../camera';
import { BOARD_CAMERA, PORTRAIT_CAMERA } from '../camera';
import { MEADOW } from '../boards/meadow';
import { landscapeCamera } from '../candidates';
import { BOARDS, type BoardKind } from '../tables';
import { CITADEL_CELLS } from './relief';
import { fitSideways, SIDEWAYS_CANDIDATES, type SidewaysName } from './sideways';

/**
 * Level 31's upright (portrait phone) camera, chosen by the owner on 2026-12-09
 * from four that were under review (a, the standard portrait camera; b, round
 * four's, the standard one panned east; c; and d). The `&cam=` review switch is
 * gone: this is the only one. The history is in docs/review/citadel-c3/README.md.
 *
 * Found by a search around c, which looked up the road from the south-east
 * toward the gate: 49 degrees above the horizon (the standard camera is 60),
 * turned 5 degrees, through a 20 degree lens; framed so the gate plate and
 * Repair fit above every tower and the road. No camera that looks up the road
 * at 50 degrees or less sees the whole yard: the gatehouse (116 px over the
 * plateau, its drums 144) hides about 100 px of road behind it. This one sees
 * the yard from 170 px past the gate to its end. relief.test.ts holds every
 * cell's taps and the gate's view under it.
 */
export const CITADEL_UPRIGHT: CameraSpec = {
  fov: 20, position: { x: 2277, y: 2075, z: 397 }, target: { x: 480, y: 0, z: 240 }, haze: PORTRAIT_CAMERA.haze,
};

export const CITADEL_BOARD: BoardKind = {
  // Step C5: the citadel's shared kit, and with it tier one's layout (assets.ts LAYOUT_URLS).
  kit: 'citadelKit',
  ground: MEADOW.ground,
  cameras: { landscape: BOARD_CAMERA, portrait: PORTRAIT_CAMERA },
  cells: CITADEL_CELLS.filter((c) => !c.high).map((c) => c.cell),
  scenery: () => [],
};

/** The 3D look's board for a map: a BOARDS entry, or the citadel's. */
export function boardOf(id: string): BoardKind | undefined {
  return id === 'citadel' ? CITADEL_BOARD : BOARDS[id];
}

/**
 * The camera board `id` is seen through: `landscape` (the desktop and a phone
 * sideways) or upright. `camera` is ?camera= (the landscape review candidates,
 * candidates.ts). Upright, the citadel has its own camera; every other board
 * keeps its portrait one.
 */
export function cameraOf(id: string, landscape: boolean, camera: string | null): CameraSpec {
  const board = boardOf(id)!;
  if (landscape) return landscapeCamera(camera, board.cameras.landscape);
  return id === 'citadel' ? CITADEL_UPRIGHT : board.cameras.portrait;
}

/**
 * The camera `base` is seen through, and its own view rect where it has one.
 * On level 31 on a phone on its side (the floating layout, which has a frame)
 * `lcam` (&lcam=, sideways.ts) picks one of the cameras under review, fitted
 * to the canvas by fitSideways(); `a` is today's shared camera. Every other
 * board, the desktop and tablets (no frame) and upright are cameraOf()'s.
 */
export function viewOf(id: string, base: Layout, camera: string | null, lcam: SidewaysName = 'a'): { spec: CameraSpec; view?: Rect } {
  const candidate = id === 'citadel' && base.kind === 'landscape' && base.frame && lcam !== 'a' ? SIDEWAYS_CANDIDATES[lcam] : undefined;
  if (!candidate) return { spec: cameraOf(id, base.kind === 'landscape', camera) };
  return { spec: candidate.spec, view: fitSideways(candidate.spec, base) };
}
