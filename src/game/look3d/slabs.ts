// Milestone 70: raised ground as drawn. Every slab of a board's raised
// ground (rise.ts) in one static mesh of two materials: the tops carry the
// board's own painted patch (the same texture as the ground, at the same
// place), so what is painted on the high cells is on the slabs' tops; the
// sides are plain lit rock. Both are Lambert, as the ground is: the same
// sun, sky, night light and haze. The slabs cast and take shadows.
import * as THREE from 'three';
import { PATCH } from './ground';
import type { RaisedGround } from './rise';

/** The rock of a slab's sides when the board names none. */
export const SLAB_ROCK = '#7d7b73';

type V3 = [number, number, number];

/** The mesh of every slab. `painted` is the board's painted patch (ground.ts boardPatch), laid over PATCH. */
export function slabMesh(raised: RaisedGround, painted: THREE.Texture, rock = SLAB_ROCK): THREE.Mesh {
  const position: number[] = [], normal: number[] = [], uv: number[] = [], index: number[] = [];
  const h = raised.height;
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
    quad([[s.left, h, s.top], [s.right, h, s.top], [s.right, h, s.bottom], [s.left, h, s.bottom]], [0, 1, 0], top);
  }
  const tops = index.length;
  for (const s of raised.slabs) {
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

