// Milestone 70: raised ground as drawn. Every slab of a board's raised
// ground (rise.ts) in one static mesh of two materials: the tops carry the
// board's own painted patch (the same texture as the ground, at the same
// place), so what is painted on the high cells is on the slabs' tops; the
// sides are plain lit rock. Both are Lambert, as the ground is: the same
// sun, sky, night light and haze. The slabs cast and take shadows.
//
// A board may ask for crag faces (BoardKind.rise.crag; the Mountain Pass):
// the south face then is broken rock in strata, each band a little proud
// of the one above it with a lit ledge on top, over a darker scree foot
// that spills a few px out onto the ground; the ends follow the same
// profile. The top and its rim stay exactly where rise.ts puts them, so
// taps and what stands on the top are unchanged.
import * as THREE from 'three';
import { mulberry, PATCH } from './ground';
import type { RaisedGround, Slab } from './rise';

/** The rock of a slab's sides when the board names none. */
export const SLAB_ROCK = '#7d7b73';

type V3 = [number, number, number];

/** The mesh of every slab. `painted` is the board's painted patch (ground.ts boardPatch), laid over PATCH. */
export function slabMesh(raised: RaisedGround, painted: THREE.Texture, rock = SLAB_ROCK, crag = false): THREE.Mesh {
  if (crag) return cragMesh(raised, painted, rock);
  const position: number[] = [], normal: number[] = [], uv: number[] = [], index: number[] = [];
  // The patch's texture: u runs with x across PATCH, v from its far edge (1) to its near edge (0), as the ground plane lays it.
  const u = (x: number) => (x - PATCH.x) / PATCH.width, v = (z: number) => 1 - (z - PATCH.y) / PATCH.height;
  /** A quad facing `n`, its corners in either turn: wound so its front faces `n`. */
  const quad = (corners: V3[], n: V3, uvOf: (p: V3) => [number, number]) => {
    const base = position.length / 3;
    for (const p of corners) {
      position.push(...p);
      normal.push(...n);
      uv.push(...uvOf(p));
    }
    const [a, b, c] = corners;
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const facing = (e1[1] * e2[2] - e1[2] * e2[1]) * n[0] + (e1[2] * e2[0] - e1[0] * e2[2]) * n[1] + (e1[0] * e2[1] - e1[1] * e2[0]) * n[2];
    if (facing >= 0) index.push(base, base + 1, base + 2, base, base + 2, base + 3);
    else index.push(base, base + 2, base + 1, base, base + 3, base + 2);
  };
  const top = (p: V3): [number, number] => [u(p[0]), v(p[2])];
  // The rock's own texture coordinates are not used (it is plain), but every vertex has some.
  const side = (p: V3): [number, number] => [(p[0] + p[2]) / 64, p[1] / 64];
  for (const s of raised.slabs) {
    const h = s.height;
    quad([[s.left, h, s.top], [s.right, h, s.top], [s.right, h, s.bottom], [s.left, h, s.bottom]], [0, 1, 0], top);
  }
  const tops = index.length;
  for (const s of raised.slabs) {
    const h = s.height;
    quad([[s.left, 0, s.bottom], [s.right, 0, s.bottom], [s.right, h, s.bottom], [s.left, h, s.bottom]], [0, 0, 1], side);
    quad([[s.left, 0, s.top], [s.right, 0, s.top], [s.right, h, s.top], [s.left, h, s.top]], [0, 0, -1], side);
    quad([[s.left, 0, s.top], [s.left, 0, s.bottom], [s.left, h, s.bottom], [s.left, h, s.top]], [-1, 0, 0], side);
    quad([[s.right, 0, s.top], [s.right, 0, s.bottom], [s.right, h, s.bottom], [s.right, h, s.top]], [1, 0, 0], side);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.addGroup(0, tops, 0);
  geometry.addGroup(tops, index.length - tops, 1);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, [
    new THREE.MeshLambertMaterial({ map: painted }),
    new THREE.MeshLambertMaterial({ color: new THREE.Color(rock) }),
  ]);
  mesh.name = 'raised-ground';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** A row of a crag face's profile: its share of the height (1 the top), how far out (south) of the slab's edge in px, and what the band below it is. */
interface Row { share: number; out: number; kind: 'rim' | 'face' | 'ledge' | 'scree' }

/**
 * A crag face's profile, top to foot, for a slab `h` px high: a lit rim, then
 * bands of rock (one for a low step, up to four on the crest), each stepping
 * out over a ledge, then the scree foot spilling out onto the ground.
 */
function profile(h: number): Row[] {
  const bands = h >= 45 ? 4 : h >= 30 ? 3 : h >= 15 ? 2 : 1, foot = 0.22;
  const rows: Row[] = [{ share: 1, out: 0, kind: 'rim' }, { share: 0.94, out: 0.8, kind: 'face' }];
  let out = 0.8;
  for (let b = 1; b < bands; b++) {
    const share = 1 - ((1 - foot) * b) / bands;
    rows.push({ share, out: out - 0.4, kind: 'ledge' }, { share: share - 0.035, out: out + 1.8, kind: 'face' });
    out += 1.8;
  }
  rows.push({ share: foot, out: out - 0.3, kind: 'scree' }, { share: 0, out: out + 6.5, kind: 'scree' });
  return rows;
}

/** The crag version of slabMesh: the same tops, broken rock in strata for the sides. */
function cragMesh(raised: RaisedGround, painted: THREE.Texture, rock: string): THREE.Mesh {
  const rand = mulberry(7373);
  const position: number[] = [], normal: number[] = [], uv: number[] = [], colour: number[] = [];
  const u = (x: number) => (x - PATCH.x) / PATCH.width, v = (z: number) => 1 - (z - PATCH.y) / PATCH.height;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  /** A triangle, one colour, wound so its front (and its face normal) is on the `out` side; with none, as given (counter-clockwise seen from its front). */
  const tri = (p: V3, q: V3, r: V3, tone: V3, out?: V3) => {
    n.subVectors(b.set(...q), a.set(...p)).cross(c.set(...r).sub(a));
    // A sliver with no area (two corners pinned to the same place) is left out.
    if (n.lengthSq() < 1e-8) return;
    n.normalize();
    const flip = !!out && n.x * out[0] + n.y * out[1] + n.z * out[2] < 0;
    if (flip) n.negate();
    const [x, y, z] = flip ? [p, r, q] : [p, q, r];
    // A facet of the face turned well aside (a joint between blocks) catches only the cool sky: warmed and darkened, it reads as a crack.
    const aside = !out && Math.abs(n.x) > 0.45;
    for (const w of [x, y, z]) {
      position.push(...w);
      normal.push(n.x, n.y, n.z);
      uv.push(u(w[0]), v(w[2]));
      colour.push(...(aside ? [tone[0] * 0.85, tone[1] * 0.72, tone[2] * 0.56] : tone));
    }
  };
  // Tops: exactly the slab's cells, at its height.
  for (const s of raised.slabs) {
    const h = s.height, white: V3 = [1, 1, 1], up: V3 = [0, 1, 0];
    tri([s.left, h, s.top], [s.left, h, s.bottom], [s.right, h, s.bottom], white, up);
    tri([s.left, h, s.top], [s.right, h, s.bottom], [s.right, h, s.top], white, up);
  }
  const tops = position.length / 3;
  /** A band's colour (multiplying the rock): a lit rim, pale ledges dusted with snow, rock darkening toward the foot, a warmer dark scree. */
  const shade = (row: Row, below: Row, block: number): V3 => {
    const f = block * (0.94 + rand() * 0.12);
    if (row.kind === 'rim') return [1.3 * f, 1.33 * f, 1.38 * f];
    if (below.kind === 'face' && row.kind === 'ledge') return [1.5 * f, 1.56 * f, 1.68 * f];
    if (row.kind === 'scree' && below.kind === 'scree') return [0.66 * f, 0.63 * f, 0.58 * f];
    const t = 0.6 + 0.45 * row.share;
    return [t * f, t * f, t * f * 1.03];
  };
  const runEnd = (s: Slab, west: boolean) => !raised.slabs.some((o) => o !== s && o.row === s.row && (west ? o.right === s.left : o.left === s.right));
  for (const s of raised.slabs) {
    const h = s.height, width = s.right - s.left, columns = Math.max(3, Math.round(width / 4));
    const rows = profile(h);
    const westEnd = runEnd(s, true), eastEnd = runEnd(s, false);
    // Jointed granite: blocks a few columns wide, each standing a little proud or back, its ledges deep, shallow or gone.
    const blockOf: number[] = [], proud: number[] = [], ledge: number[] = [], tone: number[] = [];
    for (let i = 0, block = -1, left = 0; i <= columns; i++, left--) {
      if (left <= 0) {
        block++;
        left = 3 + Math.floor(rand() * 6);
        proud.push((rand() - 0.3) * 1.5);
        ledge.push(rand() < 0.25 ? 0.15 : 0.6 + rand() * 0.8);
        tone.push(0.8 + rand() * 0.34);
      }
      blockOf.push(block);
    }
    // The strata wander up and down along the face.
    const phase = [rand() * 6.3, rand() * 6.3], tilt = (rand() - 0.5) * 0.004;
    const wander = (x: number) => Math.sin(x * 0.045 + phase[0]) * 0.7 + Math.sin(x * 0.17 + phase[1]) * 0.35 + (x - s.left) * tilt * 32;
    const grid: V3[][] = [];
    for (let i = 0; i <= columns; i++) {
      const x0 = s.left + (width * i) / columns, k0 = blockOf[i];
      const fromEnd = Math.min(westEnd ? x0 - s.left : 99, eastEnd ? s.right - x0 : 99);
      const round = Math.min(1, 0.4 + fromEnd / 16);
      const edge = i === 0 || i === columns;
      let depth = 0;
      grid.push(rows.map((row, k) => {
        if (k === 0) return [x0, h, s.bottom];
        // Each ledge's depth is the block's; a gone ledge leaves the band below flush with the one above.
        if (row.kind === 'face' && rows[k - 1].kind === 'ledge') depth += (row.out - rows[k - 1].out) * (ledge[k0] - 1);
        const ground = k === rows.length - 1;
        const y = ground ? 0 : Math.max(0.5, Math.min(h - 1, h * row.share + wander(x0) * h * 0.1 + (rand() - 0.5) * h * 0.03));
        const out = (row.out + depth) * round + (ground ? rand() * 2.5 : Math.max(0, proud[k0]) * Math.min(1, k / 2)) + (rand() - 0.5) * 0.8;
        return [x0 + (edge ? 0 : (rand() - 0.5) * 1.6), y, s.bottom + Math.min(FOOT, Math.max(0.3, out))];
      }));
    }
    // The south face, quad by quad.
    for (let i = 0; i < columns; i++) {
      for (let k = 0; k < rows.length - 1; k++) {
        const p = grid[i][k], q = grid[i + 1][k], r = grid[i + 1][k + 1], w = grid[i][k + 1];
        const t = tone[blockOf[i]];
        // Counter-clockwise seen from the south (x east, down the profile): a facet turned well aside still faces out.
        tri(p, w, r, shade(rows[k], rows[k + 1], t));
        tri(p, r, q, shade(rows[k], rows[k + 1], t));
      }
    }
    // The ends: from the north edge to the south face's profile.
    for (const [end, x, out] of [[0, s.left, [-1, 0, 0]], [columns, s.right, [1, 0, 0]]] as const) {
      const prof = grid[end], t = tone[blockOf[end]];
      for (let k = 0; k < rows.length - 1; k++) {
        const p = prof[k], q = prof[k + 1];
        const back0: V3 = [x, p[1], s.top], back1: V3 = [x, q[1], s.top], colour = shade({ ...rows[k], kind: rows[k].kind === 'rim' ? 'rim' : 'face' }, rows[k + 1], t * 0.92);
        tri(back0, p, q, colour, [...out] as V3);
        tri(back0, q, back1, colour, [...out] as V3);
      }
    }
    // The north face: plain, out of sight from both cameras.
    const dark: V3 = [0.7, 0.7, 0.72];
    tri([s.left, 0, s.top], [s.left, h, s.top], [s.right, h, s.top], dark, NORTH);
    tri([s.left, 0, s.top], [s.right, h, s.top], [s.right, 0, s.top], dark, NORTH);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  geometry.addGroup(0, tops, 0);
  geometry.addGroup(tops, position.length / 3 - tops, 1);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, [
    new THREE.MeshLambertMaterial({ map: painted }),
    new THREE.MeshLambertMaterial({ color: new THREE.Color(rock), vertexColors: true }),
  ]);
  mesh.name = 'raised-ground';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

const NORTH: V3 = [0, 0, -1];
/** The furthest a crag's scree foot reaches south of its cells, px: on the Pass, short of the crest road's edge (12 px). */
export const FOOT = 10;
