// Milestone 60: the spike's scenario, a fixture in the existing level types.
// Goblins only, the Longbow the only tower offered, on Meadow or (milestone
// 62) another board the look can draw. It is not a campaign level: nothing
// lists it and its result is never stored.
import type { FieldMapId, GroupDef, LevelDef, WaveDef } from '../../sim';

function goblins(count: number, interval: number, delay = 0): GroupDef {
  return { type: 'goblin', count, interval, delay };
}

function wave(...groups: GroupDef[]): WaveDef {
  return { groups };
}

/** Not a campaign id (the campaign ends below it); the HUD shows it as the level number. */
export const SPIKE_LEVEL_ID = 60;

/** The scenario on a board. Every board plays the same waves. */
export function spikeLevel<M extends FieldMapId>(map: M): LevelDef & { map: M } {
  return { ...SPIKE_LEVEL, map };
}

export const SPIKE_LEVEL: LevelDef & { map: 'meadow' } = {
  id: SPIKE_LEVEL_ID,
  map: 'meadow',
  // Six Longbows at 40 gold before the first wave.
  startGold: 240,
  hpScale: 1,
  hpGrowthStart: null,
  allowedTowers: ['longbow'],
  maxTowerLevel: 2,
  allowedSpecials: [],
  rewardWaves: [],
  waves: [
    wave(goblins(16, 1.2)),
    wave(goblins(24, 0.9)),
    wave(goblins(20, 0.7), goblins(20, 0.7, 0.35)),
    wave(goblins(30, 0.5), goblins(10, 1, 6)),
    wave(goblins(40, 0.45), goblins(20, 0.6, 4)),
    wave(goblins(40, 0.4), goblins(40, 0.4, 0.2)),
  ],
};
