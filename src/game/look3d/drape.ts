// Citadel step C3, the verifier's must-fix: marks laid on uneven ground.
// On the flat boards a mark on the ground (a blast's ring, the Tar Barrel's
// pool, the Fire Arrows' burnt ground, the aiming circle, a tower's reach)
// is a flat shape a little over height 0. The citadel's ground stands at
// several heights (citadel/relief.ts), so there each such mark is a Drape:
// a round mesh whose vertices are laid on the ground every time it moves or
// grows. Spokes run out from its middle. Along a spoke the ground may slope
// (the ramps) and the mark follows it; where it steps (a terrace's lip, a
// wall's foot, the ravine's edge) a clipped mark stops at the step, so no
// pool hangs over the ravine and none climbs a wall. An unclipped mark (a
// tower's reach) follows the ground everywhere, up and down every step.
//
// The flat boards never make one: their marks are drawn exactly as before.
import * as THREE from 'three';

/** The ground's height at a board point (sim px; x along the board, z down it). */
export type Ground = (x: number, z: number) => number;

/**
 * A spoke is walked in `step` px. A rise of more than `edge` px between two
 * steps is a step in the ground, not a slope: the steepest ramp (the stair to
 * the second tier) rises 1.3 px in 2, a terrace's lip 24.
 */
export const DRAPE = { step: 2, edge: 3 } as const;

/** A piece of an unclipped disc or band rising more than this many times its width stands up a step: it is left out. */
const STEEP = 1;

export type DrapeKind = 'disc' | 'band';

/**
 * A round mark, flat in its own XZ around its origin, radius 1. A `disc` is
 * `rings` rings of vertices on each of `spokes` spokes, with the plane's
 * picture coordinates (a soft spot's picture fits it). A `band` is the edge
 * from `inner` to 1, one quad between each two spokes, so a piece over a step
 * can be dropped on its own.
 */
export class Drape {
  readonly geometry = new THREE.BufferGeometry();
  private readonly position: THREE.BufferAttribute;
  private readonly uv: THREE.BufferAttribute | null;
  /** Per spoke: its share of the radius (an uneven edge), and how far the ground runs from the middle before a step (px). */
  private readonly edge: Float32Array;
  private readonly cut: Float32Array;
  private readonly cos: Float32Array;
  private readonly sin: Float32Array;
  private inner: number;
  /** The middle the steps were measured from, and how far out. */
  private mx = NaN;
  private mz = NaN;
  private far = 0;
  /** A disc's triangles, all of them; an unclipped disc draws those that do not stand up a step. */
  private all: number[] = [];
  /** What it was last laid with: laid again only when one changes. */
  private last = '';

