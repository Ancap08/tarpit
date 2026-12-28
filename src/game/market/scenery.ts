import { cellCenter } from '../../sim/grid';
import type { MapDef, Point, Rect } from '../../sim/types';
import { drawLandmark, fishLadder, floatingWig, gulls, mudflats, quayLantern, royalBarge, tidePost, type Landmark } from './harbor';
import { marketLook, type MarketLook } from './marketLook';
import { grain, line, oval, polygon, TAU, wash, type Brush } from './paint';

const ROAD_HALF = 20;

function distanceToTrail(path: readonly Point[], x: number, y: number): number {
  let distance = Infinity;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const along = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    distance = Math.min(distance, Math.hypot(x - a.x - along * dx, y - a.y - along * dy));
  }
  return distance;
}

function meadow(ctx: Brush, map: MapDef, look?: MarketLook): void {
  const base = ctx.createLinearGradient(30, 0, map.width * 0.9, map.height);
  const ground = look?.ground ?? ['#84984a', '#638344', '#407453', '#2b5f51'];
  [0, 0.36, 0.72, 1].forEach((stop, index) => base.addColorStop(stop, ground[index]));
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, map.width, map.height);
  const meadow = look?.meadow ?? ['#163d32a0', '#b5be4e66'];
  for (let i = 0; i < 110; i++) {
    wash(ctx, grain(i, 3) * map.width, grain(i, 4) * map.height,
      18 + grain(i, 5) * 87, 15 + grain(i, 6) * 44,
      meadow[i % 3 === 0 ? 0 : 1]);
  }
  for (let i = 0; i < 3400; i++) {
    const x = grain(i, 8) * map.width;
    const y = grain(i, 9) * map.height;
    const width = 0.4 + grain(i, 10) * 2.4;
    oval(ctx, x, y, width, width * 0.55, i % 3 ? '#dbe88129' : '#162e2f36', grain(i, 11) - 0.5);
  }
  for (let i = 0; i < 235; i++) {
    const x = grain(i, 16) * map.width;
    const y = grain(i, 17) * map.height;
    const height = 2 + grain(i, 18) * 6;
    line(ctx, [{ x: x - height / 2, y: y - height / 2 }, { x, y }, { x: x + 1.6, y: y - height }],
      0.9, i % 4 ? '#cfdb7b70' : '#35533a88');
    if (i % 5 === 0) oval(ctx, x + 1.6, y - height, 1.1, 1, '#f5d785b8');
  }
}

function bankLine(ctx: Brush, r: Rect, offset: number, y: number, side: number): void {
  const fluctuation = 5 * Math.sin(y / r.height * TAU + side * 0.9) + 1.6 * Math.sin(y * 0.064);
  const x = (side === 0 ? r.x + offset : r.x + r.width - offset) + fluctuation;
  ctx.lineTo(x, y);
}

function waterShape(ctx: Brush, r: Rect, offset: number): void {
  ctx.beginPath();
  ctx.moveTo(r.x + offset, r.y - 18);
  for (let y = r.y - 18; y < r.y + r.height + 16; y += 8) bankLine(ctx, r, offset, y, 0);
  for (let y = r.y + r.height + 16; y >= r.y - 18; y -= 8) bankLine(ctx, r, offset, y, 1);
  ctx.closePath();
}

function riverbed(ctx: Brush, r: Rect, look?: MarketLook): void {
  const cross = ctx.createLinearGradient(r.x, r.y, r.x + r.width, r.y);
  const water = look?.water ?? ['#65b7a1', '#3b9a96', '#1d7783', '#215c70', '#1a5368', '#186f7c', '#398e91'];
  [0, 0.055, 0.15, 0.37, 0.65, 0.87, 0.97, 1].forEach((stop, index) => cross.addColorStop(stop, water[index % water.length]));
  const shore = look?.shore ?? ['#365a42', '#b3a669'];
  for (const [offset, color] of [[-10, shore[0]], [-6, shore[1]], [0, cross]] as const) {
    waterShape(ctx, r, offset);
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.save();
  ctx.clip();
  const sky = look?.sky ?? ['#74c5be6b', '#48b5b367', '#10375077'];
  wash(ctx, r.x + r.width * 0.29, r.y + r.height * 0.25, r.width * 0.68, r.height * 0.30, sky[0]);
  wash(ctx, r.x + r.width * 0.66, r.y + r.height * 0.8, r.width * 0.54, r.height * 0.28, sky[1]);
  wash(ctx, r.x + r.width * 0.76, r.y + r.height * 0.42, r.width * 0.44, r.height * 0.27, sky[2]);

  for (let i = 0; i < 380; i++) {
    const x = r.x + grain(i, 20) * r.width;
    const y = r.y + grain(i, 21) * r.height;
    oval(ctx, x, y, 0.35 + grain(i, 22) * 0.7, 1.5 + grain(i, 23) * 9,
      i % 3 ? '#8fe5d02d' : '#103a4c4d', -0.14);
  }
  ctx.restore();

  for (let side = 0; side < 2; side++) {
    for (let y = r.y; y < r.y + r.height; y += 9) {
      const sign = side === 0 ? 1 : -1;
      const x = (side === 0 ? r.x : r.x + r.width) + sign * (-4 + grain(y, side + 25) * 15);
      if (grain(y, side + 36) < 0.42) {
        oval(ctx, x, y + 1.4, 1.7 + grain(y, side + 31) * 3.8, 2.5, '#274f4da0', 0.5);
        oval(ctx, x - 0.6, y, 1.3 + grain(y, side + 31) * 3.3, 1.7, '#d4ce9e9e', 0.5);
      } else {
        ctx.beginPath();
        ctx.moveTo(x + sign * 2, y);
        ctx.quadraticCurveTo(x + sign * 4, y + 4, x + sign * 2, y + 9);
        ctx.strokeStyle = '#a8e7d0a0';
        ctx.lineWidth = 0.75;
        ctx.stroke();
      }
    }
  }
}

function road(ctx: Brush, map: MapDef, paths: readonly (readonly Point[])[]): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const strokes = [
    { x: 2, y: 4, width: 55, tone: '#283b2a65' },
    { x: 0, y: 0, width: 50, tone: '#5d5136' },
    { x: 0, y: 0, width: 45, tone: '#a3784d' },
    { x: 0, y: 0, width: 40.5, tone: '#dfb77b' },
    { x: -0.7, y: -1.6, width: 34.5, tone: '#e9c994' },
  ];
  for (const stroke of strokes) {
    ctx.beginPath();
    for (const path of paths) {
      ctx.moveTo(path[0].x + stroke.x, path[0].y + stroke.y);
      for (const p of path.slice(1)) ctx.lineTo(p.x + stroke.x, p.y + stroke.y);
    }
    ctx.lineWidth = stroke.width;
    ctx.strokeStyle = stroke.tone;
    ctx.stroke();
  }
  for (let i = 0; i < 2400; i++) {
    const x = grain(i, 42) * map.width;
    const y = grain(i, 43) * map.height;
    const width = 0.8 + grain(i, 44) * 2.5;
    if (paths.every(path => distanceToTrail(path, x, y) > ROAD_HALF - width)) continue;
    oval(ctx, x, y, width, 0.65 + grain(i, 45) * 0.85,
      i % 3 ? '#b3845152' : '#fff1c9c2', grain(i, 46) * Math.PI);
  }
  ctx.restore();
}

