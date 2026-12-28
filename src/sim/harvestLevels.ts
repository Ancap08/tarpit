// Harvest Fires, levels 116 to 125 (docs/SCOPE-v5.md): ordinary levels on the
// main game's rules, on the autumn boards (harvestBoards.ts), with leaf piles
// to light (harvest.ts). Early levels lay many piles, later ones few and send
// bigger waves; 125 ends with two bosses. The rush waves (wolves 0.2 s apart,
// often with goblins close behind) are the crowds a pile is for: tuned so the
// Person bot does clearly worse on every level without its piles. Not on the campaign road yet: no
// list in campaignMap.ts, chapters.ts or the saves names them. IDs 116 to 125
// are permanent. All spawn times are in seconds.
import { AUTUMN_BOARDS, type AutumnBoardId } from './harvestBoards';
import type { LevelDef } from './levelTypes';
import { allSpecials, allTowers } from './levels';
import type { GroupDef, WaveDef } from './types';

const g = (type: GroupDef['type'], count: number, interval: number, delay = 0): GroupDef => ({ type, count, interval, delay });
const w = (...groups: GroupDef[]): WaveDef => ({ groups });

export const HARVEST_FIRST_LEVEL = 116;
export const HARVEST_LAST_LEVEL = 125;

export type HarvestLevel = LevelDef & { map: AutumnBoardId };

const kit = { featherBarrels: true, allowedTowers: allTowers, maxTowerLevel: 3, allowedSpecials: allSpecials, rewardWaves: [] } as const;
const on = (map: AutumnBoardId, leafPiles: readonly number[]) => ({ map, board: AUTUMN_BOARDS[map], leafPiles });

