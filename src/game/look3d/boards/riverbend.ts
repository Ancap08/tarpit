// Milestone 62: Riverbend in the 3D look. Lush river country: the road
// arches over a river that rises in a pool under the bridge and runs south
// off the board. Oaks, birches and willows around it, reeds and lilies in
// the shallows. Pieces are from the Riverbend kit
// (scripts/art/m62_riverbend_kit.py).
import { MAP_HEIGHT, RIVER, type MapDef } from '../../../sim';
import { PATH_WIDTH } from '../../draw/map';
import type { LayoutKind } from '../../layout';
import { BOARD_CAMERA, PORTRAIT_CAMERA, type CameraSpec } from '../camera';
import { inWater, mulberry, waterShapes, type GroundKind } from '../ground';
import type { BoardKind, Laid } from '../tables';
import { openGround, settlement, shades, undergrowth, wood, type Spot } from './lay';

function riverbendScenery(map: MapDef, kind: LayoutKind, camera: CameraSpec = CAMERAS[kind]): Laid[] {
  const rand = mulberry(2727);
  const rivers = waterShapes(map);
  // Nothing of the wood stands in the river or on its banks where it runs on past the board.
  const river = (x: number, y: number, margin: number): boolean => rivers.some((w) => x > w.left - margin && x < w.right + margin && y > w.top - margin && y < w.bottom + margin);
  const trees = wood(rand, kind, camera, [
    { piece: 'OakA', height: 84, reach: 42, share: 0.3 },
    { piece: 'OakB', height: 78, reach: 42, share: 0.22 },
    { piece: 'Birch', height: 88, reach: 24, share: 0.2 },
    { piece: 'Willow', height: 70, reach: 50, share: 0.08 },
    { piece: 'Spruce', height: 96, reach: 34, share: 0.12 },
  ], 190, 36, (x, y) => openGround(map, x, y, 26) && !river(x, y, 44));
  const laid: Laid[] = [...trees.laid];
  laid.push(...undergrowth(rand, camera, [
    { piece: 'Bush', height: 17, reach: 24, share: 0.45, most: 80 },
    { piece: 'BerryBush', height: 17, reach: 22, share: 0.25, most: 50 },
    { piece: 'Rock', height: 13, reach: 14, share: 0.3, most: 36 },
  ], (x, y) => openGround(map, x, y, 10) && !river(x, y, 12) && !trees.trunks.some((p) => Math.hypot(p.x - x, p.y - y) < 20)));

  const reeds: Spot[] = [], stones: Spot[] = [], lilies: Spot[] = [], willows: Spot[] = [];
  for (const w of rivers) {
    // Reeds stand in the shallows, a little inside each bank, so they hide water and not the grass beside it.
    const head = w.roundTop ? w.top + 30 : w.top, foot = Math.min(w.bottom, MAP_HEIGHT + 150);
    for (const x of [w.left + 4, w.right - 4]) {
      for (let y = head + rand() * 20; y < foot; y += 22 + rand() * 30) {
        if (rand() < 0.3) continue;
        reeds.push({ x: x + (rand() - 0.5) * 3, y, turn: rand() * Math.PI * 2, scale: 0.8 + rand() * 0.35 });
        if (rand() < 0.5) stones.push({ x: x < (w.left + w.right) / 2 ? w.left - 2 : w.right + 2, y: y + 8 + rand() * 8, turn: rand() * Math.PI * 2, scale: 0.8 + rand() * 0.5 });
      }
    }
    for (let i = 0; i < 9; i++) {
      const side = i % 2 ? w.right - 16 - rand() * 14 : w.left + 16 + rand() * 14, y = head + 6 + rand() * (foot - head - 40);
      if (inWater(w, side, y, 10)) lilies.push({ x: side, y, turn: rand() * Math.PI * 2, scale: 0.8 + rand() * 0.5 });
    }
    // Willows lean over the river where it leaves the board. From the south (the landscape camera's side) they would hide the board.
    if (kind === 'portrait' && !w.roundBottom) {
      for (let y = MAP_HEIGHT + 46; y < MAP_HEIGHT + 420; y += 74 + rand() * 30) {
        const spot = { x: (rand() < 0.5 ? w.left - 40 : w.right + 40) + (rand() - 0.5) * 12, y, turn: rand() * Math.PI * 2, scale: 0.9 + rand() * 0.3 };
        if (!shades(camera, spot.x, spot.y, 50 * spot.scale, 70 * spot.scale)) willows.push(spot);
      }
    }
  }
  laid.push(
    { piece: 'Reeds', height: 16, spots: reeds, thins: false },
    { piece: 'BankStone', span: 13, spots: stones, thins: false },
    { piece: 'Lily', span: 20, spots: lilies, thins: false },
    { piece: 'Willow', height: 70, spots: willows, thins: false },
  );

  // The original Riverbend bridge spans the head of its river. Coastal inlets have no bridges.
  const road = map.path;
  const bridges: Spot[] = [];
  for (const [index, w] of rivers.entries()) {
    if (map.water?.[index] !== RIVER) continue;
    const mid = (w.left + w.right) / 2;
    for (let i = 1; i < road.length; i++) {
      const a = road[i - 1], b = road[i];
      if (a.y === b.y && Math.min(a.x, b.x) < w.left && Math.max(a.x, b.x) > w.right && a.y < w.top) bridges.push({ x: mid, y: a.y, turn: 0, scale: 1 });
    }
  }
  laid.push({ piece: 'Bridge', span: 120, spots: bridges, thins: false, carriesRoad: true });
  laid.push(...settlement(map));
  return laid;
}

