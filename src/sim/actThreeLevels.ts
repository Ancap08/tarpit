// Act Three, the King's army marches. Its own list: LEVELS stays the first
// two acts, whose length and contents other rules and tests depend on.
// All spawn times are in seconds.
import type { LevelDef } from './levelTypes';
import { allSpecials, allTowers } from './levels';
import type { MapId } from './map';
import type { GroupDef, WaveDef } from './types';

const g = (type: GroupDef['type'], count: number, interval: number, delay = 0): GroupDef => ({ type, count, interval, delay });
const w = (...groups: GroupDef[]): WaveDef => ({ groups });

const kit = { featherBarrels: true, allowedTowers: allTowers, maxTowerLevel: 3, allowedSpecials: allSpecials } as const;

export const ACT_THREE_LEVELS: readonly (LevelDef & { map: MapId })[] = [
  {
    // Requisitioned: the Cannon and the Mortar are taken away.
    ...kit, id: 21, map: 'meadow', startGold: 166, hpScale: 0.94, hpGrowthStart: 5,
    allowedTowers: ['musketeer', 'longbow', 'tarpit', 'firepot'], rewardWaves: [1, 3],
    feat: { kind: 'noLeaks' },
    waves: [
      w(g('harpy', 38, 0.75), g('goblin', 8, 2.5, 0.3)),
      w(g('shieldbearer', 46, 0.9), g('harpy', 4, 2.4, 0.35)),
      w(g('troll', 3, 6), g('goblin', 20, 1.6, 0.35)),
      w(g('wolf', 10, 0.6), g('harpy', 24, 3.6, 0.35)),
      w(g('troll', 5, 7), g('shieldbearer', 28, 1.6, 0.35)),
      w(g('shieldbearer', 40, 0.7), g('harpy', 22, 2, 0.35), g('troll', 10, 6.5, 0.5)),
    ],
  },
  {
    // The Embargo: no upgrades.
    ...kit, id: 22, map: 'switchback', startGold: 270, hpScale: 1.27, hpGrowthStart: null,
    maxTowerLevel: 1, rewardWaves: [],
    feat: { kind: 'noSpecials' },
    waves: [
      w(g('wolf', 45, 1.09)),
      w(g('shieldbearer', 24, 1.7), g('harpy', 11, 3.5, 0.35)),
      w(g('goblin', 18, 0.68), g('harpy', 31, 2.13, 0.35)),
      w(g('troll', 6, 8.37), g('shieldbearer', 29, 0.98, 0.35)),
      w(g('wolf', 95, 0.93), g('harpy', 6, 1.47, 0.35)),
      w(g('troll', 8, 4.04), g('shieldbearer', 62, 0.68, 0.35)),
    ],
  },
  {
    // Audit Season: Grumblefoot in waves 3 and 5 and at the end.
    ...kit, id: 23, map: 'riverbend', startGold: 300, hpScale: 0.89, hpGrowthStart: null,
    rewardWaves: [], feat: { kind: 'noLeaks' }, endingBoss: 'boss',
    waves: [
      w(g('shieldbearer', 60, 0.6)),
      w(g('shieldbearer', 69, 0.79), g('harpy', 12, 3.64, 4)),
      w(g('wolf', 36, 0.97), g('boss', 1, 0, 75)),
      w(g('troll', 6, 5.35, 6), g('harpy', 14, 2.76, 20)),
      w(g('shieldbearer', 24, 1.44, 11), g('boss', 1, 0, 30)),
      w(g('troll', 9, 1.39, 5), g('wolf', 18, 1.97), g('harpy', 15, 1.78, 10.35), g('boss', 1, 0, 5)),
    ],
  },
  {
    // Compound Interest: ten short waves, health growing every wave.
    ...kit, id: 24, map: 'meadow', startGold: 240, hpScale: 0.88, hpGrowthStart: 1,
    rewardWaves: [], feat: { kind: 'maxTowers', limit: 5 },
    waves: [
      w(g('goblin', 36, 0.67)),
      w(g('shieldbearer', 23, 0.8), g('harpy', 9, 2.5, 0.35)),
      w(g('wolf', 43, 0.6), g('harpy', 14, 1.5, 0.35)),
      w(g('goblin', 48, 0.6)),
      w(g('shieldbearer', 34, 0.7), g('harpy', 18, 1.5, 0.35)),
      w(g('troll', 4, 4), g('goblin', 30, 0.8, 0.35)),
      w(g('wolf', 45, 0.56), g('harpy', 24, 1.26, 0.35)),
      w(g('shieldbearer', 50, 0.6)),
      w(g('troll', 7, 3.04), g('harpy', 22, 1.4, 0.35)),
      w(g('goblin', 46, 0.9), g('shieldbearer', 17, 1.5, 0.35)),
    ],
  },
  {
    // Permits in Triplicate: Rationing with Window Tax.
    ...kit, id: 25, map: 'switchback', startGold: 290, hpScale: 1.15, hpGrowthStart: null,
    rewardWaves: [1], taxes: { rationing: 4, windowTax: 0.07 }, feat: { kind: 'noSpecials' },
    waves: [
      w(g('goblin', 38, 1.2)),
      w(g('shieldbearer', 37, 0.7, 14), g('harpy', 19, 1.68, 2.3)),
      w(g('troll', 7, 3.77), g('goblin', 33, 1, 8.3)),
      w(g('wolf', 121, 0.58), g('harpy', 37, 1.19, 2.3)),
      w(g('shieldbearer', 53, 0.55)),
      w(g('troll', 12, 2), g('wolf', 36, 1.07, 0.35)),
      w(g('troll', 11, 2.64), g('harpy', 35, 1.15, 8.35), g('shieldbearer', 61, 1.2, 0.2)),
    ],
  },
];
