// The Marsh Causeway, levels 86 to 95 (docs/SCOPE-v5.md): ordinary levels on
// the main game's rules, on the marsh board, with the tide rule (marsh.ts).
// Step 1 only: the chapter in grey, not on the campaign road, the map sheets or
// the saves. IDs 86 to 95 are permanent. All spawn times are in seconds.
//
// Since the chapter joined the private road (act 10) its draft words (name,
// twist, tips) are in src/game/names.ts with the other levels'.
import type { LevelDef } from './levelTypes';
import { allSpecials, allTowers } from './levels';
import type { MarshLayoutId } from './marsh';
import type { GroupDef, WaveDef } from './types';

const g = (type: GroupDef['type'], count: number, interval: number, delay = 0): GroupDef => ({ type, count, interval, delay });
const w = (...groups: GroupDef[]): WaveDef => ({ groups });
const kit = { map: 'marsh', featherBarrels: true, allowedTowers: allTowers, maxTowerLevel: 3, allowedSpecials: allSpecials, rewardWaves: [] } as const;
const tide = (layout: MarshLayoutId, ...highWaves: number[]) => ({ layout, highWaves });

export const MARSH_FIRST_LEVEL = 86;
export const MARSH_LAST_LEVEL = 95;

export type MarshLevel = LevelDef & { map: 'marsh' };

