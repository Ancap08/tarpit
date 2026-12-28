// Mud Season, levels 96 to 105 (docs/SCOPE-v5.md, "Mud Season, levels 96 to
// 105"): ordinary levels on the main game's rules, on spring versions of the
// four old boards, where marked stretches of road are mud (mud.ts). Step 1:
// in grey and NOT on the campaign road, the map sheets or the saves; a
// development link opens a level (src/game/mudDev.ts). Joined since as act 11
// of the private road; the draft words are in src/game/names.ts. IDs 96 to 105 are
// permanent. All spawn times are in seconds; mud is in trail px from each
// board's entrance.
import type { LevelDef } from './levelTypes';
import { allSpecials, allTowers } from './levels';
import type { FieldMapId } from './map';
import type { GroupDef, MudStretch, WaveDef } from './types';

const g = (type: GroupDef['type'], count: number, interval: number, delay = 0): GroupDef => ({ type, count, interval, delay });
const w = (...groups: GroupDef[]): WaveDef => ({ groups });
const mud = (from: number, to: number): MudStretch => ({ from, to });

export const MUD_FIRST_LEVEL = 96;
export const MUD_LAST_LEVEL = 105;

/** The boards of the chapter: the four old boards, their roads and scenery unchanged. */
export type SpringBoardId = Extract<FieldMapId, 'meadow' | 'switchback' | 'riverbend' | 'pass'>;

/**
 * The spring boards: each old board's mud, two long stretches on two of its
 * straights where towers beside the road reach them. A level lays all of
 * them (the early levels) or shorter stretches inside them (the later ones).
 */
export const SPRING_MUD: Readonly<Record<SpringBoardId, readonly MudStretch[]>> = {
  // The top lane (304 to 564) and the bottom lane (852 to 1112) of Meadow's 1584 px road.
  meadow: [mud(304, 564), mud(852, 1112)],
  // Switchback's second and third lanes (656 to 896, 992 to 1232) of 1728 px.
  switchback: [mud(656, 896), mud(992, 1232)],
  // Riverbend's climb (300 to 588) and its descent by the river (948 to 1236) of 1536 px.
  riverbend: [mud(300, 588), mud(948, 1236)],
  // The Pass's third coil lane (704 to 960) and the crest (1152 to 1568) of 2016 px.
  pass: [mud(704, 960), mud(1152, 1568)],
};

type MudLevel = LevelDef & { map: SpringBoardId; mud: readonly MudStretch[] };

// Act Three's full kit and no feat: the third star is lives left, as on level 66.
const kit = {
  featherBarrels: true, allowedTowers: allTowers, maxTowerLevel: 3, allowedSpecials: allSpecials, rewardWaves: [],
} as const satisfies Partial<LevelDef>;

