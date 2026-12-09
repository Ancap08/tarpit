// Citadel step C3: the citadel in grey. Its ground, terraces, ramps, ravine,
// bridge, walls, drums, bastions and gatehouse are plain prisms built from the
// same regions, ramps and blocks as the height function (relief.ts), in flat
// tones, as one vertex-coloured mesh (one draw); the road is a strip laid on
// the ground's height; the ten build cells are outlined. No textures, no
// water, no glow: those are later steps.
import * as THREE from 'three';
import { CELL, CITADEL_PATH, type Point } from '../../../sim';
import {
  BLOCKS, CITADEL_CELLS, DEEP, FOOT, HEAD, heightAt, PLATEAU, RAMPS, RAVINE, T1, T2, TIER_TWO, type Block,
} from './relief';

const FAR = { x0: -3000, x1: 4000, y0: -3000, y1: 3000 };
const SIDE = new THREE.Color(0x6b6d6a);
const TONES = {
  floor: 0x4c5056, tierTwo: 0xb0aea6, plateau: 0xa9a79e, low: 0x8f9384, t1: 0x9b9e91, t2: 0xa6a89c, ramp: 0xa09a8a,
  bridge: 0xb4ada1, bastion: 0xbab6ab, platform: 0xb2aea3, crag: 0x9d9a92, knoll: 0x959888,
  drum: 0xa7a296, 'gate drum': 0xa29d91, gatehouse: 0x9c978b, arch: 0x9c978b, wall: 0xa49f93, pier: 0xa39d92,
} as const;

class Builder {
  readonly pos: number[] = [];
  readonly col: number[] = [];
  private readonly n = new THREE.Vector3();
  private readonly e1 = new THREE.Vector3();
  private readonly e2 = new THREE.Vector3();
  /** A triangle; with `want`, wound so its front faces that way. */
  tri(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, colour: THREE.Color, want?: THREE.Vector3): void {
    if (want) {
      this.n.crossVectors(this.e1.subVectors(b, a), this.e2.subVectors(c, a));
      if (this.n.dot(want) < 0) [b, c] = [c, b];
    }
    for (const p of [a, b, c]) {
      this.pos.push(p.x, p.y, p.z);
      this.col.push(colour.r, colour.g, colour.b);
    }
  }
  quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, colour: THREE.Color, want: THREE.Vector3 = UP): void {
    this.tri(a, b, c, colour, want);
    this.tri(a, c, d, colour, want);
  }
  /** A prism: outline `pts` (board x, y) from `bottom` to `top`, its top in `colour` and its sides in `sides`. */
  prism(pts: readonly Point[], bottom: number, top: number, colour: THREE.Color, sides = SIDE): void {
    if (pts.length < 3) return;
    const contour = pts.map((p) => new THREE.Vector2(p.x, p.y));
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, [])) this.tri(v(pts[i], top), v(pts[j], top), v(pts[k], top), colour, UP);
    // Outward for each side: the outline's turning sense (by its signed area) says which hand is out.
    let area = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      area += a.x * b.y - b.x * a.y;
    }
    const sense = Math.sign(area);
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const out = new THREE.Vector3((b.y - a.y) * sense, 0, -(b.x - a.x) * sense);
      this.quad(v(a, bottom), v(b, bottom), v(b, top), v(a, top), sides, out);
    }
  }
  mesh(): THREE.Mesh {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true }));
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}
const UP = new THREE.Vector3(0, 1, 0);
const v = (p: Point, h: number) => new THREE.Vector3(p.x, h, p.y);
const tone = (key: keyof typeof TONES) => new THREE.Color(TONES[key]);

