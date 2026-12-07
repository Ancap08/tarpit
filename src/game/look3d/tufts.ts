// Milestone 63: grass tufts, standing up from the painted ground. A tuft is
// five blades (ten triangles, each blade drawn from both sides) and every tuft on the board is one
// instanced mesh: one draw, no shadow pass. None stands on the road or in
// water, and the tallest is lower than a tower's platform, so nothing a
// player taps or watches is covered.
import * as THREE from 'three';
import { distanceToPath, MAP_HEIGHT, MAP_WIDTH, type MapDef } from '../../sim';
import { inWater, mulberry, roadReach, waterShapes, type GroundKind } from './ground';
import { sways } from './sway';

/** Tufts on the full setting; the light setting draws `QUALITIES.light.trees` of them. */
export const TUFTS = 800;
const HEIGHT = 7;
/** How far past the board's edge tufts stand, toward the wood. */
const MARGIN = 150;

/** Where a board's tufts stand: `count` spots off the road and out of the water, nearest-first by nothing (the order is the seed's). */
export function tuftSpots(map: MapDef, ground: GroundKind, count = TUFTS): { x: number; y: number; turn: number; scale: number }[] {
  const rand = mulberry(6363), clear = roadReach(ground) + 4, waters = waterShapes(map, ground.water);
  const spots: { x: number; y: number; turn: number; scale: number }[] = [];
  for (let i = 0; i < count * 4 && spots.length < count; i++) {
    const x = -MARGIN + rand() * (MAP_WIDTH + MARGIN * 2), y = -MARGIN + rand() * (MAP_HEIGHT + MARGIN * 2);
    const turn = rand() * Math.PI * 2, scale = 0.7 + rand() * 0.6;
    if (distanceToPath({ x, y }, map) < clear || waters.some((w) => inWater(w, x, y, -10))) continue;
    spots.push({ x, y, turn, scale });
  }
  return spots;
}

/** One tuft: five blades leaning apart, the grass's own green at the foot and sunlit at the tip. */
function tuft(foot: THREE.Color, tip: THREE.Color): THREE.BufferGeometry {
  const positions: number[] = [], colours: number[] = [], normals: number[] = [];
  for (const [angle, lean, tall] of [[0, 2.2, 1], [1.3, 3.4, 0.7], [2.5, 2.8, 0.85], [3.8, 3.6, 0.65], [5.0, 2.6, 0.9]]) {
    const cos = Math.cos(angle), sin = Math.sin(angle), half = 1.5;
    // Two feet across the blade, one tip leaning outward.
    const a = [-sin * half, 0, cos * half], b = [sin * half, 0, -cos * half], c = [cos * lean, HEIGHT * tall, sin * lean];
    // Each blade twice, wound both ways, with the ground's own normal: lit as the ground is from either side.
    for (const [p, q] of [[a, b], [b, a]]) {
      positions.push(...p, ...q, ...c);
      colours.push(foot.r, foot.g, foot.b, foot.r, foot.g, foot.b, tip.r, tip.g, tip.b);
      normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}

/** The board's tufts as one mesh. `sway` bends them in the wind. */
export function tuftMesh(map: MapDef, ground: GroundKind, sway: boolean): THREE.InstancedMesh {
  const spots = tuftSpots(map, ground);
  const blades = ground.grass.blades;
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  if (sway) sways(material, HEIGHT, 1.3);
  const mesh = new THREE.InstancedMesh(tuft(new THREE.Color(blades[0]), new THREE.Color(blades[2]).lerp(new THREE.Color(0xe8e6a0), 0.35)), material, spots.length);
  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), size = new THREE.Vector3();
  spots.forEach((spot, i) => {
    turn.setFromAxisAngle(up, spot.turn);
    mesh.setMatrixAt(i, matrix.compose(at.set(spot.x, 0.4, spot.y), turn, size.setScalar(spot.scale)));
  });
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.userData.rest = Float32Array.from(mesh.instanceMatrix.array);
  return mesh;
}

/** A pool of tar on the ground: its middle, its radius and the share of it its edge reaches at an angle. */
export interface Pool { x: number; y: number; radius: number; edge(angle: number): number }

/** Whether a tuft at (x, y) stands in one of `pools` (with `spare` px to spare, a tuft's own reach). */
export function underPool(x: number, y: number, pools: readonly Pool[], spare = 4): boolean {
  return pools.some((pool) => Math.hypot(x - pool.x, y - pool.y) <= pool.radius * pool.edge(Math.atan2(y - pool.y, x - pool.x)) + spare);
}

/**
 * Lay flat every tuft that stands in a pool of tar, so no grass pokes
 * through it, and stand the rest as they were made. Called when the pools
 * change, not every frame. Returns how many lie flat.
 */
export function tuftsUnder(mesh: THREE.InstancedMesh, pools: readonly Pool[]): number {
  const rest = mesh.userData.rest as Float32Array, now = mesh.instanceMatrix.array as Float32Array;
  let flat = 0;
  for (let o = 0; o < rest.length; o += 16) {
    const under = pools.length > 0 && underPool(rest[o + 12], rest[o + 14], pools);
    // The same place, with no size: the first three columns are the tuft's turn and scale.
    for (let k = 0; k < 12; k++) now[o + k] = under ? 0 : rest[o + k];
    if (under) flat++;
  }
  mesh.instanceMatrix.needsUpdate = true;
  return flat;
}
