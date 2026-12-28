// Private night fair layouts. Wheels are authored in road order before the
// player chooses a direction or substitutes the lower stand.
import type { Cell } from './grid';
import { MAP_HEIGHT, MAP_WIDTH } from './map';
import type { EnemyType, GroupDef, MapDef, Point, WaveDef } from './types';

export type BonfireChoice = 'forward' | 'reverse' | 'early' | 'late' | 'upper' | 'lower';

interface BonfireBoard {
  map: MapDef;
  wheels: readonly Point[];
  lower?: Point;
  choices: readonly BonfireChoice[];
  waves: readonly WaveDef[];
}

function points(...xy: [number, number][]): Point[] {
  return xy.map(([x, y]) => ({ x, y }));
}

const post = { col: 25, row: 6 };
function board(id: number, path: Point[], extra: Cell[] = []): MapDef {
  return {
    id: id === 3 ? 'bonfire' : 'bonfire' + id,
    width: MAP_WIDTH, height: MAP_HEIGHT,
    path, buildSites: [post, ...extra],
  };
}

const wave = (...groups: GroupDef[]): WaveDef => ({ groups });
const group = (type: EnemyType) => (count: number, interval: number, delay = 0, road?: string): GroupDef => ({
  type, count, interval, delay, ...(road ? { road } : {}),
});
const hounds = group('wolf');
const reds = group('shieldbearer');
const collectors = group('goblin');
const trolls = group('troll');

