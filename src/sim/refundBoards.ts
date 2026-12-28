import { GUARD_LIFETIME_TICKS } from './blockers';
import { CELL } from './grid';
import { MAP_HEIGHT, MAP_WIDTH, pathLength, projectOntoTrail } from './map';
import { secondsToTicks } from './time';
import type { GroupDef, MapDef, Point, TowerType, WaveDef } from './types';

export type RefundChoice = 'upper' | 'lower';
type XY = [number, number];
type Post = [TowerType, number, number];
type Special = ['barricade' | 'guards' | 'tarBarrel', number, number];
interface Village {
  fork: number;
  special?: Special;
  posts: Post[];
}
interface Plan extends Village {
  road: XY[];
  stars: number[]; // Road indices, in delivery order.
  speed: number;
  bells: number[];
  waves: WaveDef[];
  alternate?: Village;
}

const hounds = (count: number, interval: number, delay = 0): GroupDef => ({ type: 'wolf', count, interval, delay });
const reds = (count: number, interval: number, delay = 0): GroupDef => ({ type: 'shieldbearer', count, interval, delay });
const collectors = (count: number, interval: number, delay = 0): GroupDef => ({ type: 'goblin', count, interval, delay });
const harpies = (count: number, interval: number, delay = 0): GroupDef => ({ type: 'harpy', count, interval, delay });
const troll: GroupDef = { type: 'troll', count: 1, interval: 0, delay: 0 };
const king: GroupDef = { type: 'grumblemaw', count: 1, interval: 0, delay: 0 };
const wave = (...groups: GroupDef[]): WaveDef => ({ groups });

const plans: Record<number, Plan> = {
  1: {
    road: [[0, 320], [304, 320], [304, 144], [624, 144], [624, 304], [960, 304]],
    stars: [3], fork: 2, speed: 75, bells: [5, 5],
    posts: [['cannon', 368, 240], ['musketeer', 720, 240]],
    waves: [wave(collectors(5, 0.4)), wave(collectors(7, 0.35))],
  },
  2: {
    road: [[0, 112], [224, 112], [224, 320], [544, 320], [544, 160], [960, 160]],
    stars: [3], fork: 2, speed: 75, bells: [7, 8],
    posts: [['musketeer', 464, 240], ['musketeer', 656, 240]],
    waves: [wave(hounds(4, 0.5)), wave(collectors(1, 0))],
  },
  3: {
    road: [[0, 160], [240, 160], [240, 336], [464, 336], [464, 128], [720, 128], [720, 304], [960, 304]],
    stars: [5, 3], fork: 2, speed: 45, bells: [7, 14, 8],
    posts: [['cannon', 336, 240], ['musketeer', 816, 240]], special: ['barricade', 240, 256],
    waves: [
      wave(hounds(10, 0.4), reds(2, 0.5)),
      wave(hounds(10, 0.4), reds(4, 0.5, 13)),
      wave(hounds(22, 0.25), reds(3, 0.5)),
    ],
  },
  4: {
    road: [[0, 336], [240, 336], [240, 128], [448, 128], [448, 304], [672, 304], [672, 112], [960, 112]],
    stars: [5, 3], fork: 2, speed: 60, bells: [6, 8, 6],
    posts: [['cannon', 336, 208], ['musketeer', 752, 208]], special: ['guards', 240, 192],
    waves: [wave(reds(4, 0.6)), wave(hounds(12, 0.35)), wave(reds(4, 0.5), hounds(20, 0.25, 2))],
  },
  5: {
    road: [[0, 96], [288, 96], [288, 368], [496, 368], [496, 240], [688, 240], [688, 96], [960, 96]],
    stars: [5, 3], fork: 2, speed: 72, bells: [5, 7, 6],
    posts: [['longbow', 400, 240], ['longbow', 784, 176]],
    waves: [wave(harpies(4, 0.9)), wave(harpies(5, 0.35), hounds(2, 0.4, 6)), wave(harpies(3, 0.8), hounds(5, 0.5))],
  },
  6: {
    road: [[0, 304], [192, 304], [192, 112], [432, 112], [432, 368], [704, 368], [704, 208], [960, 208]],
    stars: [5, 3], fork: 2, speed: 60, bells: [6, 8, 6],
    posts: [['cannon', 272, 176], ['musketeer', 784, 304]], special: ['tarBarrel', 192, 192],
    waves: [wave(hounds(9, 0.4)), wave(reds(4, 0.5), hounds(11, 0.4)), wave(hounds(22, 0.25))],
  },
  7: {
    road: [[0, 240], [208, 240], [208, 112], [384, 112], [384, 368], [560, 368], [560, 144], [736, 144], [736, 304], [960, 304]],
    stars: [7, 5], fork: 2, speed: 75, bells: [7, 8, 8],
    posts: [['cannon', 272, 176], ['cannon', 464, 272], ['musketeer', 816, 240]], special: ['barricade', 208, 160],
    alternate: { fork: 4, posts: [['cannon', 464, 272], ['musketeer', 816, 240]], special: ['barricade', 384, 288] },
    waves: [wave(collectors(5, 0.4)), wave(hounds(12, 0.4)), wave(hounds(24, 0.25))],
  },
  8: {
    road: [[0, 128], [256, 128], [256, 304], [528, 304], [528, 112], [752, 112], [752, 352], [960, 352]],
    stars: [5, 3], fork: 2, speed: 45, bells: [5, 7, 8],
    posts: [['cannon', 336, 208], ['musketeer', 656, 208]], special: ['barricade', 256, 240],
    waves: [wave(hounds(12, 0.3), reds(2, 0.5)), wave(hounds(10, 0.4)), wave(troll, hounds(6, 0.3))],
  },
  9: {
    road: [[0, 240], [192, 240], [192, 368], [400, 368], [400, 112], [608, 112], [608, 336], [752, 336], [752, 176], [960, 176]],
    stars: [7, 5], fork: 4, speed: 75, bells: [6, 9, 8],
    posts: [['cannon', 496, 176], ['musketeer', 816, 272]], special: ['barricade', 400, 192],
    alternate: { fork: 2, posts: [['cannon', 272, 304], ['cannon', 496, 176], ['musketeer', 816, 272]], special: ['barricade', 192, 320] },
    waves: [wave(hounds(15, 0.25)), wave(reds(4, 0.5), hounds(12, 0.3)), wave(hounds(27, 0.25))],
  },
  10: {
    road: [[0, 96], [320, 96], [320, 336], [544, 336], [544, 176], [736, 176], [736, 336], [960, 336]],
    stars: [5, 3], fork: 2, speed: 60, bells: [7, 10, 12],
    posts: [['cannon', 400, 176], ['musketeer', 816, 240]], special: ['barricade', 320, 256],
    waves: [wave(hounds(10, 0.4)), wave(hounds(12, 0.3)), wave(king, reds(3, 0.5), hounds(18, 0.25, 8))],
  },
};

