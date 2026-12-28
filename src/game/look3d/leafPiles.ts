// Harvest Fires' leaf piles in the 3D look (docs/SCOPE-v5.md, step 1, in
// grey): a plain low mound on each laid pile's cell, ash grey once burnt, and
// while a pile burns its road stretches as flat orange bands a little over
// the road. The boards of this chapter are flat, so every mark lies at height
// 0 as the other flat marks do (drape.ts). Rebuilt only when a pile is lit
// or goes out. No kit art. The view's destroy() disposes its meshes with the
// rest of the scene.
import * as THREE from 'three';
import { cellCenter, positionAlongPath, type GameState, type Point } from '../../sim';
import { LEAF_BAND, LEAF_COLORS, LEAF_HEAP, leafKey } from '../draw/leafPiles';

/** Sim px: the mound's height, and the band's lift over the road. */
export const LEAF_3D = { mound: 12, lift: 0.6 } as const;

export class LeafPiles3d {
  readonly root = new THREE.Group();
  private readonly heap = new THREE.MeshStandardMaterial({ color: LEAF_COLORS.heap, roughness: 1, flatShading: true });
  private readonly ash = new THREE.MeshStandardMaterial({ color: LEAF_COLORS.ash, roughness: 1, flatShading: true });
  private readonly fire = new THREE.MeshBasicMaterial({ color: LEAF_COLORS.fire, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide });
  private readonly mound = new THREE.ConeGeometry(LEAF_HEAP, LEAF_3D.mound, 10);
  private readonly mounds: THREE.Mesh[] = [];
  private bands?: THREE.Mesh;
  private drawn = '';

  constructor(state: Pick<GameState, 'map' | 'leafPiles'>) {
    this.mound.translate(0, LEAF_3D.mound / 2, 0);
    for (const pile of state.leafPiles ?? []) {
      const mesh = new THREE.Mesh(this.mound, this.heap);
      const c = cellCenter(pile.cell);
      mesh.position.set(c.x, 0, c.y);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.mounds.push(mesh);
      this.root.add(mesh);
    }
    this.update(state);
  }

  update(state: Pick<GameState, 'map' | 'leafPiles'>): void {
    const piles = state.leafPiles ?? [];
    const key = leafKey(piles);
    if (key === this.drawn) return;
    this.drawn = key;
    piles.forEach((pile, i) => {
      if (this.mounds[i]) this.mounds[i].material = pile.used ? this.ash : this.heap;
    });
    if (this.bands) {
      this.root.remove(this.bands);
      this.bands.geometry.dispose();
      this.bands = undefined;
    }
    const quads: number[] = [];
    const half = LEAF_BAND / 2;
    for (const pile of piles) {
      if (pile.burnTicksLeft <= 0) continue;
      for (const stretch of pile.stretches) {
        const points: Point[] = [];
        for (let d = stretch.from; d < stretch.to; d += 8) points.push(positionAlongPath(state.map, d));
        points.push(positionAlongPath(state.map, stretch.to));
        for (let k = 1; k < points.length; k++) {
          const a = points[k - 1], b = points[k];
          const len = Math.hypot(b.x - a.x, b.y - a.y);
          if (len === 0) continue;
          // A quad half the band each side of a to b, reaching half a band past each end so the corners close.
          const ux = (b.x - a.x) / len, uy = (b.y - a.y) / len, nx = -uy * half, ny = ux * half;
          const ax = a.x - ux * half / 2, ay = a.y - uy * half / 2, bx = b.x + ux * half / 2, by = b.y + uy * half / 2;
          const y = LEAF_3D.lift;
          quads.push(ax + nx, y, ay + ny, bx + nx, y, by + ny, bx - nx, y, by - ny);
          quads.push(ax + nx, y, ay + ny, bx - nx, y, by - ny, ax - nx, y, ay - ny);
        }
      }
    }
    if (!quads.length) return;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(quads), 3));
    this.bands = new THREE.Mesh(geometry, this.fire);
    this.bands.renderOrder = 2;
    this.root.add(this.bands);
  }
}
