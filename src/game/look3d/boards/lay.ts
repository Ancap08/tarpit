// Milestone 62: what the boards' scenery is laid with. Every board starts at
// a cave on its west edge and ends at a town past its east edge, with a wood
// around it; what differs (which trees, what stands by the water or on the
// hills) is in each board's own file.
import { MAP_HEIGHT, MAP_WIDTH, type MapDef, type Point } from '../../../sim';
import type { LayoutKind } from '../../layout';
import type { CameraSpec } from '../camera';
import { TRAIL_OVERRUN } from '../ground';
import type { Laid } from '../tables';

export type Spot = { x: number; y: number; turn: number; scale: number };

/** How far past the board's edge a point is (0 on the board). */
export function depthOf(p: Point): number {
  return Math.max(-p.x, p.x - MAP_WIDTH, -p.y, p.y - MAP_HEIGHT, 0);
}

/** The town's ground, past the board's east edge beside the road's end. */
export function townBox(map: MapDef): { x: number; y: number; width: number; height: number } {
  const exit = map.path[map.path.length - 1];
  return { x: MAP_WIDTH - 20, y: exit.y - 190, width: 420, height: 330 };
}

/**
 * True where scenery may stand: off the board (by `margin`), off the trail's
 * run to the cave and into the town, and off the town's ground.
 */
export function openGround(map: MapDef, x: number, y: number, margin: number): boolean {
  const start = map.path[0], exit = map.path[map.path.length - 1], town = townBox(map);
  if (x > -margin && x < MAP_WIDTH + margin && y > -margin && y < MAP_HEIGHT + margin) return false;
  if (x <= 0 && x > -TRAIL_OVERRUN - 90 && Math.abs(y - start.y) < 62) return false;
  if (x >= MAP_WIDTH && Math.abs(y - exit.y) < 46) return false;
  return !(x > town.x && x < town.x + town.width && y > town.y && y < town.y + town.height);
}

/**
 * The side of the board each camera stands on: south in landscape, east
 * (past the town) in portrait. Anything tall there would stand between the
 * camera and the board.
 */
export function cameraSide(kind: LayoutKind, x: number, y: number): boolean {
  return kind === 'landscape' ? y > MAP_HEIGHT + 24 : x > MAP_WIDTH + 24;
}

/** A kind of piece to scatter: its drawn height, how wide it spreads about its foot (`reach`, both in sim px at scale 1) and its share of the scatter. */
export interface Stand { piece: string; height: number; reach: number; share: number }

/**
 * True when a thing `reach` wide about (x, y) and `height` tall would stand
 * between the camera and some part of the board. Seen from the camera it
 * covers the ground from its foot to where its top falls, further from the
 * camera; that stretch must stay off the board.
 */
export function shades(camera: CameraSpec, x: number, y: number, reach: number, height: number): boolean {
  const eye = camera.position, grow = eye.y / (eye.y - height);
  // Where the top's centre falls on the ground, seen from the camera.
  const fx = eye.x + (x - eye.x) * grow, fy = eye.z + (y - eye.z) * grow;
  for (let i = 0; i <= 8; i++) {
    const t = i / 8, px = x + (fx - x) * t, py = y + (fy - y) * t, r = reach * (1 + (grow - 1) * t) + 3;
    const dx = Math.max(-px, 0, px - MAP_WIDTH), dy = Math.max(-py, 0, py - MAP_HEIGHT);
    if (Math.hypot(dx, dy) < r) return true;
  }
  return false;
}

/**
 * A wood on three sides of the camera's picture: up to `count` trees of the
 * `stands` (by share), thinner the further out, laid nearest the board first
 * so a thinner wood keeps its front rows. `free` says where a tree may stand.
 */