  constructor(readonly kind: DrapeKind, readonly spokes: number, readonly rings = 1, inner = 0) {
    this.inner = inner;
    this.edge = new Float32Array(spokes).fill(1);
    this.cut = new Float32Array(spokes).fill(Infinity);
    this.cos = new Float32Array(spokes + 1);
    this.sin = new Float32Array(spokes + 1);
    for (let s = 0; s <= spokes; s++) {
      const a = (s / spokes) * Math.PI * 2;
      this.cos[s] = Math.cos(a);
      this.sin[s] = Math.sin(a);
    }
    const index: number[] = [];
    if (kind === 'disc') {
      const row = rings + 1;
      this.position = new THREE.BufferAttribute(new Float32Array((spokes + 1) * row * 3), 3);
      this.uv = new THREE.BufferAttribute(new Float32Array((spokes + 1) * row * 2), 2);
      for (let s = 0; s < spokes; s++) {
        for (let k = 0; k < rings; k++) {
          const a = s * row + k, b = a + row;
          index.push(a, b, a + 1, a + 1, b, b + 1);
        }
      }
      this.geometry.setAttribute('uv', this.uv);
    } else {
      this.position = new THREE.BufferAttribute(new Float32Array(spokes * 4 * 3), 3);
      this.uv = null;
      for (let s = 0; s < spokes; s++) index.push(s * 4, s * 4 + 2, s * 4 + 1, s * 4 + 1, s * 4 + 2, s * 4 + 3);
    }
    this.position.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position', this.position);
    this.geometry.setIndex(index);
    this.all = index;
    // Never culled by a stale bound: the meshes that wear it are not culled.
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);
  }

  /** An uneven edge: spoke `s` reaches `edge(angle)` of the radius. */
  shape(edge: (angle: number) => number): void {
    for (let s = 0; s < this.spokes; s++) this.edge[s] = edge((s / this.spokes) * Math.PI * 2);
    this.last = '';
  }

  /** A band's inner edge, as a share of the radius. */
  setInner(inner: number): void {
    if (inner === this.inner) return;
    this.inner = inner;
    this.last = '';
  }

  /** How far the ground runs out from (x, z) along each spoke before it steps, out to `far` px. */
  private measure(ground: Ground, x: number, z: number, far: number): void {
    if (x === this.mx && z === this.mz && far <= this.far) return;
    this.mx = x;
    this.mz = z;
    this.far = far;
    const middle = ground(x, z);
    for (let s = 0; s < this.spokes; s++) {
      let before = middle, cut = Infinity;
      for (let d = DRAPE.step; d <= far + DRAPE.step; d += DRAPE.step) {
        const h = ground(x + this.cos[s] * d, z + this.sin[s] * d);
        if (Math.abs(h - before) > DRAPE.edge) {
          // The last point before the step, less a hair, so a vertex there never rounds over the lip.
          cut = Math.max(0, d - DRAPE.step - 0.25);
          break;
        }
        before = h;
      }
      this.cut[s] = cut;
    }
  }

  /** The reach of spoke `s` (the seam's last spoke is the first). */
  private reach(s: number): number {
    return this.cut[s === this.spokes ? 0 : s];
  }

  /**
   * Lay it on the ground for a mesh drawn at board point (`x`, `z`), `scale` px
   * to the unit (its X and Z), `yScale` its own height scale, whose origin
   * stands `base` px over height 0 less what it is drawn over (its vertices
   * are lifted by the ground less `base`). `clip`: stop at a step. `far`: how
   * far it will grow (px), so the steps are measured once for all its sizes.
   */
  lay(ground: Ground, x: number, z: number, scale: number, yScale: number, base: number, clip: boolean, far = 0): void {
    const key = `${x},${z},${scale},${yScale},${base},${clip}`;
    if (key === this.last) return;
    this.last = key;
    const p = this.position.array as Float32Array, size = Math.max(1e-6, scale), ys = Math.max(1e-6, yScale);
    let most = 0;
    for (let s = 0; s < this.spokes; s++) most = Math.max(most, this.edge[s]);
    if (clip) this.measure(ground, x, z, Math.max(far, most * size));
    const put = (i: number, s: number, share: number): void => {
      const along = share * this.edge[s === this.spokes ? 0 : s] * size;
      const d = clip ? Math.min(along, this.reach(s)) : along;
      const lx = (this.cos[s] * d) / size, lz = (this.sin[s] * d) / size;
      p[i * 3] = lx;
      p[i * 3 + 1] = (ground(x + this.cos[s] * d, z + this.sin[s] * d) - base) / ys;
      p[i * 3 + 2] = lz;
      if (this.uv) {
        const uv = this.uv.array as Float32Array;
        uv[i * 2] = 0.5 + 0.5 * lx;
        uv[i * 2 + 1] = 0.5 - 0.5 * lz;
      }
    };
    if (this.kind === 'disc') {
      const row = this.rings + 1;
      for (let s = 0; s <= this.spokes; s++) for (let k = 0; k <= this.rings; k++) put(s * row + k, s, this.inner + ((1 - this.inner) * k) / this.rings);
      this.uv!.needsUpdate = true;
      // Citadel step C5 (the verifier's saw teeth): an unclipped disc follows every step, and a triangle with
      // corners above and below a terrace's lip stood up in front of the lip's face as a pale tooth. Such a
      // triangle (rising more than STEEP times across) is left out; a ramp's (at most 0.65) is kept.
      if (!clip) this.dropSteep(p, size, ys);
    } else {
      for (let s = 0; s < this.spokes; s++) {
        const o = s * 4;
        put(o, s, this.inner);
        put(o + 1, s, 1);
        put(o + 2, s + 1, this.inner);
        put(o + 3, s + 1, 1);
        // A piece that runs past a step is dropped: all four corners on one point.
        // Unclipped, a piece standing up a step (rising more than STEEP times across, as a disc's triangle) is dropped
        // too (C5 recheck: the reach's edge ran down the ravine's cliff from the wall-foot cells as a bright bar).
        const off = clip ? this.reach(s) < this.edge[s] * size || this.reach(s + 1) < this.edge[(s + 1) % this.spokes] * size
          : this.steep(p, [o, o + 1, o + 2, o + 3], size, ys);
        if (off) for (let c = 1; c < 4; c++) p.copyWithin((o + c) * 3, o * 3, o * 3 + 3);
      }
    }
    this.position.needsUpdate = true;
  }

  /** Set the index to the disc's triangles that do not stand up a step (positions `p`, `size` px and `ys` to the unit). */
  private dropSteep(p: Float32Array, size: number, ys: number): void {
    const kept: number[] = [];
    const all = this.all;
    for (let i = 0; i < all.length; i += 3) {
      if (!this.steep(p, [all[i], all[i + 1], all[i + 2]], size, ys)) kept.push(all[i], all[i + 1], all[i + 2]);
    }
    this.geometry.setIndex(kept);
  }

  /** Whether the piece with these corners stands up a step: it rises more than DRAPE.edge, and more than STEEP times its widest span across. */
  private steep(p: Float32Array, corners: number[], size: number, ys: number): boolean {
    let low = Infinity, high = -Infinity, across = 0;
    for (const i of corners) {
      low = Math.min(low, p[i * 3 + 1]);
      high = Math.max(high, p[i * 3 + 1]);
      for (const j of corners) across = Math.max(across, Math.hypot(p[i * 3] - p[j * 3], p[i * 3 + 2] - p[j * 3 + 2]));
    }
    const rise = (high - low) * ys;
    return rise > DRAPE.edge && rise > STEEP * across * size;
  }

  dispose(): void {
    this.geometry.dispose();
  }
}