/** The part of `poly` where x + y is at least `min` (or below `max`): one cut of Sutherland and Hodgman's. */
function clip(poly: readonly Point[], keep: (p: Point) => number): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], ka = keep(a), kb = keep(b);
    if (ka >= 0) out.push(a);
    if ((ka >= 0) !== (kb >= 0)) {
      const t = ka / (ka - kb);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  return out;
}
const sumAtLeast = (s: number) => (p: Point) => p.x + p.y - s;
const sumBelow = (s: number) => (p: Point) => s - (p.x + p.y);
const rect = (x0: number, y0: number, x1: number, y1: number): Point[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
const ALL = rect(FAR.x0, FAR.y0, FAR.x1, FAR.y1);

/**
 * The ground's regions, as relief.ts groundAt and terraces() define them: tier
 * two, the plateau, the low ground east of the ravine and the two road
 * terraces on it (with the notch at the top of the second ramp at 24).
 */
function regions(): { poly: Point[]; top: number; tone: keyof typeof TONES }[] {
  const east = (poly: Point[]) => clip(poly, sumAtLeast(RAVINE[1]));
  return [
    { poly: clip(ALL, sumBelow(TIER_TWO.edge)), top: TIER_TWO.top, tone: 'tierTwo' },
    { poly: clip(clip(ALL, sumAtLeast(TIER_TWO.edge)), sumBelow(RAVINE[0])), top: PLATEAU, tone: 'plateau' },
    { poly: east(ALL), top: 0, tone: 'low' },
    { poly: east([{ x: 540, y: 262 }, { x: FAR.x1, y: 262 }, { x: FAR.x1, y: 386 }, { x: 584, y: 386 }, { x: 584, y: 340 }, { x: 540, y: 340 }]), top: T1, tone: 't1' },
    { poly: east(rect(852, 238, 904, 290)), top: T1, tone: 't1' },
    { poly: east([{ x: 548, y: FAR.y0 }, { x: FAR.x1, y: FAR.y0 }, { x: FAR.x1, y: 262 }, { x: 904, y: 262 }, { x: 904, y: 238 }, { x: 852, y: 238 }, { x: 852, y: 290 }, { x: 548, y: 290 }]), top: T2, tone: 't2' },
  ];
}

function blockOutline(b: Block): Point[] {
  if (b.kind === 'poly') return [...b.poly!];
  if (b.kind === 'disc') return Array.from({ length: 20 }, (_, i) => ({ x: b.c.x + b.hu * Math.cos((i / 20) * Math.PI * 2), y: b.c.y + b.hu * Math.sin((i / 20) * Math.PI * 2) }));
  const u = b.u, f = { x: -u.y, y: u.x };
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([su, sf]) => ({ x: b.c.x + u.x * b.hu * su + f.x * b.hf * sf, y: b.c.y + u.y * b.hu * su + f.y * b.hf * sf }));
}

/** The grey citadel, its road and its cell outlines. */
export function citadelMeshes(): THREE.Object3D[] {
  const g = new Builder();
  // The ravine floor under everything.
  g.quad(v({ x: FAR.x0, y: FAR.y0 }, DEEP), v({ x: FAR.x1, y: FAR.y0 }, DEEP), v({ x: FAR.x1, y: FAR.y1 }, DEEP), v({ x: FAR.x0, y: FAR.y1 }, DEEP), tone('floor'));
  for (const r of regions()) g.prism(r.poly, DEEP, r.top, tone(r.tone));
  for (const r of RAMPS) {
    const dx = r.b.x - r.a.x, dy = r.b.y - r.a.y, l = Math.hypot(dx, dy), nx = (-dy / l) * (r.width / 2), ny = (dx / l) * (r.width / 2);
    const al = new THREE.Vector3(r.a.x + nx, r.h0, r.a.y + ny), ar = new THREE.Vector3(r.a.x - nx, r.h0, r.a.y - ny);
    const bl = new THREE.Vector3(r.b.x + nx, r.h1, r.b.y + ny), br = new THREE.Vector3(r.b.x - nx, r.h1, r.b.y - ny);
    const down = (p: THREE.Vector3) => new THREE.Vector3(p.x, r.h0 - 1, p.z);
    g.quad(al, bl, br, ar, tone('ramp'));
    const n = new THREE.Vector3(nx, 0, ny), along = new THREE.Vector3(dx, 0, dy);
    g.quad(down(al), down(bl), bl, al, SIDE, n);
    g.quad(down(ar), down(br), br, ar, SIDE, n.clone().negate());
    g.quad(down(bl), down(br), br, bl, SIDE, along);
  }
  for (const b of BLOCKS) {
    const colour = tone(b.name as keyof typeof TONES);
    g.prism(blockOutline(b), b.bottom, b.top, colour, colour.clone().multiplyScalar(0.8));
  }
  // The bridge's two piers, at the thirds of the ravine.
  const along = { x: FOOT.x - HEAD.x, y: FOOT.y - HEAD.y };
  const l = Math.hypot(along.x, along.y), u = { x: along.x / l, y: along.y / l };
  for (const s of [RAVINE[1] - 63, RAVINE[0] + 63]) {
    const t = (HEAD.x + HEAD.y - s) / (HEAD.x + HEAD.y - FOOT.x - FOOT.y);
    const c = { x: HEAD.x + along.x * t, y: HEAD.y + along.y * t };
    g.prism(blockOutline({ name: 'pier', kind: 'box', c, hu: 7, hf: 0.85 * CELL, u, bottom: DEEP, top: PLATEAU - 12, structure: false }), DEEP, PLATEAU - 12, tone('pier'));
  }
  return [g.mesh(), road(), cells()];
}