function plankDeck(ctx: Brush, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = '#142e2d64';
  ctx.fillRect(x + 1, y + 4, w + 2, h + 6);
  ctx.fillStyle = '#483329';
  ctx.fillRect(x - 1.8, y - 1, w + 3.6, h + 5);
  const light = ctx.createLinearGradient(x, y, x, y + h);
  light.addColorStop(0, '#e2ae6b');
  light.addColorStop(0.68, '#bd8551');
  light.addColorStop(1, '#a46f49');
  ctx.fillStyle = light;
  ctx.fillRect(x, y, w, h);
  const planks = Math.ceil(w / 8);
  for (let i = 0; i < planks; i++) {
    const px = x + i * w / planks;
    const shade = grain(i, 49);
    ctx.fillStyle = shade < 0.48 ? '#53332935' : '#ffe2a448';
    ctx.fillRect(px, y + 2, w / planks, h - 4);
    ctx.fillStyle = '#4a2d25a7';
    ctx.fillRect(px, y, 0.85, h);
    ctx.fillStyle = '#fce2a989';
    ctx.fillRect(px + 1, y + 1, 0.68, h - 2);
    const py = y + (0.25 + grain(i, 52) * 0.54) * h;
    oval(ctx, px + 4, py, 0.9, 2 + grain(i, 50) * 4, '#6d482d66', -0.09);
    oval(ctx, px + 3.5, py, 0.3, 1.5, '#e8b67d98', -0.09);
  }
}

function bollard(ctx: Brush, x: number, y: number, r: number): void {
  oval(ctx, x + 2, y + 4, r + 1, r * 0.82, '#38271da6');
  oval(ctx, x, y + 1, r + 0.9, r + 0.5, '#59402c');
  oval(ctx, x, y - 1.5, r, r * 0.88, '#d19a5c');
  oval(ctx, x - 0.7, y - 2.3, r * 0.71, r * 0.56, '#f6cf83');
  oval(ctx, x + 0.6, y - 2.2, r * 0.3, r * 0.25, '#bd824c');
}

function bridge(ctx: Brush, r: Rect, y: number): void {
  const left = r.x - 15;
  const right = r.x + r.width + 15;
  plankDeck(ctx, left, y - 23, right - left, 46);
  ctx.lineCap = 'round';
  for (const row of [y - 22, y + 22]) {
    const span = [{ x: left - 4, y: row }, { x: right + 4, y: row }];
    line(ctx, span, 6.6, '#694631');
    line(ctx, span.map(({ x, y }) => ({ x, y: y - 1.8 })), 2.2, '#daae73');
    for (let i = 0; i < 9; i++) bollard(ctx, left + i * (right - left) / 8, row, i % 2 ? 3.1 : 4.2);
  }
  for (const end of [left - 9, right + 9]) {
    for (let i = 0; i < 6; i++) {
      const dy = i * 6.5 - 16;
      oval(ctx, end + grain(i, 57) * 5 - 2, y + dy + 1, 3.1, 2.5, '#987c55');
      oval(ctx, end + grain(i, 57) * 5 - 2, y + dy - 0.5, 2.7, 1.5, '#ead2a2');
    }
  }
}

function bridgeRows(map: MapDef, r: Rect): number[] {
  return map.path.flatMap((p, i) => {
    const prior = map.path[i - 1];
    if (!prior || p.y !== prior.y || p.y < r.y || p.y > r.y + r.height ||
        Math.min(p.x, prior.x) > r.x || Math.max(p.x, prior.x) < r.x + r.width) return [];
    return [p.y];
  });
}

