// The marsh in the 3D look and the wave preview's tide warning (docs/SCOPE-v5.md,
// "The Marsh Causeway", step 1): one square per marsh cell, banks recoloured
// while a high-tide wave is under way, and "High tide!" before such a wave.
import { describe, expect, it } from 'vitest';
import { Color, type InstancedMesh } from 'three';
import { createGame, MARSH_LEVELS, startWave } from '../../sim';
import { MARSH_COLORS } from '../draw/marsh';
import { tidePreview } from '../marshText';
import { MarshTide } from './marshTide';

const level = MARSH_LEVELS[0];

function colours(tide: MarshTide): Record<string, number> {
  const mesh = tide.root.children[0] as InstancedMesh, c = new Color(), counts: Record<string, number> = {};
  for (let i = 0; i < mesh.count; i++) {
    mesh.getColorAt(i, c);
    const hex = c.getHex().toString(16);
    counts[hex] = (counts[hex] ?? 0) + 1;
  }
  return counts;
}
const hex = (n: number) => new Color().setHex(n).getHex().toString(16);

describe('the 3D marsh', () => {
  it('draws water, banks and islands, and floods the banks on a high tide only', () => {
    const state = createGame({ level });
    const tide = new MarshTide(state);
    expect(tide.cells).toHaveLength(116 + 126 + 84);
    expect(colours(tide)).toEqual({ [hex(MARSH_COLORS.water)]: 116, [hex(MARSH_COLORS.bank)]: 126, [hex(MARSH_COLORS.island)]: 84 });
    expect(tide.flooded).toBe(false);
    // Level 86's high tide is wave 4.
    for (let wave = 1; wave <= 3; wave++) {
      startWave(state);
      tide.update(state);
      expect(tide.flooded).toBe(false);
      state.phase = 'setup';
    }
    startWave(state);
    tide.update(state);
    expect(tide.flooded).toBe(true);
    expect(colours(tide)).toEqual({ [hex(MARSH_COLORS.water)]: 116, [hex(MARSH_COLORS.flooded)]: 126, [hex(MARSH_COLORS.island)]: 84 });
    state.phase = 'setup';
    tide.update(state);
    expect(tide.flooded).toBe(false);
  });
});

describe('the tide warning', () => {
  it('puts "High tide!" in front of the preview of a high-tide wave only (hud.ts previewText)', () => {
    const state = createGame({ level });
    expect(tidePreview(state, 'Next: 20 Goblin')).toBe('Next: 20 Goblin');
    state.wave = 3;
    expect(tidePreview(state, 'Next: 16 Shield, 12 Hound')).toBe('High tide! Next: 16 Shield, 12 Hound');
    state.wave = 4;
    expect(tidePreview(state, 'Next: 2 Brute')).toBe('Next: 2 Brute');
  });
});
