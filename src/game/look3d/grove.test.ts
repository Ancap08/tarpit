// The wood in the 3D look (docs/SCOPE-v5.md, step W1): a felled tree is no
// longer drawn, and a fresh game (Play again) draws every tree again.
import { describe, expect, it } from 'vitest';
import { Matrix4, Vector3, type InstancedMesh } from 'three';
import { buildTower, cellCenter, createGame, WOOD_LEVELS, type Cell } from '../../sim';
import { Grove } from './grove';

const level = WOOD_LEVELS[0];
const TREE: Cell = { col: 10, row: 4 };

/** Where each drawn instance of each mesh stands, as "x,z". */
function placed(grove: Grove): string[][] {
  const meshes = grove.root.children as InstancedMesh[];
  const m = new Matrix4(), p = new Vector3();
  return meshes.map(mesh => Array.from({ length: mesh.count }, (_, i) => {
    mesh.getMatrixAt(i, m);
    p.setFromMatrixPosition(m);
    return `${p.x},${p.z}`;
  }));
}
const at = (cell: Cell) => `${cellCenter(cell).x},${cellCenter(cell).y}`;

describe('the 3D grove', () => {
  it('draws one crown and trunk per standing tree, and none on a felled cell', () => {
    const state = createGame({ level });
    const grove = new Grove(state);
    const [crowns, trunks] = placed(grove);
    expect(crowns).toHaveLength(314);
    expect(trunks).toEqual(crowns);
    expect(crowns).toContain(at(TREE));

    expect(buildTower(state, TREE, 'musketeer')).toMatchObject({ ok: true, gold: 190 });
    grove.update(state);
    const [after, trunksAfter] = placed(grove);
    expect(after).toHaveLength(313);
    expect(trunksAfter).toEqual(after);
    expect(after).not.toContain(at(TREE));
    expect(after).toEqual(crowns.filter(spot => spot !== at(TREE)));
  });

  it('draws every tree again for a fresh game after a restart', () => {
    const played = createGame({ level });
    buildTower(played, TREE, 'musketeer');
    const again = createGame({ level });
    const [crowns] = placed(new Grove(again));
    expect(crowns).toHaveLength(314);
    expect(crowns).toContain(at(TREE));
  });

  it('stands a tree on raised ground at the ground\'s height (level 74, the Pass\'s ridge)', () => {
    const state = createGame({ level: WOOD_LEVELS.find(l => l.id === 74)! });
    const ridge = { col: 15, row: 1 }, low = { col: 15, row: 4 };
    // The ridge's high ground stands 20 px up in this stand-in for the 3D layout; the rest is flat.
    const grove = new Grove(state, (_x, y) => (y < 64 && y >= 32 ? 20 : 0));
    const heights = new Map<string, number>();
    const m = new Matrix4(), p = new Vector3();
    const crowns = grove.root.children[0] as InstancedMesh;
    for (let i = 0; i < crowns.count; i++) {
      crowns.getMatrixAt(i, m);
      p.setFromMatrixPosition(m);
      heights.set(`${p.x},${p.z}`, p.y);
    }
    expect(heights.get(at(ridge))).toBe(20);
    expect(heights.get(at(low))).toBe(0);
  });
});