function quay(ctx: Brush, berth: Point, r: Rect, level: number, berthIndex: number): void {
  const isLeft = berth.x < r.x + r.width / 2;
  const bank = isLeft ? r.x : r.x + r.width;
  const head = berth.x + (isLeft ? -24 : 24);
  const x = Math.min(bank + (isLeft ? -25 : 25), head) - 2;
  const w = Math.abs(bank + (isLeft ? -25 : 25) - head) + 4;
  const extra = level === 8 || level === 10 ? 64 : 0;
  const width = level === 4 && isLeft ? 38 : 50;
  plankDeck(ctx, x, berth.y - width / 2, w, width + extra);
  for (const dy of extra === 0 ? [-width / 2 + 3, width / 2 - 3] : [-22, 25, 39, extra + 22]) {
    bollard(ctx, x + 2, berth.y + dy, 5);
    bollard(ctx, x + w - 2, berth.y + dy, 5);
  }
  ctx.strokeStyle = '#e3c08b';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  const coil = isLeft ? bank - 7 : bank + 7;
  ctx.ellipse(coil, berth.y + 14, 5, 3, 0.19, 0, TAU);
  ctx.ellipse(coil, berth.y + 14, 3.5, 1.8, 0.19, 0, TAU);
  ctx.stroke();
  const apron = isLeft ? x + 2 : x + w - 7;
  ctx.fillStyle = isLeft ? '#a44835' : berthIndex === 2 ? '#a87838' : '#176878';
  ctx.fillRect(apron, berth.y - 16, 5, 31);
  ctx.fillStyle = '#ffe6a4';
  ctx.fillRect(apron + 1.4, berth.y - 16, 0.8, 31);
}

function reeds(ctx: Brush, r: Rect, berths: readonly Point[], crossings: readonly number[]): void {
  ctx.lineCap = 'round';
  for (let i = 0; i < 62; i++) {
    const y = r.y + grain(i, 63) * r.height;
    const side = i % 2 ? 1 : -1;
    const x = (side < 0 ? r.x : r.x + r.width) + side * (3 + grain(i, 64) * 9);
    if (crossings.some(row => Math.abs(row - y) < 34) || berths.some(p => Math.abs(p.y - y) < 31)) continue;
    const height = 4 + grain(i, 65) * 9;
    oval(ctx, x, y + 1, height * 0.56, 2, '#163b3764');
    line(ctx, [{ x: x - 3, y: y - height * 0.64 }, { x, y }, { x: x + 5, y: y - height }],
      1.35, i % 4 ? '#526e38' : '#a4b26a');
    if (i % 3 === 1) oval(ctx, x + 5, y - height, 1.25, 2.1, '#8f6038', 0.49);
  }
}

const STALLS = [
  { x: 71, y: 101, scale: 0.88, cloth: '#c94833', hem: '#9f3529' },
  { x: 139, y: 73, scale: 1.1, cloth: '#d45938', hem: '#9f3529' },
  { x: 211, y: 106, scale: 0.96, cloth: '#307d72', hem: '#245449' },
  { x: 81, y: 231, scale: 0.94, cloth: '#cf9639', hem: '#a46431' },
  { x: 172, y: 266, scale: 0.73, cloth: '#d45938', hem: '#9f3529' },
  { x: 801, y: 87, scale: 0.94, cloth: '#d45938', hem: '#9f3529' },
  { x: 882, y: 57, scale: 1.04, cloth: '#336f8a', hem: '#265469' },
  { x: 899, y: 139, scale: 0.78, cloth: '#cf9639', hem: '#a46431' },
  { x: 800, y: 261, scale: 1.08, cloth: '#c94833', hem: '#9f3529' },
  { x: 878, y: 290, scale: 1.13, cloth: '#d45938', hem: '#9f3529' },
  { x: 932, y: 224, scale: 0.9, cloth: '#77617e', hem: '#594059' },
];

type Stall = typeof STALLS[number];
type Stand = [x: number, y: number, scale: number];
interface Place extends Point {
  kind: Landmark;
  scale: number;
  radius: number;
}

interface MarketDistrict {
  stands: readonly Stand[];
  feature?: Place;
  flags?: readonly [Point, Point];
}

const districts: Readonly<Partial<Record<number, MarketDistrict>>> = {
  1: { stands: [[102, 115, 0.94], [165, 146, 0.81], [816, 189, 0.91], [882, 226, 0.72]],
    feature: { kind: 'slipway', x: 227, y: 229, scale: 0.92, radius: 41 }, flags: [{ x: 71, y: 72 }, { x: 205, y: 80 }] },
  2: { stands: [[70, 115, 0.8], [142, 132, 0.96], [908, 109, 0.92], [884, 358, 1.0], [803, 439, 0.75]],
    feature: { kind: 'workshop', x: 167, y: 234, scale: 1.02, radius: 51 }, flags: [{ x: 773, y: 406 }, { x: 928, y: 407 }] },
  4: { stands: [[76, 103, 0.85], [79, 360, 1.02], [159, 395, 0.92], [910, 197, 0.86], [830, 428, 1.0]],
    feature: { kind: 'fishStall', x: 789, y: 204, scale: 1.04, radius: 67 }, flags: [{ x: 705, y: 147 }, { x: 932, y: 154 }] },
  5: { stands: [[68, 84, 0.91], [145, 106, 0.8], [210, 258, 0.75], [873, 128, 0.89], [815, 404, 0.83]],
    feature: { kind: 'slipway', x: 207, y: 332, scale: 0.69, radius: 30 }, flags: [{ x: 773, y: 112 }, { x: 919, y: 83 }] },
  6: { stands: [[62, 96, 0.78], [138, 119, 0.84], [849, 112, 0.82], [902, 369, 0.96]],
    feature: { kind: 'guardCamp', x: 153, y: 223, scale: 1.12, radius: 52 }, flags: [{ x: 73, y: 175 }, { x: 235, y: 164 }] },
  7: { stands: [[92, 86, 0.82], [118, 293, 0.9], [837, 128, 0.85], [904, 165, 0.86], [826, 260, 0.91]],
    flags: [{ x: 775, y: 82 }, { x: 932, y: 67 }] },
  8: { stands: [[106, 229, 0.89], [72, 335, 0.9], [878, 139, 0.78], [901, 332, 1.06], [764, 315, 0.76]],
    feature: { kind: 'potteryYard', x: 182, y: 315, scale: 1.05, radius: 49 }, flags: [{ x: 76, y: 201 }, { x: 238, y: 200 }] },
  9: { stands: [[95, 111, 0.83], [169, 134, 0.85], [109, 218, 0.89], [823, 107, 0.83], [902, 128, 0.81]],
    feature: { kind: 'customs', x: 843, y: 253, scale: 1.15, radius: 56 }, flags: [{ x: 784, y: 185 }, { x: 937, y: 174 }] },
  10: { stands: [[60, 216, 0.8], [60, 306, 0.94], [232, 131, 0.9], [220, 288, 0.83], [742, 159, 0.77], [909, 365, 1.04]],
    feature: { kind: 'pavilion', x: 856, y: 155, scale: 1.22, radius: 65 }, flags: [{ x: 721, y: 92 }, { x: 930, y: 83 }] },
};

