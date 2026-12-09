// Citadel step C3: level 31's ground at several heights, as plain arithmetic.
//
// The layout is round four's V2 (docs/review/citadel-stills/round-4 on the
// citadel-stills branch: citadel_plan.py and citadel_b1.py): low ground at 0,
// road terraces at 24 and 48 px, the castle's plateau at 48, a ravine 115 px
// deep between x + y = 612 and 800, two ramps, the stone bridge from the
// bridgehead to the gatehouse's front, two bastions 118 px high, the wall walk
// at 112, the two wall-foot platforms at 48, the gatehouse set 25 px back from
// the gate, a crag and a knoll, and a stub of the stair up to tier two.
//
// This is the one ground-height module of the 3D citadel. The grey ground
// (mesh.ts), the figures, their bars, shots and effects (view.ts, through
// Layout3d.heightAtXY), and the taps (hit() and cellOfHit()) all read it. The
// rules see none of it: src/sim knows only the high-ground flag.
//
// No three.js here, so it is unit tested (relief.test.ts).
import { CELL, CITADEL, type Cell, type Point } from '../../../sim';
import type { Relief, Vec3 } from '../camera';

export const T1 = 24;
export const T2 = 48;
export const PLATEAU = 48;
/** The ravine lies between these values of x + y. */
export const RAVINE = [612, 800] as const;
/** The ravine floor, px (3.6 cells down). */
export const DEEP = -115.2;
const R2 = Math.SQRT1_2;
/** Along the wall toward the north-east, and out from it toward the enemy (south-east). */
export const WALL_U: Point = { x: R2, y: -R2 };
export const WALL_F: Point = { x: R2, y: R2 };

export const GATE: Point = { x: 452, y: 104 };
/** The bridgehead on the top terrace. */
export const HEAD: Point = { x: 590, y: 222 };
/** Round four: the gatehouse stands 25 px back from the gate point, between the wall-foot platforms. */
const GATE_S = 1.45;
const GATE_BACK = 25;
export const GATEHOUSE_CENTRE: Point = { x: GATE.x - GATE_BACK * R2, y: GATE.y - GATE_BACK * R2 };
/** The bridge's foot, at the gatehouse's front. */
const FOOT_F = 0.76 * GATE_S * CELL - GATE_BACK;
export const FOOT: Point = { x: GATE.x + FOOT_F * R2, y: GATE.y + FOOT_F * R2 };
/** The gatehouse: across the wall (u), deep (f) and high, and its passage. */
export const GATEHOUSE = {
  width: 1.7 * GATE_S * CELL, depth: 1.5 * GATE_S * CELL, height: 2.5 * GATE_S * CELL,
  /** The arch: its opening across, and its height over the plateau. */
  passage: 0.95 * GATE_S * CELL + 8, arch: 1.35 * GATE_S * CELL,
  drumRadius: 0.62 * GATE_S * CELL, drumHeight: 3.1 * GATE_S * CELL,
} as const;
export const WALL_TOP = PLATEAU + 2 * CELL;
export const BASTION_TOP = PLATEAU + 2.2 * CELL;
const BASTION_R = 0.8 * CELL;
const PLATFORM_R = 0.95 * CELL;
const WALL_HALF = 0.4 * CELL;

const centreOf = (c: Cell): Point => ({ x: (c.col + 0.5) * CELL, y: (c.row + 0.5) * CELL });
const along = (p: Point, u: number, f: number): Point => ({ x: p.x + WALL_U.x * u + WALL_F.x * f, y: p.y + WALL_U.y * u + WALL_F.y * f });
const key = (c: Cell) => `${c.col},${c.row}`;

