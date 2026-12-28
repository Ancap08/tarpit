import type { LevelDef } from './levelTypes';
import { allSpecials, allTowers } from './levels';
import type { GroupDef, WaveDef } from './types';

const wave = (...groups: GroupDef[]): WaveDef => ({ groups });
const pack = (type: GroupDef['type'], count: number, interval: number, delay = 0): GroupDef => ({ type, count, interval, delay });
const deck = (count: number, delay = 0) => pack('goblin', count, 0.34, delay);
const wolves = (count: number, delay = 0) => pack('wolf', count, 0.27, delay);
const air = (count: number, delay = 0) => pack('harpy', count, 0.8, delay);
const shield = (count: number, delay = 0) => pack('shieldbearer', count, 0.7, delay);
const giants = (count: number, delay = 0) => pack('troll', count, 5, delay);
const flagship = (delay = 0) => pack('boss', 1, 1, delay);
const bay = (id: number, map: 'riverbend' | 'meadow' | 'switchback', startGold: number, hpScale: number,
  red: [number, number], blue: [number, number], ...waves: WaveDef[]): LevelDef => ({
  id, map, startGold, hpScale, waves, hpGrowthStart: null, featherBarrels: true,
  allowedTowers: allTowers, maxTowerLevel: 3, allowedSpecials: allSpecials, rewardWaves: [],
  wrecks: [{ col: red[0], row: red[1] }, { col: blue[0], row: blue[1] }],
});

// Moor on road shoulders that are already unbuildable, never on a free site.
export const WRECK_LEVELS: readonly LevelDef[] = [
  bay(136, 'riverbend', 245, 0.88, [5, 12], [21, 7],
    wave(deck(32)), wave(wolves(46)), wave(shield(18), deck(32, 5)), wave(giants(3), wolves(52, 4))),
  bay(137, 'meadow', 225, 0.9, [5, 5], [17, 12],
    wave(deck(36)), wave(giants(3), deck(24, 1)), wave(wolves(44), wolves(28, 15)), wave(shield(28), deck(45, 5))),
  bay(138, 'switchback', 200, 1.37, [3, 2], [15, 8],
    wave(shield(17)), wave(deck(40), wolves(28, 6)), wave(air(14), deck(36, 2)), wave(wolves(62), giants(4, 4))),
  bay(139, 'riverbend', 240, 0.95, [8, 9], [17, 3],
    wave(deck(32)), wave(air(12), deck(32, 2)), wave(giants(4), wolves(38)), wave(air(19), shield(25), wolves(42, 6))),
  bay(140, 'meadow', 235, 1.01, [3, 7], [21, 9],
    wave(deck(39)), wave(shield(22), wolves(40, 7)), wave(giants(5), deck(36, 4)), wave(air(20), wolves(36, 5)),
    wave(flagship(), deck(55, 4), giants(3, 10))),
  bay(141, 'switchback', 290, 1.21, [3, 2], [11, 6],
    wave(wolves(40)), wave(giants(4), shield(17, 4)), wave(air(16), wolves(40, 4)), wave(deck(70), wolves(36, 13)),
    wave(giants(5), air(16, 4), shield(28, 6))),
  bay(142, 'riverbend', 235, 0.98, [6, 11], [23, 12],
    wave(air(9), deck(22, 5)), wave(shield(21), deck(30, 4)), wave(wolves(50), wolves(28, 20)),
    wave(giants(5), air(14, 6)), wave(air(25), wolves(54, 4), shield(21, 12))),
  bay(143, 'switchback', 250, 1.27, [3, 2], [18, 10],
    wave(deck(48)), wave(wolves(48), shield(21, 5)), wave(giants(5), deck(36, 9)), wave(wolves(68), air(21, 6)),
    wave(flagship(5), giants(4), shield(34, 6))),
  bay(144, 'meadow', 240, 0.88, [5, 7], [13, 9],
    wave(shield(18), deck(22, 8)), wave(wolves(44), air(12, 5)), wave(giants(4), deck(44)),
    wave(air(20), wolves(58, 4)), wave(deck(55), shield(30, 6)), wave(flagship(), flagship(17), wolves(46, 9))),
  bay(145, 'riverbend', 225, 0.9, [5, 11], [21, 10],
    wave(deck(42), wolves(22, 9)), wave(shield(24), wolves(42, 4)), wave(giants(4), air(18)),
    wave(wolves(75), deck(45, 9)), wave(air(24), shield(24, 5)), wave(flagship(), pack('grumblemaw', 1, 1, 9), wolves(56, 5))),
];