export const BONFIRE_BOARDS: Record<number, BonfireBoard> = {
  1: {
    map: board(1, points([0, 336], [608, 336], [608, 224], [240, 224], [240, 128], [960, 128])),
    wheels: points([432, 336]), choices: [],
    waves: [
      wave(collectors(5, 0.3)),
      wave(collectors(8, 0.25)),
    ],
  },
  2: {
    map: board(2, points([0, 304], [304, 304], [304, 128], [960, 128])),
    wheels: points([304, 304], [640, 128]), choices: [],
    waves: [
      wave(collectors(4, 0.3), reds(3, 0.4, 5.6)),
      wave(reds(4, 0.4), hounds(4, 0.25, 1.5)),
    ],
  },
  3: {
    map: board(3, points([0, 336], [288, 336], [288, 144], [464, 144], [464, 336], [688, 336], [688, 144], [960, 144])),
    wheels: points([288, 336], [464, 224], [688, 144]), choices: [],
    waves: [
      wave(hounds(3, 0.25), reds(3, 0.5, 1.7), hounds(3, 0.25, 3.1)),
      wave(reds(4, 0.4), hounds(4, 0.3, 6.8), reds(3, 0.5, 8.25)),
      wave(hounds(2, 0.4), reds(5, 0.3, 2), hounds(5, 0.25, 9), reds(2, 0.5, 10.5)),
    ],
  },
  4: {
    map: board(4, points([0, 304], [224, 304], [224, 160], [368, 160], [368, 96], [608, 96], [608, 160], [960, 160])),
    wheels: points([224, 304], [432, 96], [672, 160]), choices: ['forward', 'reverse'],
    waves: [
      wave(reds(4, 0.4, 3.4), hounds(3, 0.3, 4.5), hounds(3, 0.3, 3.3)),
      wave(reds(4, 0.4, 5.9), hounds(3, 0.3, 4.5), hounds(3, 0.3, 0.8)),
      wave(reds(5, 0.35), hounds(4, 0.25, 5.5), collectors(4, 0.3, 11.8)),
    ],
  },
  5: {
    map: {
      ...board(5, points([0, 336], [256, 336], [256, 128], [608, 128], [608, 224], [736, 224], [736, 128], [960, 128])),
      mainRoad: 'quay', otherRoads: [{ id: 'canal', approach: points([608, 480]), joinIndex: 4 }],
      water: [{ x: 490, y: 0, width: 68, height: MAP_HEIGHT }],
    },
    wheels: points([256, 336], [432, 128], [608, 224]), choices: [],
    waves: [
      wave(collectors(4, 0.4), reds(3, 0.4, 3.8), trolls(1, 0, 6.5, 'canal')),
      wave(reds(4, 0.4), hounds(4, 0.25, 11.2), trolls(2, 1, 9.5, 'canal')),
      wave(reds(5, 0.3, 3), collectors(5, 0.3, 11.5), trolls(2, 1, 13, 'canal')),
    ],
  },
  6: {
    map: board(6, points([0, 304], [288, 304], [288, 160], [544, 160], [544, 304], [672, 304], [672, 112], [960, 112]),
      [{ col: 5, row: 7 }, { col: 12, row: 7 }]),
    wheels: points([288, 304], [480, 160], [672, 224]), choices: ['early', 'late'],
    waves: [
      wave(collectors(4, 0.4), reds(3, 0.4, 3.5), hounds(3, 0.3, 6)),
      wave(reds(4, 0.4), reds(3, 0.4, 8.5), hounds(4, 0.3, 7)),
      wave(reds(5, 0.4), reds(4, 0.4, 7), hounds(4, 0.3, 9.5)),
    ],
  },
  7: {
    map: board(7, points([0, 336], [256, 336], [256, 128], [960, 128])),
    wheels: points([256, 336], [480, 128], [640, 128]), choices: ['forward', 'reverse'],
    waves: [
      wave(collectors(3, 0.25), reds(3, 0.4, 10)),
      wave(hounds(5, 0.25), reds(4, 0.4, 3.75)),
      wave(hounds(6, 0.2, 2), reds(5, 0.35, 5.75)),
    ],
  },
  8: {
    map: {
      ...board(8, points([0, 240], [256, 240], [256, 112], [608, 112], [608, 240], [688, 240], [688, 144], [960, 144]),
        [{ col: 13, row: 1 }, { col: 13, row: 13 }]),
      mainRoad: 'upper',
      otherRoads: [{ id: 'lower', approach: points([0, 240], [256, 240], [256, 368], [608, 368]), joinIndex: 4 }],
    },
    wheels: points([208, 240], [432, 112], [688, 144]), lower: { x: 432, y: 368 }, choices: ['upper', 'lower'],
    waves: [
      wave(reds(4, 0.4), hounds(2, 0.6, 2, 'lower'), hounds(3, 0.3, 5.2), collectors(4, 0.3, 8)),
      wave(collectors(5, 0.35, 0, 'lower'), hounds(2, 0.6, 1), hounds(3, 0.3, 2.2, 'lower'), collectors(4, 0.3, 5)),
      wave(reds(6, 0.3, 1.5), hounds(3, 0.6, 4.5, 'lower'), hounds(4, 0.3, 6.7), reds(4, 0.4, 8.2)),
    ],
  },
  9: {
    map: {
      ...board(9, points([0, 112], [272, 112], [272, 240], [352, 240], [352, 112], [608, 112], [608, 224], [704, 224], [704, 112], [960, 112]),
        [{ col: 14, row: 1 }, { col: 14, row: 13 }]),
      mainRoad: 'upper',
      otherRoads: [{ id: 'lower', approach: points([0, 368], [608, 368]), joinIndex: 6 }],
    },
    wheels: points([208, 112], [464, 112], [704, 112]), lower: { x: 464, y: 368 }, choices: ['upper', 'lower'],
    waves: [
      wave(trolls(1, 0, 0, 'lower'), collectors(2, 0.5), hounds(3, 0.3, 6, 'lower'), reds(4, 0.4, 6.8)),
      wave(reds(5, 0.3), hounds(2, 0.5, 3, 'lower'), hounds(4, 0.25, 6.8), collectors(5, 0.35, 11.25)),
      wave(trolls(2, 0.8, 3, 'lower'), collectors(2, 0.4), hounds(4, 0.25, 9.5, 'lower'), reds(5, 0.35, 10)),
    ],
  },
  10: {
    map: {
      ...board(10, points([0, 384], [256, 384], [256, 128], [688, 128], [960, 128])),
      mainRoad: 'fair', otherRoads: [{ id: 'parade', approach: points([688, 400]), joinIndex: 3 }],
    },
    wheels: points([256, 384], [448, 128], [688, 128]), choices: ['forward', 'reverse'],
    waves: [
      wave(collectors(5, 0.3), reds(4, 0.4, 4.9), hounds(4, 0.25, 5.3)),
      wave(reds(5, 0.35), hounds(4, 0.3, 6.7), collectors(5, 0.3, 12.4)),
      wave({ type: 'grumblemaw', count: 1, interval: 0, delay: 0, road: 'parade' },
        reds(5, 0.35), hounds(5, 0.25, 16.5), hounds(5, 0.25, 21.4)),
    ],
  },
};
