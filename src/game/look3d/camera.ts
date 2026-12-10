// Milestone 60: the 3D look's one fixed, tilted camera, as plain arithmetic.
//
// The board lies on the ground plane: a sim point (x, y) is the 3D point
// (x, 0, y), with height up the second axis, in sim pixels. The camera stands
// south of the board (larger y) and looks down at it. project() and
// groundAt() are the only conversions between the board and the screen: the
// three.js camera is built from the same numbers (view.ts), and Layout3d
// routes every tap, panel and test hook through them.
//
// No three.js here, so the projection is unit tested and the layout can be
// built before the renderer exists.
import { CELL, GRID_COLS, GRID_ROWS, MAP_HEIGHT, MAP_WIDTH, type Cell, type Point, type Rect } from '../../sim';
import { Layout, LANDSCAPE, type LayoutKind, type Placeable } from '../layout';
import type { RaisedGround, SlabHit } from './rise';

export interface Vec3 { x: number; y: number; z: number }

/**
 * Citadel step C3: a board whose ground stands at several heights, walls and
 * all (citadel/relief.ts), in place of flat ground and slabs. `hit` is where
 * a ray from the camera first meets it; `cellOf` is the build cell a tap
 * there finds, or null.
 */
export interface Relief {
  heightAt(x: number, y: number): number;
  hit(origin: Vec3, dir: Vec3): { x: number; y: number } | null;
  cellOf(origin: Vec3, dir: Vec3): Cell | null;
}

const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3): Vec3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
function unit(a: Vec3): Vec3 {
  const n = Math.hypot(a.x, a.y, a.z);
  return { x: a.x / n, y: a.y / n, z: a.z / n };
}

export interface CameraSpec {
  /** Vertical field of view in degrees. */
  fov: number;
  position: Vec3;
  target: Vec3;
  /** Distance haze: where it starts and where it is whole, in px from the camera. */
  haze: { near: number; far: number };
}

/**
 * The landscape camera (milestone 63, Kyle's pick from the camera study,
 * docs/review/m63-camera): 35 degrees above the horizon through a 36 degree
 * lens, lower and closer than the spike's 45 degrees and 28. The near edge
 * of the board spans the view (10 px to spare each side, 12 px below); the
 * far edge is drawn at about two thirds of that size, 213 px under the top
 * of the view, with the wood and the sky's edge above it.
 */
export const BOARD_CAMERA: CameraSpec = {
  fov: 36,
  position: { x: MAP_WIDTH / 2, y: 623, z: 964 },
  target: { x: MAP_WIDTH / 2, y: 0, z: 74 },
  haze: { near: 1080, far: 1820 },
};

/**
 * Portrait (milestone 61a): the board the portrait layout shows, turned the
 * same way: the camera stands past the town (large x) and looks back along
 * the board, so the cave is at the top of the screen, the town at the
 * bottom and sim y runs right to left. 60 degrees above the horizon: the
 * board is twice as deep as it is wide here, and a lower camera would draw
 * the far half too small to tap. The near edge spans the view (8 px to
 * spare each side, 12 px below); the far edge is drawn at about 0.8 of that
 * size, 207 px under the top.
 */
export const PORTRAIT_CAMERA: CameraSpec = {
  fov: 26,
  position: { x: 1617.5, y: 2108.8, z: MAP_HEIGHT / 2 },
  target: { x: 400, y: 0, z: MAP_HEIGHT / 2 },
  haze: { near: 2750, far: 3700 },
};

/** One camera for each way the board is laid out. */
export const BOARD_CAMERAS: Record<LayoutKind, CameraSpec> = { landscape: BOARD_CAMERA, portrait: PORTRAIT_CAMERA };

export class BoardCamera {
  readonly aspect: number;
  private readonly forward: Vec3;
  private readonly right: Vec3;
  private readonly up: Vec3;
  private readonly tan: number;

  /** `view` is the camera's picture on the canvas, in canvas px. */
  constructor(readonly spec: CameraSpec, readonly view: Rect) {
    this.aspect = view.width / view.height;
    this.forward = unit(sub(spec.target, spec.position));
    this.right = unit(cross(this.forward, { x: 0, y: 1, z: 0 }));
    this.up = cross(this.right, this.forward);
    this.tan = Math.tan((spec.fov * Math.PI) / 360);
  }

  /** A board point at `height` px above the ground, as a canvas point. */
  project(p: Point, height = 0): Point {
    return this.projectInto(p.x, p.y, height, { x: 0, y: 0 });
  }