/** The ten build cells and the height a tower stands at on each (round four's GROUND and HIGH). */
export const CITADEL_CELLS: readonly { cell: Cell; height: number; high: boolean; where: string }[] = [
  { cell: { col: 12, row: 6 }, height: BASTION_TOP, high: true, where: 'bastion (west)' },
  { cell: { col: 17, row: 1 }, height: BASTION_TOP, high: true, where: 'bastion (east)' },
  { cell: { col: 29, row: 6 }, height: T2 + 0.9 * CELL, high: true, where: 'crag' },
  { cell: { col: 14, row: 12 }, height: CELL, high: true, where: 'knoll' },
  { cell: { col: 20, row: 11 }, height: T1, high: false, where: 'terrace 24' },
  { cell: { col: 19, row: 8 }, height: T2, high: false, where: 'terrace 48' },
  { cell: { col: 24, row: 8 }, height: T2, high: false, where: 'terrace 48' },
  { cell: { col: 28, row: 14 }, height: 0, high: false, where: 'low ground' },
  { cell: { col: 13, row: 5 }, height: PLATEAU, high: false, where: 'wall-foot platform (west)' },
  { cell: { col: 16, row: 2 }, height: PLATEAU, high: false, where: 'wall-foot platform (east)' },
];
// The board's cells are the rules' own: the same ten, the same four high.
if (CITADEL_CELLS.map((c) => key(c.cell)).sort().join() !== CITADEL.buildSites!.map(key).sort().join()) throw new Error('citadel cells differ from the rules');

/** The ground of the terraces east of the ravine: round four's height31(). */
function terraces(x: number, y: number): number {
  if (x >= 852 && x <= 904 && y >= 238 && y < 290) return T1;
  if ((x >= 548 && y < 262) || (x >= 548 && x <= 900 && y < 290)) return T2;
  if (x >= 540 && y >= 262 && y < 386 && !(x < 584 && y > 340)) return T1;
  return 0;
}

/** Tier two's cliff edge (x + y) and top: the stair's landing, round four's ramp(2). */
export const TIER_TWO = { edge: 167.9, top: 144 };

/** The level ground under (x, y), from the ravine floor up: plateau, ravine, terraces, tier two. */
function groundAt(x: number, y: number): number {
  const s = x + y;
  if (s < TIER_TWO.edge) return TIER_TWO.top;
  if (s < RAVINE[0]) return PLATEAU;
  if (s <= RAVINE[1]) return DEEP;
  return terraces(x, y);
}

/** A ramp: from a (at h0) to b (at h1), `width` px across. */
export interface Ramp { a: Point; b: Point; h0: number; h1: number; width: number }
export const RAMPS: readonly Ramp[] = [
  { a: { x: 557, y: 392 }, b: { x: 560, y: 338 }, h0: 0, h1: T1, width: 46 },
  { a: { x: 879, y: 294 }, b: { x: 873, y: 234 }, h0: T1, h1: T2, width: 46 },
  // The stub of the stair to tier two, beyond the yard's end: 96 px over its run, 1.7 cells wide.
  { a: { x: 470.0, y: -90.1 }, b: { x: 364.0, y: -196.1 }, h0: PLATEAU, h1: TIER_TWO.top, width: 1.7 * CELL },
];

/**
 * A flat-topped block: the bridge deck, a cell's mound or platform (walked or
 * built on), or a structure (wall, drum, gatehouse) that no figure walks on.
 */
export interface Block {
  name: string;
  kind: 'box' | 'disc' | 'poly';
  /** box: centre, half sizes along `u` and across it; disc: centre and radius (hu). */
  c: Point;
  hu: number;
  hf: number;
  u: Point;
  /** poly: its outline. */
  poly?: readonly Point[];
  bottom: number;
  top: number;
  structure: boolean;
  cell?: Cell;
}

const dirOf = (a: Point, b: Point): Point => {
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  return { x: (b.x - a.x) / d, y: (b.y - a.y) / d };
};

/** The two drums of the gatehouse, either side of its passage. */
export const GATE_DRUMS: readonly Point[] = [-1, 1].map((side) => along(GATEHOUSE_CENTRE, side * 1.05 * GATE_S * CELL, 0.09 * GATE_S * CELL));