/**
 * Every vertex of `mesh` in board terms: its x, z, how far it stands over the
 * ground there, and whether it lies on a dropped piece (a zero-area quad).
 * For tests and the view's test hook.
 */
export function overGround(mesh: THREE.Mesh, ground: Ground, out: { x: number; z: number; over: number }[] = []): { x: number; z: number; over: number }[] {
  mesh.updateWorldMatrix(true, false);
  const position = mesh.geometry.getAttribute('position'), v = new THREE.Vector3();
  const index = mesh.geometry.getIndex();
  const used = new Set<number>();
  // Only vertices of triangles with area: a dropped piece draws nothing.
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const count = index ? index.count : position.count;
  for (let i = 0; i < count; i += 3) {
    const ia = index ? index.getX(i) : i, ib = index ? index.getX(i + 1) : i + 1, ic = index ? index.getX(i + 2) : i + 2;
    a.fromBufferAttribute(position, ia);
    b.fromBufferAttribute(position, ib);
    c.fromBufferAttribute(position, ic);
    if (b.sub(a).cross(c.sub(a)).lengthSq() < 1e-12) continue;
    used.add(ia).add(ib).add(ic);
  }
  for (const i of used) {
    v.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
    out.push({ x: v.x, z: v.z, over: v.y - ground(v.x, v.z) });
  }
  return out;
}