  /** project() into a point the caller keeps, for code that runs every frame. */
  projectInto(x: number, y: number, height: number, out: Point): Point {
    const o = this.spec.position, f = this.forward, r = this.right, u = this.up;
    const dx = x - o.x, dy = height - o.y, dz = y - o.z;
    const depth = dx * f.x + dy * f.y + dz * f.z;
    const nx = (dx * r.x + dy * r.y + dz * r.z) / (depth * this.tan * this.aspect);
    const ny = (dx * u.x + dy * u.y + dz * u.z) / (depth * this.tan);
    out.x = this.view.x + ((nx + 1) / 2) * this.view.width;
    out.y = this.view.y + ((1 - ny) / 2) * this.view.height;
    return out;
  }

  /** Canvas px per sim px at board point `p`, `height` px above the ground (how large a thing standing there is drawn). */
  scaleAt(p: Point, height = 0): number {
    const depth = dot(sub({ x: p.x, y: height, z: p.y }, this.spec.position), this.forward);
    return this.view.height / (2 * depth * this.tan);
  }

  /** The direction from the camera through a canvas point (not of unit length). */
  ray(s: Point): Vec3 {
    const nx = ((s.x - this.view.x) / this.view.width) * 2 - 1;
    const ny = 1 - ((s.y - this.view.y) / this.view.height) * 2;
    const f = this.forward, r = this.right, u = this.up;
    const kx = nx * this.tan * this.aspect, ky = ny * this.tan;
    return { x: f.x + r.x * kx + u.x * ky, y: f.y + r.y * kx + u.y * ky, z: f.z + r.z * kx + u.z * ky };
  }

  /** The ground point under a canvas point, or null where the view shows sky. */
  groundAt(s: Point): Point | null {
    const dir = this.ray(s);
    if (dir.y >= -1e-9) return null;
    const t = -this.spec.position.y / dir.y;
    return { x: this.spec.position.x + dir.x * t, y: this.spec.position.z + dir.z * t };
  }
}

/** Far from every cell: where a tap on the sky lands. */
const NOWHERE: Point = { x: -1e6, y: -1e6 };

/**
 * A layout seen through its board camera. The HUD keeps its place (same
 * canvas, same map box as `base`); every map conversion is the camera's.
 * `scene` is the part of the canvas the 3D picture covers: the map box, or
 * more where the interface shows ground around it. `raised` is the board's
 * raised ground, if it has any (milestone 70, rise.ts): a board point on a
 * high cell is on the slab's top, and a tap meets the slabs before the ground.
 */
export class Layout3d extends Layout {
  readonly camera: BoardCamera;
  readonly scene: Rect;
  readonly raised: RaisedGround | undefined;
  /** The citadel's ground (step C3), when this board has it: then there are no slabs. */
  readonly relief: Relief | undefined;

  constructor(base: Layout = LANDSCAPE, scene: Rect = base.map, spec: CameraSpec = BOARD_CAMERAS[base.kind], raised?: RaisedGround, relief?: Relief, view?: Rect) {
    super(base.kind, { width: base.width, height: base.height }, base.map, base.frame);
    // The floating layout frames the board in its own box (layout.ts floatingLandscape); every other in the map box.
    // `view`, when given, is the camera's own picture instead (level 31 sideways under review, citadel/sideways.ts);
    // the layout's frame, which places the interface, is kept.
    this.camera = new BoardCamera(spec, view ?? base.frame ?? this.map);
    this.scene = scene;
    this.raised = raised;
    this.relief = relief;
  }

  /** The ground's height under board point `p`: the relief's, or a slab's on a high cell, else 0. */
  heightAt(p: Point): number {
    return this.heightAtXY(p.x, p.y);
  }

  heightAtXY(x: number, y: number): number {
    if (this.relief) return this.relief.heightAt(x, y);
    return this.raised ? this.raised.heightAt(x, y) : 0;
  }

  /** The slab a canvas point shows (its top or a side), or null where it shows the ground or the sky. */
  slabAt(s: Point): SlabHit | null {
    return this.raised ? this.raised.hit(this.camera.spec.position, this.camera.ray(s)) : null;
  }