const GROUND: GroundKind = {
  grass: {
    base: '#55803f',
    patches: ['#659448', '#4b7538', '#5d8c44', '#467036', '#6f9c4e'],
    blades: ['#76a655', '#456c34', '#82b05c', '#507c3b', '#3a6030'],
  },
  trail: {
    trodden: { width: PATH_WIDTH + 10, colour: 'rgba(64, 90, 48, 0.5)' },
    // No wider than the path strip: Riverbend has build cells whose edge is the strip's edge.
    bank: { width: PATH_WIDTH, colour: '#84693f' },
    earth: { width: PATH_WIDTH - 5, colour: '#b39162' },
    crown: { width: PATH_WIDTH - 18, colour: 'rgba(200, 172, 128, 0.55)' },
    dark: '112, 90, 58',
    light: '222, 200, 158',
    rut: '104, 82, 52',
    stones: ['#a39d90', '#8a8478', '#b8b09e', '#77746b'],
    verge: PATH_WIDTH / 2,
  },
  flowers: ['#f4ecc0', '#f0c84a', '#e8e4f2', '#b9a4e0'],
  water: {
    deep: '#3f86ad',
    shallow: '#86c6c8',
    glint: '#eaf8f6',
    bank: '#7b6a48',
    bankStones: ['#8b8f88', '#6f7672', '#a3a69c', '#5d6763'],
    flow: 0.16,
  },
};

// Every board is the same 960 x 480 and is framed the same way; Riverbend's haze starts a little nearer, for the damp air over the river.
const CAMERAS: Record<LayoutKind, CameraSpec> = {
  landscape: { ...BOARD_CAMERA, haze: { near: 1040, far: 1775 } },
  portrait: { ...PORTRAIT_CAMERA, haze: { near: 2700, far: 3650 } },
};

export const RIVERBEND: BoardKind = {
  kit: 'riverbendKit',
  ground: GROUND,
  cameras: CAMERAS,
  cells: [{ col: 3, row: 10 }, { col: 10, row: 6 }, { col: 12, row: 4 }, { col: 17, row: 4 }, { col: 19, row: 7 }, { col: 24, row: 10 }],
  scenery: riverbendScenery,
};
