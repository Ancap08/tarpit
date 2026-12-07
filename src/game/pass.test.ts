// The Mountain Pass on screen (milestone 67): its name, where the ground
// detail may and may not go, and the touch snap on a board with crags.
import { describe, expect, it } from 'vitest';
import { CELL, GRID_COLS, GRID_ROWS, MAPS, MAP_IDS, PASS, PASS_CRAGS, PASS_TARN, cellCenter, isBuildableTerrain, type Cell, type Point, type Rect } from '../sim';
import { canGrow, cragsOf, decorFor } from './decor/recipe';
import { MAP_NAMES } from './names';
import { SNAP_CELLS, crossesBarrier, snapCell } from './touchAssist';

const inside = (p: Point, r: Rect) => p.x >= r.x && p.x <= r.x + r.width && p.y >= r.y && p.y <= r.y + r.height;
const open = (cell: Cell) => isBuildableTerrain(cell, PASS);

describe('the Mountain Pass in the game', () => {
  it('has a name beside the other boards', () => {
    expect(MAP_NAMES.pass).toBe('Mountain Pass');
    expect(new Set(Object.values(MAP_NAMES)).size).toBe(Object.keys(MAP_NAMES).length);
  });

  it('is the only board with crags', () => {
    expect(cragsOf(PASS)).toBe(PASS_CRAGS);
    for (const id of MAP_IDS) expect(cragsOf(MAPS[id])).toEqual([]);
  });

  it('puts no grass detail on bare rock or in the tarn, and grows trees only on open ground', () => {
    const decor = decorFor(PASS);
    expect(decorFor(PASS)).toEqual(decor);
    const ground = [...decor.tufts, ...decor.swayTufts, ...decor.flowers, ...decor.stones];
    expect(ground.length).toBeGreaterThan(20);
    for (const p of ground) {
      for (const rock of PASS_CRAGS) expect(inside(p, rock), `${p.x},${p.y}`).toBe(false);
      expect(inside(p, PASS_TARN), `${p.x},${p.y}`).toBe(false);
    }
    for (const plant of decor.growth) {
      expect(open(plant.cell)).toBe(true);
      expect(canGrow(plant.cell, PASS)).toBe(true);
    }
    for (const rock of PASS_CRAGS) expect(canGrow({ col: rock.x / CELL, row: rock.y / CELL }, PASS)).toBe(false);
  });
});

describe('the touch snap on the Mountain Pass', () => {
  const landscape = { map: PASS, down: { x: 0, y: 1 } };
  const portrait = { map: PASS, down: { x: 1, y: 0 } };

  it('lifts a finger on the top lane or on the heights onto the shelf', () => {
    for (const context of [landscape, portrait]) {
      // The top lane's upper cells sit under the shelf's lower row; the heights sit over its upper row.
      expect(snapCell({ col: 4, row: 8 }, { x: 144, y: 262 }, open, context)).toEqual({ col: 4, row: 7 });
      expect(snapCell({ col: 4, row: 5 }, { x: 144, y: 186 }, open, context)).toEqual({ col: 4, row: 6 });
    }
  });

  it('offers nothing in the middle of the coil: no cell there, and none reached across a lane', () => {
    for (const context of [landscape, portrait]) {
      for (const row of [10, 11]) for (let col = 2; col <= 8; col++) {
        expect(snapCell({ col, row }, cellCenter({ col, row }), open, context), `${col},${row}`).toBeNull();
      }
    }
  });

  it('from any cell that takes no tower, snaps only to open ground within reach and never across the road, the tarn or the cottage', () => {
    let snapped = 0;
    for (let row = 0; row < GRID_ROWS; row++) {
      for (let col = 0; col < GRID_COLS; col++) {
        const under = { col, row };
        if (open(under)) continue;
        for (const offset of [4, 16, 28]) {
          const p = { x: col * CELL + offset, y: row * CELL + offset };
          for (const context of [landscape, portrait]) {
            const got = snapCell(under, p, open, context);
            if (!got) continue;
            snapped++;
            expect(open(got)).toBe(true);
            expect(Math.max(Math.abs(got.col - col), Math.abs(got.row - row))).toBeLessThanOrEqual(Math.floor(SNAP_CELLS));
            expect(crossesBarrier(p, cellCenter(got), PASS), `${col},${row} to ${got.col},${got.row}`).toBe(false);
          }
        }
      }
    }
    expect(snapped).toBeGreaterThan(200);
  });
});
