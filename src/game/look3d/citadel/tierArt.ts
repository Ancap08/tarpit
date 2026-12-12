// Citadel finishing batch, step F2: an upper tier's works (levels 32 to 35) in
// the shared citadel kit, as level 31's are (art.ts): the curtain wall in the
// kit's wall modules (battered foot, buttresses, arrow slits, crenels, banners)
// with its battered face out toward the road, a kit bastion on each wall spot,
// the two townsfolk's houses in the Pass kit's houses with their lit windows
// (the pillow windows), the keep on its ward with two drum towers behind and a
// banner, stone piers either side of the gate's passage, braziers on the wall's
// walk (their flames are tierAmbience.ts's), and the margins' pines and crags.
// Level 35 adds a timber rail and posts along its siege ramp's open side.
//
// Every piece stands within the block the tier's relief (tierRelief.ts) gives
// it, or off the board where no camera looks past it at a cell or a road, so
// the taps, the figures' footing and the sight tests are those of the grey
// board: the kit's walk and bastion tops are set to the relief's heights.
import * as THREE from 'three';
import { CELL, inPolygon, MAP_HEIGHT, MAP_WIDTH, patchAt, roadIds, roadPath, type Point, type TierMapId } from '../../../sim';
import type { Model } from '../assets';
import { mulberry } from '../ground';
import { CITADEL_LOOK } from './look';
import { HOUSE, LATTICE_X, type TierRelief } from './tierRelief';
import { TIER_BRAZIERS, TIER_LOOKS } from './tierLook';

export interface TierArt {
  root: THREE.Group;
  /** The kit's instanced pieces: the light setting thins those marked so (view.ts applyQuality). */
  scenery: { mesh: THREE.InstancedMesh; spots: number; thins: boolean; casts: 'always' | 'full' | 'never' }[];
  /** Every mesh, for the sight tests. */
  solids: THREE.Mesh[];
  /** Where each brazier stands on the walk: its foot (sim px) and the stone's height. */
  braziers: { x: number; y: number; h: number }[];
  /** The wall's drawn outer face, board y (the braziers' warm patches lie on it). */
  face: number;
}

/** The kit's wall module: 2.88 cells long, its walk at 2 cells, its battered face toward the glTF -z (c5_citadel_art.py). */
const MODULE = 2.88;
const WALK = 2.0;
const WALL_DEEP = 0.8;
/** The kit's bastion: 0.83 cells across its radius, its top at 2.2 cells. */
const BASTION_R = 0.83;
const BASTION_TOP = 2.2;
/** How far inside the wall's band (its south edge) the drawn outer face stands, px; and how much wider a bastion is drawn than the relief's. */
const FACE_IN = 7;
const BASTION_WIDER = 2;

/** A geometry with normals (the files leave some out, art.ts drawable()). */
function drawable(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  if (geometry.getAttribute('normal')) return geometry;
  const flat = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  flat.computeVertexNormals();
  return flat;
}

