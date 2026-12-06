// Meadow in the 3D look: trees around the board, the cave at the trail's
// start and the town at its end. Pieces are from the Meadow kit
// (scripts/art/m60_meadow_kit.py).
import { MAP_HEIGHT, MAP_WIDTH, type MapDef, type Point } from '../../../sim';
import { PATH_WIDTH } from '../../draw/map';
import type { LayoutKind } from '../../layout';
import { BOARD_CAMERAS, type CameraSpec } from '../camera';
import { mulberry, TRAIL_OVERRUN, type GroundKind } from '../ground';
import type { BoardKind, Laid } from '../tables';
import { settlement, shades } from './lay';

type Spot = { x: number; y: number; turn: number; scale: number };

/** Most trees drawn. They are laid nearest the board first, so a thinner wood keeps its front rows. */
const TREES = 150;

function meadowScenery(map: MapDef, kind: LayoutKind, camera: CameraSpec = BOARD_CAMERAS[kind]): Laid[] {
  const rand = mulberry(1960);
  const path = map.path;
  const start = path[0], exit = path[path.length - 1];
  const town = { x: MAP_WIDTH - 20, y: exit.y - 190, width: 420, height: 330 };
  const open = (x: number, y: number, margin: number): boolean => {
    if (x > -margin && x < MAP_WIDTH + margin && y > -margin && y < MAP_HEIGHT + margin) return false;
    if (x <= 0 && x > -TRAIL_OVERRUN - 90 && Math.abs(y - start.y) < 62) return false;
    if (x >= MAP_WIDTH && Math.abs(y - exit.y) < 46) return false;
    return !(x > town.x && x < town.x + town.width && y > town.y && y < town.y + town.height);
  };
  const depthOf = (p: Point): number => Math.max(-p.x, p.x - MAP_WIDTH, -p.y, p.y - MAP_HEIGHT, 0);
  const kinds = ['Spruce', 'OakA', 'OakB', 'Birch'] as const;
  const placed: (Spot & { kind: (typeof kinds)[number] })[] = [];
  // The wood stands on three sides of each camera's picture. A tree on the
  // camera's own side would stand between it and the board: south in
  // landscape, east (past the town) in portrait.
  const inTheWay = (x: number, y: number): boolean => (kind === 'landscape' ? y > MAP_HEIGHT + 24 : x > MAP_WIDTH + 24);
  for (let i = 0; i < 4200 && placed.length < TREES + 60; i++) {
    const x = -520 + rand() * (MAP_WIDTH + 1040), y = -480 + rand() * (MAP_HEIGHT + 960);
    const depth = depthOf({ x, y });
    if (inTheWay(x, y) || !open(x, y, 26) || placed.some((p) => Math.hypot(p.x - x, p.y - y) < 34 + depth * 0.04)) continue;
    const pick = rand();
    placed.push({ x, y, turn: rand() * Math.PI * 2, scale: 0.8 + rand() * 0.5, kind: pick < 0.46 ? 'Spruce' : pick < 0.68 ? 'OakA' : pick < 0.86 ? 'OakB' : 'Birch' });
  }
  placed.sort((a, b) => depthOf(a) - depthOf(b));
  const heights = { Spruce: 96, OakA: 84, OakB: 78, Birch: 88 };
  // How wide each spreads about its foot. A tree or bush that would stand between the camera and the board is left out (milestone 62); the rest stand where they did.
  const reach = { Spruce: 34, OakA: 42, OakB: 42, Birch: 24, Bush: 24, BerryBush: 22, Rock: 14 };
  const clear = (piece: keyof typeof reach, height: number) => (p: Spot): boolean => !shades(camera, p.x, p.y, reach[piece] * p.scale, height * p.scale);
  const laid: Laid[] = kinds.map((kind) => ({ piece: kind, height: heights[kind], spots: placed.filter((p) => p.kind === kind).filter(clear(kind, heights[kind])), thins: true }));

  const low: Record<'Bush' | 'BerryBush' | 'Rock', Spot[]> = { Bush: [], BerryBush: [], Rock: [] };
  for (let i = 0; i < 1100; i++) {
    const x = -260 + rand() * (MAP_WIDTH + 520), y = -330 + rand() * (MAP_HEIGHT + 600);
    if (!open(x, y, 10) || placed.some((p) => Math.hypot(p.x - x, p.y - y) < 20)) continue;
    const pick = rand();
    low[pick < 0.5 ? 'Bush' : pick < 0.75 ? 'BerryBush' : 'Rock'].push({ x, y, turn: rand() * Math.PI * 2, scale: 0.7 + rand() * 0.6 });
  }
  laid.push(
    { piece: 'Bush', height: 17, spots: low.Bush.slice(0, 90).filter(clear('Bush', 17)), thins: true },
    { piece: 'BerryBush', height: 17, spots: low.BerryBush.slice(0, 50).filter(clear('BerryBush', 17)), thins: true },
    { piece: 'Rock', height: 13, spots: low.Rock.slice(0, 44).filter(clear('Rock', 13)), thins: true },
  );

  laid.push(...settlement(map));
  return laid;
}

const GROUND: GroundKind = {
  grass: {
    base: '#5c8040',
    patches: ['#6a9148', '#527638', '#648a42', '#4d7036', '#73994c'],
    blades: ['#7aa353', '#4a6c33', '#86ad5a', '#557b3a', '#3f6030'],
  },
  trail: {
    trodden: { width: PATH_WIDTH + 12, colour: 'rgba(70, 92, 48, 0.55)' },
    bank: { width: PATH_WIDTH + 3, colour: '#8a7048' },
    earth: { width: PATH_WIDTH - 3, colour: '#b89868' },
    crown: { width: PATH_WIDTH - 16, colour: 'rgba(203, 176, 132, 0.55)' },
    dark: '120, 96, 62',
    light: '226, 204, 160',
    rut: '112, 88, 56',
    stones: ['#a9a294', '#8f897c', '#bdb5a2', '#7d7a70'],
    verge: PATH_WIDTH / 2 + 3,
  },
  flowers: ['#f4ecc0', '#f0c84a', '#e8e4f2', '#d98fb0'],
};

export const MEADOW: BoardKind = {
  kit: 'meadowKit',
  ground: GROUND,
  cameras: BOARD_CAMERAS,
  cells: [{ col: 3, row: 5 }, { col: 6, row: 4 }, { col: 11, row: 5 }, { col: 14, row: 9 }, { col: 19, row: 10 }, { col: 22, row: 8 }],
  scenery: meadowScenery,
};