export const MUD_LEVELS: readonly MudLevel[] = [
  {
    // First Thaw: both of Meadow's long stretches. Walkers wade; towers beside the mud get twice the time.
    ...kit, id: 96, map: 'meadow', mud: SPRING_MUD.meadow, startGold: 250, hpScale: 1, hpGrowthStart: null,
    waves: [
      w(g('goblin', 24, 0.9)),
      w(g('wolf', 28, 0.7)),
      w(g('shieldbearer', 20, 1.2), g('harpy', 6, 2.5, 4)),
      w(g('troll', 3, 6), g('goblin', 30, 0.6, 2)),
      w(g('shieldbearer', 24, 1), g('wolf', 24, 0.6, 4), g('harpy', 8, 2, 6)),
      w(g('troll', 4, 6), g('shieldbearer', 26, 0.9, 2), g('wolf', 26, 0.55, 6), g('harpy', 10, 1.8, 10)),
    ],
  },
  {
    // Ruts: Switchback's two middle lanes are mud.
    ...kit, id: 97, map: 'switchback', mud: SPRING_MUD.switchback, startGold: 250, hpScale: 1.04, hpGrowthStart: null,
    waves: [
      w(g('goblin', 26, 0.85)),
      w(g('wolf', 30, 0.65)),
      w(g('shieldbearer', 22, 1.1), g('harpy', 8, 2.2, 4)),
      w(g('troll', 4, 5.5), g('goblin', 32, 0.55, 2)),
      w(g('shieldbearer', 26, 0.95), g('wolf', 26, 0.55, 4), g('harpy', 10, 1.8, 6)),
      w(g('troll', 5, 5.5), g('shieldbearer', 28, 0.85, 2), g('wolf', 28, 0.5, 6), g('harpy', 12, 1.6, 10)),
    ],
  },
  {
    // The Swollen Ford: the climb and the descent by the river.
    ...kit, id: 98, map: 'riverbend', mud: SPRING_MUD.riverbend, startGold: 250, hpScale: 0.82, hpGrowthStart: null,
    waves: [
      w(g('goblin', 28, 0.8)),
      w(g('wolf', 32, 0.6)),
      w(g('shieldbearer', 24, 1.05), g('harpy', 10, 2, 4)),
      w(g('troll', 4, 5), g('goblin', 34, 0.5, 2), g('harpy', 6, 2, 8)),
      w(g('shieldbearer', 28, 0.9), g('wolf', 28, 0.5, 4), g('harpy', 12, 1.6, 6)),
      w(g('troll', 6, 5), g('shieldbearer', 30, 0.8, 2), g('wolf', 30, 0.5, 6), g('harpy', 14, 1.5, 10)),
    ],
  },
  {
    // Meltwater Pass: the coil's third lane and the whole crest.
    ...kit, id: 99, map: 'pass', mud: SPRING_MUD.pass, startGold: 260, hpScale: 0.96, hpGrowthStart: null,
    waves: [
      w(g('goblin', 30, 0.75)),
      w(g('wolf', 34, 0.55)),
      w(g('shieldbearer', 26, 1), g('harpy', 10, 1.9, 4)),
      w(g('troll', 5, 5), g('goblin', 36, 0.5, 2), g('harpy', 8, 1.9, 8)),
      w(g('shieldbearer', 30, 0.85), g('wolf', 30, 0.5, 4), g('harpy', 14, 1.5, 6)),
      w(g('troll', 6, 4.5), g('shieldbearer', 32, 0.75, 2), g('wolf', 32, 0.45, 6), g('harpy', 16, 1.4, 10)),
    ],
  },
  {
    // Drying Out: Meadow again, half its mud gone.
    ...kit, id: 100, map: 'meadow', mud: [mud(372, 496), mud(920, 1044)], startGold: 250, hpScale: 0.8, hpGrowthStart: null,
    waves: [
      w(g('goblin', 32, 0.7)),
      w(g('wolf', 36, 0.5), g('harpy', 6, 2, 4)),
      w(g('shieldbearer', 28, 0.95), g('harpy', 12, 1.8, 4)),
      w(g('troll', 5, 4.5), g('goblin', 38, 0.45, 2), g('harpy', 10, 1.8, 8)),
      w(g('shieldbearer', 32, 0.8), g('wolf', 32, 0.45, 4), g('harpy', 16, 1.4, 6)),
      w(g('troll', 7, 4.5), g('shieldbearer', 34, 0.7, 2), g('wolf', 34, 0.45, 6), g('harpy', 18, 1.3, 10)),
    ],
  },
  {
    // Puddles: two short stretches on Switchback, more wings.
    ...kit, id: 101, map: 'switchback', mud: [mud(720, 832), mud(1056, 1168)], startGold: 250, hpScale: 1.6, hpGrowthStart: null,
    waves: [
      w(g('goblin', 34, 0.7), g('harpy', 4, 2.5, 6)),
      w(g('wolf', 38, 0.5), g('harpy', 8, 2, 4)),
      w(g('shieldbearer', 30, 0.9), g('harpy', 14, 1.6, 4)),
      w(g('troll', 6, 4.5), g('goblin', 40, 0.45, 2), g('harpy', 12, 1.6, 8)),
      w(g('shieldbearer', 34, 0.75), g('wolf', 34, 0.45, 4), g('harpy', 18, 1.3, 6)),
      w(g('troll', 7, 4), g('shieldbearer', 36, 0.7, 2), g('wolf', 36, 0.4, 6), g('harpy', 22, 1.2, 10)),
    ],
  },
  {
    // The Last Ford: one short stretch either side of the river; flocks overhead.
    ...kit, id: 102, map: 'riverbend', mud: [mud(400, 496), mud(1044, 1140)], startGold: 250, hpScale: 1.17, hpGrowthStart: null,
    waves: [
      w(g('goblin', 36, 0.65), g('harpy', 6, 2.2, 6)),
      w(g('wolf', 40, 0.45), g('harpy', 10, 1.8, 4)),
      w(g('shieldbearer', 32, 0.85), g('harpy', 16, 1.5, 4)),
      w(g('troll', 6, 4), g('goblin', 42, 0.4, 2), g('harpy', 14, 1.5, 8)),
      w(g('shieldbearer', 36, 0.7), g('wolf', 36, 0.4, 4), g('harpy', 20, 1.2, 6)),
      w(g('troll', 8, 4), g('shieldbearer', 38, 0.65, 2), g('wolf', 38, 0.4, 6), g('harpy', 24, 1.1, 10)),
    ],
  },
  {
    // High Melt: a short stretch on the crest only; the rest of the Pass is dry.
    ...kit, id: 103, map: 'pass', mud: [mud(1296, 1424)], startGold: 260, hpScale: 1.86, hpGrowthStart: null,
    waves: [
      w(g('goblin', 38, 0.6), g('harpy', 8, 2, 6)),
      w(g('wolf', 42, 0.45), g('harpy', 12, 1.7, 4)),
      w(g('shieldbearer', 34, 0.8), g('harpy', 18, 1.4, 4)),
      w(g('troll', 3, 7), g('goblin', 44, 0.4, 2), g('harpy', 16, 1.4, 8)),
      w(g('shieldbearer', 38, 0.7), g('wolf', 38, 0.4, 4), g('harpy', 22, 1.2, 6)),
      w(g('troll', 8, 3.5), g('shieldbearer', 40, 0.6, 2), g('wolf', 40, 0.35, 6), g('harpy', 26, 1, 10)),
    ],
  },
  {
    // Spring Flight: Meadow with a single puddle and the sky full of harpies.
    ...kit, id: 104, map: 'meadow', mud: [mud(944, 1024)], startGold: 250, hpScale: 1.48, hpGrowthStart: null,
    waves: [
      w(g('goblin', 38, 0.6), g('harpy', 10, 1.8, 4)),
      w(g('wolf', 42, 0.42), g('harpy', 14, 1.6, 4)),
      w(g('shieldbearer', 34, 0.8), g('harpy', 22, 1.3, 4)),
      w(g('troll', 3, 7), g('goblin', 44, 0.4, 2), g('harpy', 20, 1.3, 8)),
      w(g('shieldbearer', 38, 0.65), g('wolf', 38, 0.4, 4), g('harpy', 26, 1.1, 6)),
      w(g('troll', 8, 3.5), g('shieldbearer', 40, 0.6, 2), g('wolf', 40, 0.35, 6), g('harpy', 30, 0.9, 10)),
    ],
  },
  {
    // The Mud King: one short stretch below the crest, a sky of harpies, and Grumblefoot last.
    ...kit, id: 105, map: 'pass', mud: [mud(1360, 1456)], startGold: 260, hpScale: 1.6, hpGrowthStart: null, endingBoss: 'boss',
    waves: [
      w(g('goblin', 40, 0.55), g('harpy', 10, 1.8, 4)),
      w(g('wolf', 44, 0.4), g('harpy', 16, 1.5, 4)),
      w(g('shieldbearer', 36, 0.75), g('harpy', 22, 1.3, 4)),
      w(g('troll', 3, 7), g('goblin', 46, 0.38, 2), g('harpy', 20, 1.2, 8)),
      w(g('shieldbearer', 40, 0.6), g('wolf', 40, 0.38, 4), g('harpy', 28, 1, 6)),
      w(g('troll', 8, 3.5), g('shieldbearer', 40, 0.6, 2), g('harpy', 30, 0.9, 6), g('boss', 1, 0, 24)),
    ],
  },
];
