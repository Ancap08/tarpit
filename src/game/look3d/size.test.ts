import { describe, expect, it } from 'vitest';
import { ENEMY_KINDS, FIGURE_SIZE, MACHINE_KINDS, TOWER_KINDS } from './tables';

// Kyle's pick after the figure study: 1.4 times life size for figures and
// machines, in both layouts (the size is in the tables, not the layout).
describe('figures and machines are drawn 1.4 times life size', () => {
  it('the size is 1.4', () => {
    expect(FIGURE_SIZE).toBe(1.4);
  });

  it('every tower figure is that much larger than a cell, on a stand that is not, with its feet on the stand', () => {
    for (const kind of Object.values(TOWER_KINDS)) {
      expect(kind.scale).toBeCloseTo(32 * FIGURE_SIZE);
      expect(kind.standScale).toBe(32);
      // The top of the stand, 0.25 units of the stand's own size.
      expect(kind.lift * kind.scale).toBeCloseTo(0.25 * 32);
    }
  });

  it('every machine and every enemy is that much larger', () => {
    for (const kind of Object.values(MACHINE_KINDS)) expect(kind.scale).toBeCloseTo(32 * FIGURE_SIZE);
    // Every enemy kind, bosses too, is drawn at the Goblin's scale (the models are made to size beside it).
    const kinds = Object.entries(ENEMY_KINDS);
    expect(kinds.length).toBeGreaterThanOrEqual(7);
    for (const [, kind] of kinds) expect(kind!.scale).toBeCloseTo(30 * FIGURE_SIZE);
  });
});
