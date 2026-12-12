// The Old Keep is Act Four, the finale. It is a separate list behind its switch.
// Each spawn group specifies the approach and its timing in seconds. Level 31
// is played on the citadel's first tier (citadel.ts); 32 to 35 stay on the Old
// Keep until each one's tier is built (docs/SCOPE-v5.md, "The citadel, tier one"); 32 from step T1 of the
// citadel's tiers, 33 and 34 from step T2.
import { CITADEL_TWO_HOUSES } from './citadelTwo';
import type { GateDef, KeepRoads, KeepSky, LevelDef } from './levelTypes';
import { allSpecials, allTowers } from './levels';
import type { CitadelMapId } from './map';
import type { GroupDef, WaveDef } from './types';

const w = (...groups: GroupDef[]): WaveDef => ({ groups });
const group = (road: 'east' | 'west') =>
  (type: GroupDef['type'], count: number, interval: number, delay = 0): GroupDef =>
    ({ road, type, count, interval, delay });
const e = group('east');
const a = group('west');

// A flight arrives together, with a gap for the next flight to form.
function harpyFlights(road: 'east' | 'west', flights: number, first: number, gap: number): GroupDef[] {
  const spawn = group(road);
  return Array.from({ length: flights }, (_, index) => spawn('harpy', 4, 0.2, first + index * gap));
}

export interface KeepLevel extends LevelDef {
  readonly map: 'keep' | CitadelMapId;
  readonly gate: GateDef;
  readonly keepRoads: KeepRoads;
  readonly keepSky: KeepSky;
  readonly feat: { readonly kind: 'unbroken' | 'noRepairs' };
}

const kit = { map: 'keep', featherBarrels: true, allowedTowers: allTowers,
  maxTowerLevel: 3, allowedSpecials: allSpecials, hpScale: 1, hpGrowthStart: null, rewardWaves: [] } as const;

// Level 32 (tier two): the houses stand inside the wall (citadelTwo.ts CITADEL_TWO_HOUSES); the first window
// covers the berm's run and the stair to the gate, the second the yard.
const featherBedsWindows = [
  { position: CITADEL_TWO_HOUSES[0], road: 'west', from: 1200, to: 1360 },
  { position: CITADEL_TWO_HOUSES[1], road: 'west', from: 1380, to: 1660 },
] as const;
// Level 33 (tier three, step T2): one window over each road's run along the berm, before the two roads meet.
const royalRoadsWindows = [
  { position: CITADEL_TWO_HOUSES[0], road: 'west', from: 960, to: 1120 },
  { position: CITADEL_TWO_HOUSES[1], road: 'east', from: 960, to: 1120 },
] as const;
// Level 34 (tier four, step T2): the first window over the shared road's last ramp, its run along the berm and the
// stair to the gate; the second over the yard.
// Level 35 (tier five, step T3): the first window over the siege ramp and its landing, where the ram climbs (the
// shared road from the berm at 992 px to the gate); the second over the yard. Before (on the Old Keep): 170 to 420
// and 320 to 510 px of the west road.
const siegeRampWindows = [
  { position: CITADEL_TWO_HOUSES[0], road: 'west', from: 992, to: 1360 },
  { position: CITADEL_TWO_HOUSES[1], road: 'west', from: 1380, to: 1660 },
] as const;
const quarteringWindows = [
  { position: CITADEL_TWO_HOUSES[0], road: 'west', from: 896, to: 1168 },
  { position: CITADEL_TWO_HOUSES[1], road: 'west', from: 1188, to: 1468 },
] as const;

/** The Keep's first level. Its stars were saved from 21 before Act Three took those numbers. */
export const KEEP_FIRST_LEVEL = 31;

