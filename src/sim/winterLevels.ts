// Hard Winter, levels 76 to 85 (docs/SCOPE-v5.md "Hard Winter"): ordinary
// levels on the main game's rules, on the old boards in winter (winter.ts),
// where frozen water is open ground. Levels 76 to 78 have no shortcut; from
// 79 the shortcut across the ice opens on more waves; 85 ends with a boss.
// IDs 76 to 85 are permanent. Step 1: built in grey and NOT on the campaign
// road, its sheets or its saves; a development link opens a level
// (src/game/winterLink.ts). All spawn times are in seconds.
import type { LevelDef } from './levelTypes';
import { allSpecials, allTowers } from './levels';
import type { GroupDef, WaveDef } from './types';
import { WINTER_ICE_ROAD, type WinterBoardId } from './winter';

const g = (type: GroupDef['type'], count: number, interval: number, delay = 0): GroupDef => ({ type, count, interval, delay });
/** A group that comes by the shortcut across the ice. */
const ice = (type: GroupDef['type'], count: number, interval: number, delay = 0): GroupDef => ({ ...g(type, count, interval, delay), road: WINTER_ICE_ROAD });
const w = (...groups: GroupDef[]): WaveDef => ({ groups });

export const WINTER_FIRST_LEVEL = 76;
export const WINTER_LAST_LEVEL = 85;

type WinterLevel = LevelDef & { map: WinterBoardId; winter: true };

// Act Three's full kit and no feat, as level 66: the stars are the lives rule.
const kit = {
  winter: true, featherBarrels: true, allowedTowers: allTowers, maxTowerLevel: 3, allowedSpecials: allSpecials, rewardWaves: [],
} as const;

