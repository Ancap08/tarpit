import { MAPS, pathLength } from './map';
import { allSpecials, allTowers } from './levels';
import type { LevelDef } from './levelTypes';
import type { EnemyType, GroupDef, MapDef, Realm, WaveDef } from './types';

// Keep the river kit's entrance and cottage. Each route threads the dry
// ribs between the three shafts. The winches occupy no buildable cells.
function quarry(kind: Realm, rank: number): MapDef {
  const d = [0, 24, -16, 8, -24][(rank - 1) % 5];
  const top = 100 + d, foot = 376 - d;
  const bend = rank > 5 ? 48 : 0;
  const routes: Partial<Record<Realm, number[][]>> = {
    powder: [[56,384],[56,top],[320,top],[320,foot],[608,foot],[608,top],[864,top],[864,384]],
  };
  const points = routes[kind];
  if (!points) throw new RangeError('Missing route for ' + kind);
  if (bend) {
    const first = points[1][1];
    points.splice(2, 0, [128, first], [128, Math.max(32, first - bend)], [240, Math.max(32, first - bend)], [240, first]);
  }
  const board: MapDef = {
    ...MAPS.riverbend,
    path: [[0,384], ...points, [960,384]].map(([x,y]) => ({ x, y })),
    water: [112,400,688].map(x => ({ x, y: 176, width: 128, height: 128 })),
  };
  const length = pathLength(board);
  const positions = [0.2, 0.5, 0.79];
  board.works = { kind, rank, marks: positions.map(f => Math.round(length * f)) };
  return board;
}

const group = (type: EnemyType, interval: number) =>
  (count: number, delay = 0): GroupDef => ({ type, count, interval, delay });
const wave = (...groups: GroupDef[]): WaveDef => ({ groups });
const crowd = group('goblin', 0.33), rush = group('wolf', 0.26);
const guard = group('shieldbearer', 0.68), giant = group('troll', 4.3);
const flock = group('harpy', 0.71), king = (delay = 0) => group('grumblemaw', 1)(1, delay);
const ram = (delay = 0) => group('boss', 1)(1, delay);

function stop(id: number, kind: Realm, startGold: number, hpScale: number, ...waves: WaveDef[]): LevelDef {
  return { id, map: 'riverbend', board: quarry(kind, (id - 156) % 10 + 1), startGold, hpScale,
    waves, hpGrowthStart: null, featherBarrels: true, allowedTowers: allTowers, maxTowerLevel: 3,
    allowedSpecials: allSpecials, rewardWaves: [] };
}

export const POWDER_LEVELS: readonly LevelDef[] = [
  stop(156, 'powder', 235, 0.94,
    wave(crowd(40)), wave(guard(22), crowd(22, 6)), wave(rush(56)),
    wave(giant(4), guard(28, 4))),
  stop(157, 'powder', 230, 1.02,
    wave(rush(40)), wave(crowd(58), rush(18, 7)), wave(giant(4), crowd(33, 4)),
    wave(guard(36), rush(44, 9))),
  stop(158, 'powder', 250, 1.06,
    wave(guard(21)), wave(crowd(42), flock(10, 4)), wave(rush(60), guard(21, 6)),
    wave(giant(6), crowd(60, 9))),
  stop(159, 'powder', 290, 1.03,
    wave(giant(3), crowd(15, 1)), wave(guard(29), rush(33, 3)), wave(crowd(68), flock(13, 9)),
    wave(rush(70), giant(5, 8))),
  stop(160, 'powder', 265, 1.13,
    wave(crowd(52)), wave(guard(34)), wave(giant(4), guard(20, 5)),
    wave(flock(17), rush(62, 3)), wave(ram(4), guard(42), crowd(42, 9))),
  stop(161, 'powder', 275, 0.91,
    wave(rush(44)), wave(crowd(54), guard(24, 8)), wave(giant(6), rush(39, 12)),
    wave(guard(45), flock(19, 9)), wave(crowd(110), rush(75, 17))),
  stop(162, 'powder', 295, 1.14,
    wave(guard(26)), wave(giant(4), crowd(24)), wave(flock(20), rush(44, 5)),
    wave(rush(84), guard(28, 6)), wave(giant(8), crowd(70, 2))),
  stop(163, 'powder', 265, 1.19,
    wave(crowd(48), rush(19, 7)), wave(flock(18), crowd(48, 4)), wave(guard(40), giant(4, 8)),
    wave(rush(98), flock(21, 7)), wave(ram(6), guard(54), giant(4, 11))),
  stop(164, 'powder', 275, 0.91,
    wave(rush(55)), wave(guard(42)), wave(flock(26), crowd(56, 5)),
    wave(giant(8), guard(30, 7)), wave(crowd(95), rush(78, 10)), wave(giant(11), rush(66, 11))),
  stop(165, 'powder', 270, 1.19,
    wave(guard(28), crowd(14, 6)), wave(rush(66), giant(4, 1)), wave(flock(19), rush(69, 7)),
    wave(giant(8), guard(40, 7)), wave(ram(6), guard(46), rush(66, 8)), wave(king(9), giant(7), crowd(78, 14))),
];

export const REALM_LEVELS = [
  ...POWDER_LEVELS,
];
