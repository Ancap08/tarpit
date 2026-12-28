import type { Point } from '../../sim/types';
import { grain, line, oval, polygon, TAU, wash, type Brush } from '../market/paint';
import { drawMintLandmark, type Landmark } from './mintLandmarks';

export interface MintGeometry {
  spurs: readonly (readonly Point[])[];
  shelters?: readonly Point[];
  towers?: readonly Point[];
  special?: Point;
  approaches?: readonly (readonly Point[])[];
  activeSpur?: 0 | 1;
}

export interface DistrictGear extends Point {
  radius: number;
  teeth: number;
  spokes: number;
  speed: number;
}

const W = 960;
const H = 480;

interface District {
  base: readonly [string, string, string];
  light: readonly [string, string];
  edge: readonly [string, string];
  road: readonly [string, string, string];
  trim: string;
  tile: readonly [number, number];
  style: 'garden' | 'copper' | 'fort' | 'vault' | 'market' | 'riverside' | 'post' | 'deep' | 'square';
  features: readonly Landmark[];
  gears: readonly DistrictGear[];
}

const districts: Readonly<Partial<Record<number, District>>> = {
  1: {
    base: ['#897c58', '#717858', '#576e53'], light: ['#d9b57576', '#364e5074'], edge: ['#6b7254', '#b0a376'],
    road: ['#e2bc87', '#f4d499', '#dcbd91'], trim: '#98765c', tile: [88, 61], style: 'garden',
    features: [
      { kind: 'shelter', x: 505, y: 229, radius: 49, scale: 1.16, trim: '#b47155' },
      { kind: 'arcade', x: 810, y: 85, radius: 40, scale: 0.91, trim: '#b27663' },
    ],
    gears: [{ x: 182, y: 252, radius: 46, teeth: 14, spokes: 5, speed: 0.16 }],
  },
  2: {
    base: ['#905958', '#754757', '#573a50'], light: ['#d98f6987', '#39243f90'], edge: ['#714552', '#bc7c64'],
    road: ['#e7bf8b', '#ebc898', '#d5ab84'], trim: '#b67268', tile: [63, 38], style: 'copper',
    features: [
      { kind: 'scale', x: 389, y: 181, radius: 54, scale: 1.18, trim: '#a15664' },
      { kind: 'shelter', x: 790, y: 334, radius: 43, scale: 0.94, trim: '#98616b' },
    ],
    gears: [{ x: 108, y: 230, radius: 62, teeth: 16, spokes: 6, speed: -0.17 },
      { x: 706, y: 64, radius: 38, teeth: 12, spokes: 5, speed: 0.23 }],
  },
  4: {
    base: ['#586779', '#4e5e6f', '#3c4e61'], light: ['#9fa5af76', '#23334788'], edge: ['#536077', '#9a9f9f'],
    road: ['#ceb38f', '#dfc6a4', '#c8af9a'], trim: '#6a7c93', tile: [74, 47], style: 'fort',
    features: [
      { kind: 'guard', x: 544, y: 167, radius: 57, scale: 1.22, trim: '#856474' },
      { kind: 'arcade', x: 339, y: 396, radius: 41, scale: 0.89, trim: '#8398a4' },
    ],
    gears: [{ x: 822, y: 393, radius: 57, teeth: 16, spokes: 5, speed: 0.16 }],
  },
  5: {
    base: ['#507888', '#416777', '#2e4c62'], light: ['#97bfba77', '#263c578c'], edge: ['#527783', '#9cc1b9'],
    road: ['#cbbfa0', '#dfcfab', '#bac0aa'], trim: '#668c96', tile: [48, 38], style: 'vault',
    features: [
      { kind: 'rookery', x: 565, y: 136, radius: 54, scale: 1.19, trim: '#6c8da6' },
      { kind: 'rookery', x: 827, y: 337, radius: 43, scale: 0.91, trim: '#869cb0' },
    ],
    gears: [{ x: 171, y: 221, radius: 66, teeth: 17, spokes: 7, speed: 0.19 },
      { x: 616, y: 375, radius: 41, teeth: 14, spokes: 5, speed: -0.22 }],
  },
  6: {
    base: ['#765268', '#62415d', '#47415e'], light: ['#bf78927c', '#35214186'], edge: ['#704561', '#b88c89'],
    road: ['#e1b896', '#edcb9a', '#d9ad91'], trim: '#9d7492', tile: [61, 39], style: 'market',
    features: [
      { kind: 'feathers', x: 317, y: 282, radius: 57, scale: 1.21, trim: '#9d638e' },
      { kind: 'arcade', x: 565, y: 167, radius: 47, scale: 1.04, trim: '#896588' },
    ],
    gears: [{ x: 566, y: 275, radius: 56, teeth: 16, spokes: 5, speed: 0.17 }],
  },
  7: {
    base: ['#6a7a74', '#546b6a', '#405d61'], light: ['#a1a8847c', '#263d4b87'], edge: ['#647a69', '#b4b28b'],
    road: ['#d2b58e', '#e4c79d', '#cfb595'], trim: '#7c8a83', tile: [83, 52], style: 'riverside',
    features: [
      { kind: 'arcade', x: 472, y: 88, radius: 43, scale: 1.07, trim: '#68887d' },
      { kind: 'shelter', x: 648, y: 276, radius: 45, scale: 0.92, trim: '#aa7767' },
    ],
    gears: [{ x: 830, y: 77, radius: 46, teeth: 14, spokes: 6, speed: 0.19 }],
  },
  8: {
    base: ['#59506a', '#4c435d', '#3c3954'], light: ['#9986a875', '#241e3a8b'], edge: ['#635269', '#ab867c'],
    road: ['#cdaa83', '#e0bd93', '#c9a38c'], trim: '#8d7d9d', tile: [50, 41], style: 'post',
    features: [
      { kind: 'bell', x: 660, y: 310, radius: 54, scale: 1.28, trim: '#925e75' },
      { kind: 'shelter', x: 416, y: 159, radius: 42, scale: 0.91, trim: '#88758b' },
    ],
    gears: [{ x: 153, y: 222, radius: 52, teeth: 14, spokes: 5, speed: -0.14 },
      { x: 880, y: 72, radius: 40, teeth: 12, spokes: 6, speed: 0.18 }],
  },
  9: {
    base: ['#574757', '#483d53', '#373849'], light: ['#94606c68', '#221d378e'], edge: ['#5d4a5a', '#a77d6a'],
    road: ['#c4a384', '#dec098', '#c8a48f'], trim: '#785b79', tile: [51, 42], style: 'deep',
    features: [
      { kind: 'penny', x: 299, y: 192, radius: 55, scale: 1.17, trim: '#83595d' },
      { kind: 'arcade', x: 675, y: 235, radius: 42, scale: 0.9, trim: '#7f6477' },
    ],
    gears: [{ x: 840, y: 406, radius: 54, teeth: 16, spokes: 6, speed: -0.15 }],
  },
  10: {
    base: ['#637d80', '#566b74', '#4f556a'], light: ['#d7b59a81', '#2c3e568a'], edge: ['#74818a', '#cabea4'],
    road: ['#deb891', '#f2d4a5', '#d7b699'], trim: '#6e98a0', tile: [72, 52], style: 'square',
    features: [
      { kind: 'exchange', x: 462, y: 254, radius: 59, scale: 1.03, trim: '#638793' },
      { kind: 'arcade', x: 876, y: 115, radius: 49, scale: 1.1, trim: '#b58f79' },
    ],
    gears: [{ x: 636, y: 266, radius: 58, teeth: 16, spokes: 6, speed: 0.16 },
      { x: 869, y: 411, radius: 42, teeth: 14, spokes: 5, speed: -0.20 }],
  },
};

