// The citadel's upper tiers in the 3D look (step T1 for level 32, step T2
// for 33 and 34), in grey, as plain arithmetic (no three.js here, so it is
// unit tested in tierTwo.test.ts and tierRelief.test.ts; tierTwoMesh.ts builds
// the picture from it). One tier's relief is made from its board
// (src/sim/citadelTier.ts) by tierRelief().
//
// The ground is the rules' own (shapedGround.ts): the one module that says
// how high the ground is and where a tower may stand. The picture lays that
// ground as a lattice of points: 8 px apart over the board and a margin of two
// cells, 32 px apart beyond it, each at the rules' height, split into
// triangles always the same way. The figures, shots, effects and taps read the
// same lattice (drawnHeight), so a tap meets the ground exactly where the
// picture shows it. A cliff in the rules is a step; in the picture it is a
// face 8 px across, on the side of the step that takes no tower (the castle,
// the ravine, the road's climbs): a lattice point on the step's line takes the
// height of the open shelf beside it. So every cell a tower may stand on is
// drawn level to its edges.
//
// On the ground stand the castle's works, which the rules know only as the
// castle's outline and its wall spots: the wall along row 6 (its walk 16 px
// over the plateau), a bastion on each wall spot (a tower stands on its top),
// the open gate passage, the keep on its ward at the yard's end and two
// townsfolk's houses whose lit windows are the pillow windows.
import {
  buildableCells, CELL, cellFromKey, groundHeight, inPolygon, MAP_HEIGHT, MAP_WIDTH, patchAt, pathLength, positionAlongPath,
  roadIds, roadPath, TIER_HEIGHTS, type Cell, type Point, type TierBoard,
} from '../../../sim';
import type { Relief, Vec3 } from '../camera';
import { inBlock, type Block } from './relief';
import type { Keep } from './sideways';

/** The lattice's lines along one axis: 32 px apart from `from` to the fine part, 8 px across it, 32 px to `to`. */
function lines(from: number, fine0: number, fine1: number, to: number): number[] {
  const out: number[] = [];
  for (let v = from; v < fine0; v += 32) out.push(v);
  for (let v = fine0; v < fine1; v += 8) out.push(v);
  for (let v = fine1; v <= to; v += 32) out.push(v);
  return out;
}
/** Two cells past the board fine; beyond, to where the haze has the ground, coarse. */
export const LATTICE_X: readonly number[] = lines(-1536, -64, MAP_WIDTH + 64, 2496);
export const LATTICE_Y: readonly number[] = lines(-1536, -64, MAP_HEIGHT + 64, 2176);