function clearGround(map: MapDef, paths: readonly (readonly Point[])[], sites: readonly Point[], p: Point, radius: number): boolean {
  return paths.every(path => distanceToTrail(path, p.x, p.y) > ROAD_HALF + radius + 2) &&
    sites.every(site => Math.hypot(site.x - p.x, site.y - p.y) > radius + 24) &&
    (map.landmarks ?? []).every(rect => p.x < rect.x - radius || p.x > rect.x + rect.width + radius ||
      p.y < rect.y - radius || p.y > rect.y + rect.height + radius) &&
    (map.water ?? []).every(r => p.x < r.x - radius - 6 || p.x > r.x + r.width + radius + 6 ||
      p.y < r.y - radius || p.y > r.y + r.height + radius);
}

function canopy(ctx: Brush, p: Point, size: number, seed: number, portrait: boolean): void {
  ctx.save();
  ctx.translate(p.x, p.y);
  if (portrait) ctx.rotate(Math.PI / 2);
  ctx.scale(size, size);
  wash(ctx, 6, 13, 27, 15, '#183834a0');
  line(ctx, [{ x: 1, y: 12 }, { x: 2, y: 3 }, { x: -3, y: -7 }], 4, '#5c5431');
  line(ctx, [{ x: -0.6, y: 11 }, { x: 0, y: 3 }], 1.2, '#c5a65c');
  const tint = seed % 4;
  const shade = ['#2d5241', '#2a584a', '#35563b', '#355437'][tint];
  const midtone = ['#4e7748', '#468267', '#659050', '#628549'][tint];
  const lit = ['#a7b665', '#8fbc83', '#b9c87a', '#adc268'][tint];
  oval(ctx, 0.5, -3, 17, 15.8, shade);
  for (let i = 0; i < 9; i++) {
    const index = i + seed * 10;
    const x = Math.cos(i * 2.4) * (3 + grain(index, 70) * 11);
    const y = -6 + Math.sin(i * 2.4) * (2 + grain(index, 71) * 9);
    const w = 5.5 + grain(index, 72) * 5;
    const h = w * 0.84;
    const paint = ctx.createRadialGradient(x - w * 0.42, y - h * 0.48, 0, x, y, w);
    paint.addColorStop(0, lit);
    paint.addColorStop(0.55, midtone);
    paint.addColorStop(1, shade);
    oval(ctx, x, y, w, h, paint, (grain(index, 73) - 0.5) * 2);
    for (let petal = 0; petal < 3; petal++) {
      const angle = grain(index, 76 + petal) * TAU;
      oval(ctx, x - 1 + Math.cos(angle) * w * 0.48, y - 1 + Math.sin(angle) * h * 0.45,
        0.9 + grain(index, 79 + petal), 0.8, '#e3dd943a', angle);
    }
  }
  ctx.restore();
}

function woods(ctx: Brush, map: MapDef, paths: readonly (readonly Point[])[], sites: readonly Point[],
  stands: readonly Stall[], feature: Place | undefined, portrait: boolean, level: number): void {
  // Clumps frame the first and last bends and leave the sites in open grass.
  const groves = [
    { x: 47, y: 29 }, { x: 239, y: 21 }, { x: 295, y: 35 },
    { x: 15, y: 174 }, { x: 35, y: 307 }, { x: 120, y: 319 }, { x: 194, y: 333 },
    { x: 23, y: 454 }, { x: 141, y: 449 }, { x: 244, y: 459 }, { x: 302, y: 440 },
    { x: 681, y: 24 }, { x: 765, y: 32 }, { x: 947, y: 13 }, { x: 943, y: 191 },
    { x: 833, y: 188 }, { x: 805, y: 345 }, { x: 937, y: 333 },
    { x: 694, y: 453 }, { x: 770, y: 460 }, { x: 887, y: 448 }, { x: 949, y: 456 },
  ];
  for (const [index, grove] of groves.entries()) {
    for (let i = 0; i < (level === 5 || level === 7 ? 3 : 5); i++) {
      const n = index * 5 + i;
      const size = 0.42 + grain(n, 84) * 0.8;
      const p = { x: grove.x + (grain(n, 85) - 0.5) * 55, y: grove.y + (grain(n, 86) - 0.50) * 24 };
      if (clearGround(map, paths, sites, p, size * 22) &&
          (!feature || Math.hypot(feature.x - p.x, feature.y - p.y) > feature.radius + size * 15) &&
          stands.every(stall => Math.hypot(stall.x - p.x, stall.y - p.y) > stall.scale * 30 + size * 15)) {
        canopy(ctx, p, size, n, portrait);
      }
    }
  }
}