export function mintDistrict(id: number): District | undefined {
  return districts[id];
}

function rect(ctx: Brush, x: number, y: number, w: number, h: number, pigment: string | CanvasGradient): void {
  ctx.fillStyle = pigment;
  ctx.fillRect(x, y, w, h);
}

function gradient(ctx: Brush, x1: number, y1: number, x2: number, y2: number, colors: readonly string[]): CanvasGradient {
  const paint = ctx.createLinearGradient(x1, y1, x2, y2);
  for (const [index, color] of colors.entries()) paint.addColorStop(index / (colors.length - 1), color);
  return paint;
}

function distance(p: Point, path: readonly Point[]): number {
  let best = Infinity;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy));
  }
  return best;
}

function border(ctx: Brush, district: District): void {
  for (const y of [6, H - 6]) {
    if (district.style === 'riverside') {
      const depth = y === 6 ? 0 : H - 27;
      rect(ctx, 0, depth, W, 27, gradient(ctx, 0, depth, 0, depth + 27, ['#263d56', '#39767a', '#6a9686']));
      for (let i = 0; i < 91; i++) {
        const x = grain(i + y, 550) * W;
        const py = depth + 1 + grain(i + y, 551) * 24;
        oval(ctx, x, py, 1.4 + grain(i, 552) * 8.3, 0.52, '#b5d0ae6c');
      }
      rect(ctx, 0, y === 6 ? 27 : H - 29, W, 2.8, district.edge[1]);
      continue;
    }
    const width = district.style === 'fort' ? 26 : district.style === 'square' ? 19 : 9.5;
    rect(ctx, 0, y - width * 0.54, W, width + 3, '#382f42b8');
    rect(ctx, 0, y - width / 2, W, width, district.edge[0]);
    rect(ctx, 0, y - width * 0.35, W, 2.45, district.edge[1]);
    for (let x = 16; x < W; x += district.style === 'fort' ? 32 : 54) {
      const depth = district.style === 'fort' ? (y === 6 ? 12 : H - 19) : y + 1.8;
      rect(ctx, x - 2.4, depth - 3.3, 8.2, 7, district.edge[0]);
      rect(ctx, x - 1.9, depth - 3.2, 1.6, 6.1, district.edge[1]);
      oval(ctx, x + 3.7, depth, 1.1, 1.15, district.edge[1]);
    }
  }
}

