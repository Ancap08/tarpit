// The dark patch under a tower or an enemy where it meets the ground
// (milestone 63, silhouette and contrast). The sun's shadow falls to one
// side and is soft; this sits right under the feet, so a figure reads as
// standing on the board and its outline is held against grass and road
// alike. It is a flat disc with a soft edge, not a light: the lights belong
// to the world.
import * as THREE from 'three';

/** Radius of the patch under a tower, in sim px (a cell is 32). */
export const TOWER_CONTACT = 19;
/** Radius of the patch under an enemy, as a part of its drawn scale. */
export const ENEMY_CONTACT = 0.3;
/** How dark the middle of the patch is: 0 none, 1 black. */
export const CONTACT_DARK = 0.5;
/** Height above the ground, in sim px: over the painted ground, under every foot. */
const LIFT = 0.45;

let shared: { geometry: THREE.BufferGeometry; material: THREE.MeshBasicMaterial } | null = null;

/** How dark the patch is `r` of the way from its middle (0) to its edge (1). */
export function contactShade(r: number): number {
  const u = Math.max(0, Math.min(1, r));
  // Full to 35% of the radius, then a smooth fall to nothing at the edge.
  const f = u <= 0.35 ? 0 : (u - 0.35) / 0.65;
  return CONTACT_DARK * (1 - f * f * (3 - 2 * f));
}

function make(): { geometry: THREE.BufferGeometry; material: THREE.MeshBasicMaterial } {
  const size = 64, canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2);
      image.data[(y * size + x) * 4 + 3] = Math.round(255 * contactShade(r));
    }
  }
  ctx.putImageData(image, 0, 0);
  const material = new THREE.MeshBasicMaterial({
    color: 0x0c0f0a, map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false, fog: false,
  });
  return { geometry: new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), material };
}

/**
 * A contact patch of `radius`, to be added to a figure's root. `scale` is
 * the root's own scale and `altitude` its height, so the patch lies on the
 * ground at its true size whatever its parent does.
 */
export function contactPatch(radius: number, scale = 1, altitude = 0): THREE.Mesh {
  shared ??= make();
  const mesh = new THREE.Mesh(shared.geometry, shared.material);
  mesh.name = 'contact';
  mesh.scale.setScalar(radius / scale);
  mesh.position.y = (LIFT - altitude) / scale;
  // Above the painted ground (order 1) and under the rings and marks drawn on it (2 and up).
  mesh.renderOrder = 1.5;
  return mesh;
}

/** Free the shared texture when the view is destroyed. */
export function disposeContact(): void {
  shared?.material.map?.dispose();
  shared?.material.dispose();
  shared?.geometry.dispose();
  shared = null;
}