/** The kit's own material, as level 31's (art.ts), tinted toward the tier's stone. */
function kitMaterial(tint: number): THREE.MeshStandardMaterial {
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
  paint.color.setHex(tint).multiplyScalar(CITADEL_LOOK.lift);
  paint.name = 'citadel-tier-kit';
  const { knee, soft } = CITADEL_LOOK.highlights;
  paint.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float citadelLum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
      if (citadelLum > ${knee.toFixed(3)}) diffuseColor.rgb *= (${knee.toFixed(3)} + (citadelLum - ${knee.toFixed(3)}) * ${soft.toFixed(3)}) / citadelLum;`);
  };
  paint.customProgramCacheKey = () => `citadel-kit-${knee}-${soft}`;
  return paint;
}

/** A box from (x0, y0) to (x1, y1) on the board, `bottom` to `top` high. */
function box(x0: number, y0: number, x1: number, y1: number, bottom: number, top: number, material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, top - bottom, y1 - y0), material);
  mesh.position.set((x0 + x1) / 2, (bottom + top) / 2, (y0 + y1) / 2);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Stone courses for the keep's faces: pale ashlar with dark joints. */
function ashlar(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!, rand = mulberry(4300);
  ctx.fillStyle = '#B9B2A4';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    for (let x = (y / 8) % 2 ? -6 : 0; x < 64; x += 12) {
      const t = 150 + Math.floor(rand() * 50);
      ctx.fillStyle = `rgb(${t + 20}, ${t + 14}, ${t})`;
      ctx.fillRect(x + 0.8, y + 0.8, 10.4, 6.4);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** Places of the margins' pines: off the board where no camera looks past them at a cell or a road. */
function treeSpots(tier: TierRelief, count: number): Point[] {
  const rand = mulberry(4310), out: Point[] = [], ground = tier.board.map.ground!;
  const roads = [...roadIds(tier.board.map)].map((id) => roadPath(tier.board.map, id).path);
  const nearRoad = (x: number, y: number) => roads.some((line) => line.some((p) => Math.hypot(p.x - x, p.y - y) < 90));
  for (let tries = 0; out.length < count && tries < count * 20; tries++) {
    const x = -700 + rand() * 2400, y = -500 + rand() * 1400;
    // West and east of the board, south of it, or north of the keep: never on or just beside the board.
    const west = x < -90, east = x > MAP_WIDTH + 90, south = y > MAP_HEIGHT + 90, north = y < -170;
    if (!(west || east || south || north)) continue;
    if (patchAt(ground, x, y)?.kind === 'ravine' || inPolygon(x, y, tier.board.ward) || nearRoad(x, y)) continue;
    if (y > tier.board.wall.y0 - 40 && y < tier.board.wall.y1 + 40) continue;
    out.push({ x, y });
  }
  return out;
}

/** Tier `id`'s works in the kit, on its relief. */
export function tierArt(id: TierMapId, tier: TierRelief, kit: Model): TierArt {
  const look = TIER_LOOKS[id], { board } = tier;
  const root = new THREE.Group();
  root.name = 'citadel-tier-art';
  const paint = kitMaterial(look.stone);
  const solids: THREE.Mesh[] = [];
  const scenery: TierArt['scenery'] = [];
  const placed = new Map<string, THREE.Matrix4[]>();
  const put = (piece: string, x: number, h: number, y: number, turn: number, scale: THREE.Vector3) => {
    const list = placed.get(piece) ?? [];
    list.push(new THREE.Matrix4().compose(new THREE.Vector3(x, h, y), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), scale));
    placed.set(piece, list);
  };
  const add = (mesh: THREE.Mesh) => {
    root.add(mesh);
    solids.push(mesh);
  };

  // The curtain wall: kit modules along the band either side of the passage, turned so the battered face looks
  // south (out, toward the road); the walk at the relief's height, the outer face on the band's south edge.
  const { wall } = tier;
  const sy = (wall.top - wall.bottom) / (WALK * CELL), sz = 0.8;
  // The outer face a little inside the band's edge, so each bastion stands out of it as a round tower.
  const zc = wall.y1 - FACE_IN - (WALL_DEEP / 2) * CELL * sz;
  const runs: [number, number][] = [[LATTICE_X[0] + 600, wall.passage[0]], [wall.passage[1], LATTICE_X.at(-1)! - 600]];
  for (const [a, b] of runs) {
    const n = Math.max(1, Math.round((b - a) / (MODULE * CELL)));
    const sx = (b - a) / (n * MODULE * CELL);
    for (let i = 0; i < n; i++) {
      const x = a + (i + 0.5) * (b - a) / n;
      // A banner on every third module, and on the two beside the gate.
      const near = Math.abs(x - (wall.passage[0] + wall.passage[1]) / 2) < 140;
      put(i % 3 === 1 || near ? 'WallBanner' : 'Wall', x, wall.bottom, zc, Math.PI, new THREE.Vector3(sx * CELL, sy * CELL, sz * CELL));
    }
  }
  // A bastion on each wall spot: the tower stands on its top, at the relief's height.
  for (const cell of board.wallSpots) {
    const r = (tier.bastion.radius + BASTION_WIDER) / (BASTION_R * CELL), up = (tier.bastion.top - wall.bottom) / (BASTION_TOP * CELL);
    put('Bastion', (cell.col + 0.5) * CELL, wall.bottom, (cell.row + 0.5) * CELL, Math.PI, new THREE.Vector3(r * CELL, up * CELL, r * CELL));
  }
  // Braziers on the walk, between the wall spots.
  const braziers = TIER_BRAZIERS[id].map((x) => ({ x, y: zc - 2, h: wall.top }));
  for (const b of braziers) put('Brazier', b.x, b.h, b.y, 0, new THREE.Vector3(CELL, CELL, CELL));
  // The houses: the Pass kit's, turned long side to the road, their doors and windows south.
  board.houses.forEach((h, i) => put(i % 2 ? 'HouseB' : 'HouseA', h.x, tier.wall.top - 16, h.y, Math.PI / 2,
    new THREE.Vector3(0.5 * CELL, 0.5 * CELL, 0.43 * CELL)));
  // The keep's two drum towers behind it (north, where they hide nothing of the yard's road), and its banner.
  const k = tier.keepDoor;
  for (const dx of [-1, 1]) put('Drum', k.c.x + dx * (k.width / 2 - 4), k.base, k.c.y - k.depth / 2 + 4, 0, new THREE.Vector3(0.36 * CELL, 0.34 * CELL, 0.36 * CELL));
  put('KingsBanner', k.c.x, k.base + k.height, k.c.y, 0, new THREE.Vector3(0.9 * CELL, 0.9 * CELL, 0.9 * CELL));
  // The yard's life, on the castle's paving west of the yard shelf and clear of its road and the houses' windows:
  // a wagon, a tent and a banner by the houses.
  for (const [piece, x, y, turn] of [['Wagon', 108, 168, 0.4], ['TentTan', -24, 150, 0.2]] as const) {
    put(piece, x, tier.heightAt(x, y), y, turn, new THREE.Vector3(0.7 * CELL, 0.7 * CELL, 0.7 * CELL));
  }
  // The margins' pines, and crags among them.
  const trees = treeSpots(tier, 90), rand = mulberry(4320);
  for (const [i, p] of trees.entries()) {
    const h = tier.drawnHeight(p.x, p.y), s = (0.9 + rand() * 0.6) * CELL;
    if (i % 9 === 4) put(look.tree === 'SnowPine' ? 'SnowBoulder' : 'Boulder', p.x, h, p.y, rand() * 6.28, new THREE.Vector3(s * 0.8, s * 0.7, s * 0.8));
    else put(i % 11 === 7 ? 'DeadPine' : look.tree, p.x, h, p.y, rand() * 6.28, new THREE.Vector3(s, s * (1 + rand() * 0.3), s));
  }
  // The mountain behind: peaks well north of the keep.
  for (const [x, y, s, kind] of [[-200, -1100, 260, 'PeakHorn'], [520, -1300, 340, 'PeakSaddle'], [1200, -1150, 280, 'PeakHorn'], [1800, -1000, 220, 'PeakSaddle'], [-900, -900, 220, 'PeakSaddle']] as const) {
    put(kind, x, tier.drawnHeight(x, y) - 20, y, 0, new THREE.Vector3(s, s, s));
  }
  for (const [piece, matrices] of [...placed].sort(([a], [b]) => a.localeCompare(b))) {
    const source = kit.pieces.get(piece);
    if (!source) throw new Error(`citadel tier art: the kit has no ${piece}`);
    const mesh = new THREE.InstancedMesh(drawable(source.geometry as THREE.BufferGeometry), paint, matrices.length);
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.name = `citadel-tier-piece:${piece}`;
    const thins = /Pine|Boulder/.test(piece), peak = /^Peak/.test(piece);
    const casts = peak ? 'never' : thins ? 'full' : 'always';
    mesh.castShadow = casts !== 'never';
    mesh.receiveShadow = true;
    add(mesh);
    scenery.push({ mesh, spots: matrices.length, thins, casts });
  }

  // The keep: ashlar walls on its ward, crenels round its roof, its door south at the road's end, lit slits.
  const stone = new THREE.MeshLambertMaterial({ map: ashlar(), color: new THREE.Color(look.stone).multiplyScalar(0.95) });
  const keep = box(k.c.x - k.width / 2, k.c.y - k.depth / 2, k.c.x + k.width / 2, k.c.y + k.depth / 2, k.base, k.base + k.height, stone);
  add(keep);
  for (let x = k.c.x - k.width / 2 + 3; x < k.c.x + k.width / 2; x += 9) {
    for (const y of [k.c.y - k.depth / 2 + 2.5, k.c.y + k.depth / 2 - 2.5]) add(box(x - 2.5, y - 2.5, x + 2.5, y + 2.5, k.base + k.height, k.base + k.height + 5, stone));
  }
  // Its roof inside the crenels: lead, dark, so the keep reads from above against the ward's pale stone.
  add(box(k.c.x - k.width / 2 + 5, k.c.y - k.depth / 2 + 5, k.c.x + k.width / 2 - 5, k.c.y + k.depth / 2 - 5, k.base + k.height, k.base + k.height + 1.5,
    new THREE.MeshLambertMaterial({ color: look.roof })));
  const door = new THREE.Mesh(new THREE.PlaneGeometry(16, 24), new THREE.MeshLambertMaterial({ color: 0x4a3020 }));
  door.position.set(k.c.x, k.base + 12, k.c.y + k.depth / 2 + 0.4);
  root.add(door);
  const lit = new THREE.MeshBasicMaterial({ color: look.window });
  for (const dx of [-14, 14]) {
    const slit = new THREE.Mesh(new THREE.PlaneGeometry(4, 10), lit);
    slit.position.set(k.c.x + dx, k.base + 30, k.c.y + k.depth / 2 + 0.4);
    root.add(slit);
  }
  // The houses' lit windows on their south faces: the pillow windows.
  for (const h of board.houses) {
    for (const dx of [-10, 10]) {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(6, 7), lit);
      pane.position.set(h.x + dx, tier.wall.top - 16 + 12, h.y + HOUSE.depth / 2 + 1.5);
      root.add(pane);
    }
  }
  // Stone piers either side of the gate's passage, a little over the walk (low enough to hide none of the yard's road from the south), capped.
  const pier = kitTone(look.stone, 0x8c877c), cap = kitTone(look.stone, 0xb0aa9c);
  for (const x of [wall.passage[0] - 5, wall.passage[1] + 5]) {
    add(box(x - 5, wall.y0 + 4, x + 5, wall.y1, wall.bottom, wall.top + 12, pier));
    add(box(x - 6.5, wall.y0 + 2.5, x + 6.5, wall.y1 + 1.5, wall.top + 12, wall.top + 15, cap));
  }

  // Level 35: a timber rail and posts along the siege ramp's open side, rising with it.
  const siege = board.siegeRamp;
  if (siege) {
    const timber = new THREE.MeshLambertMaterial({ color: 0x6a4626 });
    const ys = siege.ramp.poly.map((p) => p.y), edge = Math.max(...ys) - 2;
    const { from, to, h0, h1 } = siege.ramp;
    const heightAt = (x: number) => h0 + ((x - from.x) / (to.x - from.x)) * (h1 - h0);
    for (let x = Math.min(from.x, to.x); x <= Math.max(from.x, to.x); x += 32) add(box(x - 1.6, edge - 1.6, x + 1.6, edge + 1.6, heightAt(x) - 2, heightAt(x) + 9, timber));
    const rail = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(to.x - from.x, h1 - h0), 2.4, 2.4), timber);
    rail.position.set((from.x + to.x) / 2, (h0 + h1) / 2 + 8, edge);
    rail.rotation.z = Math.atan2(h1 - h0, to.x - from.x);
    rail.castShadow = true;
    add(rail);
  }
  return { root, scenery, solids, braziers, face: wall.y1 - FACE_IN };
}

/** A plain material in the kit's stone, tinted toward the tier's. */
function kitTone(tint: number, base: number): THREE.MeshLambertMaterial {
  return new THREE.MeshLambertMaterial({ color: new THREE.Color(base).multiply(new THREE.Color(tint)) });
}