function plaza(ctx: Brush): void {
  ctx.save();
  ctx.translate(138, 215);
  const rings = [
    [122, 60, '#605b70'], [120, 58, '#cab39a'], [116, 54, '#746f7f'], [113, 51, '#c8b3a4'], [107, 46, '#aa958d'],
  ] as const;
  for (const [x, y, color] of rings) {
    polygon(ctx, [{ x: -x + 14, y: -y }, { x: x - 14, y: -y }, { x, y: -y + 12 }, { x, y: y - 12 },
      { x: x - 14, y }, { x: -x + 14, y }, { x: -x, y: y - 12 }, { x: -x, y: -y + 12 }], color);
  }
  for (let x = -101; x <= 101; x += 11.2) {
    for (const side of [-1, 1]) {
      line(ctx, [{ x, y: side * 58 }, { x: x + 0.9, y: side * 48 }], 0.75, '#7d64708f');
    }
  }
  for (let i = 0; i < 175; i++) {
    const x = (grain(i, 554) - 0.5) * 191;
    const y = (grain(i, 555) - 0.5) * 87;
    oval(ctx, x, y, 1.1, 0.65,
      i % 3 ? '#d8b9a28f' : '#7e617671');
  }
  polygon(ctx, [{ x: 0, y: -38 }, { x: 74, y: 0 }, { x: 0, y: 38 }, { x: -74, y: 0 }], '#c5ab9390');
  polygon(ctx, [{ x: 0, y: -28 }, { x: 48, y: 0 }, { x: 0, y: 28 }, { x: -48, y: 0 }], '#b08f8582');
  line(ctx, [{ x: 0, y: -37 }, { x: 73, y: 0 }, { x: 0, y: 37 }, { x: -73, y: 0 }, { x: 0, y: -37 }],
    0.8, '#ecd0a58a');
  ctx.restore();
}