export const BARRICADE_TICKS = secondsToTicks(4);
const durations = { barricade: BARRICADE_TICKS, guards: GUARD_LIFETIME_TICKS, tarBarrel: secondsToTicks(2) };

function makeBoard(id: number, plan: Plan, route: Village, other?: Village) {
  const path = plan.road.map(([x, y]) => ({ x, y }));
  const buildSites = route.posts.map(([, x, y]) => ({ col: x / CELL - 0.5, row: y / CELL - 0.5 }));
  const map: MapDef = { id: id === 3 ? 'refund' : 'refund' + id, width: MAP_WIDTH, height: MAP_HEIGHT, path, buildSites };
  const spurAt = (i: number) => [path[i], { x: 64, y: path[i].y }];
  const spur = spurAt(route.fork);
  const town = { x: 864, y: path[path.length - 1].y };
  const stops = [town, ...plan.stars.map(i => path[i]), spur[1]];
  // Trace each leg back through every road corner between successive stops.
  const legs: Point[][] = [];
  let from = path.length - 1;
  for (const to of [...plan.stars, route.fork]) {
    legs.push([stops[legs.length], ...path.slice(to, from).reverse()]);
    from = to;
  }
  legs[legs.length - 1].push(spur[1]);
  const tracks = legs.map(path => ({ ...map, path }));
  const special = route.special?.[0] ?? null;
  const specialPoint = route.special ? { x: route.special[1], y: route.special[2] } : null;
  const specialTicks = special ? durations[special] : 0;
  return {
    map, legs, tracks, stops, spur, otherSpur: other && spurAt(other.fork),
    legLengths: tracks.map(pathLength), bellTicks: plan.bells.map(secondsToTicks), cartSpeed: plan.speed,
    departureDistances: legs.map(([start]) => projectOntoTrail(map, start).distance),
    forkDistance: projectOntoTrail(map, spur[0]).distance,
    towerTypes: route.posts.map(([type]) => type), waves: plan.waves, sacks: id === 9 ? 1 : 3,
    special, specialPoint, specialTicks,
  };
}

export type RefundBoard = ReturnType<typeof makeBoard>;

export function refundBoard(id: number, choice?: RefundChoice): RefundBoard {
  const plan = plans[id];
  if (!plan) throw new RangeError('Unknown refund route');
  return choice === 'lower' && plan.alternate
    ? makeBoard(id, plan, plan.alternate, plan) : makeBoard(id, plan, plan, plan.alternate);
}
