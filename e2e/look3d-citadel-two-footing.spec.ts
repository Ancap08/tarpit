import { expect, test, type Page } from '@playwright/test';
import { OPEN_BERM, OPEN_SHELF, OPEN_YARD, openTierTwo, WALL_SPOT } from './citadelTwo';

// Step T1 fix round (2026-12-10): on level 32's board in the 3D look a tower stands on the drawn ground, on a
// shelf, on the berm and on a wall spot, measured: the lowest point of each figure's meshes against the ground's
// height under the cell (the relief the ground mesh is built from, tierTwo.ts; src/game/look3d/citadel/tierTwo.test.ts
// pins the drawn ground to it at every open cell), and its root at that height.

const CELLS = [['shelf', OPEN_SHELF], ['berm', OPEN_BERM], ['yard shelf', OPEN_YARD], ['wall spot', WALL_SPOT]] as const;
// The towers the view stands as figures (the others are machines, look3d/machines.ts).
const TYPES = ['musketeer', 'longbow'] as const;

/** Per tower: the ground's height at its cell's centre, its root's height, and its lowest mesh point's. */
function footing(page: Page) {
  return page.evaluate(() => {
    type O = { visible: boolean; children: O[]; position: { y: number }; geometry?: { attributes: { position: { array: ArrayLike<number> } } }; matrixWorld: { elements: number[] }; updateWorldMatrix(a: boolean, b: boolean): void };
    const scene = window.__tarpit!.game.scene.getScene('game') as unknown as { view3d: { layout: { heightAtXY(x: number, y: number): number }; towers: Map<number, { root: O }> } };
    const view = scene.view3d;
    const out: Record<string, { ground: number; root: number; lowest: number }> = {};
    for (const [key, tower] of view.towers) {
      const col = key % 30, row = Math.floor(key / 30);
      tower.root.updateWorldMatrix(true, true);
      let lowest = Infinity;
      const walk = (o: O) => {
        if (!o.visible) return;
        const p = o.geometry?.attributes.position.array;
        if (p) {
          const e = o.matrixWorld.elements;
          for (let i = 0; i < p.length; i += 3) lowest = Math.min(lowest, e[1] * p[i] + e[5] * p[i + 1] + e[9] * p[i + 2] + e[13]);
        }
        o.children.forEach(walk);
      };
      walk(tower.root);
      out[`${col},${row}`] = { ground: view.layout.heightAtXY(col * 32 + 16, row * 32 + 16), root: tower.root.position.y, lowest };
    }
    return out;
  });
}

for (const [name, viewport, touch] of [['desktop', { width: 960, height: 580 }, false], ['upright', { width: 390, height: 844 }, true]] as const) {
  test.describe(`level 32 in 3D, ${name}`, () => {
  test.use({ viewport, hasTouch: touch, isMobile: touch });
  test('towers stand on the drawn ground on a shelf, the berm and a wall spot', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('tarpit.look', '3d'));
    await openTierTwo(page, touch, '');
    await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 90_000 });
    for (const type of TYPES) {
      await page.evaluate(({ cells, type }) => {
        const t = window.__tarpit!, s = t.state!();
        s.towers.length = 0;
        s.gold = 10_000;
        for (const c of cells) if (!t.buildAt!(c.col, c.row, type).ok) throw new Error(`no ${type} at ${c.col},${c.row}`);
        t.step!(0);
      }, { cells: CELLS.map(([, c]) => c), type });
      await page.waitForTimeout(400);
      const f = await footing(page);
      console.log(`FOOT ${name} ${type}: ${JSON.stringify(f)}`);
      for (const [where, c] of CELLS) {
        const m = f[`${c.col},${c.row}`];
        expect(m, `${type} on the ${where}`).toBeDefined();
        expect(Math.abs(m.root - m.ground), `${type} on the ${where}: root over the ground`).toBeLessThanOrEqual(0.5);
        // Its foot meets the ground: no gap under it, and sunk no deeper than a plinth's lip.
        expect(m.lowest - m.ground, `${type} on the ${where}: lowest point over the ground`).toBeLessThanOrEqual(0.5);
        expect(m.lowest - m.ground, `${type} on the ${where}: lowest point under the ground`).toBeGreaterThanOrEqual(-3);
      }
    }
  });
  });
}