export function districtGround(ctx: Brush, district: District): void {
  const { base, light, tile, style } = district;
  rect(ctx, 0, 0, W, H, gradient(ctx, 12, 10, W - 25, H, base));
  for (let i = 0; i < 94; i++) {
    wash(ctx, grain(i, 560) * W, grain(i, 561) * H, 23 + grain(i, 562) * 78, 18 + grain(i, 563) * 57,
      light[i % 4 ? 0 : 1]);
  }
  const [tw, th] = tile;
  for (let row = 0; row < Math.ceil(H / th) + 1; row++) {
    for (let col = -1; col < Math.ceil(W / tw) + 1; col++) {
      const i = col + row * 24;
      const x = col * tw + row % 2 * tw * 0.5;
      const y = row * th - 4;
      if (style === 'garden' && grain(i, 564) < 0.63) continue;
      polygon(ctx, [{ x: x + 1, y: y + 1 }, { x: x + tw - 1, y: y + 0.8 }, { x: x + tw - 1.4, y: y + th - 1.3 },
        { x: x + 2, y: y + th - 1.6 }], grain(i, 565) < 0.3 ? '#261f3b2d' : '#c9998d20');
      line(ctx, [{ x: x + 2, y: y + th - 1.3 }, { x: x + 1, y: y + 1 }, { x: x + tw - 2, y: y + 0.8 }],
        style === 'deep' ? 1.2 : 0.78, '#e6c6a453');
      line(ctx, [{ x: x + 1.7, y: y + th - 1.2 }, { x: x + tw - 1.4, y: y + th - 1.3 }, { x: x + tw - 1, y: y + 0.9 }],
        0.75, '#382c476c');
      if (style === 'vault' && i % 4 === 0) {
        rect(ctx, x + 7, y + 7, tw - 14, 1.1, '#9ab9ac80');
        rect(ctx, x + 7, y + th - 7, tw - 14, 1.1, '#9ab9ac80');
      }
    }
  }
  for (let i = 0; i < 3170; i++) {
    const x = grain(i, 568) * W;
    const y = grain(i, 569) * H;
    const scale = 0.4 + grain(i, 570) * 1.85;
    oval(ctx, x, y, scale, scale * 0.55, i % 3 ? '#e6b6944b' : '#312d4792', grain(i, 571) * Math.PI);
    if (style === 'garden' && i % 13 === 0) {
      line(ctx, [{ x: x - 2, y: y - 2.5 }, { x, y }, { x: x + 1.2, y: y - 3.5 }], 0.82, '#475f4e9b');
    }
  }
  border(ctx, district);
  if (style === 'square') plaza(ctx);
}

function sideRoad(ctx: Brush, path: readonly Point[], active: boolean): void {
  const ink = active ? ['#51364e', '#8e644e', '#cc934f', '#e9b65e', '#f1c779']
    : ['#443b4e', '#715e66', '#90786b', '#af9883', '#b5a08d'];
  line(ctx, path.map(p => ({ x: p.x + 1.4, y: p.y + 3.7 })), 38, '#231d323c');
  for (const [i, width] of [35, 32.4, 28.6, 25.9, 19.2].entries()) {
    line(ctx, path, width, ink[i]);
  }
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const dx = (b.x - a.x) / len;
    const dy = (b.y - a.y) / len;
    for (let d = 6; d < len; d += 7) {
      const x = a.x + dx * d;
      const y = a.y + dy * d;
      oval(ctx, x - dy * 8.3, y + dx * 8.3, 1.3, 0.65, active ? '#fff0b085' : '#d0c0a48a');
      oval(ctx, x + dy * 8.3, y - dx * 8.3, 1.3, 0.65, active ? '#93634d74' : '#8672708a');
    }
  }
}