/** The index of the lattice line at or below v (clamped to the lattice). */
function lineBelow(list: readonly number[], v: number): number {
  let lo = 0, hi = list.length - 2;
  if (v <= list[0]) return 0;
  if (v >= list[hi]) return hi;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (list[mid] <= v) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

const H = TIER_HEIGHTS;
/** A bastion's radius; its top is one px over the wall's walk. */
export const BASTION_RADIUS = 18;
export const HOUSE = { width: 44, depth: 30, wall: 24, ridge: 16 } as const;
const EAST: Point = { x: 1, y: 0 };
const TOP = Math.max(H.plateau + HOUSE.wall + HOUSE.ridge, H.ward + 44) + 2;
const STEP = 2;

export interface TierHit { t: number; x: number; y: number; height: number; block: Block | null }

/** One tier's relief: its lattice, works and taps. */
export interface TierRelief {
  readonly board: TierBoard;
  latticeHeight(i: number, j: number): number;
  drawnHeight(x: number, y: number): number;
  heightAt(x: number, y: number): number;
  hit(origin: Vec3, dir: Vec3): TierHit | null;
  cellOfHit(h: TierHit | null): Cell | null;
  readonly relief: Relief;
  /** The wall: its walk over the plateau, its band, the gate passage, its foot. */
  readonly wall: { readonly top: number; readonly y0: number; readonly y1: number; readonly passage: readonly [number, number]; readonly bottom: number };
  readonly bastion: { readonly top: number; readonly radius: number };
  readonly keepDoor: { readonly c: Point; readonly width: number; readonly depth: number; readonly height: number; readonly base: number };
  /** The gate leaf: across the passage, as high as a troll stands. */
  readonly gate: { readonly at: Point; readonly width: number; readonly height: number; readonly base: number; readonly along: Point };
  readonly blocks: readonly Block[];
  /** What the picture keeps on a phone on its side (board.ts viewOf, sideways.ts fitView). */
  readonly keep: readonly Keep[];
}

export function tierRelief(board: TierBoard): TierRelief {
  const ground = board.map.ground!;
  /** True for open ground: outside the castle, the ravines and the road's climbs. */
  const openShelf = (x: number, y: number): boolean => {
    const patch = patchAt(ground, x, y);
    return patch?.kind !== 'ravine' && !board.climbs.some((c) => c.poly === patch?.poly) && !inPolygon(x, y, ground.castle);
  };
  /**
   * The height at a lattice point: the rules' height there, except on a step's
   * line, where it is the open shelf's beside it (looked for half a px away on
   * each side), so the step's face is drawn on the side that takes no tower.
   */
  const latticeValue = (x: number, y: number): number => {
    const here = groundHeight(ground, x, y);
    let slope: number | null = null;
    for (const [dx, dy] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) {
      const h = groundHeight(ground, x + dx, y + dy);
      if (Math.abs(h - here) <= 1 || !openShelf(x + dx, y + dy)) continue;
      // A level shelf first; else open sloping ground (the low ground, a bank).
      if (patchAt(ground, x + dx, y + dy)?.kind === 'flat') return h;
      slope ??= h;
    }
    return slope ?? here;
  };
  const heights = new Float64Array(LATTICE_X.length * LATTICE_Y.length);
  for (let j = 0; j < LATTICE_Y.length; j++) {
    for (let i = 0; i < LATTICE_X.length; i++) heights[j * LATTICE_X.length + i] = latticeValue(LATTICE_X[i], LATTICE_Y[j]);
  }
  const latticeHeight = (i: number, j: number): number => heights[j * LATTICE_X.length + i];

  /**
   * The drawn ground's height at (x, y): the lattice's, inside the triangle
   * the point falls in. Each lattice square is split along its diagonal from
   * (i, j) to (i + 1, j + 1), as the picture is.
   */
  const drawnHeight = (x: number, y: number): number => {
    const i = lineBelow(LATTICE_X, x), j = lineBelow(LATTICE_Y, y);
    const x0 = LATTICE_X[i], y0 = LATTICE_Y[j];
    const u = Math.max(0, Math.min(1, (x - x0) / (LATTICE_X[i + 1] - x0)));
    const v = Math.max(0, Math.min(1, (y - y0) / (LATTICE_Y[j + 1] - y0)));
    const h00 = latticeHeight(i, j), h11 = latticeHeight(i + 1, j + 1);
    // Above the diagonal (u >= v): (i, j), (i + 1, j), (i + 1, j + 1); below: (i, j), (i + 1, j + 1), (i, j + 1).
    return u >= v
      ? h00 + (latticeHeight(i + 1, j) - h00) * u + (h11 - latticeHeight(i + 1, j)) * v
      : h00 + (h11 - latticeHeight(i, j + 1)) * u + (latticeHeight(i, j + 1) - h00) * v;
  };

  const wall = { top: H.plateau + 16, ...board.wall, bottom: H.berm - 8 } as const;
  const bastion = { top: wall.top + 1, radius: BASTION_RADIUS } as const;
  const keepDoor = { ...board.keep, height: 44, base: H.ward } as const;
  const gate = { at: board.gate, width: wall.passage[1] - wall.passage[0] - 2, height: 40, base: H.plateau, along: EAST } as const;
  const box = (name: string, x0: number, y0: number, x1: number, y1: number, bottom: number, top: number): Block =>
    ({ name, kind: 'box', c: { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, hu: (x1 - x0) / 2, hf: (y1 - y0) / 2, u: EAST, bottom, top, structure: true });
  const blocks: Block[] = [];
  blocks.push(box('wall', LATTICE_X[0], wall.y0, wall.passage[0], wall.y1, wall.bottom, wall.top));
  blocks.push(box('wall', wall.passage[1], wall.y0, LATTICE_X.at(-1)!, wall.y1, wall.bottom, wall.top));
  for (const cell of board.wallSpots) {
    const c = { x: (cell.col + 0.5) * CELL, y: (cell.row + 0.5) * CELL };
    blocks.push({ name: 'bastion', kind: 'disc', c, hu: bastion.radius, hf: bastion.radius, u: EAST, bottom: wall.bottom, top: bastion.top, structure: false, cell });
  }
  for (const h of board.houses) blocks.push(box('house', h.x - HOUSE.width / 2, h.y - HOUSE.depth / 2, h.x + HOUSE.width / 2, h.y + HOUSE.depth / 2, H.plateau, H.plateau + HOUSE.wall + HOUSE.ridge));
  const k = keepDoor;
  blocks.push(box('keep', k.c.x - k.width / 2, k.c.y - k.depth / 2, k.c.x + k.width / 2, k.c.y + k.depth / 2, k.base, k.base + k.height));

  /** The height a figure, a tower, a shot or a mark stands at: the drawn ground, or a bastion's top. */
  const heightAt = (x: number, y: number): number => {
    let h = drawnHeight(x, y);
    for (const b of blocks) if (!b.structure && b.top > h && inBlock(x, y, b)) h = b.top;
    return h;
  };
  /** What is solid at (x, y): its top and the block it belongs to (null: the ground). */
  const solidAt = (x: number, y: number): { top: number; block: Block | null } => {
    let top = drawnHeight(x, y), block: Block | null = null;
    for (const b of blocks) if (b.top > top && inBlock(x, y, b)) {
      top = b.top;
      block = b;
    }
    return { top, block };
  };
  /**
   * The first point where a ray from `origin` along `dir` (height up the
   * second axis, board y the third) meets the ground or a work. Marched in 2 px
   * steps from where it comes down through the tallest top (the thinnest thing,
   * a bastion's rim or an 8 px cliff face, is wider), then halved twelve times.
   */
  const hit = (origin: Vec3, dir: Vec3): TierHit | null => {
    const n = Math.hypot(dir.x, dir.y, dir.z);
    const dx = dir.x / n, dy = dir.y / n, dz = dir.z / n;
    if (dy >= -1e-6) return null;
    const inside = (t: number) => origin.y + dy * t <= solidAt(origin.x + dx * t, origin.z + dz * t).top;
    let t = Math.max(0, (origin.y - TOP) / -dy);
    const end = (origin.y - H.ravine + 1) / -dy;
    let prev = t;
    for (; t <= end; t += STEP) {
      if (inside(t)) break;
      prev = t;
    }
    if (t > end) return null;
    let lo = prev, hi = t;
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) / 2;
      if (inside(mid)) hi = mid;
      else lo = mid;
    }
    const x = origin.x + dx * hi, y = origin.z + dz * hi;
    const at = solidAt(x, y);
    return { t: hi, x, y, height: at.top, block: at.block };
  };
  /**
   * The tap rule: what the ray meets first decides. A bastion, top or side, is
   * its wall spot's cell; the wall, a house or the keep is no cell; the ground
   * is the grid cell under the point, on the board. Whether a tower may stand
   * on that cell is the rules' answer (isBuildable), as on levels 1 to 30.
   */
  const cellOfHit = (h: TierHit | null): Cell | null => {
    if (!h) return null;
    if (h.block?.cell) return h.block.cell;
    if (h.block?.structure) return null;
    if (!(h.x >= 0 && h.x < MAP_WIDTH && h.y >= 0 && h.y < MAP_HEIGHT)) return null;
    return { col: Math.floor(h.x / CELL), row: Math.floor(h.y / CELL) };
  };

  /**
   * Each open cell's centre and corners, the top of a tower on it (as level
   * 31's fit stands it, 60 px), each road every 16 px and its end, and in the
   * yard a walker's head (40 px up, T1 fix).
   */
  const keep: Keep[] = [];
  buildableCells(board.map).forEach((ok, key) => {
    if (!ok) return;
    const cell = cellFromKey(key), x = (cell.col + 0.5) * CELL, y = (cell.row + 0.5) * CELL, h = heightAt(x, y);
    for (const [dx, dy] of [[0, 0], [-16, -16], [16, -16], [-16, 16], [16, 16]]) keep.push({ x: x + dx, y: y + dy, h, m: 6 });
    keep.push({ x, y, h: h + 60, m: 2 });
  });
  for (const id of roadIds(board.map)) {
    const road = roadPath(board.map, id), length = pathLength(road);
    const yard = id === undefined || id === board.map.mainRoad ? board.gateDistance : Infinity;
    for (const d of [...Array.from({ length: Math.floor(length / 16) + 1 }, (_, i) => i * 16), length]) {
      const p = positionAlongPath(road, d), h = heightAt(p.x, p.y);
      keep.push({ x: p.x, y: p.y, h, m: 10 });
      if (d >= yard) keep.push({ x: p.x, y: p.y, h: h + 40, m: 8 });
    }
  }

  return {
    board, latticeHeight, drawnHeight, heightAt, hit, cellOfHit,
    relief: { heightAt, hit, cellOf: (origin, dir) => cellOfHit(hit(origin, dir)) },
    wall, bastion, keepDoor, gate, blocks, keep,
  };
}
