// Citadel step C5: tier one's art in the 3D look (level 31), from picture
// round five, option A (docs/review/citadel-c5/README.md). Two files, built by
// scripts/art/c5_citadel_art.py: the shared kit (citadel-kit.glb: the
// citadel's walls, drums, bastions, platforms, gatehouse, stair, brazier and
// camp, the Mountain Pass pieces the citadel uses, the backdrop's two peak
// kinds) and tier one's layout (citadel-t1.glb: its own rock, terraces,
// plateau, bridge and the rough tiers behind, and where each shared piece
// stands). Each shared piece is one instanced mesh; the own pieces are a few
// meshes. The turf tops take the painted ground (paint.ts).
//
// The art's tops stand at relief.ts's heights (round five built it on that
// module's port), so the figures, marks, taps and effects, which read only
// relief.ts, stand on it. Its water, glow and spray are step C6's (ambience.ts).
import * as THREE from 'three';
import { CELL, MAP_HEIGHT, MAP_WIDTH } from '../../../sim';
import type { Model } from '../assets';
import { CITADEL_LOOK } from './look';
import { GROUND_RECT } from './paint';
import { TIER_TWO } from './relief';

/** The material name of the faces that take the painted ground (scripts/art/c5_citadel_art.py). */
const GROUND = 'CitadelGround';
/** Pieces the light setting thins, as it thins the other boards' trees (gauge.ts QUALITIES.trees). */
const THINS = new Set(['AlpinePine', 'SnowPine', 'DeadPine']);

export interface CitadelArt {
  /** Everything, at sim px (the files are in cells). */
  root: THREE.Group;
  /** The shared pieces' instanced meshes: the light setting thins those marked so. */
  /** `casts`: when the patch casts a shadow (view.ts applyQuality): on every setting, on the full one only, or never. */
  scenery: { mesh: THREE.InstancedMesh; spots: number; thins: boolean; casts: 'always' | 'full' | 'never' }[];
  /** Every mesh of the art, for the sight tests (what stands between the camera and a cell or the road). */
  solids: THREE.Mesh[];
}

/**
 * A geometry ready to draw: the files leave out normals of pieces drawn flat (glb_pack.py), which
 * three.js would draw with screen-space normals; here they get face normals again, so the shadows'
 * normal bias works on them as on every other piece.
 */
function drawable(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  if (geometry.getAttribute('normal')) return geometry;
  const flat = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  flat.computeVertexNormals();
  return flat;
}

/** Texture coordinates of the painted ground: straight down onto the board, from each vertex's board position. */
function groundUv(geometry: THREE.BufferGeometry, matrix: THREE.Matrix4): void {
  const pos = geometry.getAttribute('position'), uv = new Float32Array(pos.count * 2), p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).applyMatrix4(matrix);
    uv[i * 2] = (p.x - GROUND_RECT.x) / GROUND_RECT.width;
    uv[i * 2 + 1] = 1 - (p.z - GROUND_RECT.y) / GROUND_RECT.height;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

/** The side of a patch of the board whose copies of a piece are drawn together, in the layout's units (cells: 192 px). */
const CHUNK = 6;

/**
 * Whether a copy at (x, z), in cells, casts a shadow: on the board or within MARGIN cells of it, and not up on
 * tier two (x + z under its edge), whose walls and drums would shade the yard's road at the end of the day.
 */
function casts(x: number, z: number): boolean {
  return nearBoard(x, z) && (x + z) * CELL >= TIER_TWO.edge;
}

/** Whether a copy at (x, z), in cells, stands on the board or within MARGIN cells of it. */
function nearBoard(x: number, z: number): boolean {
  return x > -MARGIN && x < MAP_WIDTH / CELL + MARGIN && z > -MARGIN && z < MAP_HEIGHT / CELL + MARGIN;
}
const MARGIN = 1;
/** The Pass kit's pieces: the costliest in triangles (a house is about 2,000). On the light setting they cast no shadow. */
const FULL_SHADOWS = new Set(['AlpinePine', 'SnowPine', 'DeadPine', 'HouseA', 'HouseB', 'Boulder', 'SnowBoulder', 'Shrub', 'MountainCrag']);


