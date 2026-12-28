import type { LevelDef } from './levelTypes';
import { allSpecials, allTowers } from './levels';
import type { GroupDef, WaveDef } from './types';

const crew = (type: GroupDef['type'], count: number, interval: number, delay = 0): GroupDef => ({ type, count, interval, delay });
const wave = (...groups: GroupDef[]): WaveDef => ({ groups });
const raid = (count: number, delay = 0) => crew('goblin', count, 0.45, delay);
const rush = (count: number, delay = 0) => crew('wolf', count, 0.24, delay);
const sky = (count: number, delay = 0) => crew('harpy', count, 0.74, delay);
const wall = (count: number, delay = 0) => crew('shieldbearer', count, 0.74, delay);
const heavy = (count: number, delay = 0) => crew('troll', count, 4.5, delay);
const coast = (id: number, map: 'riverbend' | 'meadow' | 'switchback', startGold: number, hpScale: number,
  tideGates: readonly number[], ...waves: WaveDef[]): LevelDef => ({
  id, map, startGold, hpScale, tideGates, waves, hpGrowthStart: null, featherBarrels: true,
  allowedTowers: allTowers, maxTowerLevel: 3, allowedSpecials: allSpecials, rewardWaves: [],
});

// First teach the flood, then move its reach. Each late crossing rewards
// saving a charge through the opening rush. Fliers demand their own defense.
export const SALT_LEVELS: readonly LevelDef[] = [
  coast(126, 'riverbend', 245, 0.85, [0.42],
    wave(raid(30)), wave(rush(38)), wave(heavy(3), raid(36, 2)), wave(rush(55), raid(40, 8))),
  coast(127, 'meadow', 210, 0.92, [0.18],
    wave(raid(34)), wave(wall(18), rush(18, 6)), wave(heavy(4), raid(40)), wave(wall(24), rush(44, 5))),
  coast(128, 'switchback', 225, 1.36, [0.27, 0.62],
    wave(wall(18)), wave(rush(45)), wave(raid(46), heavy(4)), wave(wall(30), rush(50, 9)), wave(heavy(7), rush(62, 4))),
  coast(129, 'riverbend', 230, 1.08, [0.10],
    wave(raid(42)), wave(sky(10), raid(34)), wave(rush(52), sky(14, 7)), wave(sky(22), heavy(5, 9), wall(20, 3))),
  coast(130, 'meadow', 215, 1, [0.62, 0.32],
    wave(raid(36)), wave(rush(40), raid(25, 4)), wave(sky(16), wall(23)), wave(heavy(6), rush(44, 8)),
    wave(crew('boss', 1, 1), wall(25, 2), raid(36, 10))),
  coast(131, 'switchback', 215, 1.16, [0.24, 0.49, 0.76],
    wave(wall(22)), wave(heavy(4), raid(45)), wave(rush(60)), wave(sky(19), rush(40, 6)),
    wave(heavy(7), wall(36), raid(46, 9))),
  coast(132, 'riverbend', 205, 1.08, [0.71, 0.24],
    wave(raid(34)), wave(rush(38), rush(31, 14)), wave(sky(18), raid(42)), wave(heavy(5), wall(22, 6)),
    wave(rush(76), wall(22, 2), sky(12, 11))),
  coast(133, 'meadow', 225, 1.14, [0.36, 0.74, 0.27],
    wave(wall(17)), wave(sky(13), raid(34, 2)), wave(heavy(4), rush(44)), wave(wall(30), sky(16, 8)),
    wave(raid(56), rush(60, 3)), wave(crew('boss', 1, 1), heavy(6), sky(18, 5))),
  coast(134, 'switchback', 200, 1.30, [0.18],
    wave(raid(48)), wave(rush(48), wall(19, 6)), wave(heavy(4), raid(52)), wave(sky(23), rush(48, 6)),
    wave(wall(36), rush(56, 8)), wave(heavy(8), sky(18, 6), rush(74, 10))),
  coast(135, 'riverbend', 225, 0.92, [0.10],
    wave(wall(19), raid(16, 8)), wave(raid(48), rush(48, 3)), wave(heavy(5), sky(18)), wave(wall(30), rush(62, 4)),
    wave(sky(26), raid(55, 4)), wave(crew('boss', 1, 1), crew('grumblemaw', 1, 1, 10), rush(52, 5))),
];
