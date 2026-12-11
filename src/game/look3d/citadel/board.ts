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
import { fitSideways, SIDEWAYS_CAMERA } from './sideways';
import { isTierBoard, type TierMapId } from '../../../sim';
import { TIER_LANDSCAPE, TIER_UPRIGHT, tierPicture } from './tierCameras';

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

/**
 * Step T1 of the citadel's tiers: level 32's board (tier two), in grey. Its ground and works are drawn by
 * tierTwoMesh.ts from the rules' ground as plain shaded shapes; no kit piece is laid, and the board fetches the
 * shared citadel kit without tier one's layout (assets.ts). Seen through the tiers' own cameras (tierCameras.ts, step F1; viewOf).
 * Its six cells, beside the road on the berm, the middle shelf and a wall spot, are the ?perf=1 load's.
 */
export const TIER_TWO_BOARD: BoardKind = {
  kit: 'citadelKit',
  ground: MEADOW.ground,
  cameras: { landscape: BOARD_CAMERA, portrait: PORTRAIT_CAMERA },
  cells: [{ col: 16, row: 4 }, { col: 19, row: 4 }, { col: 14, row: 9 }, { col: 16, row: 8 }, { col: 10, row: 9 }, { col: 16, row: 3 }],
  scenery: () => [],
};

/** Steps T2 and T3: levels 33 to 35 (tiers three to five), as tier two; their ?perf=1 cells are their own open cells. */
const TIER_BOARD_KINDS: Readonly<Record<TierMapId, BoardKind>> = {
  citadel2: TIER_TWO_BOARD,
  citadel3: { ...TIER_TWO_BOARD, cells: [{ col: 16, row: 4 }, { col: 19, row: 4 }, { col: 5, row: 9 }, { col: 23, row: 12 }, { col: 6, row: 12 }, { col: 16, row: 6 }] },
  citadel4: { ...TIER_TWO_BOARD, cells: [{ col: 23, row: 4 }, { col: 25, row: 3 }, { col: 8, row: 8 }, { col: 15, row: 12 }, { col: 10, row: 9 }, { col: 19, row: 6 }] },
  citadel5: { ...TIER_TWO_BOARD, cells: [{ col: 16, row: 4 }, { col: 19, row: 4 }, { col: 12, row: 8 }, { col: 20, row: 9 }, { col: 14, row: 12 }, { col: 17, row: 6 }] },
};

/** The 3D look's board for a map: a BOARDS entry, or a citadel tier's. */
export function boardOf(id: string): BoardKind | undefined {
  return id === 'citadel' ? CITADEL_BOARD : isTierBoard(id) ? TIER_BOARD_KINDS[id] : BOARDS[id];
}

/**
 * The camera board `id` is seen through: `landscape` (the desktop and a phone
 * sideways) or upright. `camera` is ?camera= (the landscape review candidates,
 * candidates.ts). Upright, the citadel has its own camera; every other board
 * keeps its portrait one.
 */
export function cameraOf(id: string, landscape: boolean, camera: string | null): CameraSpec {
  const board = boardOf(id)!;
  // Step F1: the citadel's tiers have cameras of their own (tierCameras.ts); ?camera= does not apply to them.
  if (isTierBoard(id)) return landscape ? TIER_LANDSCAPE : TIER_UPRIGHT;
  if (landscape) return landscapeCamera(camera, board.cameras.landscape);
  return id === 'citadel' ? CITADEL_UPRIGHT : board.cameras.portrait;
}

/**
 * The camera `base` is seen through, and its own view rect where it has one.
 * Level 31 on a phone on its side (the floating layout, which has a frame) is
 * seen through SIDEWAYS_CAMERA (the owner's choice, c, 2026-12-09), fitted to
 * the canvas by fitSideways(). Every other board, the desktop and tablets
 * (no frame) and upright are cameraOf()'s.
 */
export function viewOf(id: string, base: Layout, camera: string | null): { spec: CameraSpec; view?: Rect } {
  if (id === 'citadel' && base.kind === 'landscape' && base.frame) return { spec: SIDEWAYS_CAMERA, view: fitSideways(SIDEWAYS_CAMERA, base) };
  // Step F1: the citadel's tiers (levels 32 to 35) in every layout are seen through their own cameras, each picture
  // fitted to the room the layout leaves (tierCameras.ts). Until then they had the shared board cameras, and only on a
  // phone on its side was the picture fitted (step T1).
  if (isTierBoard(id)) return tierPicture(id, base);
  return { spec: cameraOf(id, base.kind === 'landscape', camera) };
}