export const MARSH_LEVELS: readonly MarshLevel[] = [
  {
    ...kit, id: 86, tide: tide('four', 4), startGold: 230, hpScale: 0.6, hpGrowthStart: null,
    waves: [
      w(g('goblin', 20, 1.1)),
      w(g('wolf', 22, 0.8)),
      w(g('goblin', 18, 0.9), g('harpy', 6, 2.5, 4)),
      w(g('shieldbearer', 16, 1.4), g('wolf', 12, 0.9, 6)),
      w(g('troll', 2, 8), g('goblin', 26, 0.7, 2), g('harpy', 8, 2, 6)),
      w(g('shieldbearer', 20, 1), g('wolf', 20, 0.6, 4), g('troll', 3, 7, 8), g('harpy', 8, 1.8, 10)),
    ],
  },
  {
    ...kit, id: 87, tide: tide('four', 4, 6), startGold: 230, hpScale: 0.65, hpGrowthStart: null,
    waves: [
      w(g('goblin', 22, 1.05)),
      w(g('goblin', 24, 0.8), g('harpy', 6, 2.4, 5)),
      w(g('shieldbearer', 18, 1.3), g('goblin', 14, 0.8, 4)),
      w(g('troll', 3, 6), g('wolf', 22, 0.6, 3)),
      w(g('goblin', 30, 0.6), g('harpy', 10, 1.8, 6)),
      w(g('shieldbearer', 22, 1), g('troll', 4, 6, 6), g('harpy', 10, 1.6, 10)),
    ],
  },
  {
    ...kit, id: 88, tide: tide('three', 2, 5), startGold: 230, hpScale: 0.75, hpGrowthStart: null,
    waves: [
      w(g('goblin', 22, 1), g('wolf', 6, 0.9, 10)),
      w(g('wolf', 28, 0.6)),
      w(g('shieldbearer', 20, 1.2), g('harpy', 8, 2.2, 4)),
      w(g('troll', 4, 5), g('goblin', 24, 0.7, 2)),
      w(g('wolf', 26, 0.55), g('harpy', 12, 1.6, 6)),
      w(g('shieldbearer', 24, 0.9), g('troll', 4, 5, 6), g('wolf', 16, 0.6, 12)),
      w(g('goblin', 34, 0.5), g('troll', 5, 5, 4), g('harpy', 12, 1.5, 10)),
    ],
  },
  {
    ...kit, id: 89, tide: tide('three', 3, 5, 7), startGold: 230, hpScale: 0.8, hpGrowthStart: null,
    waves: [
      w(g('goblin', 22, 1), g('wolf', 6, 1, 14)),
      w(g('goblin', 26, 0.8), g('harpy', 8, 2.2, 4)),
      w(g('shieldbearer', 22, 1.1), g('wolf', 12, 0.7, 6)),
      w(g('troll', 5, 4.5), g('goblin', 24, 0.7, 2)),
      w(g('wolf', 30, 0.5), g('harpy', 12, 1.6, 6)),
      w(g('shieldbearer', 26, 0.9), g('troll', 5, 5, 6)),
      w(g('goblin', 36, 0.5), g('wolf', 20, 0.5, 8), g('harpy', 14, 1.4, 10)),
    ],
  },
  {
    ...kit, id: 90, tide: tide('three', 3, 5, 7), startGold: 310, hpScale: 0.95, hpGrowthStart: null,
    waves: [
      w(g('goblin', 24, 1), g('wolf', 8, 0.9, 12)),
      w(g('wolf', 30, 0.55)),
      w(g('shieldbearer', 22, 1.1), g('harpy', 10, 2, 4)),
      w(g('troll', 5, 4.5), g('wolf', 20, 0.6, 3)),
      w(g('goblin', 36, 0.5), g('harpy', 12, 1.5, 6)),
      w(g('shieldbearer', 26, 0.85), g('troll', 6, 4.5, 6), g('harpy', 10, 1.6, 12)),
      w(g('wolf', 34, 0.45), g('troll', 6, 4.5, 4), g('harpy', 14, 1.3, 10)),
    ],
  },
  {
    ...kit, id: 91, tide: tide('two', 2, 4, 6), startGold: 230, hpScale: 0.8, hpGrowthStart: null,
    waves: [
      w(g('goblin', 24, 1), g('wolf', 8, 0.9, 14)),
      w(g('goblin', 30, 0.7), g('harpy', 10, 2, 4)),
      w(g('shieldbearer', 24, 1), g('wolf', 14, 0.6, 6)),
      w(g('troll', 5, 4.4), g('goblin', 26, 0.6, 2)),
      w(g('wolf', 34, 0.45), g('harpy', 14, 1.4, 6)),
      w(g('shieldbearer', 28, 0.8), g('troll', 6, 4.5, 6), g('harpy', 10, 1.5, 12)),
      w(g('goblin', 40, 0.45), g('troll', 7, 4, 4), g('harpy', 16, 1.2, 10)),
    ],
  },
  {
    ...kit, id: 92, tide: tide('two', 1, 3, 5, 7), startGold: 250, hpScale: 0.8, hpGrowthStart: null,
    waves: [
      w(g('goblin', 24, 0.95), g('wolf', 10, 0.9, 12)),
      w(g('wolf', 32, 0.5)),
      w(g('shieldbearer', 24, 1), g('harpy', 12, 1.8, 4)),
      w(g('troll', 6, 4), g('wolf', 22, 0.55, 3)),
      w(g('goblin', 40, 0.45), g('harpy', 14, 1.4, 6)),
      w(g('shieldbearer', 30, 0.8), g('troll', 7, 4, 6), g('wolf', 18, 0.55, 12)),
      w(g('wolf', 36, 0.42), g('troll', 7, 4, 4), g('harpy', 16, 1.2, 10)),
    ],
  },
  {
    ...kit, id: 93, tide: tide('two', 1, 3, 5, 7), startGold: 270, hpScale: 0.85, hpGrowthStart: null,
    waves: [
      w(g('goblin', 26, 0.95), g('wolf', 8, 0.9, 14)),
      w(g('goblin', 32, 0.65), g('harpy', 12, 1.8, 4)),
      w(g('shieldbearer', 26, 0.95), g('wolf', 16, 0.55, 6)),
      w(g('troll', 7, 3.8), g('goblin', 28, 0.55, 2)),
      w(g('wolf', 36, 0.42), g('harpy', 16, 1.3, 6)),
      w(g('shieldbearer', 30, 0.75), g('troll', 7, 4, 6), g('harpy', 12, 1.4, 12)),
      w(g('goblin', 44, 0.42), g('troll', 8, 3.8, 4), g('wolf', 20, 0.5, 10)),
      w(g('shieldbearer', 32, 0.7), g('troll', 8, 3.6, 4), g('harpy', 18, 1.1, 8)),
    ],
  },
  {
    ...kit, id: 94, tide: tide('one', 2, 4, 6, 8), startGold: 290, hpScale: 0.7, hpGrowthStart: null,
    waves: [
      w(g('goblin', 26, 0.9), g('wolf', 10, 0.8, 12)),
      w(g('wolf', 34, 0.48)),
      w(g('shieldbearer', 26, 0.95), g('harpy', 12, 1.7, 4)),
      w(g('troll', 7, 3.8), g('wolf', 24, 0.5, 3)),
      w(g('goblin', 44, 0.42), g('harpy', 16, 1.3, 6)),
      w(g('shieldbearer', 32, 0.75), g('troll', 8, 3.8, 6), g('wolf', 20, 0.5, 12)),
      w(g('wolf', 38, 0.4), g('troll', 8, 3.8, 4), g('harpy', 18, 1.1, 10)),
      w(g('goblin', 46, 0.4), g('shieldbearer', 24, 0.8, 6), g('troll', 8, 3.6, 8), g('harpy', 16, 1.2, 12)),
    ],
  },
  {
    ...kit, id: 95, tide: tide('one', 2, 4, 6, 7, 8), startGold: 230, hpScale: 0.675, hpGrowthStart: null,
    endingBoss: 'boss',
    waves: [
      w(g('goblin', 26, 0.9), g('wolf', 10, 0.85, 14)),
      w(g('goblin', 34, 0.6), g('harpy', 12, 1.7, 4)),
      w(g('shieldbearer', 28, 0.9), g('wolf', 18, 0.5, 6)),
      w(g('troll', 8, 3.6), g('goblin', 30, 0.5, 2)),
      w(g('wolf', 38, 0.4), g('harpy', 18, 1.2, 6)),
      w(g('shieldbearer', 32, 0.7), g('troll', 8, 3.8, 6), g('harpy', 14, 1.3, 12)),
      w(g('goblin', 48, 0.4), g('troll', 9, 3.5, 4), g('wolf', 22, 0.45, 10)),
      w(g('shieldbearer', 30, 0.75), g('troll', 8, 3.6, 4), g('harpy', 18, 1.1, 8), g('boss', 1, 0, 20)),
    ],
  },
];