export function wood(rand: () => number, kind: LayoutKind, camera: CameraSpec, stands: readonly Stand[], count: number, gap: number, free: (x: number, y: number) => boolean): { laid: Laid[]; trunks: Spot[] } {
  const total = stands.reduce((sum, stand) => sum + stand.share, 0);
  const placed: (Spot & { stand: Stand })[] = [];
  for (let i = 0; i < 4200 && placed.length < count; i++) {
    const x = -520 + rand() * (MAP_WIDTH + 1040), y = -480 + rand() * (MAP_HEIGHT + 960);
    const depth = depthOf({ x, y });
    if (cameraSide(kind, x, y) || !free(x, y) || placed.some((p) => Math.hypot(p.x - x, p.y - y) < gap + depth * 0.04)) continue;
    let pick = rand() * total;
    const stand = stands.find((s) => (pick -= s.share) < 0) ?? stands[stands.length - 1];
    const turn = rand() * Math.PI * 2, scale = 0.8 + rand() * 0.5;
    if (!shades(camera, x, y, stand.reach * scale, stand.height * scale)) placed.push({ x, y, turn, scale, stand });
  }
  placed.sort((a, b) => depthOf(a) - depthOf(b));
  return {
    laid: stands.map((stand) => ({ piece: stand.piece, height: stand.height, spots: placed.filter((p) => p.stand === stand), thins: true })),
    trunks: placed,
  };
}

/** Low things between the trees and the board: up to `most` of each stand, by share. */
export function undergrowth(rand: () => number, camera: CameraSpec, stands: readonly (Stand & { most: number })[], free: (x: number, y: number) => boolean): Laid[] {
  const total = stands.reduce((sum, stand) => sum + stand.share, 0);
  const spots = new Map<Stand, Spot[]>(stands.map((stand) => [stand, []]));
  for (let i = 0; i < 1100; i++) {
    const x = -260 + rand() * (MAP_WIDTH + 520), y = -330 + rand() * (MAP_HEIGHT + 600);
    if (!free(x, y)) continue;
    let pick = rand() * total;
    const stand = stands.find((s) => (pick -= s.share) < 0) ?? stands[stands.length - 1];
    const turn = rand() * Math.PI * 2, scale = 0.7 + rand() * 0.6;
    if (!shades(camera, x, y, stand.reach * scale, stand.height * scale)) spots.get(stand)!.push({ x, y, turn, scale });
  }
  return stands.map((stand) => ({ piece: stand.piece, height: stand.height, spots: spots.get(stand)!.slice(0, stand.most), thins: true }));
}

/**
 * The cave at the trail's start and the town at its end: the cottage in the
 * map's landmark box, houses past the board's edge, a fence along the road.
 * The cave's mouth opens toward +X in the model (the Goblins walk out along
 * the trail) and the cottage's door faces them as they arrive.
 */
export function settlement(map: MapDef): Laid[] {
  const start = map.path[0], exit = map.path[map.path.length - 1];
  const landmark = map.landmarks?.[0];
  const home = landmark ? { x: landmark.x + landmark.width / 2, y: landmark.y + landmark.height / 2 } : { x: exit.x - 34, y: exit.y - 42 };
  const fences: Spot[] = [];
  for (let x = MAP_WIDTH + 14; x < MAP_WIDTH + 330; x += 48) {
    fences.push({ x, y: exit.y - 34, turn: 0, scale: 1 }, { x, y: exit.y + 34, turn: 0, scale: 1 });
  }
  return [
    { piece: 'Cave', height: 74, spots: [{ x: start.x - 62, y: start.y, turn: 0, scale: 1 }], thins: false },
    { piece: 'Cottage', height: 62, spots: [{ ...home, turn: 0, scale: 1 }], thins: false },
    { piece: 'HouseA', height: 66, thins: false, spots: [
      { x: MAP_WIDTH + 70, y: exit.y - 86, turn: 0.2, scale: 1 },
      { x: MAP_WIDTH + 232, y: exit.y - 150, turn: -0.3, scale: 1.1 },
    ] },
    { piece: 'HouseB', height: 60, thins: false, spots: [
      { x: MAP_WIDTH + 150, y: exit.y - 72, turn: -0.15, scale: 1 },
      { x: MAP_WIDTH + 96, y: exit.y + 92, turn: Math.PI + 0.2, scale: 1 },
      { x: MAP_WIDTH + 300, y: exit.y - 60, turn: 0.4, scale: 0.95 },
    ] },
    { piece: 'Fence', height: 13, spots: fences, thins: false },
  ];
}