function wicker(ctx: Brush, x: number, y: number, seed: number, crop: string, scale = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  oval(ctx, 1.2, 2.8, 8, 4.4, '#51382369');
  oval(ctx, 0, 0.9, 7.4, 5.6, '#7a4d30');
  oval(ctx, 0, -0.4, 7.2, 5, '#dfb475');
  oval(ctx, 0, -0.7, 5.8, 3.7, '#81583a');
  for (let i = 0; i < 8; i++) {
    const px = grain(i + seed, 91) * 9.4 - 4.7;
    const py = (grain(i + seed, 92) - 0.6) * 5;
    oval(ctx, px, py, 1.7, 1.7, crop);
    oval(ctx, px - 0.6, py - 0.55, 0.5, 0.55, '#fff0a6b9');
  }
  ctx.restore();
}

function stall(ctx: Brush, stall: Stall, index: number, portrait: boolean): void {
  ctx.save();
  ctx.translate(stall.x, stall.y);
  if (portrait) ctx.rotate(Math.PI / 2);
  ctx.scale(stall.scale, stall.scale);
  wash(ctx, 9, 25, 40, 23, '#26392eb9');
  oval(ctx, 2, 24, 32, 15, '#664c3d3f');
  polygon(ctx, [{ x: -28, y: 4 }, { x: 26, y: 4 }, { x: 27, y: 24 }, { x: -28, y: 26 }], '#533e32');
  polygon(ctx, [{ x: -26, y: 15 }, { x: 25, y: 15 }, { x: 25, y: 24 }, { x: -25, y: 25 }], '#9d603d');
  ctx.fillStyle = '#593c2a';
  ctx.fillRect(-24, 21, 2.6, 9);
  ctx.fillRect(21, 20, 2.6, 9);
  ctx.fillStyle = '#c69c68';
  ctx.fillRect(-27, 13, 54, 3.8);
  for (let i = 0; i < 4; i++) ctx.fillRect(-25, 20 + i * 1.3, 49, 0.48);

  const crops = ['#cd583c', '#dbad40', '#83a55b', '#854d86'];
  for (let i = 0; i < 3; i++) wicker(ctx, i * 14 - 14, 11, index * 8 + i * 17, crops[(index + i) % crops.length], 0.91);
  wicker(ctx, 32, 26, index * 23, crops[(index + 1) % crops.length], 0.85);
  wicker(ctx, -32, 23, index * 11, crops[index % crops.length], 0.68);

  const awning = ctx.createLinearGradient(0, -30, 0, 12);
  awning.addColorStop(0, '#ffeac3');
  awning.addColorStop(0.8, '#f4d4a3');
  awning.addColorStop(1, '#c68f61');
  const dye = ctx.createLinearGradient(0, -30, 0, 12);
  dye.addColorStop(0, '#ffdfb2');
  dye.addColorStop(0.2, stall.cloth);
  dye.addColorStop(0.73, stall.cloth);
  dye.addColorStop(1, stall.hem);
  for (let i = 0; i < 9; i++) {
    const x = -31.5 + i * 7;
    const y = 6.7 + Math.sin((i + 0.5) / 9 * Math.PI) * 3.5;
    const leftFold = (i - 4.5) * 1.35 - 1.4;
    const rightFold = leftFold + 1.35;
    ctx.fillStyle = i % 2 ? awning : dye;
    ctx.beginPath();
    ctx.moveTo(leftFold, -29);
    ctx.quadraticCurveTo(leftFold - 1, -22, x, y);
    ctx.quadraticCurveTo(x + 3.5, y + 7.5, x + 7, y);
    ctx.quadraticCurveTo(rightFold + 1, -20, rightFold, -29);
    ctx.closePath();
    ctx.fill();
    line(ctx, [{ x: x + 1, y: y - 1.3 }, { x: x + 3.4, y: y + 1 }, { x: x + 6.2, y: y - 1 }],
      0.68, i % 2 ? '#fff2cbba' : '#ffe1ab72');
  }
  oval(ctx, -1, -29.4, 5.8, 2.6, '#e1af64');
  oval(ctx, -1.7, -32.5, 2.3, 2.6, '#ffd57d');
  oval(ctx, -2.6, -33.2, 0.8, 0.9, '#fff1b1');
  ctx.restore();
}

function festoon(ctx: Brush, a: Point, b: Point): void {
  ctx.strokeStyle = '#473b2c';
  ctx.lineWidth = 1.65;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 + 24, b.x, b.y);
  ctx.stroke();
  const count = Math.floor(Math.hypot(b.x - a.x, b.y - a.y) / 14);
  const pennants = ['#dc6944', '#ffd482', '#b94435', '#f5e0ab', '#5bab9a'];
  for (let i = 0; i < count; i++) {
    const t = (i + 0.3) / count;
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t + 48 * t * (1 - t);
    polygon(ctx, [{ x: x - 3.8, y }, { x: x + 5.3, y: y + 0.7 }, { x: x + 1.2, y: y + 12 }],
      '#42332991');
    polygon(ctx, [{ x: x - 3.6, y }, { x: x + 4.4, y: y + 0.7 }, { x: x + 0.5, y: y + 10.6 }],
      pennants[i % pennants.length]);
  }
}

