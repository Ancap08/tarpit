// The toll-bridge town, levels 106 to 115 (docs/SCOPE-v5.md, "The Toll-Bridge
// Town"): ordinary levels on the main game's rules, on the bridgetown board
// (bridgetown.ts). The one new thing is the split: every group names the
// bridge it takes, so the wave preview says how the wave divides, and a tower
// near one bridge does not reach the other. Step 1: in grey, not on the
// campaign road. IDs 106 to 115 are permanent. All spawn times are in seconds.
import { BRIDGE_FORD, BRIDGE_NORTH, BRIDGE_SOUTH } from './bridgetown';
import type { LevelDef } from './levelTypes';
import { allSpecials, allTowers } from './levels';
import type { EnemyType, GroupDef, WaveDef } from './types';

const group = (road: string) => (type: EnemyType, count: number, interval: number, delay = 0): GroupDef => ({ road, type, count, interval, delay });
/** A group over the North bridge, the South bridge, or the ford. */
const n = group(BRIDGE_NORTH);
const s = group(BRIDGE_SOUTH);
const f = group(BRIDGE_FORD);
const w = (...groups: GroupDef[]): WaveDef => ({ groups });

export const BRIDGE_FIRST_LEVEL = 106;
export const BRIDGE_LAST_LEVEL = 115;

/** Act Three's full kit, no feat, no taxes: the stars are the lives rule. */
const kit = {
  map: 'bridgetown', featherBarrels: true, allowedTowers: allTowers, maxTowerLevel: 3, allowedSpecials: allSpecials, rewardWaves: [],
} as const;