/** Tier one's art: `kit` (the shared pieces), `layout` (tier one's own pieces and placements), on the painted `ground`. */
export function citadelArt(kit: Model, layout: Model, ground: THREE.Texture): CitadelArt {
  const root = new THREE.Group();
  root.name = 'citadel-art';
  root.scale.setScalar(CELL);
  // The kits' own material (m60_meadow_kit.py: flat colours per corner, rough, not metal, both sides), one for all.
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
  // Round five's stills were lit in Blender; under the game's day light the same colours come out about a third
  // darker (docs/review/citadel-c5/README.md), so tier one's art is lifted by CITADEL_LOOK.lift to meet them. Its own materials only.
  paint.color.setScalar(CITADEL_LOOK.lift);
  paint.name = 'citadel-kit';
  const { knee, soft } = CITADEL_LOOK.highlights;
  paint.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float citadelLum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
      if (citadelLum > ${knee.toFixed(3)}) diffuseColor.rgb *= (${knee.toFixed(3)} + (citadelLum - ${knee.toFixed(3)}) * ${soft.toFixed(3)}) / citadelLum;`);
  };
  paint.customProgramCacheKey = () => `citadel-kit-${knee}-${soft}`;
  // Both sides, as the file's material asks: some turf tops are wound clockwise seen from above.
  const turf = new THREE.MeshLambertMaterial({ map: ground, side: THREE.DoubleSide });
  turf.color.setScalar(CITADEL_LOOK.groundLift);
  turf.name = 'citadel-ground';
  const solids: THREE.Mesh[] = [];
  const scale = new THREE.Matrix4().makeScale(CELL, CELL, CELL);

  // Tier one's own pieces, where they stand.
  const own: THREE.Mesh[] = [];
  layout.scene.updateMatrixWorld(true);
  layout.scene.traverse((node) => {
    if (node instanceof THREE.Mesh) own.push(node);
  });
  for (const source of own) {
    const isGround = (source.material as THREE.Material).name === GROUND;
    const geometry = drawable(source.geometry as THREE.BufferGeometry);
    const matrix = source.matrixWorld.clone();
    if (isGround) groundUv(geometry, new THREE.Matrix4().multiplyMatrices(scale, matrix));
    const mesh = new THREE.Mesh(geometry, isGround ? turf : paint);
    mesh.name = `citadel-own:${source.parent?.name || source.name}`;
    matrix.decompose(mesh.position, mesh.quaternion, mesh.scale);
    // Tier one casts; the tiers behind it (off the board, up the mountain) do not: a shadow there is not worth its cost.
    mesh.castShadow = !isGround && /tier1$/.test(mesh.name);
    mesh.receiveShadow = true;
    root.add(mesh);
    solids.push(mesh);
  }

  // Each shared piece, instanced at every spot the layout places it: one instanced mesh for each patch of the
  // board (CHUNK), so the camera and the sun's shadow pass leave out the patches they do not see.
  const scenery: CitadelArt['scenery'] = [];
  const t = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), m = new THREE.Matrix4();
  for (const [piece, spots] of [...layout.placed].sort(([a], [b]) => a.localeCompare(b))) {
    const source = kit.pieces.get(piece);
    if (!source) throw new Error(`citadel art: the kit has no ${piece}`);
    const geometry = drawable(source.geometry as THREE.BufferGeometry);
    const patches = new Map<string, THREE.Matrix4[]>();
    for (let i = 0; i < spots.translation.count; i++) {
      t.fromBufferAttribute(spots.translation, i);
      q.set(spots.rotation.getX(i), spots.rotation.getY(i), spots.rotation.getZ(i), spots.rotation.getW(i));
      s.fromBufferAttribute(spots.scale, i);
      // By patch, and by whether this copy stands on the board or near it (only those cast shadows).
      const key = `${Math.floor(t.x / CHUNK)},${Math.floor(t.z / CHUNK)},${casts(t.x, t.z) ? 1 : 0}`;
      const list = patches.get(key) ?? [];
      list.push(m.compose(t, q, s).clone());
      patches.set(key, list);
    }
    for (const [key, matrices] of [...patches].sort(([a], [b]) => a.localeCompare(b))) {
      const casts = !key.endsWith(',1') ? 'never' : FULL_SHADOWS.has(piece) ? 'full' : 'always';
      const mesh = new THREE.InstancedMesh(geometry, paint, matrices.length);
      matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.name = `citadel-piece:${piece}:${key}`;
      mesh.castShadow = casts !== 'never';
      mesh.receiveShadow = true;
      root.add(mesh);
      solids.push(mesh);
      scenery.push({ mesh, spots: matrices.length, thins: THINS.has(piece), casts });
    }
  }
  return { root, scenery, solids };
}