/** Round four's wall lines (round four's build_board): each a list of points and the trim at each, in cells. */
const WALL_RUNS: readonly { pts: readonly Point[]; trims: readonly number[] }[] = [
  { pts: [{ x: -900, y: 1488 }, { x: -200, y: 788 }, centreOf({ col: 7, row: 11 }), centreOf({ col: 12, row: 6 })], trims: [0.7, 0.7, 0.7, 0.9] },
  { pts: [centreOf({ col: 17, row: 1 }), { x: 980, y: -392 }, { x: 1500, y: -912 }], trims: [0.9, 0.7, 0.7] },
  // No curtain between the bastions and the gatehouse: a short wall from each bastion back to the gatehouse's drum.
  { pts: [centreOf({ col: 12, row: 6 }), GATE_DRUMS[0]], trims: [0.85, 0.75] },
  { pts: [centreOf({ col: 17, row: 1 }), GATE_DRUMS[1]], trims: [0.85, 0.75] },
];
/** The wall's free-standing drums: centre and scale (one is a cell across, 3.2 cells high). */
const DRUMS: readonly { c: Point; scale: number }[] = [
  { c: { x: -200, y: 788 }, scale: 0.9 }, { c: { x: 980, y: -392 }, scale: 0.9 },
  { c: { x: -900, y: 1488 }, scale: 1 }, { c: { x: 1500, y: -912 }, scale: 1 },
  { c: centreOf({ col: 7, row: 11 }), scale: 0.85 },
];

function blocks(): Block[] {
  const out: Block[] = [];
  // The bridge deck, 0.85 cell each side of its centre line, from the bridgehead to the gatehouse's front.
  const d = dirOf(HEAD, FOOT), len = Math.hypot(FOOT.x - HEAD.x, FOOT.y - HEAD.y);
  out.push({ name: 'bridge', kind: 'box', c: { x: (HEAD.x + FOOT.x) / 2, y: (HEAD.y + FOOT.y) / 2 }, hu: len / 2, hf: 0.85 * CELL, u: d, bottom: PLATEAU - 12, top: PLATEAU, structure: false });
  // The bastions: set 8 px off their cell's centre, away from its platform; the tower stands on the cell's centre.
  for (const [cell, du] of [[{ col: 12, row: 6 }, -8], [{ col: 17, row: 1 }, 8]] as const) {
    out.push({ name: 'bastion', kind: 'disc', c: along(centreOf(cell), du, 0), hu: BASTION_R, hf: BASTION_R, u: WALL_U, bottom: PLATEAU, top: BASTION_TOP, structure: false, cell });
  }
  // The wall-foot platforms, flush with the plateau and corbelled out over the ravine's lip.
  for (const cell of [{ col: 13, row: 5 }, { col: 16, row: 2 }]) {
    out.push({ name: 'platform', kind: 'disc', c: centreOf(cell), hu: PLATFORM_R, hf: PLATFORM_R, u: WALL_U, bottom: PLATEAU - 1.39 * CELL, top: PLATEAU, structure: false, cell });
  }
  out.push({ name: 'crag', kind: 'poly', c: { x: 948, y: 210 }, hu: 0, hf: 0, u: WALL_U, poly: [{ x: 918, y: 182 }, { x: 972, y: 180 }, { x: 980, y: 236 }, { x: 920, y: 240 }], bottom: T2, top: T2 + 0.9 * CELL, structure: false, cell: { col: 29, row: 6 } });
  out.push({ name: 'knoll', kind: 'poly', c: { x: 467, y: 401 }, hu: 0, hf: 0, u: WALL_U, poly: [{ x: 436, y: 374 }, { x: 494, y: 372 }, { x: 498, y: 428 }, { x: 438, y: 430 }], bottom: 0, top: CELL, structure: false, cell: { col: 14, row: 12 } });
  // Structures: no figure walks on them, and a tap that meets one first finds no cell.
  for (const { c, scale } of DRUMS) out.push({ name: 'drum', kind: 'disc', c, hu: scale * CELL, hf: scale * CELL, u: WALL_U, bottom: PLATEAU, top: PLATEAU + 3.2 * scale * CELL, structure: true });
  for (const c of GATE_DRUMS) out.push({ name: 'gate drum', kind: 'disc', c, hu: GATEHOUSE.drumRadius, hf: GATEHOUSE.drumRadius, u: WALL_U, bottom: PLATEAU, top: PLATEAU + GATEHOUSE.drumHeight, structure: true });
  // The gatehouse: a block either side of its passage, and the arch's top over it.
  const side = (GATEHOUSE.width - GATEHOUSE.passage) / 4;
  for (const sgn of [-1, 1]) {
    out.push({ name: 'gatehouse', kind: 'box', c: along(GATEHOUSE_CENTRE, sgn * (GATEHOUSE.passage / 2 + side), 0), hu: side, hf: GATEHOUSE.depth / 2, u: WALL_U, bottom: PLATEAU, top: PLATEAU + GATEHOUSE.height, structure: true });
  }
  out.push({ name: 'arch', kind: 'box', c: GATEHOUSE_CENTRE, hu: GATEHOUSE.passage / 2, hf: GATEHOUSE.depth / 2, u: WALL_U, bottom: PLATEAU + GATEHOUSE.arch, top: PLATEAU + GATEHOUSE.height, structure: true });
  for (const { pts, trims } of WALL_RUNS) {
    for (let i = 0; i + 1 < pts.length; i++) {
      const dd = dirOf(pts[i], pts[i + 1]);
      const a = { x: pts[i].x + dd.x * trims[i] * CELL, y: pts[i].y + dd.y * trims[i] * CELL };
      const b = { x: pts[i + 1].x - dd.x * trims[i + 1] * CELL, y: pts[i + 1].y - dd.y * trims[i + 1] * CELL };
      const l = Math.hypot(b.x - a.x, b.y - a.y);
      out.push({ name: 'wall', kind: 'box', c: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, hu: l / 2, hf: WALL_HALF, u: dd, bottom: PLATEAU, top: WALL_TOP, structure: true });
    }
  }
  return out;
}
export const BLOCKS: readonly Block[] = blocks();

