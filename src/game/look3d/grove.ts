// The wood's standing trees in the 3D look (docs/SCOPE-v5.md, step W1, in
// grey): one plain cone on a short trunk per tree cell, two instanced meshes,
// so a tree reads as one cell and a felled tree is gone. Its instances are
// rewritten only when a tree is felled. No kit art. The view's destroy()
// disposes its meshes with the rest of the scene.
import * as THREE from 'three';
import { cellCenter, standingTrees, type GameState } from '../../sim';

/** Sim px: the crown's radius and height, and the trunk's height under it. Inside a 32 px cell. */
export const GROVE = { crown: 13, height: 30, trunk: 6 } as const;

export class Grove {
  readonly root = new THREE.Group();
  private readonly crowns: THREE.InstancedMesh;
  private readonly trunks: THREE.InstancedMesh;
  private drawn = -1;

  /** `lift` is the ground's height under a board point (raised ground, as on the Pass's ridge); flat ground by default. */
  constructor(state: Pick<GameState, 'map' | 'felled'>, private readonly lift: (x: number, y: number) => number = () => 0) {
    const capacity = Math.max(1, state.map.trees?.length ?? 0);
    const crown = new THREE.ConeGeometry(GROVE.crown, GROVE.height, 9);
    crown.translate(0, GROVE.trunk + GROVE.height / 2, 0);
    const trunk = new THREE.CylinderGeometry(2.5, 3, GROVE.trunk, 6);
    trunk.translate(0, GROVE.trunk / 2, 0);
    this.crowns = new THREE.InstancedMesh(crown, new THREE.MeshStandardMaterial({ color: 0x3b623b, roughness: 0.9, flatShading: true }), capacity);
    this.trunks = new THREE.InstancedMesh(trunk, new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 1 }), capacity);
    for (const mesh of [this.crowns, this.trunks]) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.root.add(mesh);
    }
    this.update(state);
  }

  /** Lay one tree on every standing tree cell; nothing to do until a tree is felled. */
  update(state: Pick<GameState, 'map' | 'felled'>): void {
    const felled = state.felled?.length ?? 0;
    if (felled === this.drawn) return;
    this.drawn = felled;
    const matrix = new THREE.Matrix4();
    const trees = standingTrees(state);
    trees.forEach((cell, i) => {
      const c = cellCenter(cell);
      matrix.makeTranslation(c.x, this.lift(c.x, c.y), c.y);
      this.crowns.setMatrixAt(i, matrix);
      this.trunks.setMatrixAt(i, matrix);
    });
    for (const mesh of [this.crowns, this.trunks]) {
      mesh.count = trees.length;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }
}