/** The road as a strip 40 px wide laid on the ground's height along its centre line, from off the board's east edge. */
function road(): THREE.Mesh {
  const pos: number[] = [];
  const pts: Point[] = [{ x: 1400, y: 424 }, ...CITADEL_PATH];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(l / 4);
    const nx = (-(b.y - a.y) / l) * 20, ny = ((b.x - a.x) / l) * 20;
    for (let k = 0; k < n; k++) {
      const p = { x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n };
      const q = { x: a.x + ((b.x - a.x) * (k + 1)) / n, y: a.y + ((b.y - a.y) * (k + 1)) / n };
      const hp = heightAt(p.x, p.y) + 0.6, hq = heightAt(q.x, q.y) + 0.6;
      pos.push(p.x + nx, hp, p.y + ny, q.x + nx, hq, q.y + ny, q.x - nx, hq, q.y - ny, p.x + nx, hp, p.y + ny, q.x - nx, hq, q.y - ny, p.x - nx, hp, p.y - ny);
    }
  }
  // A round joint at each bend, so the strip has no notch where it turns.
  for (let i = 1; i + 1 < pts.length; i++) {
    const c = pts[i], h = heightAt(c.x, c.y) + 0.6;
    for (let k = 0; k < 16; k++) {
      const a0 = (k / 16) * Math.PI * 2, a1 = ((k + 1) / 16) * Math.PI * 2;
      pos.push(c.x, h, c.y, c.x + 20 * Math.cos(a1), h, c.y + 20 * Math.sin(a1), c.x + 20 * Math.cos(a0), h, c.y + 20 * Math.sin(a0));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: 0x857563, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide }));
  mesh.receiveShadow = true;
  return mesh;
}

/** Each build cell outlined at its own height. */
function cells(): THREE.Mesh {
  const pos: number[] = [];
  const quad = (x0: number, y0: number, x1: number, y1: number, h: number) => pos.push(x0, h, y0, x1, h, y0, x1, h, y1, x0, h, y0, x1, h, y1, x0, h, y1);
  for (const { cell, height } of CITADEL_CELLS) {
    const x = cell.col * CELL, y = cell.row * CELL, h = height + 0.8, w = 2;
    quad(x + 1, y + 1, x + CELL - 1, y + 1 + w, h);
    quad(x + 1, y + CELL - 1 - w, x + CELL - 1, y + CELL - 1, h);
    quad(x + 1, y + 1, x + 1 + w, y + CELL - 1, h);
    quad(x + CELL - 1 - w, y + 1, x + CELL - 1, y + CELL - 1, h);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
  mesh.renderOrder = 2;
  return mesh;
}
