// Step T1 of the citadel's tiers: level 32's board (tier two) in the 3D look,
// in grey: plain shaded shapes, no art file; from step T2 any upper tier's
// (33 and 34), each from its own relief (tierRelief.ts). The ground is the relief's
// lattice (the rules' heights), coloured by what it is: the road, a shelf a
// tower may stand on, a bank too steep, the ravine, the castle's plateau.
// On it the works of tierTwo.ts: the wall, a bastion on each wall spot, the
// two houses whose windows are the pillow windows and the keep on its ward. The
// wall spots are outlined on the bastions' tops, as level 31's cells are.
import * as THREE from 'three';
import { CELL, distanceToPath, groundBlock, inPolygon, inRavine, TIER_BANDS } from '../../../sim';
import { HOUSE, LATTICE_X, LATTICE_Y, type TierRelief } from './tierRelief';
import { TIER_TWO } from './tierTwo';
import { CITADEL_LOOK } from './look';
import { TIER_GROUND_RECT } from './tierPaint';

/** The grey board's colours (linear tones of the Classic drawing's palette). */
const TONE = {
  road: 0xb9ae96, roadEdge: 0x93896f, shelf: 0x8ea877, bank: 0x6f7f5c, low: 0x86a56e, ravine: 0x4b4a4f, plateau: 0x767982, ward: 0x9a9ca6,
  // The yard's road behind the wall: a light warm sand on the cool slate plateau, so it reads through the haze (T1 fix).
  yard: 0xe3c88e, yardEdge: 0x9c8660,
  stone: 0x9a968e, walk: 0xbdb7ab, roof: 0x8a5a44, window: 0xffd27a,
} as const;

const colour = new THREE.Color();
const B = TIER_BANDS;
/** The ground's tone at a lattice point. */
function toneAt(tier: TierRelief, x: number, y: number): number {
  const { map, wall, ward } = tier.board, ground = map.ground!;
  // Inside the wall: the yard's road, the keep's ward (a lighter stone, higher ground), the plateau.
  const road = distanceToPath({ x, y }, map), inside = y < wall.y1;
  if (road <= 18) return inside ? TONE.yard : TONE.road;
  if (road <= 22) return inside ? TONE.yardEdge : TONE.roadEdge;
  if (inPolygon(x, y, ward)) return TONE.ward;
  if (inPolygon(x, y, ground.castle)) return TONE.plateau;
  if (inRavine(ground, x, y)) return TONE.ravine;
  // A bank: ground whose 32 px around rises more than a tower may stand on (the rules' steepness limit).
  const cell = { col: Math.floor(x / CELL), row: Math.floor(y / CELL) };
  const steep = x >= 0 && x < 960 && y >= 0 && y < 480 ? groundBlock(ground, cell) === 'steep'
    : (y > B.lowBank && y < B.lowFoot) || (y > B.bermBank && y < B.middleTop);
  if (steep) return TONE.bank;
  return y >= B.lowFoot ? TONE.low : TONE.shelf;
}

/**
 * The ground: the tier's lattice (tierRelief.ts), split as drawnHeight() splits it. Step F2: with `painted` (the
 * tier's ground picture, tierPaint.ts) laid straight down onto it, as level 31's turf takes its picture; without, the
 * grey tones of steps T1 to T3 per point.
 */
export function tierTwoGround(tier: TierRelief = TIER_TWO, painted?: THREE.Texture): THREE.Mesh {
  const nx = LATTICE_X.length, ny = LATTICE_Y.length;
  const pos = new Float32Array(nx * ny * 3), col = new Float32Array(nx * ny * 3), uv = new Float32Array(nx * ny * 2);
  const R = TIER_GROUND_RECT;
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i, x = LATTICE_X[i], y = LATTICE_Y[j];
      pos.set([x, tier.latticeHeight(i, j), y], k * 3);
      colour.setHex(toneAt(tier, x, y));
      col.set([colour.r, colour.g, colour.b], k * 3);
      uv.set([(x - R.x) / R.width, 1 - (y - R.y) / R.height], k * 2);
    }
  }
  const index: number[] = [];
  for (let j = 0; j < ny - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i, b = a + 1, c = a + nx + 1, d = a + nx;
      // The diagonal from (i, j) to (i + 1, j + 1), wound to face up.
      index.push(a, c, b, a, d, c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (painted) geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  else geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const material = painted ? new THREE.MeshLambertMaterial({ map: painted }) : new THREE.MeshLambertMaterial({ vertexColors: true });
  // The painted ground is drawn a little brighter, as level 31's is (look.ts groundLift).
  if (painted) material.color.setScalar(CITADEL_LOOK.groundLift);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.name = 'tier-two-ground';
  return mesh;
}

/** A box from (x0, y0) to (x1, y1) on the board, `bottom` to `top` high. */
function box(x0: number, y0: number, x1: number, y1: number, bottom: number, top: number, material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, top - bottom, y1 - y0), material);
  mesh.position.set((x0 + x1) / 2, (bottom + top) / 2, (y0 + y1) / 2);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** The castle's works, as the tier's blocks say, with merlons on the wall, roofs on the houses and lit windows. */
