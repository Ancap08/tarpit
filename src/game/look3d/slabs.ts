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
  // The lip and the rubble have their own seed, so the face's own random rock does not move when they change.
  const bits = mulberry(7474);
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
    // A facet of the face turned well aside (a joint between blocks) catches only the cool sky: darkened grey, it reads as a crack.
    // (Warmed brown, as at first, the joints read as the planks of a stockade: coordinator, milestone 70.)
    const aside = !out && Math.abs(n.x) > 0.6;
    for (const w of [x, y, z]) {
      position.push(...w);
      normal.push(n.x, n.y, n.z);
      uv.push(u(w[0]), v(w[2]));
      colour.push(...(aside ? [tone[0] * 0.62, tone[1] * 0.62, tone[2] * 0.66] : tone));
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
    if (row.kind === 'scree' && below.kind === 'scree') return [0.64 * f, 0.64 * f, 0.66 * f];
    const t = 0.74 + 0.32 * row.share;
    return [t * f, t * f * 1.01, t * f * 1.07];
  };
  const runEnd = (s: Slab, west: boolean) => !raised.slabs.some((o) => o !== s && o.row === s.row && (west ? o.right === s.left : o.left === s.right));
  for (const s of raised.slabs) {
    const h = s.height, width = s.right - s.left, columns = Math.max(3, Math.round(width / 6));
    const rows = profile(h);
    const westEnd = runEnd(s, true), eastEnd = runEnd(s, false);
    // Jointed granite: in each band, blocks a few columns wide, each standing a little proud or back, its ledges deep, shallow
    // or gone. Each band has its own joints, so no crack runs the face's height (one that did read as a plank).
    const band = (k: number) => rows.slice(0, k + 1).filter((row) => row.kind === 'ledge').length;
    const bandCount = band(rows.length - 1) + 1;
    const blockOf: number[][] = [], proud: number[][] = [], ledge: number[][] = [], tone: number[][] = [];
    for (let j = 0; j < bandCount; j++) {
      blockOf.push([]); proud.push([]); ledge.push([]); tone.push([]);
      for (let i = 0, block = -1, left = 0; i <= columns; i++, left--) {
        if (left <= 0) {
          block++;
          left = 2 + Math.floor(rand() * 7);
          proud[j].push((rand() - 0.3) * 1.8);
          ledge[j].push(rand() < 0.1 ? 0.15 : 0.5 + rand() * 1.1);
          tone[j].push(0.8 + rand() * 0.34);
        }
        blockOf[j].push(block);
      }
    }
    // The strata wander up and down along the face.
    const phase = [rand() * 6.3, rand() * 6.3], tilt = (rand() - 0.5) * 0.004;
    const wander = (x: number) => Math.sin(x * 0.045 + phase[0]) * 0.7 + Math.sin(x * 0.17 + phase[1]) * 0.35 + ((x - s.left) / width) * tilt * 250;
    const grid: V3[][] = [];
    for (let i = 0; i <= columns; i++) {
      const x0 = s.left + (width * i) / columns;
      const fromEnd = Math.min(westEnd ? x0 - s.left : 99, eastEnd ? s.right - x0 : 99);
      const round = Math.min(1, 0.4 + fromEnd / 16);
      const edge = i === 0 || i === columns;
      let depth = 0;
      grid.push(rows.map((row, k) => {
        const j = band(k), k0 = blockOf[j][i];
        if (k === 0) return [x0, h, s.bottom];
        // Each ledge's depth is the block's; a gone ledge leaves the band below flush with the one above.
        if (row.kind === 'face' && rows[k - 1].kind === 'ledge') depth += (row.out - rows[k - 1].out) * (ledge[j][k0] - 1);
        const ground = k === rows.length - 1;
        const y = ground ? 0 : Math.max(0.5, Math.min(h - 1, h * row.share + wander(x0) * h * 0.1 + (rand() - 0.5) * h * 0.03));
        const out = (row.out + depth) * round + (ground ? rand() * 2.5 : Math.max(0, proud[j][k0]) * Math.min(1, k / 2)) + (rand() - 0.5) * 0.4;
        return [x0 + (edge ? 0 : (rand() - 0.5) * 0.6), y, s.bottom + Math.min(FOOT, Math.max(0.3, out))];
      }));
    }
    // The south face, quad by quad.
    for (let i = 0; i < columns; i++) {
      for (let k = 0; k < rows.length - 1; k++) {
        const p = grid[i][k], q = grid[i + 1][k], r = grid[i + 1][k + 1], w = grid[i][k + 1];
        const t = tone[band(k)][blockOf[band(k)][i]];
        // Counter-clockwise seen from the south (x east, down the profile): a facet turned well aside still faces out.
        tri(p, w, r, shade(rows[k], rows[k + 1], t));
        tri(p, r, q, shade(rows[k], rows[k + 1], t));
      }
    }
    // The ends: from the north edge to the south face's profile.
    for (const [end, x, out] of [[0, s.left, [-1, 0, 0]], [columns, s.right, [1, 0, 0]]] as const) {
      const prof = grid[end];
      for (let k = 0; k < rows.length - 1; k++) {
        const p = prof[k], q = prof[k + 1];
        const t = tone[band(k)][blockOf[band(k)][end]];
        const back0: V3 = [x, p[1], s.top], back1: V3 = [x, q[1], s.top], colour = shade({ ...rows[k], kind: rows[k].kind === 'rim' ? 'rim' : 'face' }, rows[k + 1], t * 0.92);
        tri(back0, p, q, colour, [...out] as V3);
        tri(back0, q, back1, colour, [...out] as V3);
      }
    }
    // A broken lip of rock along the top's south edge, standing up to LIP px above the top and a few px in from the edge, so
    // the edge is not ruler-straight; higher and chipped at a run's ends. The top's cells stay level for taps and towers.
    const lipColour: V3 = [0.98, 1, 1.06];
    let lipPrev: V3 | null = null, lipBackPrev: V3 | null = null;
    for (let i = 0; i <= columns; i++) {
      const x0 = grid[i][0][0], fromEnd = Math.min(westEnd ? x0 - s.left : 99, eastEnd ? s.right - x0 : 99);
      const lift = bits() < 0.25 ? 0.2 : 0.8 + bits() * (fromEnd < 8 ? LIP - 0.8 : 2.2);
      const lip: V3 = [x0, h + lift, s.bottom + 0.2], back: V3 = [x0, h, s.bottom - 2 - bits() * 3];
      if (lipPrev && lipBackPrev) {
        tri(lipBackPrev, lipPrev, lip, lipColour, [0, 1, 0.4]);
        tri(lipBackPrev, lip, back, lipColour, [0, 1, 0.4]);
        // Its south side, down to the rim.
        tri(lipPrev, grid[i - 1][0], grid[i][0], shade(rows[0], rows[1], 1), [0, 0, 1]);
        tri(lipPrev, grid[i][0], lip, shade(rows[0], rows[1], 1), [0, 0, 1]);
      }
      lipPrev = lip;
      lipBackPrev = back;
    }
    // Rubble at the foot: low broken stones on the scree, short of FOOT, so the face meets the ground without a seam.
    for (let x = s.left + bits() * 4; x < s.right; x += 2 + bits() * 3.5) {
      const z = s.bottom + 2 + bits() * (FOOT - 4), r = 1 + bits() * (h > 30 ? 2.8 : 1.6), up = r * (0.6 + bits() * 0.7);
      const t = 0.62 + bits() * 0.3, stone: V3 = [t, t, t * 1.03], spin = bits() * 6.3;
      const corner = (k: number): V3 => [Math.min(s.right, Math.max(s.left, x + Math.cos(spin + (k * 2.1)) * r)), 0.05, Math.min(s.bottom + FOOT, z + Math.sin(spin + (k * 2.1)) * r * 0.8)];
      const apex: V3 = [Math.min(s.right, Math.max(s.left, x + (bits() - 0.5) * r * 0.5)), up, z];
      for (let k = 0; k < 3; k++) {
        const p = corner(k), q = corner(k + 1);
        tri(p, q, apex, [stone[0] * (k === 1 ? 1.15 : 1), stone[1] * (k === 1 ? 1.15 : 1), stone[2] * (k === 1 ? 1.15 : 1)], [(p[0] + q[0]) / 2 - x, 0.5, (p[2] + q[2]) / 2 - z]);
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
/** The most a crag's broken lip stands above its top, px: on its south edge only, too low to hide any part of a cell a tower stands on. */
export const LIP = 3.5;
