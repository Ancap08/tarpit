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
  const routes: Record<Realm, number[][]> = {
    powder: [[56,384],[56,top],[320,top],[320,foot],[608,foot],[608,top],[864,top],[864,384]],
    cart: [[64,384],[64,top],[368,top],[368,top+16],[608,top+16],[608,foot],[320,foot],[320,448],[880,448],[880,384]],
    foundry: [[56,384],[56,64],[320,64],[320,foot],[608,foot],[608,top+12],[880,top+12],[880,384]],
    kite: [[80,384],[80,top],[288,top],[352,foot],[576,foot],[640,top],[848,top],[880,384]],
    bell: [[64,384],[64,top],[320,top],[320,448],[812,448],[812,foot],[608,foot],[608,top],[880,top],[880,384]],
    palace: [[64,384],[64,top],[272,top],[320,224],[368,foot],[592,foot],[608,top],[848,top],[880,384]],
  };
  const points = routes[kind];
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
  // A castle can fall well before halfway. Give the player a chance to
  // sever all three cables while the escort is still on the approach.
  const positions = kind === 'palace' ? [0.14, 0.21, 0.30] : [0.2, 0.5, 0.79];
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

export const CART_LEVELS: readonly LevelDef[] = [
  stop(166, 'cart', 225, 1.03,
    wave(crowd(46)), wave(rush(52)), wave(guard(38), rush(26, 4)),
    wave(giant(6), crowd(42))),
  stop(167, 'cart', 290, 0.94,
    wave(rush(43)), wave(giant(5), crowd(22, 3)), wave(rush(74), guard(24, 6)),
    wave(flock(19), crowd(70, 4))),
  stop(168, 'cart', 245, 1.07,
    wave(guard(25)), wave(crowd(56), guard(20, 6)), wave(giant(6), rush(52, 12)),
    wave(guard(45), flock(18, 3))),
  stop(169, 'cart', 295, 1.16,
    wave(crowd(50)), wave(rush(70)), wave(guard(30), flock(17, 6)),
    wave(crowd(99), giant(7, 10))),
  stop(170, 'cart', 265, 1.10,
    wave(giant(4)), wave(guard(34), rush(20, 5)), wave(rush(80), flock(18, 8)),
    wave(crowd(100), guard(20, 8)), wave(ram(3), giant(4), rush(80, 7))),
  stop(171, 'cart', 300, 1.17,
    wave(rush(54)), wave(guard(39)), wave(crowd(66), giant(6, 6)),
    wave(flock(24), rush(78, 6)), wave(giant(10), guard(40, 8))),
  stop(172, 'cart', 285, 1.09,
    wave(guard(26), crowd(20, 4)), wave(giant(5), rush(48, 9)), wave(rush(92), guard(22, 7)),
    wave(flock(28), crowd(88, 2)), wave(guard(66), giant(8, 21))),
  stop(173, 'cart', 275, 0.86,
    wave(crowd(62)), wave(giant(6)), wave(guard(42), rush(45, 12)),
    wave(flock(30), giant(6, 13)), wave(ram(12), crowd(120), rush(48, 14))),
  stop(174, 'cart', 300, 1.23,
    wave(rush(54), crowd(18, 3)), wave(guard(47)), wave(giant(6), flock(18, 4)),
    wave(rush(105), crowd(80, 19)), wave(giant(12), guard(34, 7)), wave(ram(3), ram(22), rush(66, 8))),
  stop(175, 'cart', 290, 1.30,
    wave(crowd(49), guard(22, 5)), wave(rush(68), flock(10, 5)), wave(giant(9)),
    wave(rush(94), crowd(79, 7)), wave(flock(35), guard(44, 13)), wave(king(16), ram(3), giant(7), rush(82, 18))),
];