export function tierTwoWorks(tier: TierRelief = TIER_TWO): { root: THREE.Group; solids: THREE.Mesh[] } {
  const root = new THREE.Group(), solids: THREE.Mesh[] = [];
  root.name = 'tier-two-works';
  const stone = new THREE.MeshLambertMaterial({ color: TONE.stone }), walk = new THREE.MeshLambertMaterial({ color: TONE.walk });
  const roof = new THREE.MeshLambertMaterial({ color: TONE.roof }), window = new THREE.MeshBasicMaterial({ color: TONE.window });
  const add = (m: THREE.Mesh) => {
    root.add(m);
    solids.push(m);
  };
  for (const b of tier.blocks) {
    const x0 = b.c.x - b.hu, x1 = b.c.x + b.hu, y0 = b.c.y - b.hf, y1 = b.c.y + b.hf;
    if (b.name === 'wall') {
      add(box(x0, y0, x1, y1, b.bottom, b.top, stone));
      // Merlons on the outer (south) edge of the walk, cut back where a bastion stands.
      for (let x = Math.ceil(Math.max(x0, -320) / 12) * 12; x < Math.min(x1, 1280); x += 12) {
        if (tier.board.wallSpots.some((s) => Math.abs(x - (s.col + 0.5) * CELL) < tier.bastion.radius + 2)) continue;
        add(box(x - 3, y1 - 5, x + 3, y1, b.top, b.top + 6, stone));
      }
    } else if (b.name === 'bastion') {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(b.hu, b.hu + 2, b.top - b.bottom, 20), stone);
      tower.position.set(b.c.x, (b.top + b.bottom) / 2, b.c.y);
      tower.castShadow = tower.receiveShadow = true;
      add(tower);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(b.hu - 3, b.hu - 3, 0.6, 20), walk);
      top.position.set(b.c.x, b.top + 0.3, b.c.y);
      root.add(top);
    } else if (b.name === 'house') {
      add(box(x0, y0, x1, y1, b.bottom, b.bottom + HOUSE.wall, stone));
      // A pitched roof along the house, its ridge east to west.
      const shape = new THREE.Shape([new THREE.Vector2(-HOUSE.depth / 2 - 2, 0), new THREE.Vector2(HOUSE.depth / 2 + 2, 0), new THREE.Vector2(0, HOUSE.ridge)]);
      const prism = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: HOUSE.width + 4, bevelEnabled: false }), roof);
      prism.rotation.y = Math.PI / 2;
      prism.position.set(x0 - 2, b.bottom + HOUSE.wall, b.c.y);
      prism.castShadow = true;
      add(prism);
      // Its lit windows on the south face: the pillow windows.
      for (const dx of [-11, 11]) {
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(8, 9), window);
        pane.position.set(b.c.x + dx, b.bottom + HOUSE.wall * 0.55, y1 + 0.4);
        root.add(pane);
      }
    } else {
      add(box(x0, y0, x1, y1, b.bottom, b.top, stone));
      // Its door on the south face, at the road's end.
      const door = new THREE.Mesh(new THREE.PlaneGeometry(18, 28), new THREE.MeshLambertMaterial({ color: 0x4a3426 }));
      door.position.set(b.c.x, b.bottom + 14, y1 + 0.4);
      root.add(door);
    }
  }
  return { root, solids };
}

/** Each wall spot outlined on its bastion's top, as level 31's cells are (mesh.ts cellOutlines). */
export function wallSpotOutlines(tier: TierRelief = TIER_TWO): THREE.Mesh {
  const pos: number[] = [];
  const quad = (x0: number, y0: number, x1: number, y1: number, h: number) => pos.push(x0, h, y0, x1, h, y0, x1, h, y1, x0, h, y0, x1, h, y1, x0, h, y1);
  for (const cell of tier.board.wallSpots) {
    const x = cell.col * CELL + 3, y = cell.row * CELL + 3, s = CELL - 6, h = tier.bastion.top + 0.8, w = 2;
    quad(x, y, x + s, y + w, h);
    quad(x, y + s - w, x + s, y + s, h);
    quad(x, y, x + w, y + s, h);
    quad(x + s - w, y, x + s, y + s, h);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
  mesh.renderOrder = 2;
  mesh.name = 'citadel-cells';
  return mesh;
}
