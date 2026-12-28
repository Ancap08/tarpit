import type { Point } from '../../sim/types';
import type { Feature } from './landmarks';

type LanternString = readonly [Point, Point];
export interface Tent extends Point {
  scale: number;
  stripe: string;
}

export interface District {
  ground: readonly [string, string, string, string];
  flecks: readonly [string, string, string];
  honey: readonly [string, string, string, string];
  cloth: readonly [string, string, string];
  features: readonly Feature[];
  tentSites: readonly Point[];
  strings: readonly LanternString[];
  fires: readonly (Point & { scale: number })[];
  edgeCanal?: boolean;
}

function positions(...pairs: [number, number][]): Point[] {
  return pairs.map(([x, y]) => ({ x, y }));
}

const districts: Readonly<Partial<Record<number, District>>> = {
  1: {
    ground: ['#3f4558', '#30394c', '#283348', '#242c42'],
    flecks: ['#5c575d86', '#181f3498', '#64758172'],
    honey: ['#d2a276', '#e8bf83', '#d6ac78', '#cda580'],
    cloth: ['#9a5b67', '#ab6553', '#657984'],
    features: [{ kind: 'paper', x: 138, y: 197, scale: 1.18, radius: 47, trim: '#a45465' }],
    tentSites: positions([58, 112], [141, 80], [153, 267], [300, 76], [588, 76], [675, 386], [876, 67]),
    strings: [[{ x: 43, y: 65 }, { x: 208, y: 65 }]],
    fires: [{ x: 115, y: 206, scale: 0.9 }, { x: 647, y: 285, scale: 0.65 }],
  },
  2: {
    ground: ['#343e60', '#2a3655', '#252d4a', '#182640'],
    flecks: ['#5a6d9680', '#162443a0', '#8596b26c'],
    honey: ['#ceb18a', '#e3c293', '#d1b389', '#c1a883'],
    cloth: ['#5e6d9c', '#8c6398', '#4e7e87'],
    features: [
      { kind: 'bell', x: 216, y: 185, scale: 1.02, radius: 44, trim: '#6f5a8c' },
      { kind: 'bell', x: 721, y: 248, scale: 1.04, radius: 45, trim: '#4f698e' },
    ],
    tentSites: positions([63, 136], [131, 70], [165, 391], [432, 69], [543, 358], [701, 402], [897, 62]),
    strings: [[{ x: 38, y: 68 }, { x: 200, y: 47 }], [{ x: 714, y: 392 }, { x: 937, y: 392 }]],
    fires: [{ x: 115, y: 232, scale: 0.68 }, { x: 570, y: 374, scale: 0.75 }],
    edgeCanal: true,
  },
  4: {
    ground: ['#4b374b', '#382c49', '#2d253f', '#282841'],
    flecks: ['#83546e7b', '#231a378e', '#69536d7b'],
    honey: ['#dba47a', '#efc092', '#d2a578', '#c39577'],
    cloth: ['#a24a6c', '#9170a5', '#a46d60'],
    features: [
      { kind: 'torch', x: 140, y: 207, scale: 1.08, radius: 46, trim: '#b95075' },
      { kind: 'torch', x: 699, y: 263, scale: 1.08, radius: 46, trim: '#b95075' },
    ],
    tentSites: positions([72, 143], [144, 81], [148, 421], [315, 405], [523, 80], [624, 408], [904, 65]),
    strings: [[{ x: 38, y: 66 }, { x: 194, y: 52 }], [{ x: 681, y: 390 }, { x: 925, y: 397 }]],
    fires: [{ x: 122, y: 261, scale: 0.83 }, { x: 729, y: 350, scale: 0.68 }],
  },
  5: {
    ground: ['#31474f', '#2c4753', '#293b52', '#252e49'],
    flecks: ['#4d778682', '#18263b9f', '#7b8d9d69'],
    honey: ['#d2b08a', '#e3c08a', '#d3ab79', '#c99073'],
    cloth: ['#72769b', '#54828a', '#98666d'],
    features: [
      { kind: 'mooring', x: 463, y: 323, scale: 1.03, radius: 24, trim: '#c67d64' },
      { kind: 'mooring', x: 561, y: 384, scale: 0.95, radius: 23, trim: '#b3886c' },
    ],
    tentSites: positions([66, 115], [150, 68], [172, 255], [332, 423], [665, 85], [689, 372], [884, 68]),
    strings: [[{ x: 41, y: 48 }, { x: 223, y: 52 }], [{ x: 654, y: 402 }, { x: 915, y: 414 }]],
    fires: [{ x: 111, y: 217, scale: 0.73 }, { x: 738, y: 275, scale: 0.65 }],
  },
  6: {
    ground: ['#3d395c', '#352d4c', '#252b48', '#29233d'],
    flecks: ['#614f8c8c', '#1e213882', '#776a9a81'],
    honey: ['#d2a67c', '#e2b689', '#cfa777', '#c9967d'],
    cloth: ['#955b9f', '#657ca8', '#a36685'],
    features: [{ kind: 'ballroom', x: 405, y: 366, scale: 1.12, radius: 72, trim: '#9166a6' }],
    tentSites: positions([64, 144], [154, 95], [170, 405], [361, 70], [611, 63], [710, 424], [897, 68]),
    strings: [[{ x: 56, y: 65 }, { x: 213, y: 44 }], [{ x: 431, y: 443 }, { x: 674, y: 435 }]],
    fires: [{ x: 109, y: 265, scale: 0.61 }, { x: 725, y: 315, scale: 0.68 }],
  },
  7: {
    ground: ['#2f414e', '#304052', '#283847', '#262b44'],
    flecks: ['#755f8c7b', '#182638a5', '#567c8282'],
    honey: ['#d4ab81', '#e3c393', '#d1ae8d', '#bba17f'],
    cloth: ['#a279ae', '#697bad', '#5a8b8d'],
    features: [{ kind: 'feathers', x: 658, y: 254, scale: 1.18, radius: 48, trim: '#8b6fa0' }],
    tentSites: positions([68, 129], [142, 81], [158, 253], [347, 410], [528, 398], [768, 402], [894, 59]),
    strings: [[{ x: 40, y: 62 }, { x: 212, y: 48 }], [{ x: 698, y: 403 }, { x: 934, y: 393 }]],
    fires: [{ x: 113, y: 207, scale: 0.73 }, { x: 740, y: 268, scale: 0.75 }],
  },
  8: {
    ground: ['#3b3c54', '#293a52', '#392c45', '#252942'],
    flecks: ['#65569182', '#1c20409a', '#777ca181'],
    honey: ['#d1a776', '#e7bf8a', '#d5ac83', '#ca9a76'],
    cloth: ['#a66d64', '#638e9b', '#87699d'],
    features: [
      { kind: 'stand', x: 413, y: 184, scale: 0.9, radius: 51, trim: '#637f9f' },
      { kind: 'stand', x: 445, y: 296, scale: 0.88, radius: 50, trim: '#a15f6e' },
    ],
    tentSites: positions([67, 83], [138, 415], [143, 137], [577, 59], [621, 411], [895, 57], [753, 379]),
    strings: [[{ x: 39, y: 47 }, { x: 193, y: 55 }], [{ x: 675, y: 414 }, { x: 937, y: 417 }]],
    fires: [{ x: 103, y: 291, scale: 0.78 }, { x: 716, y: 261, scale: 0.75 }],
  },
  9: {
    ground: ['#45434e', '#39334d', '#302d48', '#242c46'],
    flecks: ['#8c686d79', '#211d3592', '#72798e78'],
    honey: ['#d9ab82', '#ebc18e', '#daa980', '#c99179'],
    cloth: ['#916b9a', '#aa676f', '#69788e'],
    features: [
      { kind: 'workshop', x: 461, y: 236, scale: 1.13, radius: 48, trim: '#94678a' },
      { kind: 'torch', x: 731, y: 406, scale: 0.9, radius: 36, trim: '#a86373' },
    ],
    tentSites: positions([77, 64], [151, 208], [95, 411], [325, 427], [403, 71], [587, 406], [881, 69]),
    strings: [[{ x: 24, y: 49 }, { x: 176, y: 49 }], [{ x: 717, y: 391 }, { x: 926, y: 396 }]],
    fires: [{ x: 109, y: 224, scale: 0.69 }, { x: 761, y: 279, scale: 0.71 }],
  },
  10: {
    ground: ['#3a3956', '#34334d', '#272c45', '#22263d'],
    flecks: ['#65578e8a', '#171b3599', '#7e719178'],
    honey: ['#d8ae82', '#ecc193', '#d6ac7f', '#c79979'],
    cloth: ['#a94865', '#5e70a2', '#b57257'],
    features: [
      { kind: 'royal', x: 137, y: 203, scale: 1.32, radius: 58, trim: '#a14567' },
      { kind: 'royal', x: 530, y: 287, scale: 1.17, radius: 53, trim: '#566e9b' },
      { kind: 'torch', x: 789, y: 59, scale: 0.91, radius: 39, trim: '#a65372' },
    ],
    tentSites: positions([67, 105], [154, 83], [189, 283], [357, 71], [582, 69], [574, 412], [910, 65]),
    strings: [[{ x: 38, y: 48 }, { x: 210, y: 55 }], [{ x: 340, y: 55 }, { x: 591, y: 59 }],
      [{ x: 758, y: 218 }, { x: 938, y: 216 }]],
    fires: [{ x: 85, y: 281, scale: 0.89 }, { x: 605, y: 385, scale: 0.73 }],
  },
};

export function fairDistrict(id: number): District | undefined {
  return districts[id];
}
