import { describe, expect, it } from 'vitest';
import { CELL, GRID_COLS, GRID_ROWS, MAP_HEIGHT, MAP_WIDTH } from '../../sim';
import { LANDSCAPE } from '../layout';
import { Layout3d } from './camera';

describe('the 3D look board camera (milestone 60)', () => {
  const layout = new Layout3d();
  const { map } = layout;

  it('keeps the HUD where the landscape layout has it', () => {
    expect([layout.kind, layout.width, layout.height, layout.map]).toEqual(['landscape', LANDSCAPE.width, LANDSCAPE.height, LANDSCAPE.map]);
  });

  it('shows every cell inside the map box, with headroom above the far edge', () => {
    for (const p of [{ x: 0, y: 0 }, { x: MAP_WIDTH, y: 0 }, { x: 0, y: MAP_HEIGHT }, { x: MAP_WIDTH, y: MAP_HEIGHT }]) {
      const s = layout.toScreen(p);
      expect(s.x).toBeGreaterThanOrEqual(map.x);
      expect(s.x).toBeLessThanOrEqual(map.x + map.width);
      expect(s.y).toBeLessThanOrEqual(map.y + map.height);
    }
    // A 48 px figure on the far row still fits under the top edge.
    expect(layout.camera.project({ x: MAP_WIDTH / 2, y: 0 }, 48).y).toBeGreaterThan(map.y + 8);
    expect(layout.toScreen({ x: 0, y: 0 }).y).toBeGreaterThan(map.y + 40);
  });

  it('takes a tap on any cell centre back to that cell', () => {
    for (let col = 0; col < GRID_COLS; col++) {
      for (let row = 0; row < GRID_ROWS; row++) {
        const s = layout.cellCenter({ col, row });
        expect(layout.cellAt(s.x, s.y)).toEqual({ col, row });
      }
    }
  });

  it('round-trips ground points and draws far cells smaller', () => {
    const p = { x: 123.5, y: 77.25 };
    const back = layout.toWorld(layout.toScreen(p));
    expect(back.x).toBeCloseTo(p.x, 6);
    expect(back.y).toBeCloseTo(p.y, 6);
    const far = layout.cellRect({ col: 15, row: 0 }), near = layout.cellRect({ col: 15, row: GRID_ROWS - 1 });
    expect(far.width).toBeLessThan(near.width);
    expect(near.width).toBeLessThanOrEqual(CELL * 1.2);
  });

  it('finds no cell in the sky or off the board', () => {
    expect(layout.cellAt(map.x + map.width / 2, map.y + 1)).toBeNull();
    expect(layout.cellAt(map.x + 2, map.y + 60)).toBeNull();
    expect(layout.cellAt(480, map.y + map.height + 20)).toBeNull();
  });
});
