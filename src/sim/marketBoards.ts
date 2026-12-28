// Stand-alone exhibitions. Nothing in the campaign or map picker imports this table.
import type { Cell } from './grid';
import { MAP_HEIGHT, MAP_WIDTH } from './map';
import type { GroupDef, MapDef, Point, WaveDef } from './types';

export type SupportType = 'musketeer' | 'tarpit';
export type MarketChoice = SupportType | 'longbow' | 'cannon' | 'near' | 'far'
  | 'airDeck' | 'airShore' | 'coupled' | 'ashore' | 'short' | 'long';

export const LAND_SITES: readonly Cell[] = [
  { col: 7, row: 9 }, { col: 7, row: 5 }, { col: 22, row: 5 }, { col: 22, row: 9 },
];

function path(...xy: [number, number][]): Point[] {
  return xy.map(([x, y]) => ({ x, y }));
}

function board(id: number, road: Point[], sites: readonly Cell[] = []): MapDef {
  return {
    id: id === 3 ? 'floatingMarket' : 'floatingMarket' + id,
    width: MAP_WIDTH, height: MAP_HEIGHT,
    path: road, buildSites: sites,
    water: [{ x: 336, y: 0, width: 288, height: MAP_HEIGHT }],
  };
}

const wave = (...groups: GroupDef[]): WaveDef => ({ groups });
const hounds = (count: number, interval: number, delay = 0): GroupDef => ({ type: 'wolf', count, interval, delay });
const reds = (count: number, interval: number, delay = 0): GroupDef => ({ type: 'shieldbearer', count, interval, delay });
const collectors = (count: number, interval: number, delay = 0): GroupDef => ({ type: 'goblin', count, interval, delay });
const flock = (count: number, interval: number, delay = 0, road?: string): GroupDef => ({
  type: 'harpy', count, interval, delay, road,
});

export interface MarketBoard {
  map: MapDef;
  // Row of the first deck in near, far and (where offered) long berths.
  rows: [number, number, number?];
  choices: readonly MarketChoice[];
  waves: readonly WaveDef[];
}

export const MARKET_BOARDS: Record<number, MarketBoard> = {
  1: {
    map: board(1, path([0, 320], [304, 320], [304, 96], [656, 96], [656, 368], [960, 368])),
    rows: [7, 9], choices: [],
    waves: [
      wave(hounds(6, 0.3)),
      wave(hounds(7, 0.3), collectors(3, 0.4, 3)),
    ],
  },
  2: {
    map: board(2, path([0, 368], [256, 368], [256, 112], [656, 112], [656, 336], [800, 336], [800, 208], [960, 208]), [{ col: 22, row: 8 }]),
    rows: [9, 6], choices: ['longbow', 'cannon'],
    waves: [
      wave(collectors(6, 0.4)),
      wave(hounds(6, 0.25), collectors(4, 0.4, 4)),
    ],
  },
  3: {
    map: board(3, path([0, 384], [304, 384], [304, 96], [656, 96], [656, 384], [960, 384]), LAND_SITES),
    rows: [8, 8], choices: ['musketeer', 'tarpit'],
    waves: [
      wave(hounds(7, 0.3)),
      wave(reds(4, 0.4), hounds(12, 0.3), hounds(4, 0.3, 9)),
      wave(reds(7, 0.6), hounds(14, 0.3, 5), hounds(3, 0.3, 11)),
    ],
  },
  4: {
    map: {
      ...board(4, path([0, 240], [160, 240], [160, 96], [304, 96], [304, 384], [656, 384], [656, 304], [656, 112], [960, 112]), [{ col: 7, row: 7 }]),
      mainRoad: 'main',
      otherRoads: [{ id: 'stall', approach: path([960, 304]), joinIndex: 6 }],
    },
    rows: [6, 7], choices: ['near', 'far'],
    waves: [
      wave(hounds(8, 0.3)),
      wave({ ...hounds(5, 0.25), road: 'stall' }, reds(2, 0.5, 1), hounds(5, 0.5, 4)),
      wave({ ...hounds(5, 0.25), road: 'stall' }, reds(6, 0.5, 1), hounds(5, 0.2, 4)),
    ],
  },
  5: {
    map: board(5, path([0, 208], [128, 208], [128, 400], [304, 400], [304, 64], [656, 64], [656, 320], [960, 320]), [{ col: 22, row: 7 }]),
    rows: [9, 6], choices: [],
    waves: [
      wave(hounds(8, 0.3)),
      wave(hounds(11, 0.3), collectors(5, 0.4, 2)),
      wave(reds(5, 0.5), hounds(14, 0.3, 3)),
    ],
  },
  6: {
    map: board(6, path([0, 352], [304, 352], [304, 96], [656, 96], [656, 352], [784, 352], [784, 224], [960, 224]), [{ col: 22, row: 9 }]),
    rows: [6, 8], choices: [],
    waves: [
      wave(collectors(8, 0.5), hounds(8, 0.3, 3)),
      wave(reds(5, 0.6), hounds(13, 0.3, 4)),
      wave(reds(6, 0.6), hounds(16, 0.3, 4), collectors(6, 0.4, 7)),
    ],
  },
  7: {
    map: {
      ...board(7, path([0, 384], [304, 384], [304, 112], [656, 112], [656, 352], [960, 352]), [{ col: 22, row: 7 }]),
      mainRoad: 'trail',
      otherRoads: [{ id: 'air', approach: path([0, 192], [208, 192], [208, 112]), joinIndex: 2 }],
    },
    rows: [9, 7], choices: ['airDeck', 'airShore'],
    waves: [
      wave(flock(2, 1, 0, 'air'), hounds(5, 0.4, 3)),
      wave(flock(2, 1, 0, 'air'), flock(2, 1, 3), hounds(7, 0.3, 5)),
      wave(flock(2, 1), flock(2, 1, 6, 'air'), hounds(9, 0.3, 3)),
    ],
  },
  8: {
    map: board(8, path([0, 144], [304, 144], [304, 400], [656, 400], [656, 80], [816, 80], [816, 224], [960, 224]), [{ col: 22, row: 7 }]),
    rows: [4, 5], choices: ['coupled', 'ashore'],
    waves: [
      wave(reds(5, 1)),
      wave(collectors(7, 0.6), reds(4, 1.2, 5)),
      wave(reds(5, 1), hounds(6, 0.9, 8)),
    ],
  },
  9: {
    map: board(9, path([0, 336], [176, 336], [176, 272], [304, 272], [304, 80], [656, 80], [656, 416], [960, 416]), [{ col: 22, row: 8 }]),
    rows: [6, 5, 11], choices: ['short', 'long'],
    waves: [
      wave(hounds(11, 0.3)),
      wave(reds(6, 0.5), hounds(13, 0.3, 4)),
      wave(reds(7, 0.5), hounds(13, 0.3, 4), hounds(5, 0.3, 12)),
    ],
  },
  10: {
    map: board(10, path([0, 128], [144, 128], [144, 384], [304, 384], [304, 64], [656, 64], [656, 400], [816, 400], [816, 272], [960, 272]), [{ col: 22, row: 7 }]),
    rows: [5, 5, 10], choices: ['short', 'long'],
    waves: [
      wave(hounds(19, 0.35), collectors(8, 0.5, 3)),
      wave(reds(10, 0.6), hounds(22, 0.3, 3)),
      wave(reds(12, 0.6), hounds(20, 0.3, 5), hounds(9, 0.3, 12)),
    ],
  },
};