export function districtRoutes(ctx: Brush, district: District, path: readonly Point[], geometry: MintGeometry): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [index, spur] of geometry.spurs.entries()) sideRoad(ctx, spur, index === (geometry.activeSpur ?? 0));
  const roads = [path, ...(geometry.approaches ?? [])];
  const light = gradient(ctx, 32, 416, W - 61, 59, district.road);
  for (const pass of [
    { x: 1.7, y: 4.8, width: 60, color: '#261f36a9' }, { x: 0, y: 0, width: 54.5, color: '#755663' },
    { x: 0, y: 0, width: 49.5, color: '#a6816c' }, { x: 0, y: 0, width: 45, color: '#bf9b7f' },
    { x: -0.9, y: -1.3, width: 39, color: light },
  ]) {
    ctx.beginPath();
    for (const road of roads) {
      ctx.moveTo(road[0].x + pass.x, road[0].y + pass.y);
      for (const p of road.slice(1)) ctx.lineTo(p.x + pass.x, p.y + pass.y);
    }
    ctx.lineWidth = pass.width;
    ctx.strokeStyle = pass.color;
    ctx.stroke();
  }
  const protectedPoints = [...(geometry.shelters ?? []), ...geometry.spurs.map(spur => spur[0])];
  if (geometry.special) protectedPoints.push(geometry.special);
  for (const road of roads) {
    for (let i = 1; i < road.length; i++) {
      const a = road[i - 1];
      const b = road[i];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const dx = (b.x - a.x) / len;
      const dy = (b.y - a.y) / len;
      for (let d = 26; d < len - 24; d += 15.5) {
        for (const side of [-1, 1]) {
          oval(ctx, a.x + d * dx + side * dy * 20, a.y + d * dy - side * dx * 20,
            1.65, 0.65, '#95715c9a', Math.atan2(dy, dx));
        }
      }
      for (let d = 64; d < len - 42; d += 85) {
        const p = { x: a.x + d * dx, y: a.y + d * dy };
        if (protectedPoints.some(q => Math.hypot(q.x - p.x, q.y - p.y) < 42)) continue;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.atan2(dy, dx));
        line(ctx, [{ x: -2.6, y: -5.6 }, { x: 2.6, y: 0 }, { x: -2.6, y: 5.7 }], 4.6, '#fbe6b197');
        line(ctx, [{ x: -3.1, y: -6 }, { x: 2, y: -0.4 }, { x: -3, y: 5 }], 2.7, '#7a5a57c7');
        ctx.restore();
      }
    }
  }
  for (let i = 0; i < 3800; i++) {
    const p = { x: grain(i, 570) * W, y: grain(i, 571) * H };
    const size = 0.5 + grain(i, 572) * 2.2;
    if (roads.every(road => distance(p, road) > 20.2 - size)) continue;
    oval(ctx, p.x, p.y, size, 0.55 + grain(i, 573) * 0.85, i % 3 ? '#91695556' : '#fff1c29f',
      grain(i, 574) * Math.PI);
  }
  ctx.restore();
}

function lamp(ctx: Brush, p: Point, portrait: boolean): void {
  ctx.save();
  ctx.translate(p.x, p.y);
  if (portrait) ctx.rotate(Math.PI / 2);
  wash(ctx, 2.9, -7, 17, 18, '#f6b27783');
  oval(ctx, 0.2, 7.6, 4.2, 2.55, '#43364c95');
  line(ctx, [{ x: 0, y: 8 }, { x: 0, y: -13.5 }, { x: 5.6, y: -13.5 }], 2.5, '#8b695f');
  line(ctx, [{ x: -0.65, y: 8 }, { x: -0.65, y: -13.5 }, { x: 5.6, y: -13.5 }], 0.8, '#dfaa7a');
  oval(ctx, 5, -8, 4.7, 5.1, '#9d745f');
  oval(ctx, 5, -8.3, 3.4, 4.15, '#f6cb8a');
  oval(ctx, 4.75, -9.4, 1.7, 2.7, '#fff0bc');
  ctx.restore();
}