function marketFlags(ctx: Brush, a: Point, b: Point, portrait: boolean): void {
  ctx.save();
  ctx.translate(a.x, a.y);
  if (portrait) ctx.rotate(Math.PI / 2);
  const end = portrait ? { x: b.y - a.y, y: a.x - b.x } : { x: b.x - a.x, y: b.y - a.y };
  for (const { x, y } of [{ x: 0, y: 0 }, end]) {
    line(ctx, [{ x: x - 0.9, y: y + 22 }, { x, y: y - 2 }], 3.1, '#73583c');
    line(ctx, [{ x: x - 1.6, y: y + 22 }, { x: x - 0.7, y: y - 1 }], 0.8, '#d5ad73');
    oval(ctx, x, y - 2, 2, 2.3, '#f4c97e');
  }
  festoon(ctx, { x: 0, y: 0 }, end);
  ctx.restore();
}

/** Cached terrain plate. All furniture is anchored in map coordinates. */
export function drawMarket(ctx: Brush, map: MapDef, berths: readonly Point[], portrait: boolean, level = 3): void {
  const look = marketLook(level);
  const district = districts[level];
  const approaches = (map.otherRoads ?? []).map(({ approach, joinIndex }) => [...approach, map.path[joinIndex]]);
  const landRoutes = level === 7 ? [map.path] : [map.path, ...approaches];
  const clearRoutes = [map.path, ...approaches];
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, map.width, map.height);
  ctx.clip();
  meadow(ctx, map, look);
  for (const water of map.water ?? []) {
    riverbed(ctx, water, look);
    if (level === 6) fishLadder(ctx, water);
    if (level === 7) mudflats(ctx, water);
    if (level === 10) royalBarge(ctx, water);
  }
  road(ctx, map, landRoutes);
  for (const water of map.water ?? []) {
    const crossings = bridgeRows(map, water);
    reeds(ctx, water, berths, crossings);
    for (const y of crossings) {
      bridge(ctx, water, y);
      if (level === 10) regattaBridgeLights(ctx, water, y, false);
    }
    for (const [index, berth] of berths.entries()) {
      if (berth.x >= water.x && berth.x <= water.x + water.width &&
          berth.y >= water.y && berth.y <= water.y + water.height) {
        quay(ctx, berth, water, level, index);
        if (level === 9 || level === 10) drawQuayLanterns(ctx, water, berth, portrait, false, level === 10);
      }
    }
  }
  const sites = (map.buildSites ?? []).map(cellCenter);
  const stands = district && look ? district.stands.map(([x, y, scale], i) =>
    ({ x, y, scale, ...look.cloth[i % look.cloth.length] })) : STALLS;
  const feature = district?.feature;
  woods(ctx, map, clearRoutes, sites, stands, feature, portrait, level);
  for (const [i, stand] of stands.entries()) {
    if (clearGround(map, clearRoutes, sites, stand, 27 * stand.scale)) stall(ctx, stand, i, portrait);
  }
  if (feature && clearGround(map, clearRoutes, sites, feature, feature.radius)) {
    drawLandmark(ctx, feature.kind, feature, feature.scale, portrait);
  }
  if (district?.flags) marketFlags(ctx, ...district.flags, portrait);
  if (level === 3) {
    marketFlags(ctx, { x: 23, y: 53 }, { x: 251, y: 42 }, portrait);
    marketFlags(ctx, { x: 756, y: 220 }, { x: 944, y: 195 }, portrait);
  }
  ctx.restore();
}

function drawQuayLanterns(ctx: Brush, water: Rect, berth: Point, portrait: boolean, lit: boolean, paired: boolean): void {
  const x = berth.x < water.x + water.width / 2 ? water.x - 4 : water.x + water.width + 4;
  const offsets = paired ? [-20, 12, 43, 82] : [-20, 21];
  for (const y of offsets) quayLantern(ctx, { x, y: berth.y + y }, portrait, lit);
}

function regattaBridgeLights(ctx: Brush, water: Rect, y: number, lit: boolean): void {
  for (const dy of [-20, 20]) {
    const row = y + dy;
    if (lit) wash(ctx, water.x + water.width / 2, row, water.width * 0.61, 12, '#ffc37387');
    for (let i = 0; i < 17; i++) {
      const x = water.x + 10 + i * (water.width - 20) / 16;
      const bulb = row + (i % 2 ? 1 : -1);
      oval(ctx, x, bulb + 0.8, 2.35, 2.6, '#684939');
      if (lit) wash(ctx, x, bulb, 10, 12, '#ff9f23fe');
      oval(ctx, x, bulb, lit ? 2.9 : 1.7, lit ? 3.2 : 1.9, lit ? '#fff7b2' : '#c3a16a');
    }
  }
}

function regattaSparks(ctx: Brush, water: Rect, time: number): void {
  if (time > 3.8) return;
  ctx.save();
  const alpha = ctx.globalAlpha;
  for (let i = 0; i < 36; i++) {
    const flight = time - grain(i, 145) * 1.7;
    if (flight < 0 || flight > 2.1) continue;
    const bank = i % 2 ? water.x + water.width - 19 : water.x + 19;
    const drift = (grain(i, 146) * 53 + 14) * (i % 2 ? -1 : 1);
    const x = bank + drift * flight;
    const y = water.y + 145 + grain(i, 147) * (water.height - 207) - flight * (22 - 9 * flight);
    ctx.globalAlpha = alpha * Math.min(1, flight * 4, 2.1 - flight);
    const tint = i % 3 === 0 ? '#fff5d8' : '#f5bc65';
    oval(ctx, x, y, 1.1 + grain(i, 148), 1.2, tint, flight * 3 + i);
  }
  ctx.restore();
}

