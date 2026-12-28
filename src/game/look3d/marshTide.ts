// The marsh's cells in the 3D look (docs/SCOPE-v5.md, "The Marsh Causeway",
// step 1, in grey): one plain flat square per cell off the road and the
// cottage, just above the kit's ground: water, a pale low bank, or an island.
// On a high-tide wave the banks turn to a paler water. One instanced mesh,
// its colours rewritten only when the tide turns. No kit art. The view's
// destroy() disposes its mesh with the rest of the scene.
import * as THREE from 'three';
import { CELL, cellCenter, GRID_COLS, GRID_ROWS, isHighTide, type Cell, type GameState } from '../../sim';
import { MARSH_COLORS, marshCell, type MarshCell } from '../draw/marsh';

/** Sim px above the ground: over the kit's grass, under every figure and tower. */
export const MARSH_LIFT = 0.6;

export class MarshTide {
  readonly root = new THREE.Group();
  readonly cells: readonly { cell: Cell; kind: MarshCell }[];
  private readonly mesh: THREE.InstancedMesh;
  private drawn?: boolean;

  constructor(state: Pick<GameState, 'map' | 'level' | 'phase' | 'wave'>) {
    const cells: { cell: Cell; kind: MarshCell }[] = [];
    for (let row = 0; row < GRID_ROWS; row++) for (let col = 0; col < GRID_COLS; col++) {
      const kind = marshCell(state.map, { col, row });
      if (kind) cells.push({ cell: { col, row }, kind });
    }
    this.cells = cells;
    const square = new THREE.PlaneGeometry(CELL, CELL);
    square.rotateX(-Math.PI / 2);
    this.mesh = new THREE.InstancedMesh(square, new THREE.MeshStandardMaterial({ roughness: 0.85 }), Math.max(1, cells.length));
    this.mesh.receiveShadow = true;
    const matrix = new THREE.Matrix4();
    cells.forEach(({ cell }, i) => {
      const c = cellCenter(cell);
      matrix.makeTranslation(c.x, MARSH_LIFT, c.y);
      this.mesh.setMatrixAt(i, matrix);
    });
    this.mesh.count = cells.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.computeBoundingSphere();
    this.root.add(this.mesh);
    this.update(state);
  }

  /** The colour each cell is drawn in now, as a hex number. */
  colour(kind: MarshCell, flooded: boolean): number {
    return kind === 'bank' ? (flooded ? MARSH_COLORS.flooded : MARSH_COLORS.bank) : MARSH_COLORS[kind];
  }

  /** Recolour the banks when the tide has turned; nothing to do otherwise. */
  update(state: Pick<GameState, 'level' | 'phase' | 'wave'>): void {
    const flooded = isHighTide(state);
    if (flooded === this.drawn) return;
    this.drawn = flooded;
    const colour = new THREE.Color();
    this.cells.forEach(({ kind }, i) => this.mesh.setColorAt(i, colour.setHex(this.colour(kind, flooded))));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  /** True when the banks are drawn flooded. */
  get flooded(): boolean {
    return this.drawn === true;
  }
}