export const HARVEST_LEVELS: readonly HarvestLevel[] = [
  {
    ...kit, ...on('meadow', [0, 1, 2, 3, 4, 5]), id: 116, startGold: 220, hpScale: 0.7, hpGrowthStart: null,
    waves: [
      w(g('goblin', 40, 0.6)),
      w(g('wolf', 36, 0.55)),
      w(g('wolf', 70, 0.2), g('goblin', 42, 0.25, 3)),
      w(g('goblin', 50, 0.4), g('troll', 2, 8, 6)),
      w(g('wolf', 40, 0.45)),
      w(g('shieldbearer', 36, 0.8), g('troll', 4, 6, 4), g('goblin', 40, 0.5, 2)),
    ],
  },
  {
    ...kit, ...on('switchback', [0, 1, 2, 3, 4, 5]), id: 117, startGold: 200, hpScale: 1.8, hpGrowthStart: null,
    waves: [
      w(g('goblin', 44, 0.55)),
      w(g('wolf', 40, 0.2)),
      w(g('wolf', 44, 0.45), g('harpy', 3, 6.67, 5)),
      w(g('troll', 3, 6), g('goblin', 50, 0.4, 2)),
      w(g('wolf', 40, 0.2)),
      w(g('wolf', 40, 0.2)),
    ],
  },
  {
    ...kit, ...on('riverbend', [0, 1, 2, 3, 4]), id: 118, startGold: 195, hpScale: 1.3, hpGrowthStart: null,
    waves: [
      w(g('goblin', 23, 1)),
      w(g('wolf', 20, 1)),
      w(g('shieldbearer', 15, 2), g('troll', 1, 16, 6)),
      w(g('goblin', 30, 0.7)),
      w(g('wolf', 60, 0.2)),
      w(g('shieldbearer', 20, 1.4), g('goblin', 20, 1, 6)),
      w(g('troll', 3, 9), g('wolf', 25, 0.8, 2), g('shieldbearer', 15, 1.8, 8)),
    ],
  },
  {
    ...kit, ...on('pass', [0, 1, 2, 3, 4]), id: 119, startGold: 225, hpScale: 0.9, hpGrowthStart: null,
    waves: [
      w(g('goblin', 50, 0.5)),
      w(g('wolf', 85, 0.2)),
      w(g('wolf', 50, 0.4), g('harpy', 3, 6.67, 5)),
      w(g('troll', 4, 6), g('goblin', 60, 0.35, 2)),
      w(g('wolf', 85, 0.2)),
      w(g('wolf', 56, 0.35), g('troll', 6, 5, 4)),
      w(g('wolf', 85, 0.2)),
    ],
  },
  {
    ...kit, ...on('meadow', [0, 1, 2, 3]), id: 120, startGold: 215, hpScale: 1.2, hpGrowthStart: null,
    waves: [
      w(g('goblin', 28, 0.9)),
      w(g('wolf', 50, 0.2)),
      w(g('wolf', 50, 0.2)),
      w(g('goblin', 35, 0.6), g('harpy', 4, 6.4, 3)),
      w(g('wolf', 50, 0.2)),
      w(g('shieldbearer', 25, 1.2), g('harpy', 5, 5.2, 3), g('goblin', 25, 0.9, 6)),
      w(g('troll', 4, 8), g('wolf', 30, 0.7, 2), g('shieldbearer', 18, 1.6, 8)),
    ],
  },
  {
    ...kit, ...on('switchback', [0, 1, 3, 4]), id: 121, startGold: 230, hpScale: 1.6, hpGrowthStart: null,
    waves: [
      w(g('goblin', 54, 0.5)),
      w(g('wolf', 40, 0.2), g('goblin', 24, 0.25, 3)),
      w(g('wolf', 54, 0.39)),
      w(g('troll', 5, 5.56), g('goblin', 63, 0.33, 2)),
      w(g('wolf', 40, 0.2), g('goblin', 24, 0.25, 3)),
      w(g('wolf', 58, 0.36), g('troll', 6, 5, 4)),
      w(g('shieldbearer', 45, 0.67), g('troll', 7, 4.44, 3), g('goblin', 54, 0.39, 8)),
    ],
  },
  {
    ...kit, ...on('riverbend', [0, 1, 2]), id: 122, startGold: 230, hpScale: 1.1, hpGrowthStart: null,
    waves: [
      w(g('goblin', 64, 0.4)),
      w(g('wolf', 55, 0.2), g('goblin', 33, 0.25, 3)),
      w(g('shieldbearer', 44, 0.8), g('troll', 4, 6, 6)),
      w(g('goblin', 80, 0.28)),
      w(g('troll', 7, 4.2), g('wolf', 60, 0.35, 2)),
      w(g('shieldbearer', 56, 0.55), g('goblin', 60, 0.4, 6)),
      w(g('wolf', 55, 0.2), g('goblin', 33, 0.25, 3)),
      w(g('wolf', 55, 0.2), g('goblin', 33, 0.25, 3)),
    ],
  },
  {
    ...kit, ...on('pass', [1, 2, 3]), id: 123, startGold: 210, hpScale: 1.3, hpGrowthStart: null,
    waves: [
      w(g('goblin', 40, 0.67)),
      w(g('wolf', 80, 0.2), g('goblin', 48, 0.25, 3)),
      w(g('wolf', 80, 0.2), g('goblin', 48, 0.25, 3)),
      w(g('troll', 4, 8.33), g('goblin', 48, 0.47, 2)),
      w(g('shieldbearer', 34, 0.92)),
      w(g('wolf', 80, 0.2), g('goblin', 48, 0.25, 3)),
      w(g('wolf', 80, 0.2), g('goblin', 48, 0.25, 3)),
      w(g('goblin', 48, 0.5), g('troll', 6, 5.83, 3), g('wolf', 36, 0.58, 8)),
    ],
  },
  {
    ...kit, ...on('meadow', [0, 1]), id: 124, startGold: 195, hpScale: 1.5, hpGrowthStart: null,
    waves: [
      w(g('goblin', 70, 0.38)),
      w(g('wolf', 65, 0.2), g('goblin', 39, 0.25, 3)),
      w(g('wolf', 65, 0.2), g('goblin', 39, 0.25, 3)),
      w(g('wolf', 65, 0.2), g('goblin', 39, 0.25, 3)),
      w(g('troll', 8, 4), g('wolf', 70, 0.32, 2)),
      w(g('wolf', 65, 0.2), g('goblin', 39, 0.25, 3)),
      w(g('wolf', 65, 0.2), g('goblin', 39, 0.25, 3)),
      w(g('shieldbearer', 70, 0.45), g('troll', 12, 3.2, 4), g('goblin', 80, 0.32, 8)),
    ],
  },
  {
    ...kit, ...on('pass', [2, 3]), id: 125, startGold: 215, hpScale: 1.8, hpGrowthStart: null, endingBoss: 'grumblemaw',
    waves: [
      w(g('goblin', 44, 0.6)),
      w(g('wolf', 60, 0.2), g('goblin', 36, 0.25, 3)),
      w(g('wolf', 46, 0.5)),
      w(g('wolf', 60, 0.2), g('goblin', 36, 0.25, 3)),
      w(g('wolf', 60, 0.2), g('goblin', 36, 0.25, 3)),
      w(g('wolf', 50, 0.47), g('troll', 6, 6.33, 4)),
      w(g('shieldbearer', 42, 0.75), g('troll', 7, 5.67, 3)),
      w(g('wolf', 60, 0.2), g('goblin', 36, 0.25, 3), g('boss', 1, 0, 20), g('grumblemaw', 1, 0, 45)),
    ],
  },
];