/** Under the ferries and units, above the water plate. Timing comes from the match. */
export function drawMarketMoment(ctx: Brush, map: MapDef, berths: readonly Point[], level: number, seconds: number,
  portrait: boolean, won: boolean, cleanLanding = false, winSeconds?: number): void {
  const water = map.water?.[0];
  if (!water) return;
  if (level === 7) gulls(ctx, water, seconds, portrait);
  if (level !== 10) return;
  if (cleanLanding || won) {
    for (const berth of berths) drawQuayLanterns(ctx, water, berth, portrait, true, true);
    for (const row of bridgeRows(map, water)) regattaBridgeLights(ctx, water, row, true);
  }
  if (won) {
    const time = winSeconds ?? seconds % 9;
    floatingWig(ctx, water, time, portrait);
    regattaSparks(ctx, water, time);
  }
}

// A moored fruit seller sits downstream of both ranges, clear of the ferry.
function fruitBoat(ctx: Brush, water: Rect, seconds: number): void {
  ctx.save();
  ctx.translate(water.x + 81, water.y + water.height - 54);
  const bob = Math.sin(seconds * 1.6);
  line(ctx, [{ x: -84, y: 16 }, { x: -46, y: 13 }, { x: -7, y: 23 }], 1.6, '#deb676');
  ctx.translate(1.4 * bob, 0);
  ctx.rotate(-0.19 + bob * 0.02);
  oval(ctx, 4, 4, 19, 45, '#09293881');
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 14, -32);
    ctx.quadraticCurveTo(side * (23 + bob * 2), -10, side * 18, 21);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#9ceae579';
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, -46);
  ctx.bezierCurveTo(20, -32, 19, 24, 0, 43);
  ctx.bezierCurveTo(-19, 24, -20, -32, 0, -46);
  ctx.fillStyle = '#60331f';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#ecac65';
  ctx.stroke();
  for (const y of [-27, 3, 23]) {
    const w = y === 3 ? 14 : 10;
    line(ctx, [{ x: -w, y }, { x: w, y }], 3, '#ce874b');
  }
  wicker(ctx, -5, 11, 3, '#fc7145', .93);
  wicker(ctx, 6, 15, 9, '#c6df56', .86);
  wicker(ctx, -2, 24, 4, '#ffbc3c', .88);
  // Curved canvas awning, with narrow sunlit rims.
  oval(ctx, 2, -9, 18, 15, '#2919298a');
  for (let i = 0; i < 7; i++) {
    const x = -17.5 + i * 5;
    const y = -22 - 4 * Math.sin((i + .5) * Math.PI / 7);
    ctx.fillStyle = i % 2 ? '#ffe8af' : '#dc5842';
    ctx.fillRect(x, y, 5.2, 22);
    oval(ctx, x + 2.5, y + 22, 2.6, 3, i % 2 ? '#e8bd84' : '#a03232');
    ctx.fillStyle = '#fff3be82';
    ctx.fillRect(x, y, 5, 1.5);
  }
  ctx.restore();
}

interface Current {
  water: Rect;
  crossings: readonly number[];
}

const currents = new WeakMap<MapDef, readonly Current[]>();

/** Short moving strokes stay inside the river and below the bridge deck. */
export function drawRiver(ctx: Brush, map: MapDef, seconds: number, level = 3, tide = 0, portrait = false): void {
  let stretches = currents.get(map);
  if (!stretches) {
    stretches = (map.water ?? []).map(water => ({ water, crossings: bridgeRows(map, water) }));
    currents.set(map, stretches);
  }
  ctx.save();
  ctx.lineCap = 'round';
  const alpha = ctx.globalAlpha;
  for (const { water, crossings } of stretches) {
    const whitewater = level === 5 ? 15 + 16 * tide : 0;
    for (let i = 0; i < 48 + whitewater; i++) {
      const x = water.x + 32 + grain(i, 102) * (water.width - 64);
      const speed = 11 + grain(i, 104) * 8;
      const y = water.y + ((grain(i, 103) * water.height + seconds * (speed + whitewater * 0.27)) % water.height);
      if (crossings.some(row => Math.abs(row - y) < 33) || y < water.y + 10 || y > water.y + water.height - 10) continue;
      const pulse = 0.5 + 0.5 * Math.sin(seconds * 1.5 + i);
      const length = (2 + grain(i, 105) * 11 + whitewater * 0.4) * (0.65 + 0.35 * pulse);
      ctx.globalAlpha = alpha * (0.32 + pulse * 0.68);
      ctx.strokeStyle = i % 5 ? '#a2e8dc75' : '#ddf8e0a8';
      ctx.lineWidth = i % 5 ? 0.8 : 1.35;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x - 1, y + length / 2, x + 0.7, y + length);
      ctx.stroke();
    }
    ctx.globalAlpha = alpha;
    if (level === 3) fruitBoat(ctx, water, seconds);
    if (level === 5) tidePost(ctx, { x: water.x + 2, y: water.y + water.height - 73 }, tide, portrait);
    if (level === 9) tidePost(ctx, { x: water.x + 3, y: water.y + water.height - 118 }, tide, portrait);
  }
  ctx.restore();
}

function wake(ctx: Brush, seconds: number, flow: number): void {
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const phase = (i + (seconds * 2.9) % 1) / 4;
      const x = -23 - phase * 72 * flow;
      const y = side * (14 + phase * 27 * flow);
      const originalAlpha = ctx.globalAlpha;
      ctx.globalAlpha *= (1 - phase) * flow * 0.65;
      ctx.strokeStyle = i % 2 ? '#a8e9dd' : '#f0f9df';
      ctx.lineWidth = 2 - phase;
      ctx.beginPath();
      ctx.moveTo(x - 11 * flow, y + 3 * side);
      ctx.quadraticCurveTo(x - 3, y + side * 5, x + 10, y);
      ctx.stroke();
      oval(ctx, x - 5, y + side * 5.2, 1.3, 1.1, '#e2f1c9');
      ctx.globalAlpha = originalAlpha;
    }
  }
}