export const KEEP_LEVELS: readonly KeepLevel[] = [
  // Level 31's numbers are the citadel retune Kyle chose on 2026-12-09 (DECISIONS.md;
  // before: 295 gold, gate 9,580, repair 2,600 for 90, trolls 8/14/10). Its gate mends 0.1 of its
  // health in each break (2026-12-10, docs/review/gate-mend/); 32 to 35 mend 0.1 on their tiers.
  {
    ...kit, id: KEEP_FIRST_LEVEL, map: 'citadel', keepRoads: 'east', keepSky: 'dusk', feat: { kind: 'unbroken' },
    startGold: 290, gate: { maxHp: 4800, repairHp: 1300, repairCost: 45, yardLength: 284, mendShare: 0.1 },
    waves: [
      w(e('goblin', 42, 0.9)),
      w(e('troll', 4, 5.6), e('harpy', 16, 2.2)),
      w(e('shieldbearer', 43, 0.95), ...harpyFlights('east', 3, 8, 8.2)),
      w(e('wolf', 45, 0.95), ...harpyFlights('east', 8, 5, 5.6)),
      w(e('troll', 8, 3.5), e('goblin', 20, 2.4, 7), ...harpyFlights('east', 6, 8, 7)),
      w(e('shieldbearer', 52, 0.85), e('troll', 10, 1.2, 43), ...harpyFlights('east', 10, 5, 5.1)),
    ],
  },
  // Level 32 on the citadel's tier two (step T1, docs/review/citadel-tiers/t1/): a first-pass tune. Before (on the Old Keep): 240 gold, gate 4,800, no mending, 9 harpy flights in wave 2, 9 trolls and 8
  // flights in wave 3. Retuned for the reshaped board's 1,660 px road (T1 fix round): enemy health 1.12 to 1.5 and
  // wave 2's harpy flights 3 to 4. Step T4 (docs/review/citadel-tiers/t4/): health 1.5 to 1.35 (checkLevel's limit),
  // gold 300 to 285, and the wave counts below.
  {
    ...kit, hpScale: 1.35, id: 32, map: 'citadel2', keepRoads: 'west', keepSky: 'dusk', feat: { kind: 'noRepairs' },
    startGold: 285, gate: { maxHp: 5600, repairHp: 1900, repairCost: 66, yardLength: 300, mendShare: 0.1 },
    windows: featherBedsWindows,
    waves: [
      w(a('goblin', 28, 1.3)),
      w(a('shieldbearer', 29, 1.26), ...harpyFlights('west', 4, 7, 4.45)),
      w(a('troll', 7, 5.8), a('wolf', 16, 2.8, 8), ...harpyFlights('west', 6, 11, 4.8)),
      w(a('troll', 6, 4.6, 4), a('wolf', 26, 1.51, 4), a('harpy', 44, 0.8, 2)),
      w(a('shieldbearer', 44, 1.23), a('troll', 9, 4.8, 3), ...harpyFlights('west', 5, 8, 8.8)),
      w(a('troll', 5, 0.3, 4), a('troll', 12, 1.75, 8), a('shieldbearer', 29, 1.8, 12), ...harpyFlights('west', 9, 7, 5.35)),
    ],
  },
  // Level 33 on the citadel's tier three (step T2, docs/review/citadel-tiers/t2/): a first-pass tune. Before (on the Old Keep): health 1.08, gate 16,900, repair 3,700 for 72, a 330 px yard, no mending, the
  // Survey on (13, 7) and (23, 13), 15 and 14 trolls in wave 5, start gold 275. Step T4: gate 10,000 to 8,000, repair
  // 3,000 to 2,400, a lighter east road in wave 1, and the wave counts below.
  {
    ...kit, hpScale: 0.95, id: 33, map: 'citadel3', keepRoads: 'both', keepSky: 'night storm', feat: { kind: 'unbroken' },
    startGold: 300, gate: { maxHp: 8000, repairHp: 2400, repairCost: 70, yardLength: 300, mendShare: 0.1 },
    windows: royalRoadsWindows, wallSiteTax: { kind: 'royalSurvey', sites: [{ col: 10, row: 6 }, { col: 19, row: 6 }] },
    waves: [
      w(e('goblin', 15, 2.2, 8), a('goblin', 20, 1.6), ...harpyFlights('east', 1, 12, 6)),
      w(e('troll', 5, 7), a('shieldbearer', 30, 1.6), ...harpyFlights('west', 7, 7, 5.1)),
      w(e('shieldbearer', 26, 1.65), a('troll', 8, 6.1), ...harpyFlights('east', 7, 6, 4.5)),
      w(e('wolf', 39, 1.6), a('wolf', 24, 2.05), ...harpyFlights('west', 12, 1, 4.4)),
      w(e('troll', 14, 3.4), a('troll', 9, 3.4, 4), ...harpyFlights('east', 4, 9, 7.2)),
      w(e('shieldbearer', 36, 1.46), a('shieldbearer', 29, 1.84), ...harpyFlights('west', 8, 6, 6.1)),
    ],
  },
  // Level 34 on the citadel's tier four (step T2): a first-pass tune. Before (on the Old Keep): health 1, gate 21,000,
  // repair 4,200 for 80, a 290 px yard, no mending, Quartering on (22, 10). Step T4: gate 5,600 to 5,000, repair 1,900
  // to 1,700 (enemy health unchanged), and the wave counts below. Quartering moves from (16, 6) to (19, 6), the wall
  // spot the Good bot builds first when all are free (checkKeep W12: unpaid, the Good bot needs a Repair and loses
  // the feat star; with the spot it keeps 3 stars), with 300 gold and lighter waves 3, 4 and 6.
  {
    ...kit, hpScale: 1.1, id: 34, map: 'citadel4', keepRoads: 'both', keepSky: 'night storm', feat: { kind: 'noRepairs' },
    startGold: 300, gate: { maxHp: 5000, repairHp: 1700, repairCost: 66, yardLength: 300, mendShare: 0.1 },
    windows: quarteringWindows, wallSiteTax: { kind: 'quartering', site: { col: 19, row: 6 }, price: 80 },
    waves: [
      w(e('goblin', 31, 1.5), a('goblin', 17, 1.9, 2)),
      w(a('troll', 4, 7), e('shieldbearer', 33, 1.5), ...harpyFlights('west', 5, 16, 8.3)),
      w(a('shieldbearer', 29, 1.45), e('troll', 8, 5.9), ...harpyFlights('east', 8, 10, 5.1)),
      w(a('wolf', 26, 1.6), e('wolf', 24, 2.05), ...harpyFlights('west', 8, 3, 6.1)),
      w(e('troll', 8, 4), a('troll', 13, 3.9, 9), ...harpyFlights('east', 9, 6, 6.8)),
      w(a('shieldbearer', 47, 1.55), e('shieldbearer', 23, 1.8), a('troll', 24, 1.75, 9), ...harpyFlights('east', 7, 4, 5.8)),
    ],
  },
  // Level 35 on the citadel's tier five (step T3, docs/review/citadel-tiers/t3/): a first-pass tune. Before (on the Old Keep): enemy health 1.25, a 295 px yard, no mending, the ram 375 a second at the
  // gate (400 kept checkKeep W11 on T3's 16,900 gate). Step T4: the roads join at the siege ramp's foot (citadelFive.ts),
  // gate 16,900 to 9,500, repair 4,300 to 2,400, gold 295 to 260, the ram 240 a second (W11: the ignored ram alone
  // breaks the gate from 220 to 280; tarred and feathered it leaves 2,006 HP at 220, 643 at 260 and none at 280), no
  // harpies in wave 1, and the wave counts below. Wave 6's shieldbearers are 35 east and 12 west, the harder wave T4
  // meant: at T4 the wide-metric preview of it wrapped and hid at 960x580 and 390x656, so 34+13 stood in and the Person
  // bot kept its gate (3 stars). Finishing batch F4: the preview names the lone Ram and King without a "1" (hud.ts),
  // so the line fits, and the Person bot breaches again (2 stars).
  {
    ...kit, hpScale: 1.1, id: 35, map: 'citadel5', keepRoads: 'both', keepSky: 'dawn', feat: { kind: 'unbroken' },
    startGold: 260, gate: { maxHp: 9500, repairHp: 2400, repairCost: 105, yardLength: 300, ramGateDps: 240, mendShare: 0.1 },
    windows: siegeRampWindows, endingBoss: 'grumblemaw',
    waves: [
      w(e('goblin', 41, 1.5), a('goblin', 38, 1.8, 2)),
      w(e('troll', 7, 6.4), a('shieldbearer', 47, 1.51), a('harpy', 27, 1.08, 4)),
      w(e('shieldbearer', 25, 1.58), a('troll', 10, 5.8), ...harpyFlights('east', 8, 6, 7.3)),
      w(e('wolf', 40, 1.6), a('wolf', 28, 2.05), ...harpyFlights('west', 6, 4, 6.1)),
      w(e('troll', 8, 4.8), a('troll', 9, 4.8, 3), ...harpyFlights('east', 6, 10, 8)),
      w(
        a('ram', 1, 0, 12),
        e('shieldbearer', 35, 1.8),
        a('shieldbearer', 12, 2.35),
        ...harpyFlights('east', 14, 6, 4.55),
        e('grumblemaw', 1, 0, 24),
      ),
    ],
  },
];