export const FOUNDRY_LEVELS: readonly LevelDef[] = [
  stop(176, 'foundry', 245, 0.90,
    wave(crowd(38)), wave(rush(44)), wave(guard(25)),
    wave(guard(34), giant(4, 2))),
  stop(177, 'foundry', 245, 0.95,
    wave(guard(20)), wave(crowd(60), giant(3, 7)), wave(rush(68), flock(11, 6)),
    wave(guard(40), rush(48, 9))),
  stop(178, 'foundry', 300, 0.97,
    wave(rush(45)), wave(guard(31), crowd(25, 8)), wave(giant(6), rush(38, 6)),
    wave(crowd(82), flock(20, 2))),
  stop(179, 'foundry', 290, 0.85,
    wave(crowd(44)), wave(giant(3)), wave(guard(39), flock(13, 5)),
    wave(rush(76), giant(5, 3))),
  stop(180, 'foundry', 280, 0.86,
    wave(giant(3), crowd(20, 1)), wave(rush(56)), wave(guard(36), giant(4, 4)),
    wave(flock(22), crowd(66, 5)), wave(ram(3), guard(45))),
  stop(181, 'foundry', 250, 1.07,
    wave(guard(24)), wave(rush(67), flock(9, 6)), wave(crowd(88), giant(5, 10)),
    wave(guard(42), rush(48, 7)), wave(giant(9), flock(24, 4))),
  stop(182, 'foundry', 300, 1.01,
    wave(rush(46)), wave(crowd(66), guard(19, 5)), wave(flock(22), rush(52, 6)),
    wave(giant(7), guard(34, 4)), wave(ram(5), giant(5), crowd(88, 12))),
  stop(183, 'foundry', 300, 1.13,
    wave(crowd(50), rush(15, 6)), wave(guard(41)), wave(rush(78), giant(5, 5)),
    wave(flock(27), crowd(80, 9)), wave(guard(66), giant(7, 6))),
  stop(184, 'foundry', 290, 0.85,
    wave(giant(4), rush(15, 7)), wave(guard(38)), wave(flock(22), guard(30, 6)),
    wave(giant(8), crowd(84, 11)), wave(rush(90), flock(30, 10)), wave(ram(4), ram(22), guard(52, 9))),
  stop(185, 'foundry', 290, 1.09,
    wave(guard(26), crowd(18, 6)), wave(giant(3), rush(35, 8)), wave(rush(90), guard(22, 4)),
    wave(flock(31), giant(6, 3)), wave(guard(55), crowd(90, 8)), wave(king(9), ram(2), giant(5), guard(32, 13))),
];

export const KITE_LEVELS: readonly LevelDef[] = [
  stop(186, 'kite', 265, 0.98,
    wave(flock(9)), wave(crowd(42), flock(8, 3)), wave(rush(48), flock(12, 9)),
    wave(flock(22), giant(4, 8))),
  stop(187, 'kite', 305, 1.01,
    wave(crowd(33), flock(6, 6)), wave(flock(15), rush(30, 3)), wave(guard(26), flock(14, 6)),
    wave(flock(28), crowd(55, 9))),
  stop(188, 'kite', 280, 0.98,
    wave(flock(10), rush(24, 6)), wave(giant(4), flock(11, 5)), wave(crowd(68), flock(20, 3)),
    wave(flock(32), guard(26, 13))),
  stop(189, 'kite', 280, 1.09,
    wave(rush(44)), wave(flock(18), crowd(32, 8)), wave(guard(36), flock(18, 11)),
    wave(flock(20), flock(21, 19), rush(54, 8))),
  stop(190, 'kite', 290, 1.13,
    wave(flock(13)), wave(crowd(64), flock(14, 9)), wave(flock(22), rush(64, 3)),
    wave(giant(6), flock(26, 8)), wave(ram(4), flock(36), rush(40, 16))),
  stop(191, 'kite', 310, 1.07,
    wave(guard(21), flock(8, 8)), wave(rush(62), flock(15, 3)), wave(giant(5), flock(23, 4)),
    wave(crowd(94), flock(24, 13)), wave(flock(32), flock(18, 20), guard(30, 8))),
  stop(192, 'kite', 305, 1.08,
    wave(flock(14), crowd(20, 4)), wave(flock(22), guard(20, 9)), wave(rush(82), flock(16, 6)),
    wave(giant(7), flock(33, 9)), wave(ram(7), flock(41), guard(28, 8))),
  stop(193, 'kite', 300, 1.2,
    wave(crowd(42), flock(10, 4)), wave(rush(56), flock(18, 10)), wave(guard(40), flock(20, 5)),
    wave(flock(38), crowd(58, 13)), wave(giant(9), rush(64, 4), flock(21, 7))),
  stop(194, 'kite', 305, 1.21,
    wave(rush(45), flock(9, 6)), wave(flock(21), giant(4, 6)), wave(flock(31), guard(24, 7)),
    wave(crowd(102), flock(26, 9)), wave(flock(48), rush(58, 11)), wave(ram(5), flock(32), flock(24, 23))),
  stop(195, 'kite', 330, 1.19,
    wave(flock(15), guard(16, 5)), wave(giant(4), flock(18, 2)), wave(rush(80), flock(25, 7)),
    wave(crowd(90), flock(30, 13)), wave(guard(46), flock(40, 6)), wave(king(12), flock(36), flock(22, 24), giant(6))),
];