export type FerryStyle = 'barge' | 'bandstand' | 'platform';

function platform(ctx: Brush): void {
  for (const x of [-19, 19]) {
    const rope = [{ x: x + 1, y: -42 }, { x, y: -34 }, { x: x + 1, y: -23 }];
    line(ctx, rope, 3.3, '#493f38');
    line(ctx, rope, 1.3, '#daae75');
  }
  oval(ctx, 1, 6, 44, 23, '#18394385');
  plankDeck(ctx, -38, -20, 76, 38);
  for (const y of [-20, 19]) {
    line(ctx, [{ x: -38, y }, { x: 38, y }], 5.5, '#536365');
    line(ctx, [{ x: -38, y: y - 1.2 }, { x: 38, y: y - 1.2 }], 1.8, '#a0b5a9');
    for (const x of [-36, -19, 19, 36]) bollard(ctx, x, y, 3.4);
  }
  for (const x of [-36, 36]) {
    oval(ctx, x, 0, 4.2, 5.2, '#654943');
    oval(ctx, x - 0.6, -0.4, 2.1, 3.7, '#dea56c');
  }
}

function ferryBandstand(ctx: Brush): void {
  for (const sign of [-1, 1]) {
    line(ctx, [{ x: -24, y: sign * 22 }, { x: 25, y: sign * 22 }, { x: 38, y: sign * 15 }], 3.6, '#762e4b');
    line(ctx, [{ x: -24, y: sign * 21 }, { x: 25, y: sign * 21 }, { x: 38, y: sign * 14 }], 1.5, '#f0c276');
    for (let i = 0; i < 5; i++) oval(ctx, i * 9 - 20, sign * 22, 1.55, 1.5, '#ffdc89');
  }
  oval(ctx, -37, 3, 15, 21, '#493145');
  oval(ctx, -39, 0, 14, 18.5, '#b64b59');
  for (let i = 0; i < 12; i++) {
    const start = i * TAU / 12;
    const end = start + TAU / 12;
    ctx.fillStyle = i % 2 ? '#f2c673' : '#97364e';
    ctx.beginPath();
    ctx.moveTo(-40, -2);
    ctx.ellipse(-40, -1, 12.3, 16.4, 0, start, end);
    ctx.closePath();
    ctx.fill();
  }
  line(ctx, [{ x: -47, y: -11 }, { x: -43, y: -15 }, { x: -35, y: -13 }], 1.5, '#f8cf80');
  oval(ctx, -43, -3, 2, 3, '#f3d587');
  for (const y of [-17, 17]) bollard(ctx, -33, y, 3.8);
  polygon(ctx, [{ x: 45, y: -10 }, { x: 54, y: -1 }, { x: 44, y: -4 }], '#d3a966');
  polygon(ctx, [{ x: 51, y: 1 }, { x: 64, y: -5 }, { x: 60, y: 5 }], '#b4485c');
}

/** The center of the deck remains at the cannon's simulation position. */
export function drawFerry(ctx: Brush, pos: Point, progress: number | null, direction: number, seconds: number,
  style: FerryStyle = 'barge'): void {
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.scale(direction < 0 ? -1 : 1, 1);
  const flow = progress === null ? 0.13 : 0.38 + 0.62 * Math.sin(progress * Math.PI);
  wake(ctx, seconds, flow);
  if (style === 'platform') {
    platform(ctx);
    ctx.restore();
    return;
  }
  oval(ctx, -1, 5, 47, 27, '#0e354985');
  const rim = ctx.createLinearGradient(0, -26, 0, 27);
  rim.addColorStop(0, '#eace99');
  rim.addColorStop(0.18, '#a99068');
  rim.addColorStop(0.21, '#397975');
  rim.addColorStop(0.84, '#214c51');
  rim.addColorStop(1, '#183941');
  polygon(ctx, [{ x: -38, y: -20 }, { x: -27, y: -26 }, { x: 29, y: -26 }, { x: 46, y: -14 },
    { x: 46, y: 13 }, { x: 29, y: 26 }, { x: -27, y: 26 }, { x: -38, y: 21 }], '#283935');
  polygon(ctx, [{ x: -36, y: -19 }, { x: -26, y: -24 }, { x: 28, y: -24 }, { x: 44, y: -13 },
    { x: 44, y: 12 }, { x: 28, y: 24 }, { x: -26, y: 24 }, { x: -36, y: 19 }], rim);
  polygon(ctx, [{ x: -33, y: -16 }, { x: 27, y: -20 }, { x: 40, y: -11 },
    { x: 40, y: 10 }, { x: 27, y: 20 }, { x: -33, y: 16 }], '#a46e43');
  plankDeck(ctx, -28, -17, 57, 34);
  line(ctx, [{ x: 31, y: -15 }, { x: 40, y: -9 }, { x: 40, y: 8 }, { x: 31, y: 15 }], 2, '#f2d69b');
  line(ctx, [{ x: -32, y: 19 }, { x: -25, y: 22 }, { x: 23, y: 22 }, { x: 39, y: 14 }], 1.6, '#96c7ab');
  for (const x of [-28, 26]) {
    bollard(ctx, x, -19, 3);
    bollard(ctx, x, 19, 3);
  }
  ctx.strokeStyle = '#f0c17c';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(34, -1, 4.2, 6.1, 0.15, 0, TAU);
  ctx.ellipse(34, -1, 2.5, 4.2, 0.15, 0, TAU);
  ctx.stroke();
  if (style === 'bandstand') ferryBandstand(ctx);
  ctx.restore();
}
