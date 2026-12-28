import type { LevelDef } from './levelTypes';
import { allSpecials, allTowers } from './levels';
import { MAPS } from './map';
import type { GroupDef, MapDef, WaveDef } from './types';

const wave = (...groups: GroupDef[]): WaveDef => ({ groups });
const pack = (type: GroupDef['type'], count: number, interval: number, delay = 0): GroupDef => ({ type, count, interval, delay });
const deck = (count: number, delay = 0) => pack('goblin', count, 0.34, delay);
const wolves = (count: number, delay = 0) => pack('wolf', count, 0.27, delay);
const air = (count: number, delay = 0) => pack('harpy', count, 0.8, delay);
const shield = (count: number, delay = 0) => pack('shieldbearer', count, 0.7, delay);
const giants = (count: number, delay = 0) => pack('troll', count, 5, delay);
const flagship = (delay = 0) => pack('boss', 1, 1, delay);

// Three drowned valleys. Dry fingers between the inlets reach the long
// return lanes. The lighthouse controls sit entirely over open water.
const coast = (west: number, middle: number, east: number, cut: number): MapDef => ({
  ...MAPS.riverbend,
  path: [
    [0, 384], [32, 384], [32, west], [272, west], [272, cut],
    [336, cut], [336, middle], [592, middle], [592, cut],
    [656, cut], [656, east], [880, east], [880, 384], [960, 384],
  ].map(([x, y]) => ({ x, y })),
  water: [80, 400, 720].map(x => ({ x, y: 256, width: 128, height: 224 })),
});
const teeth = coast(144, 80, 144, 336);
const narrows = coast(80, 176, 80, 288);
const horns = coast(176, 80, 112, 416);

const watch = (id: number, board: MapDef, startGold: number, hpScale: number,
  fog: number, ...waves: WaveDef[]): LevelDef => ({
  id, map: 'riverbend', board, fog, startGold, hpScale, waves, hpGrowthStart: null, featherBarrels: true,
  allowedTowers: allTowers, maxTowerLevel: 3, allowedSpecials: allSpecials, rewardWaves: [],
});

export const BEACON_LEVELS: readonly LevelDef[] = [
  watch(146, teeth, 225, 0.86, 72,
    wave(deck(38)), wave(wolves(48)), wave(shield(22), deck(34, 4)), wave(giants(4), wolves(60, 5))),
  watch(147, narrows, 360, 0.85, 72,
    wave(wolves(38)), wave(air(12), deck(42)), wave(shield(32), wolves(46, 4)), wave(air(22), giants(4, 3))),
  watch(148, horns, 325, 0.79, 80,
    wave(shield(22)), wave(deck(70), wolves(25, 11)), wave(giants(6), shield(28)), wave(wolves(84), air(20, 8))),
  watch(149, narrows, 235, 1.09, 96,
    wave(air(10), deck(30, 3)), wave(air(16), wolves(50)), wave(shield(36), air(21, 5)),
    wave(giants(6), deck(72, 8)), wave(air(32), wolves(66, 14))),
  watch(150, teeth, 220, 1, 104,
    wave(deck(52)), wave(shield(32), wolves(30, 5)), wave(giants(6), air(18, 4)),
    wave(wolves(85), wolves(32, 19)), wave(flagship(), giants(4, 3), shield(44, 6))),
  watch(151, horns, 275, 0.85, 112,
    wave(wolves(52)), wave(air(17), deck(42)), wave(giants(7), shield(28, 11)),
    wave(wolves(64), deck(84, 4)), wave(air(30), giants(8, 12))),
  watch(152, narrows, 285, 0.64, 118,
    wave(shield(22), deck(22, 7)), wave(giants(5), wolves(44)), wave(air(24), deck(76, 2)),
    wave(wolves(84), air(22, 12)), wave(flagship(9), shield(42), giants(5, 12))),
  watch(153, teeth, 260, 0.75, 126,
    wave(deck(52), air(6, 7)), wave(giants(5), deck(50)), wave(wolves(80), shield(26, 5)),
    wave(air(26), wolves(64, 9)), wave(giants(9), deck(85, 4)), wave(flagship(), flagship(20), air(26, 5))),
  watch(154, narrows, 255, 1.02, 112,
    wave(wolves(55)), wave(shield(42)), wave(air(24), wolves(48, 7)), wave(giants(8), air(24, 8)),
    wave(flagship(), deck(98)), wave(shield(56), wolves(72, 4), giants(6, 18))),
  watch(155, horns, 285, 0.95, 140,
    wave(deck(58)), wave(air(18), shield(28, 4)), wave(wolves(82), giants(6, 5)),
    wave(air(26), deck(90), wolves(40, 17)), wave(flagship(8), shield(58), air(20, 14)),
    wave(flagship(), pack('grumblemaw', 1, 1, 12), flagship(30), wolves(65, 12))),
];
