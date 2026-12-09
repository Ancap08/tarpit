// Citadel step C3: level 31's board in the 3D look, in grey. It is kept out of
// tables.ts BOARDS: it has no kit pieces, no painted ground and no scenery,
// and the rules every BOARDS entry is held to (boards.test.ts) are for boards
// of that kind. index.ts and view.ts reach it through boardOf().
import type { CameraSpec } from '../camera';
import { BOARD_CAMERA, PORTRAIT_CAMERA } from '../camera';
import { MEADOW } from '../boards/meadow';
import { landscapeCamera } from '../candidates';
import { BOARDS, type BoardKind } from '../tables';
import { CITADEL_CELLS } from './relief';

/**
 * The upright cameras under review (`&cam=a|b|c|d` on level 31, upright only;
 * Kyle found both stills' views too far overhead):
 * a, the game's standard portrait camera (the default);
 * b, round four's own: the standard one panned 120 px east;
 * c, lower and more tilted, looking up the road toward the wall and gate,
 * with the whole road, the ten cells and the gate on screen (relief.test.ts
 * holds every cell's taps and the gate's view under all four);
 * d, c raised and turned a little to see more of the yard behind the gatehouse.
 */
export const CITADEL_UPRIGHT: Record<'a' | 'b' | 'c' | 'd', CameraSpec> = {
  a: PORTRAIT_CAMERA,
  b: { ...PORTRAIT_CAMERA, position: { x: 1737.5, y: 2108.8, z: 240 }, target: { x: 520, y: 0, z: 240 } },
  // Found by a search (docs/review/citadel-c3/README.md): 42 degrees above the horizon (a and b are 60), turned
  // 16 degrees to look up the road from the south-east toward the gate, through a 20 degree lens; framed so the
  // gate plate and Repair fit above every tower and the road.
  c: { fov: 20, position: { x: 2250, y: 1639, z: 722 }, target: { x: 500, y: 0, z: 220 }, haze: PORTRAIT_CAMERA.haze },
  // c tuned to show more of the yard (docs/review/citadel-c3/README.md): 49 degrees above the horizon, turned 5
  // degrees, the same 20 degree lens. No camera that looks up the road at 50 degrees or less sees the whole yard:
  // the gatehouse (116 px over the plateau, its drums 144) hides about 100 px of road behind it. d sees the yard
  // from 168 px past the gate to its end, where c sees only the last 25 px; c sees more of the gate's passage.
  d: { fov: 20, position: { x: 2277, y: 2075, z: 397 }, target: { x: 480, y: 0, z: 240 }, haze: PORTRAIT_CAMERA.haze },
};

export type UprightChoice = keyof typeof CITADEL_UPRIGHT;

/** The upright camera asked for by `&cam=`; a when none or another value is given. */
export function uprightChoice(search: string): UprightChoice {
  const asked = new URLSearchParams(search).get('cam');
  return asked === 'b' || asked === 'c' || asked === 'd' ? asked : 'a';
}

export const CITADEL_BOARD: BoardKind = {
  // A kit must be fetched for the look to load; Meadow's is the smallest. None of it is laid.
  kit: 'meadowKit',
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
 * candidates.ts). `search` is the page's query: its `&cam=` picks the upright
 * camera on the citadel and nowhere else (cameraOf.test.ts).
 */
export function cameraOf(id: string, landscape: boolean, camera: string | null, search: string): CameraSpec {
  const board = boardOf(id)!;
  if (landscape) return landscapeCamera(camera, board.cameras.landscape);
  return id === 'citadel' ? CITADEL_UPRIGHT[uprightChoice(search)] : board.cameras.portrait;
}