export const WINTER_LEVELS: readonly WinterLevel[] = [
  {
    // First Frost: Meadow's pond is frozen. The easy first level of the chapter.
    ...kit, id: 76, map: 'meadow', startGold: 260, hpScale: 0.9, hpGrowthStart: null,
    waves: [
      w(g('goblin', 20, 1.1)),
      w(g('wolf', 24, 0.8)),
      w(g('goblin', 20, 0.9), g('harpy', 6, 2.5, 4)),
      w(g('shieldbearer', 18, 1.4), g('wolf', 14, 0.9, 6)),
      w(g('troll', 2, 8), g('goblin', 30, 0.7, 2), g('harpy', 8, 2, 6)),
      w(g('shieldbearer', 24, 1), g('wolf', 24, 0.6, 4), g('troll', 3, 7, 8), g('harpy', 10, 1.8, 10)),
    ],
  },
  {
    // Thin Ice: Switchback with a frozen pond in its south-west corner.
    ...kit, id: 77, map: 'switchback', startGold: 250, hpScale: 1, hpGrowthStart: null,
    waves: [
      w(g('goblin', 24, 1)),
      w(g('wolf', 26, 0.75)),
      w(g('shieldbearer', 16, 1.3), g('harpy', 8, 2.2, 5)),
      w(g('goblin', 30, 0.7), g('wolf', 16, 0.8, 8)),
      w(g('troll', 3, 7), g('shieldbearer', 20, 1.1, 3), g('harpy', 10, 1.8, 8)),
      w(g('wolf', 30, 0.55), g('troll', 4, 6, 6), g('harpy', 12, 1.6, 10)),
    ],
  },
  {
    // The Frozen Bend: Riverbend's river is ice, and towers can stand on it under the arch.
    ...kit, id: 78, map: 'riverbend', startGold: 240, hpScale: 0.85, hpGrowthStart: null,
    waves: [
      w(g('goblin', 26, 0.9)),
      w(g('wolf', 28, 0.7)),
      w(g('shieldbearer', 20, 1.2), g('harpy', 10, 2, 4)),
      w(g('goblin', 34, 0.6), g('troll', 2, 8, 6)),
      w(g('wolf', 26, 0.6), g('shieldbearer', 18, 1.1, 6), g('harpy', 12, 1.6, 10)),
      w(g('troll', 5, 6), g('goblin', 36, 0.55, 3), g('harpy', 14, 1.5, 8)),
      w(g('shieldbearer', 28, 0.9), g('wolf', 28, 0.55, 4), g('troll', 4, 6, 10), g('harpy', 14, 1.4, 12)),
    ],
  },
  {
    // Over the Ice: Meadow again, and the shortcut across the pond opens on the last wave.
    ...kit, id: 79, map: 'meadow', startGold: 240, hpScale: 0.85, hpGrowthStart: null,
    waves: [
      w(g('goblin', 28, 0.9)),
      w(g('wolf', 30, 0.7)),
      w(g('shieldbearer', 22, 1.2), g('harpy', 10, 2, 4)),
      w(g('goblin', 36, 0.6), g('troll', 3, 7, 6)),
      w(g('wolf', 28, 0.6), g('shieldbearer', 20, 1.1, 6), g('harpy', 12, 1.6, 10)),
      w(g('troll', 5, 6), g('goblin', 38, 0.55, 3), g('harpy', 14, 1.5, 8)),
      w(g('shieldbearer', 28, 0.9), ice('wolf', 16, 0.8, 8), g('troll', 4, 6, 10), g('harpy', 14, 1.4, 12)),
    ],
  },
  {
    // The Frozen Tarn: the Mountain Pass, the tarn frozen, the shortcut up it on two waves.
    ...kit, id: 80, map: 'pass', startGold: 230, hpScale: 0.9, hpGrowthStart: null,
    waves: [
      w(g('goblin', 30, 0.8)),
      w(g('wolf', 30, 0.7)),
      w(g('shieldbearer', 24, 1.1), g('harpy', 12, 1.8, 4)),
      w(g('goblin', 36, 0.6), ice('goblin', 12, 1.2, 10), g('troll', 3, 7, 6)),
      w(g('wolf', 30, 0.6), g('shieldbearer', 20, 1.1, 6), g('harpy', 14, 1.5, 10)),
      w(g('troll', 5, 6), g('goblin', 40, 0.5, 3), g('harpy', 14, 1.4, 8)),
      w(g('shieldbearer', 30, 0.9), ice('goblin', 12, 1, 8), g('troll', 5, 5, 10), g('harpy', 16, 1.3, 12)),
    ],
  },
  {
    // Black Ice: Switchback, the shortcut across the pond on three waves.
    ...kit, id: 81, map: 'switchback', startGold: 220, hpScale: 0.65, hpGrowthStart: null,
    waves: [
      w(g('goblin', 30, 0.8)),
      w(g('wolf', 32, 0.65)),
      w(g('shieldbearer', 24, 1.1), ice('goblin', 12, 1.2, 6), g('harpy', 12, 1.8, 4)),
      w(g('goblin', 38, 0.55), g('troll', 3, 7, 6)),
      w(g('wolf', 30, 0.6), ice('shieldbearer', 12, 1.4, 6), g('harpy', 14, 1.5, 10)),
      w(g('troll', 6, 5), g('goblin', 40, 0.5, 3), g('harpy', 16, 1.3, 8)),
      w(g('shieldbearer', 32, 0.85), ice('wolf', 20, 0.75, 8), g('troll', 5, 5, 10), g('harpy', 16, 1.3, 12)),
    ],
  },
  {
    // The Frozen Ford: Riverbend, the shortcut across the river on three waves.
    ...kit, id: 82, map: 'riverbend', startGold: 220, hpScale: 1.25, hpGrowthStart: null,
    waves: [
      w(g('goblin', 32, 0.8)),
      w(g('wolf', 32, 0.65)),
      w(g('shieldbearer', 26, 1), g('harpy', 14, 1.6, 4)),
      w(g('goblin', 40, 0.55), g('troll', 4, 6, 6)),
      w(g('wolf', 32, 0.55), ice('shieldbearer', 14, 1.3, 6), g('harpy', 16, 1.4, 10)),
      w(g('troll', 6, 5), g('goblin', 42, 0.5, 3), g('harpy', 16, 1.3, 8)),
      w(g('shieldbearer', 26, 1), ice('goblin', 14, 1, 6), g('troll', 4, 6, 6)),
      w(g('shieldbearer', 34, 0.8), ice('wolf', 22, 0.7, 8), g('troll', 6, 5, 10), g('harpy', 18, 1.2, 12)),
    ],
  },
  {
    // Snow on the Pass: the shortcut up the tarn on four waves.
    ...kit, id: 83, map: 'pass', startGold: 150, hpScale: 1.1, hpGrowthStart: null,
    waves: [
      w(g('goblin', 34, 0.75)),
      w(g('wolf', 34, 0.6)),
      w(g('shieldbearer', 28, 1), g('harpy', 14, 1.6, 4)),
      w(g('goblin', 42, 0.5), ice('goblin', 10, 1.1, 8), g('troll', 4, 6, 6)),
      w(g('wolf', 32, 0.55), g('shieldbearer', 20, 1.1, 6), g('harpy', 16, 1.4, 10)),
      w(g('troll', 6, 5), ice('goblin', 12, 1, 6), g('goblin', 40, 0.5, 3), g('harpy', 16, 1.3, 8)),
      w(g('shieldbearer', 28, 0.9), ice('goblin', 12, 1, 4), g('troll', 5, 5, 6)),
      w(g('shieldbearer', 34, 0.8), ice('wolf', 8, 1.2, 8), g('troll', 6, 5, 10), g('harpy', 18, 1.2, 12)),
    ],
  },
  {
    // The Long Night: Meadow, the shortcut across the pond on four waves.
    ...kit, id: 84, map: 'meadow', startGold: 220, hpScale: 0.8, hpGrowthStart: null,
    waves: [
      w(g('goblin', 36, 0.7)),
      w(g('wolf', 34, 0.6)),
      w(g('shieldbearer', 28, 1), g('harpy', 16, 1.5, 4)),
      w(g('goblin', 44, 0.5), ice('wolf', 14, 0.9, 8), g('troll', 4, 6, 6)),
      w(g('wolf', 34, 0.55), g('shieldbearer', 22, 1, 6), g('harpy', 16, 1.4, 10)),
      w(g('troll', 7, 5), ice('shieldbearer', 16, 1.2, 6), g('goblin', 42, 0.5, 3), g('harpy', 18, 1.2, 8)),
      w(g('shieldbearer', 30, 0.9), ice('wolf', 18, 0.7, 4), g('troll', 5, 5, 6)),
      w(g('shieldbearer', 36, 0.8), ice('wolf', 26, 0.65, 8), g('troll', 7, 4.5, 10), g('harpy', 20, 1.1, 12)),
    ],
  },
  {
    // Hard Winter: Riverbend, the shortcut across the river on five waves, and the boss at the end.
    ...kit, id: 85, map: 'riverbend', startGold: 230, hpScale: 1, hpGrowthStart: null, endingBoss: 'boss',
    waves: [
      w(g('goblin', 36, 0.7)),
      w(g('wolf', 36, 0.55)),
      w(g('shieldbearer', 30, 0.95), ice('goblin', 12, 1.1, 6), g('harpy', 16, 1.5, 4)),
      w(g('goblin', 46, 0.5), ice('wolf', 16, 0.9, 8), g('troll', 4, 6, 6)),
      w(g('wolf', 34, 0.55), ice('goblin', 16, 0.9, 6), g('harpy', 18, 1.3, 10)),
      w(g('troll', 7, 5), ice('shieldbearer', 16, 1.2, 6), g('goblin', 44, 0.5, 3), g('harpy', 18, 1.2, 8)),
      w(g('shieldbearer', 32, 0.85), g('wolf', 30, 0.55, 4), g('troll', 6, 5, 6)),
      w(g('shieldbearer', 36, 0.8), ice('wolf', 26, 0.65, 8), g('troll', 6, 5, 10), g('harpy', 20, 1.1, 12), g('boss', 1, 0, 30)),
    ],
  },
];