  /**
   * On the map box, or on a slab that stands up out of its top: on a short
   * page (Safari with its tab bar) the floating layout's box starts just
   * above the far row, and the Pass's crest (row 1, 51 px high) rises past it.
   */
  override onMap(x: number, y: number): boolean {
    if (super.onMap(x, y)) return true;
    const m = this.map;
    if (!(y >= 0 && y < m.y && x >= m.x && x <= m.x + m.width)) return false;
    // The citadel's bastions and crag stand up out of the box's top the same way.
    if (this.relief) return this.relief.cellOf(this.camera.spec.position, this.camera.ray({ x, y })) !== null;
    return !!this.raised && this.slabAt({ x, y }) !== null;
  }

  override toScreen(p: Point): Point {
    return this.camera.project(p, this.heightAt(p));
  }

  override toWorld(s: Point): Point {
    if (this.relief) {
      const h = this.relief.hit(this.camera.spec.position, this.camera.ray(s));
      return h ? { x: h.x, y: h.y } : NOWHERE;
    }
    const slab = this.slabAt(s);
    if (slab) return this.raised!.onTop(slab);
    return this.camera.groundAt(s) ?? NOWHERE;
  }

  override offset(p: Point, dx: number, dy: number): Point {
    const s = this.toScreen(p);
    return this.toWorld({ x: s.x + dx, y: s.y + dy });
  }

  /** World-space Graphics are not drawn in this look; they keep the identity. */
  override placeWorld<T extends Placeable>(g: T): T {
    return g;
  }

  override cellAt(x: number, y: number): Cell | null {
    if (!this.onMap(x, y)) return null;
    // On the citadel the first thing the ray meets decides (citadel/relief.ts cellOfHit).
    if (this.relief) return this.relief.cellOf(this.camera.spec.position, this.camera.ray({ x, y }));
    // A slab is in front of the ground it stands on and the ground behind it: what it shows (top or side) is its high cell.
    const slab = this.slabAt({ x, y });
    if (slab) return slab.cell;
    const w = this.camera.groundAt({ x, y });
    if (!w || !(w.x >= 0 && w.x < MAP_WIDTH && w.y >= 0 && w.y < MAP_HEIGHT)) return null;
    const col = Math.floor(w.x / CELL), row = Math.floor(w.y / CELL);
    return col < GRID_COLS && row < GRID_ROWS ? { col, row } : null;
  }

  override cellRect(cell: Cell): Rect {
    const c = { x: cell.col * CELL + CELL / 2, y: cell.row * CELL + CELL / 2 };
    const s = this.toScreen(c);
    const size = CELL * this.camera.scaleAt(c, this.heightAt(c));
    return { x: s.x - size / 2, y: s.y - size / 2, width: size, height: size };
  }
}

/**
 * Milestone 63, the full-bleed study (?bleed=1): the part of the page the 3D
 * picture covers when it runs out to the page's left and right edges, in
 * the layout's own px. `box` is where the game's canvas sits on a page
 * `pageWidth` CSS px wide. The board does not move: the picture is the same
 * camera seen through a wider window (lens.ts), so taps and bars keep their
 * places. Only a scene that already spans the canvas is widened; any other
 * is returned as it is.
 */
export function bleedScene(layout: Layout3d, box: { left: number; width: number }, pageWidth: number): Rect;
/**
 * ?bleed=2: the whole page, top to bottom as well, so the interface's own
 * plates float over the scenery. `box` and `page` then carry heights too.
 */
export function bleedScene(layout: Layout3d, box: { left: number; top: number; width: number; height: number }, page: { width: number; height: number }): Rect;
export function bleedScene(layout: Layout3d, box: { left: number; top?: number; width: number; height?: number }, page: number | { width: number; height: number }): Rect {
  const scene = layout.scene;
  if (typeof page !== 'number') {
    if (!(box.width > 0) || !(box.height! > 0)) return scene;
    const perX = layout.width / box.width, perY = layout.height / box.height!;
    const l = Math.max(0, box.left) * perX, r = Math.max(0, page.width - box.left - box.width) * perX;
    const t = Math.max(0, box.top!) * perY, b = Math.max(0, page.height - box.top! - box.height!) * perY;
    return { x: 0 - l, y: 0 - t, width: layout.width + l + r, height: layout.height + t + b };
  }
  const pageWidth = page;
  if (scene.x !== 0 || scene.width !== layout.width || !(box.width > 0)) return scene;
  const perPx = layout.width / box.width;
  const left = Math.max(0, box.left) * perPx, right = Math.max(0, pageWidth - box.left - box.width) * perPx;
  return { x: scene.x - left, y: scene.y, width: scene.width + left + right, height: scene.height };
}