export const BRIDGE_LEVELS: readonly (LevelDef & { map: 'bridgetown' })[] = [
  {
    // 106: nearly everything over the North bridge; a few strays take the South.
    ...kit, id: 106, startGold: 250, hpScale: 0.9, hpGrowthStart: null,
    waves: [
      w(n('goblin', 20, 1.1)),
      w(n('wolf', 22, 0.8), s('goblin', 4, 2, 6)),
      w(n('goblin', 20, 0.9), n('harpy', 6, 2.5, 4)),
      w(n('shieldbearer', 18, 1.4), s('wolf', 6, 1, 8)),
      w(n('troll', 2, 8), n('goblin', 28, 0.7, 2), s('goblin', 6, 1.2, 10)),
      w(n('shieldbearer', 22, 1), n('wolf', 20, 0.6, 4), n('troll', 2, 8, 8), s('harpy', 8, 1.8, 10)),
    ],
  },
  {
    // 107: now most come over the South bridge, with a few on the North.
    ...kit, id: 107, startGold: 260, hpScale: 0.7, hpGrowthStart: null,
    waves: [
      w(s('goblin', 20, 1.1)),
      w(s('wolf', 22, 0.8), n('goblin', 5, 2, 6)),
      w(s('shieldbearer', 16, 1.3), n('harpy', 6, 2.5, 4)),
      w(s('goblin', 24, 0.8), n('wolf', 8, 1, 8)),
      w(s('troll', 2, 8), s('goblin', 26, 0.7, 2), n('shieldbearer', 8, 1.4, 10)),
      w(s('shieldbearer', 22, 1), s('wolf', 20, 0.6, 4), n('troll', 2, 8, 8), n('harpy', 8, 1.8, 10)),
    ],
  },
  {
    // 108: an even split every wave.
    ...kit, id: 108, startGold: 270, hpScale: 0.7, hpGrowthStart: null,
    waves: [
      w(n('goblin', 10, 1.2), s('goblin', 10, 1.2)),
      w(n('wolf', 11, 0.9), s('wolf', 11, 0.9)),
      w(n('shieldbearer', 5, 1.8), s('shieldbearer', 5, 1.8), n('goblin', 8, 1, 4), n('harpy', 4, 2.5, 6)),
      w(n('goblin', 14, 0.9), s('goblin', 14, 0.9), s('troll', 1, 1, 8)),
      w(n('troll', 1, 1), s('troll', 1, 1), n('wolf', 14, 0.7, 4), s('wolf', 14, 0.7, 4), s('harpy', 5, 2, 8)),
      w(n('shieldbearer', 8, 1.4), s('shieldbearer', 8, 1.4), n('troll', 2, 8, 6), s('troll', 2, 8, 6), s('harpy', 6, 2, 10)),
    ],
  },
  {
    // 109: an even split, with more of everything.
    ...kit, id: 109, startGold: 270, hpScale: 0.6, hpGrowthStart: null,
    waves: [
      w(n('goblin', 12, 1), s('goblin', 12, 1)),
      w(n('wolf', 13, 0.8), s('wolf', 13, 0.8)),
      w(n('shieldbearer', 6, 1.6), s('shieldbearer', 6, 1.6), n('goblin', 8, 1, 4), n('harpy', 4, 2.2, 6), s('harpy', 4, 2.2, 6)),
      w(n('troll', 2, 7), s('troll', 2, 7), n('goblin', 12, 0.8, 4), s('goblin', 12, 0.8, 4)),
      w(n('wolf', 17, 0.6), s('wolf', 17, 0.6), n('harpy', 6, 1.8, 8), s('harpy', 6, 1.8, 8)),
      w(n('shieldbearer', 9, 1.2), s('shieldbearer', 9, 1.2), n('troll', 2, 6, 6), s('troll', 2, 6, 6)),
      w(n('goblin', 20, 0.6), s('goblin', 20, 0.6), n('troll', 2, 5, 8), s('troll', 1, 1, 12), s('harpy', 8, 1.4, 6)),
    ],
  },
  {
    // 110: houses beside the bridges; the waves switch bridges halfway through.
    ...kit, id: 110, startGold: 330, hpScale: 0.9, hpGrowthStart: null, bridgeHouses: true,
    waves: [
      w(n('goblin', 12, 1), s('goblin', 12, 1, 14)),
      w(s('wolf', 12, 0.8), n('wolf', 12, 0.8, 12)),
      w(n('shieldbearer', 12, 1.1), s('shieldbearer', 12, 1.1, 16), n('harpy', 6, 2, 4)),
      w(s('troll', 2, 6), n('troll', 2, 6, 16), s('goblin', 16, 0.8, 2)),
      w(n('wolf', 18, 0.6), s('wolf', 18, 0.6, 12), s('harpy', 8, 1.6, 6)),
      w(s('shieldbearer', 16, 0.9), n('shieldbearer', 16, 0.9, 16), n('troll', 2, 6, 4), s('troll', 2, 6, 20)),
      w(n('goblin', 22, 0.6), s('goblin', 22, 0.6, 12), n('troll', 3, 5, 6), s('harpy', 10, 1.4, 10)),
    ],
  },
  {
    // 111: the ford opens on marked waves (2, 4 and 6), straight across between the bridges.
    ...kit, id: 111, startGold: 340, hpScale: 0.75, hpGrowthStart: null,
    waves: [
      w(n('goblin', 14, 1), s('goblin', 14, 1)),
      w(f('wolf', 16, 0.8), n('goblin', 8, 1.2, 4)),
      w(n('shieldbearer', 11, 1.2), s('shieldbearer', 11, 1.2), n('harpy', 4, 2, 6), s('harpy', 4, 2, 6)),
      w(f('troll', 2, 6), f('goblin', 16, 0.8, 4), s('wolf', 12, 0.8, 6)),
      w(n('wolf', 18, 0.6), s('wolf', 18, 0.6), s('harpy', 10, 1.5, 6)),
      w(f('shieldbearer', 16, 0.9), n('troll', 2, 6, 6), s('troll', 2, 6, 6)),
      w(n('goblin', 22, 0.6), s('goblin', 22, 0.6), n('troll', 3, 5, 6), s('troll', 3, 5, 6), n('harpy', 8, 1.5, 8)),
    ],
  },
  {
    // 112: houses and the ford.
    ...kit, id: 112, startGold: 350, hpScale: 0.9, hpGrowthStart: null, bridgeHouses: true,
    waves: [
      w(n('goblin', 14, 0.9), s('goblin', 14, 0.9)),
      w(s('wolf', 12, 0.8), f('wolf', 8, 1, 6)),
      w(n('shieldbearer', 10, 1.2), s('shieldbearer', 6, 1.4, 4), s('harpy', 8, 1.8, 4)),
      w(f('troll', 2, 6), n('wolf', 14, 0.7, 4), s('wolf', 14, 0.7, 4)),
      w(s('shieldbearer', 18, 0.9), n('troll', 2, 6, 4), f('harpy', 8, 1.5, 8)),
      w(n('wolf', 20, 0.6), f('goblin', 18, 0.7, 6), s('troll', 3, 5, 10)),
      w(n('shieldbearer', 16, 0.9), s('shieldbearer', 16, 0.9), f('troll', 3, 5, 8), n('harpy', 10, 1.3, 10)),
    ],
  },
  {
    // 113: every wave starts on one bridge and switches to the other.
    ...kit, id: 113, startGold: 350, hpScale: 0.95, hpGrowthStart: null,
    waves: [
      w(n('goblin', 16, 0.8), s('goblin', 16, 0.8, 14)),
      w(s('wolf', 12, 0.7), n('wolf', 12, 0.7, 10)),
      w(n('shieldbearer', 15, 1), s('shieldbearer', 15, 1, 16), s('harpy', 8, 1.7, 4)),
      w(s('troll', 3, 5), n('troll', 3, 5, 16), n('goblin', 18, 0.7, 2)),
      w(n('wolf', 22, 0.5), s('wolf', 22, 0.5, 12), n('harpy', 10, 1.4, 6)),
      w(s('shieldbearer', 20, 0.8), n('shieldbearer', 20, 0.8, 17), s('troll', 3, 5, 4), n('troll', 3, 5, 21)),
      w(n('goblin', 24, 0.5), s('goblin', 24, 0.5, 12), n('troll', 4, 4, 6), s('troll', 4, 4, 18), s('harpy', 12, 1.2, 8)),
    ],
  },
  {
    // 114: houses, the ford and both bridges at once.
    ...kit, id: 114, startGold: 360, hpScale: 0.8, hpGrowthStart: null, bridgeHouses: true,
    waves: [
      w(n('goblin', 14, 0.9), s('goblin', 14, 0.9), f('goblin', 6, 1.2, 8)),
      w(n('wolf', 11, 0.8), s('wolf', 11, 0.8, 8)),
      w(f('shieldbearer', 12, 1), n('harpy', 5, 2, 6), s('harpy', 5, 2, 6)),
      w(n('troll', 2, 6), s('troll', 2, 6, 6), n('goblin', 16, 0.7, 2)),
      w(f('wolf', 18, 0.6), n('wolf', 16, 0.6, 8), s('harpy', 10, 1.4, 4)),
      w(n('shieldbearer', 18, 0.8), s('shieldbearer', 18, 0.8, 10), f('troll', 2, 6, 6)),
      w(n('goblin', 24, 0.5), s('goblin', 24, 0.5), f('troll', 2, 6, 6), n('harpy', 10, 1.3, 8), s('troll', 2, 6, 14)),
    ],
  },
  {
    // 115: the hardest of the ten; it ends with a Grumblefoot on each bridge.
    ...kit, id: 115, startGold: 370, hpScale: 0.9, hpGrowthStart: null, bridgeHouses: true, endingBoss: 'boss',
    waves: [
      w(n('goblin', 16, 0.8), s('goblin', 16, 0.8)),
      w(s('wolf', 12, 0.7), n('wolf', 12, 0.7, 10)),
      w(n('shieldbearer', 13, 1), s('shieldbearer', 13, 1, 14), f('harpy', 7, 1.7, 4)),
      w(n('troll', 2, 6), s('troll', 2, 6, 10), f('goblin', 18, 0.6, 2)),
      w(n('wolf', 24, 0.5), s('wolf', 24, 0.5, 10), n('harpy', 10, 1.3, 6)),
      w(s('shieldbearer', 22, 0.8), n('troll', 4, 5, 4), f('troll', 2, 6, 12)),
      // Two Grumblefoots at once, each walking a bridge whose towers cannot help the other: at half health each
      // (WaveDef.hpMultiplier), or Good, which reaches both only in the square, lets one through.
      { groups: [n('boss', 1, 1), s('boss', 1, 1, 6), n('goblin', 12, 0.8, 2), s('goblin', 12, 0.8, 8)], hpMultiplier: 0.5 },
    ],
  },
];