export const BELL_LEVELS: readonly LevelDef[] = [
  stop(196, 'bell', 235, 0.81,
    wave(rush(43)), wave(crowd(60)), wave(guard(30), rush(38, 5)),
    wave(flock(16), giant(5, 4))),
  stop(197, 'bell', 270, 0.98,
    wave(crowd(49)), wave(rush(64), flock(10, 4)), wave(giant(6), crowd(35, 13)),
    wave(guard(39), rush(60, 4))),
  stop(198, 'bell', 250, 1.12,
    wave(guard(24)), wave(rush(44), rush(32, 13)), wave(flock(19), crowd(60, 3)),
    wave(giant(7), flock(17, 6))),
  stop(199, 'bell', 270, 1.15,
    wave(rush(49)), wave(guard(38)), wave(crowd(88), giant(4, 9)),
    wave(flock(25), rush(70, 4))),
  stop(200, 'bell', 260, 1.18,
    wave(giant(4)), wave(rush(66), crowd(25, 6)), wave(guard(39), flock(15, 7)),
    wave(giant(7), rush(72, 8)), wave(ram(7), crowd(90), flock(22, 9))),
  stop(201, 'bell', 290, 1.2,
    wave(crowd(50), flock(7, 4)), wave(guard(38), rush(32, 3)), wave(giant(8)),
    wave(rush(100), flock(23, 6)), wave(guard(64), giant(8, 5))),
  stop(202, 'bell', 275, 0.91,
    wave(rush(53)), wave(flock(19), guard(28, 8)), wave(crowd(84), rush(54, 6)),
    wave(giant(8), flock(24, 10)), wave(ram(11), rush(110), guard(30, 15))),
  stop(203, 'bell', 290, 1.24,
    wave(guard(29)), wave(giant(5), rush(46, 6)), wave(flock(24), crowd(77, 3)),
    wave(rush(99), guard(32, 8)), wave(giant(10), flock(34, 13))),
  stop(204, 'bell', 365, 1.02,
    wave(rush(52), crowd(18, 8)), wave(guard(39), flock(12, 6)), wave(giant(7), rush(60, 4)),
    wave(crowd(104), guard(46, 13)), wave(flock(36), giant(9, 9)), wave(ram(3), ram(20), rush(84, 7))),
  stop(205, 'bell', 335, 0.90,
    wave(crowd(54), guard(21, 5)), wave(giant(7), flock(14, 5)), wave(rush(90), crowd(42, 11)),
    wave(guard(53), giant(6, 7)), wave(flock(40), rush(92, 13)), wave(king(15), giant(8), flock(22, 7), rush(76, 12))),
];

export const PALACE_LEVELS: readonly LevelDef[] = [
  stop(206, 'palace', 260, 0.46,
    wave(crowd(46)), wave(rush(55)), wave(guard(32), giant(4, 7)),
    wave(ram(2), crowd(46, 9))),
  stop(207, 'palace', 275, 0.40,
    wave(rush(44)), wave(crowd(60), guard(20, 7)), wave(flock(17), rush(46, 4)),
    wave(ram(6), guard(45))),
  stop(208, 'palace', 280, 0.42,
    wave(guard(26)), wave(flock(18), crowd(35, 5)), wave(giant(6), rush(60, 10)),
    wave(ram(8), giant(5), flock(21, 3))),
  stop(209, 'palace', 445, 0.58,
    wave(crowd(58)), wave(giant(5), guard(19, 3)), wave(rush(79), flock(17, 4)),
    wave(ram(4), crowd(92), rush(52, 14))),
  stop(210, 'palace', 375, 0.40,
    wave(rush(55)), wave(flock(17), guard(27, 6)), wave(ram(4), rush(65)),
    wave(giant(7), crowd(86, 6)), { ...wave(king(6), guard(44)), hpMultiplier: 1.65 }),
  stop(211, 'palace', 455, 0.68,
    wave(guard(26), crowd(21, 6)), wave(giant(6), flock(14, 9)), wave(crowd(88), rush(44, 14)),
    wave(guard(49), giant(5, 4)), wave(ram(3), ram(23), flock(25, 6))),
  stop(212, 'palace', 310, 0.68,
    wave(crowd(54), flock(8, 5)), wave(rush(69), guard(20, 8)), wave(giant(9)),
    wave(flock(32), crowd(84, 10)), wave(king(11), rush(98), giant(6, 5))),
  stop(213, 'palace', 275, 0.42,
    wave(rush(57)), wave(flock(22), giant(4, 8)), wave(ram(7), guard(42)),
    wave(crowd(106), flock(26, 9)), wave(ram(5), guard(59), giant(8, 13))),
  stop(214, 'palace', 315, 0.74,
    wave(guard(31)), wave(rush(68), flock(13, 6)), wave(giant(8), crowd(56, 9)),
    wave(flock(34), guard(34, 6)), wave(ram(10), rush(116)), wave(king(3), giant(10), guard(38, 9))),
  stop(215, 'palace', 495, 0.88,
    wave(crowd(60), rush(18, 8)), wave(guard(42), flock(14, 9)), wave(giant(8), rush(68, 9)),
    wave(ram(5), guard(51), flock(22, 11)), wave(crowd(118), giant(9), rush(68, 18)), wave(king(10), ram(4), ram(30), flock(35, 12))),
];

export const REALM_LEVELS = [
  ...POWDER_LEVELS, ...CART_LEVELS, ...FOUNDRY_LEVELS, ...KITE_LEVELS, ...BELL_LEVELS, ...PALACE_LEVELS,
];