function inPoly(x: number, y: number, poly: readonly Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

export function inBlock(x: number, y: number, b: Block): boolean {
  if (b.kind === 'poly') return inPoly(x, y, b.poly!);
  const dx = x - b.c.x, dy = y - b.c.y;
  if (b.kind === 'disc') return dx * dx + dy * dy <= b.hu * b.hu;
  const u = dx * b.u.x + dy * b.u.y, f = -dx * b.u.y + dy * b.u.x;
  return Math.abs(u) <= b.hu && Math.abs(f) <= b.hf;
}

function rampAt(x: number, y: number, r: Ramp): number | null {
  const dx = r.b.x - r.a.x, dy = r.b.y - r.a.y, l2 = dx * dx + dy * dy;
  const t = ((x - r.a.x) * dx + (y - r.a.y) * dy) / l2;
  if (t < 0 || t > 1) return null;
  const off = Math.abs((x - r.a.x) * dy - (y - r.a.y) * dx) / Math.sqrt(l2);
  return off <= r.width / 2 ? r.h0 + (r.h1 - r.h0) * t : null;
}

/** What is under a point: its height and the block whose top it is, if any. */
export interface Under { height: number; block: Block | null }

/**
 * The top at (x, y). `solid` counts the walls, drums and gatehouse (what a
 * tap meets); without it only what a figure walks or a tower stands on.
 * A block's top counts where it is above the ground it stands in; a block
 * whose bottom is above the point's ground (the arch over the passage) is a
 * roof, counted only by `solid`.
 */
export function under(x: number, y: number, solid: boolean, out: Under = { height: 0, block: null }): Under {
  let h = groundAt(x, y);
  for (const r of RAMPS) {
    const at = rampAt(x, y, r);
    if (at !== null && at > h) h = at;
  }
  let owner: Block | null = null;
  for (const b of BLOCKS) {
    // Where a block is flush with the ground around it (the wall-foot platforms on the plateau) the ground's grid cells stand.
    if ((b.structure && !solid) || b.top <= h || !inBlock(x, y, b)) continue;
    h = b.top;
    owner = b;
  }
  out.height = h;
  out.block = owner;
  return out;
}

const scratch: Under = { height: 0, block: null };
/** The ground's height at (x, y) for figures, towers, shots, effects and marks. */
export function heightAt(x: number, y: number): number {
  return under(x, y, false, scratch).height;
}

/** Where a ray first meets the solid ground (walls included): the point, its height and the block it is the top or side of. */
export interface ReliefHit { t: number; x: number; y: number; height: number; block: Block | null }

const TOP = PLATEAU + GATEHOUSE.drumHeight + 2;
/** Step along the ray in px of its length: under the thinnest solid part (the wall, 25.6 px through). */
const STEP = 2;

/**
 * Is the ray's point at `t` inside something solid? Inside the arch's
 * passage (under its roof) is open: a ray can pass under the arch.
 */
function inside(origin: Vec3, dx: number, dy: number, dz: number, t: number, at: Under): boolean {
  const h = origin.y + dy * t, x = origin.x + dx * t, y = origin.z + dz * t;
  under(x, y, true, at);
  if (h > at.height) return false;
  if (at.block?.name === 'arch' && h < at.block.bottom) return h <= under(x, y, false, at).height;
  return true;
}

/**
 * The first point where a ray from `origin` along `dir` (3D: height up the
 * second axis, board y the third) meets the solid ground. Marched in 2 px
 * steps from where it comes down through the tallest top, then halved twelve
 * times between the last point outside and the first point inside. A ray
 * that meets a face of a terrace, a mound or a wall meets the thing behind
 * that face: the point found is just inside its footprint.
 */
export function hit(origin: Vec3, dir: Vec3): ReliefHit | null {
  const n = Math.hypot(dir.x, dir.y, dir.z);
  const dx = dir.x / n, dy = dir.y / n, dz = dir.z / n;
  if (dy >= -1e-6) return null;
  const at: Under = { height: 0, block: null };
  let t = Math.max(0, (origin.y - TOP) / -dy);
  const end = (origin.y - DEEP + 1) / -dy;
  let prev = t;
  for (; t <= end; t += STEP) {
    if (inside(origin, dx, dy, dz, t, at)) break;
    prev = t;
  }
  if (t > end) return null;
  let lo = prev, hi = t;
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) / 2;
    if (inside(origin, dx, dy, dz, mid, at)) hi = mid;
    else lo = mid;
  }
  const x = origin.x + dx * hi, y = origin.z + dz * hi;
  const h = origin.y + dy * hi;
  const u = under(x, y, true, { height: 0, block: null });
  // Under the arch the ray meets the passage's floor, not the arch.
  if (u.block?.name === 'arch' && h < u.block.bottom) return { t: hi, x, y, height: heightAt(x, y), block: null };
  return { t: hi, x, y, height: u.height, block: u.block };
}

/**
 * The tap rule: the cell under the first thing the ray meets (nearest the
 * camera wins). A mound or platform (bastion, crag, knoll, wall-foot
 * platform), top or side, is its cell's. A wall, drum or the gatehouse is no
 * cell, except where it stands on a mound: a wall's stub over a bastion is
 * the bastion's cell. Otherwise the grid cell under the point, on the board.
 */
export function cellOfHit(h: ReliefHit | null): Cell | null {
  if (!h) return null;
  if (h.block?.structure) {
    const mound = BLOCKS.find((b) => b.cell && !b.structure && inBlock(h.x, h.y, b));
    return mound ? mound.cell! : null;
  }
  if (h.block?.cell) return h.block.cell;
  if (!(h.x >= 0 && h.x < 960 && h.y >= 0 && h.y < 480)) return null;
  return { col: Math.floor(h.x / CELL), row: Math.floor(h.y / CELL) };
}

/** The ground module as the 3D layout reads it (camera.ts). */
export const CITADEL_RELIEF: Relief = {
  heightAt,
  hit,
  cellOf: (origin, dir) => cellOfHit(hit(origin, dir)),
};
