// Meadow in the 3D look: trees around the board, the cave at the trail's
// start and the town at its end. Pieces are from the Meadow kit
// (scripts/art/m60_meadow_kit.py).
import { MAP_HEIGHT, MAP_WIDTH, type MapDef, type Point } from '../../../sim';
import type { LayoutKind } from '../../layout';
import { mulberry, TRAIL_OVERRUN } from '../ground';
import type { Laid } from '../tables';

type Spot = { x: number; y: number; turn: number; scale: number };

/** Most trees drawn. They are laid nearest the board first, so a thinner wood keeps its front rows. */
const TREES = 150;

export function meadowScenery(map: MapDef, kind: LayoutKind): Laid[] {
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
  const laid: Laid[] = kinds.map((kind) => ({ piece: kind, height: heights[kind], spots: placed.filter((p) => p.kind === kind), thins: true }));

  const low: Record<'Bush' | 'BerryBush' | 'Rock', Spot[]> = { Bush: [], BerryBush: [], Rock: [] };
  for (let i = 0; i < 1100; i++) {
    const x = -260 + rand() * (MAP_WIDTH + 520), y = -330 + rand() * (MAP_HEIGHT + 600);
    if (!open(x, y, 10) || placed.some((p) => Math.hypot(p.x - x, p.y - y) < 20)) continue;
    const pick = rand();
    low[pick < 0.5 ? 'Bush' : pick < 0.75 ? 'BerryBush' : 'Rock'].push({ x, y, turn: rand() * Math.PI * 2, scale: 0.7 + rand() * 0.6 });
  }
  laid.push(
    { piece: 'Bush', height: 17, spots: low.Bush.slice(0, 90), thins: true },
    { piece: 'BerryBush', height: 17, spots: low.BerryBush.slice(0, 50), thins: true },
    { piece: 'Rock', height: 13, spots: low.Rock.slice(0, 44), thins: true },
  );

  // The cave's mouth opens toward +X in the model: the Goblins walk out along the trail.
  laid.push({ piece: 'Cave', height: 74, spots: [{ x: start.x - 62, y: start.y, turn: 0, scale: 1 }], thins: false });
  // The cottage stands in the map's landmark box; its door faces the arriving Goblins.
  const landmark = map.landmarks?.[0];
  const home = landmark ? { x: landmark.x + landmark.width / 2, y: landmark.y + landmark.height / 2 } : { x: exit.x - 34, y: exit.y - 42 };
  laid.push({ piece: 'Cottage', height: 62, spots: [{ ...home, turn: 0, scale: 1 }], thins: false });
  laid.push({ piece: 'HouseA', height: 66, thins: false, spots: [
    { x: MAP_WIDTH + 70, y: exit.y - 86, turn: 0.2, scale: 1 },
    { x: MAP_WIDTH + 232, y: exit.y - 150, turn: -0.3, scale: 1.1 },
  ] });
  laid.push({ piece: 'HouseB', height: 60, thins: false, spots: [
    { x: MAP_WIDTH + 150, y: exit.y - 72, turn: -0.15, scale: 1 },
    { x: MAP_WIDTH + 96, y: exit.y + 92, turn: Math.PI + 0.2, scale: 1 },
    { x: MAP_WIDTH + 300, y: exit.y - 60, turn: 0.4, scale: 0.95 },
  ] });
  const fences: Spot[] = [];
  for (let x = MAP_WIDTH + 14; x < MAP_WIDTH + 330; x += 48) {
    fences.push({ x, y: exit.y - 34, turn: 0, scale: 1 }, { x, y: exit.y + 34, turn: 0, scale: 1 });
  }
  laid.push({ piece: 'Fence', height: 13, spots: fences, thins: false });
  return laid;
}
