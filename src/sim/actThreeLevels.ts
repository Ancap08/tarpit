// Act Three, the King's army marches: 21 to 25 on the three boards, 26 to 30
// on the Mountain Pass. Its own list: LEVELS stays the first
// two acts, whose length and contents other rules and tests depend on.
// All spawn times are in seconds.
import type { LevelDef } from './levelTypes';
import { allSpecials, allTowers } from './levels';
import { PASS_GOAT_ROAD, type FieldMapId } from './map';
import type { GroupDef, WaveDef } from './types';

const g = (type: GroupDef['type'], count: number, interval: number, delay = 0): GroupDef => ({ type, count, interval, delay });
/** Wolves by the Pass's goat track. */
const goat = (count: number, interval: number, delay = 0): GroupDef => ({ ...g('wolf', count, interval, delay), road: PASS_GOAT_ROAD });
const w = (...groups: GroupDef[]): WaveDef => ({ groups });

const kit = { featherBarrels: true, allowedTowers: allTowers, maxTowerLevel: 3, allowedSpecials: allSpecials } as const;

export const ACT_THREE_LEVELS: readonly (LevelDef & { map: FieldMapId })[] = [
  {
    // Requisitioned: the Cannon and the Mortar are taken away. A wolf rush
    // opens, which Musketeers alone leak; shields and trolls close, which
    // want tar. No reward waves: the Stone Walls lives would carry a
    // one-tower build over two stars.
    ...kit, id: 21, map: 'meadow', startGold: 178, hpScale: 1.236, hpGrowthStart: null,
    allowedTowers: ['musketeer', 'longbow', 'tarpit', 'firepot'], rewardWaves: [],
    feat: { kind: 'noLeaks' },
    waves: [
      w(g('wolf', 60, 0.55)),
      w(g('shieldbearer', 35, 1.82), g('harpy', 4, 2.95, 0.35)),
      w(g('troll', 1, 5.8), g('goblin', 19, 0.68, 0.35)),
      w(g('wolf', 16, 0.65), g('harpy', 16, 3.3, 0.35)),
      w(g('troll', 3, 5.78, 0.35), g('shieldbearer', 28, 1.78, 1.6)),
      w(g('shieldbearer', 45, 0.67), g('harpy', 14, 1.48, 0.35), g('troll', 10, 6.93, 0.5)),
    ],
  },
  {
    // The Embargo: no upgrades. A lean purse, so gold comes from kills and a
    // few gold either way does not buy a different opening; lives go to
    // trolls, one at a time.
    ...kit, id: 22, map: 'switchback', startGold: 128, hpScale: 1.16, hpGrowthStart: null,
    maxTowerLevel: 1, rewardWaves: [],
    feat: { kind: 'noSpecials' },
    waves: [
      w(g('wolf', 19, 1.2)),
      w(g('goblin', 31, 1.33)),
      w(g('goblin', 25, 1.48, 8.1)),
      w(g('troll', 1, 18.64, 1), g('goblin', 16, 2.5, 5)),
      w(g('troll', 2, 26.2, 24), g('troll', 3, 15, 5), g('wolf', 30, 1.5, 5)),
      w(g('troll', 4, 6.7), g('goblin', 22, 2, 5), g('harpy', 13, 4, 5)),
      w(g('troll', 4, 6.3), g('wolf', 30, 1.58, 3.5), g('goblin', 6, 3.9, 4)),
      w(g('troll', 7, 5.2, 8.61), g('shieldbearer', 46, 0.8, 5)),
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
    ...kit, id: 24, map: 'meadow', startGold: 229, hpScale: 0.85, hpGrowthStart: 1,
    rewardWaves: [], feat: { kind: 'maxTowers', limit: 5 },
    waves: [
      w(g('goblin', 40, 0.91)),
      w(g('shieldbearer', 24, 0.95, 4), g('harpy', 5, 2.05, 4)),
      w(g('wolf', 30, 0.7, 10), g('harpy', 18, 2.23)),
      w(g('wolf', 32, 0.59, 8)),
      w(g('shieldbearer', 34, 0.63, 12), g('harpy', 4, 1.83, 8.35)),
      w(g('troll', 4, 4.62), g('harpy', 4, 0.76, 10)),
      w(g('wolf', 42, 0.53, 10), g('harpy', 25, 1.93, 8)),
      w(g('shieldbearer', 52, 0.75, 6)),
      w(g('troll', 7, 3.04), g('harpy', 25, 1.4, 0.35), g('shieldbearer', 11, 1, 20)),
      w(g('goblin', 44, 1.07, 18), g('harpy', 8, 1.44), g('shieldbearer', 9, 2.5, 5)),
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
  {
    // The Climb: the coil against Wolf and Goblin packs. The shield column in
    // wave 5 and the few Harpies in wave 7 keep a one-tower build honest.
    ...kit, id: 26, map: 'pass', startGold: 188, hpScale: 1.35, hpGrowthStart: 2,
    rewardWaves: [2], feat: { kind: 'maxTowers', limit: 4 },
    waves: [
      w(g('goblin', 14, 1)),
      w(g('wolf', 25, 0.55), g('goblin', 10, 1.3, 16)),
      w(g('goblin', 33, 0.6), g('troll', 1, 1, 4), g('troll', 1, 1, 12)),
      w(g('wolf', 27, 1.5), g('goblin', 27, 1.5, 0.75), g('shieldbearer', 4, 2, 12.4), g('troll', 2, 1, 42)),
      w(g('shieldbearer', 24, 0.55), g('wolf', 80, 0.55, 14)),
      w(g('wolf', 23, 1.1), g('goblin', 23, 1.1, 0.55), g('troll', 1, 1, 45)),
      w(g('wolf', 33, 0.6), g('harpy', 5, 2, 5)),
      w(g('wolf', 42, 0.6), g('troll', 1, 3, 27)),
      w(g('wolf', 50, 0.6), g('shieldbearer', 2, 1.5, 32), g('troll', 1, 3, 36)),
    ],
  },
  {
    // The Crest: Harpies in every wave, over a troll and a tight shield
    // column. The coil's ground towers cannot touch them.
    ...kit, id: 27, map: 'pass', startGold: 200, hpScale: 1.1, hpGrowthStart: 3,
    rewardWaves: [2], feat: { kind: 'noLeaks' },
    waves: [
      w(g('harpy', 18, 1.4), g('goblin', 16, 2, 0.35)),
      w(g('troll', 1, 1), g('shieldbearer', 12, 1.3, 10), g('harpy', 10, 2.4, 10), g('troll', 1, 1, 60)),
      w(g('troll', 1, 1), g('shieldbearer', 10, 0.5, 8), g('harpy', 15, 1.2, 8)),
      w(g('troll', 1, 1), g('shieldbearer', 14, 0.5, 8), g('harpy', 15, 1.3, 8)),
      w(g('troll', 1, 1), g('shieldbearer', 18, 0.5, 8), g('harpy', 22, 0.9, 8)),
      w(g('troll', 1, 1), g('shieldbearer', 22, 0.5, 8), g('harpy', 24, 0.8, 8)),
      w(g('troll', 1, 1), g('shieldbearer', 27, 0.5, 8), g('harpy', 28, 0.8, 8)),
      w(g('troll', 1, 1), g('shieldbearer', 31, 0.5, 8), g('harpy', 32, 0.8, 8)),
      w(g('troll', 1, 1), g('shieldbearer', 34, 0.5, 8), g('harpy', 32, 0.8, 8)),
    ],
  },
  {
    // The Narrows: Curfew, partly won back on the crest's high ground.
    ...kit, id: 28, map: 'pass', startGold: 210, hpScale: 1.18, hpGrowthStart: 5,
    rewardWaves: [2], taxes: { curfew: 0.19 }, feat: { kind: 'noSpecials' },
    waves: [
      w(g('goblin', 35, 0.61)),
      w(g('shieldbearer', 31, 0.99, 0.66), g('harpy', 16, 2.43, 3)),
      w(g('harpy', 32, 0.9, 1.05), g('shieldbearer', 9, 5.63, 2.93)),
      w(g('troll', 6, 5), g('harpy', 22, 1.44, 0.35)),
      w(g('shieldbearer', 56, 1.07), g('wolf', 42, 1.14)),
      w(g('troll', 8, 3.89), g('harpy', 35, 1.1, 1.89), g('shieldbearer', 22, 2.92, 3)),
      w(g('troll', 4, 11.51), g('shieldbearer', 8, 5.78), g('wolf', 15, 0.92, 2.24)),
    ],
  },
  {
    // The Goat Track: every Wolf comes by the second road, which skips the coil.
    ...kit, id: 29, map: 'pass', startGold: 152, hpScale: 1, hpGrowthStart: 3,
    rewardWaves: [], feat: { kind: 'noLeaks' },
    waves: [
      w(g('goblin', 58, 0.52, 2)),
      w(g('shieldbearer', 81, 1.1), goat(25, 1.56)),
      w(g('troll', 1, 6.78, 18), goat(10, 5.56)),
      w(g('harpy', 24, 2.24, 6), g('goblin', 16, 2.82, 6.35), goat(16, 1), goat(14, 1.73, 15.95)),
      w(g('goblin', 39, 1.69), goat(20, 1.65, 5), goat(16, 1.62, 40.96), g('troll', 1, 1, 66), g('shieldbearer', 36, 0.5, 68)),
      w(g('goblin', 18, 3.91), goat(53, 1.23)),
    ],
  },
  {
    // The Summit: Grumblefoot halfway, Grumblemaw at the end.
    ...kit, id: 30, map: 'pass', startGold: 265, hpScale: 1.35, hpGrowthStart: 6,
    rewardWaves: [6], feat: { kind: 'noSpecials' }, endingBoss: 'grumblemaw',
    waves: [
      w(g('goblin', 43, 0.5)),
      w(g('shieldbearer', 21, 1.14), g('wolf', 10, 1.79, 0.35)),
      w(g('harpy', 28, 1.03), g('goblin', 34, 0.7, 0.35)),
      w(g('wolf', 10, 1.03), g('shieldbearer', 23, 1.05, 0.35)),
      w(g('troll', 7, 4.81), g('harpy', 28, 1.01, 0.35), g('boss', 1, 0, 16)),
      w(g('shieldbearer', 26, 1.3), g('wolf', 27, 1.47, 0.35)),
      w(g('troll', 8, 3.25), g('wolf', 32, 0.61, 0.35)),
      w(g('goblin', 34, 0.88), g('harpy', 40, 1.14, 0.3), g('grumblemaw', 1, 0, 30)),
    ],
  },
];