function insidePlaza(p: Point, radius: number): boolean {
  return p.x < 260 + radius && p.x > 16 - radius && p.y < 275 + radius && p.y > 155 - radius;
}

export interface DistrictLayout {
  features: Landmark[];
  gears: DistrictGear[];
  lamps: Point[];
}

const layouts = new WeakMap<MintGeometry, DistrictLayout>();

export function districtLayout(id: number, district: District, path: readonly Point[], geometry: MintGeometry): DistrictLayout {
  const cached = layouts.get(geometry);
  if (cached) return cached;
  const routes = [path, ...geometry.spurs, ...(geometry.approaches ?? [])];
  const obstacles = [...(geometry.shelters ?? []), ...(geometry.towers ?? [])];
  if (geometry.special) obstacles.push(geometry.special);
  const features: Landmark[] = [];
  const gears: DistrictGear[] = [];
  const lamps: Point[] = [];
  const spare = (p: Point, radius: number) =>
    routes.every(route => distance(p, route) > radius + 20) &&
    obstacles.every(q => Math.hypot(q.x - p.x, q.y - p.y) > radius + 31) &&
    (id !== 10 || !insidePlaza(p, radius));
  const notCrowded = (p: Point, radius: number) =>
    features.every(q => Math.hypot(q.x - p.x, q.y - p.y) > q.radius + radius) &&
    gears.every(q => Math.hypot(q.x - p.x, q.y - p.y) > q.radius + radius + 4);
  function position<T extends Point>(item: T, radius: number, move: number): T | undefined {
    if (spare(item, radius) && notCrowded(item, radius)) return item;
    for (let d = 16; d < move + 1; d += 16) {
      for (let k = 0; k < 12; k++) {
        const t = k * TAU / 12;
        const p = { ...item, x: item.x + Math.cos(t) * d, y: item.y + Math.sin(t) * d };
        if (p.x >= radius && p.x <= W - radius && p.y >= radius && p.y <= H - radius &&
            spare(p, radius) && notCrowded(p, radius)) return p;
      }
    }
    return undefined;
  }
  for (const feature of district.features) {
    const spot = position(feature, feature.radius, 96);
    if (spot) features.push(spot);
  }
  for (const gear of district.gears) {
    const spot = position(gear, gear.radius + 4, 80);
    if (spot) gears.push(spot);
  }
  for (let i = 0; i < 32; i++) {
    const p = { x: grain(i + id * 12, 592) * 896 + 32, y: grain(i + id * 12, 593) * 414 + 33 };
    if (spare(p, 10) && notCrowded(p, 12) && lamps.every(q => Math.hypot(q.x - p.x, q.y - p.y) > 50)) lamps.push(p);
  }
  const result = { features, gears, lamps };
  layouts.set(geometry, result);
  return result;
}

export function drawDistrictFurniture(ctx: Brush, plan: DistrictLayout, portrait: boolean): void {
  for (const feature of plan.features) drawMintLandmark(ctx, feature, portrait);
  for (const p of plan.lamps) lamp(ctx, p, portrait);
}

export function drawDistrictGlints(ctx: Brush, plan: DistrictLayout, time: number): void {
  for (const [i, p] of plan.lamps.entries()) {
    const phase = 0.5 + 0.5 * Math.sin(time * (1.12 + grain(i, 596)) + i * 2.6);
    const x = p.x + Math.cos(time * 0.54 + i * 2) * 9;
    const y = p.y + Math.sin(time * 0.95 + i) * 5.5;
    oval(ctx, x, y, 1.4 + phase, 1.25 + phase * 0.65, '#ffe2a785');
  }
}
