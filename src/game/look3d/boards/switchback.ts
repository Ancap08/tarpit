// Milestone 62: Switchback in the 3D look. Dry upland: the road doubles back
// on itself across thin olive grass with pale stone showing through, dark
// spruces and pines around it and crags behind them. Pieces are from the
// Switchback kit (scripts/art/m62_switchback_kit.py).
import { MAP_WIDTH, type MapDef } from '../../../sim';
import { PATH_WIDTH } from '../../draw/map';
import type { LayoutKind } from '../../layout';
import { BOARD_CAMERA, PORTRAIT_CAMERA, type CameraSpec } from '../camera';
import { mulberry, type GroundKind } from '../ground';
import type { BoardKind, Laid } from '../tables';
import { cameraSide, depthOf, openGround, settlement, shades, undergrowth, wood, type Spot } from './lay';

function switchbackScenery(map: MapDef, kind: LayoutKind, camera: CameraSpec = CAMERAS[kind]): Laid[] {
  const rand = mulberry(6200);
  // Crags stand back from the board, behind the first trees: the hills the road climbs out of.
  const crags: Spot[] = [];
  for (let i = 0; i < 900 && crags.length < 13; i++) {
    const x = -520 + rand() * (MAP_WIDTH + 1040), y = -470 + rand() * 900;
    const depth = depthOf({ x, y });
    if (depth < 110 || cameraSide(kind, x, y) || !openGround(map, x, y, 26) || crags.some((p) => Math.hypot(p.x - x, p.y - y) < 150)) continue;
    const turn = rand() * Math.PI * 2, scale = 0.75 + rand() * 0.6;
    if (!shades(camera, x, y, 50 * scale, 150 * scale)) crags.push({ x, y, turn, scale });
  }
  const clearOfCrags = (x: number, y: number, gap: number): boolean => !crags.some((p) => Math.hypot(p.x - x, p.y - y) < gap);
  // A thinner wood than Meadow's: the ground shows between the trees.
  const trees = wood(rand, kind, camera, [
    { piece: 'Spruce', height: 96, reach: 34, share: 0.52 },
    { piece: 'Pine', height: 118, reach: 30, share: 0.38 },
    { piece: 'OakA', height: 80, reach: 40, share: 0.1 },
  ], 120, 46, (x, y) => openGround(map, x, y, 26) && clearOfCrags(x, y, 62));
  const laid: Laid[] = [...trees.laid, { piece: 'Crag', height: 150, spots: crags, thins: false }];
  laid.push(...undergrowth(rand, camera, [
    { piece: 'Gorse', height: 16, reach: 18, share: 0.34, most: 70 },
    { piece: 'Boulder', height: 26, reach: 27, share: 0.2, most: 34 },
    { piece: 'Outcrop', height: 9, reach: 24, share: 0.2, most: 34 },
    { piece: 'Rock', height: 13, reach: 14, share: 0.14, most: 30 },
    { piece: 'Bush', height: 17, reach: 24, share: 0.12, most: 24 },
  ], (x, y) => openGround(map, x, y, 12) && clearOfCrags(x, y, 50) && !trees.trunks.some((p) => Math.hypot(p.x - x, p.y - y) < 22)));
  // Waymarkers where the road comes out of the hills and where it reaches the town.
  const start = map.path[0], exit = map.path[map.path.length - 1];
  laid.push({ piece: 'Cairn', height: 20, thins: false, spots: [
    { x: start.x - 22, y: start.y - 40, turn: 0.4, scale: 1 },
    { x: start.x - 30, y: start.y + 42, turn: 2.1, scale: 0.85 },
    { x: exit.x + 8, y: exit.y + 44, turn: 1.2, scale: 0.9 },
  ] });
  laid.push(...settlement(map));
  return laid;
}

const GROUND: GroundKind = {
  grass: {
    base: '#6f7f42',
    patches: ['#7f8c4a', '#65743b', '#788446', '#5e6c38', '#8a9452'],
    blades: ['#8f9c58', '#5a6a36', '#9aa55f', '#6a783e', '#4f5e31'],
  },
  trail: {
    trodden: { width: PATH_WIDTH + 10, colour: 'rgba(96, 98, 58, 0.5)' },
    // No wider than the path strip, as on Riverbend.
    bank: { width: PATH_WIDTH, colour: '#8f8263' },
    earth: { width: PATH_WIDTH - 5, colour: '#c9bb97' },
    crown: { width: PATH_WIDTH - 18, colour: 'rgba(222, 211, 180, 0.55)' },
    dark: '134, 120, 90',
    light: '238, 228, 200',
    rut: '128, 114, 86',
    stones: ['#b9b5a8', '#9d998c', '#cdc7b6', '#8b887d'],
    verge: PATH_WIDTH / 2,
  },
  flowers: ['#f0e6b4', '#e8c64a', '#d9d2c0', '#c9a0c8'],
  stone: { patches: 46, colours: ['#c9c7b8', '#b7b6a8', '#d8d5c5', '#a9a99b'], shade: 'rgba(60, 62, 44, 0.45)' },
};

// Framed as every board is; the upland air is clearer, so its haze starts further off.
const CAMERAS: Record<LayoutKind, CameraSpec> = {
  landscape: { ...BOARD_CAMERA, haze: { near: 1170, far: 1950 } },
  portrait: { ...PORTRAIT_CAMERA, haze: { near: 2850, far: 3850 } },
};

export const SWITCHBACK: BoardKind = {
  kit: 'switchbackKit',
  ground: GROUND,
  cameras: CAMERAS,
  cells: [{ col: 4, row: 4 }, { col: 12, row: 4 }, { col: 12, row: 7 }, { col: 15, row: 7 }, { col: 14, row: 10 }, { col: 22, row: 10 }],
  scenery: switchbackScenery,
};
