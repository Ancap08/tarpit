import { BONFIRE_BOARDS } from '../../sim/bonfireBoards';
import { cellCenter } from '../../sim/grid';
import type { MapDef, Point, Rect } from '../../sim/types';
import { grain, line, oval, polygon, TAU, wash, type Brush } from '../market/paint';
import { channelCrossings, drawChannel, drawChannelBridge, drawChannelGlints } from './channel';
import { fairDistrict, type District, type Tent } from './districts';
import { drawFeature, type Feature } from './landmarks';

const WIDTH = 960;
const HEIGHT = 480;
const CANAL_Y = 435;
const ROAD_HALF = 22;

const WHEELS = [{ x: 288, y: 336 }, { x: 464, y: 224 }, { x: 688, y: 144 }];
const TOWER = { x: 816, y: 208 };
const CROWN = { x: 840, y: 300 };

const GARLANDS: ReadonlyArray<readonly [Point, Point]> = [
  [{ x: 25, y: 69 }, { x: 225, y: 46 }],
  [{ x: 365, y: 41 }, { x: 627, y: 43 }],
  [{ x: 759, y: 405 }, { x: 933, y: 375 }],
];

const LANTERNS = [
  { x: 56, y: 218 }, { x: 229, y: 125 }, { x: 254, y: 218 },
  { x: 379, y: 211 }, { x: 549, y: 151 }, { x: 603, y: 279 },
  { x: 806, y: 94 }, { x: 916, y: 102 }, { x: 740, y: 288 },
  { x: 923, y: 312 }, { x: 177, y: 394 }, { x: 515, y: 393 },
];

const FIRES = [{ x: 117, y: 250, scale: 1 }, { x: 735, y: 378, scale: 0.7 }];

const TENTS = [
  { x: 74, y: 146, scale: 0.85, stripe: '#873c64' },
  { x: 140, y: 109, scale: 1.1, stripe: '#ab497a' },
  { x: 194, y: 171, scale: 0.92, stripe: '#7a4b8b' },
  { x: 498, y: 71, scale: 0.95, stripe: '#7c4788' },
  { x: 568, y: 61, scale: 1.1, stripe: '#a64778' },
  { x: 586, y: 221, scale: 1.02, stripe: '#8d4d83' },
  { x: 859, y: 56, scale: 1.04, stripe: '#a64778' },
  { x: 917, y: 58, scale: 0.72, stripe: '#6d579c' },
  { x: 194, y: 274, scale: 0.71, stripe: '#a35851' },
  { x: 581, y: 393, scale: 0.88, stripe: '#a35367' },
];

function distanceToRoad(path: readonly Point[], p: Point): number {
  let distance = Infinity;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    distance = Math.min(distance, Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy));
  }
  return distance;
}

function openGround(path: readonly Point[], p: Point, radius: number): boolean {
  return p.y + radius < CANAL_Y && distanceToRoad(path, p) > ROAD_HALF + radius &&
    WHEELS.every(wheel => Math.hypot(p.x - wheel.x, p.y - wheel.y) > 74 + radius) &&
    Math.hypot(p.x - TOWER.x, p.y - TOWER.y) > 36 + radius &&
    (Math.abs(p.x - CROWN.x) > 62 + radius || Math.abs(p.y - CROWN.y) > 62 + radius);
}

function rect(ctx: Brush, x: number, y: number, width: number, height: number, pigment: string): void {
  ctx.fillStyle = pigment;
  ctx.fillRect(x, y, width, height);
}

function upright(ctx: Brush, point: Point, portrait: boolean): void {
  ctx.translate(point.x, point.y);
  if (portrait) ctx.rotate(Math.PI / 2);
}

function fairground(ctx: Brush, district?: District, tents = TENTS, lamps = LANTERNS, fires = FIRES): void {
  const dusk = ctx.createLinearGradient(40, 5, 870, 465);
  const ground = district?.ground ?? ['#303654', '#23283f', '#232440', '#191b34'];
  const flecks = district?.flecks ?? ['#574d837a', '#1015289a', '#4b5f787d'];
  [0, 0.38, 0.76, 1].forEach((stop, index) => dusk.addColorStop(stop, ground[index]));
  ctx.fillStyle = dusk;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const field = district && !district.edgeCanal ? HEIGHT : CANAL_Y;

  for (let i = 0; i < 108; i++) {
    const x = grain(i, 17) * WIDTH;
    const y = grain(i, 18) * field;
    const tint = flecks[i % 4 === 0 ? 0 : i % 3 === 0 ? 1 : 2];
    wash(ctx, x, y, 23 + grain(i, 20) * 107, 17 + grain(i, 21) * 64, tint);
  }
  for (let i = 0; i < 250; i++) {
    const x = grain(i, 22) * WIDTH;
    const y = grain(i, 23) * field;
    const size = 9 + grain(i, 24) * 42;
    polygon(ctx, [{ x, y }, { x: x + size * 0.56, y: y - size * 0.66 }, { x: x + size, y: y + size * 0.25 }],
      i % 2 ? '#8787b609' : '#1015271b');
  }
  for (let i = 0; i < 2590; i++) {
    const x = grain(i, 26) * WIDTH;
    const y = grain(i, 27) * field;
    const size = 0.45 + grain(i, 28) * 1.38;
    oval(ctx, x, y, size * 1.6, size * 0.63, i % 3 ? '#a5a7b244' : '#1723339a', (grain(i, 29) - 0.5) * 2);
    if (i % 12 === 0) {
      line(ctx, [{ x: x - 3, y: y - 3 }, { x, y }, { x: x + 1.8, y: y - 5.5 }], 0.95, '#7d8a8b78');
    }
  }
  for (const fire of fires) wash(ctx, fire.x, fire.y, 90 * fire.scale, 65 * fire.scale, '#c6694864');
  for (const lantern of lamps) wash(ctx, lantern.x, lantern.y, 33, 30, '#e79c4e44');
  for (const tent of tents) wash(ctx, tent.x + 5, tent.y + 6, 57 * tent.scale, 39 * tent.scale, '#a66b6268');
}

function bankAt(x: number): number {
  return CANAL_Y + Math.sin(x * 0.014) * 3.5 + Math.sin(x * 0.045 + 1) * 1.6;
}

function canalShape(ctx: Brush, dy: number): void {
  ctx.beginPath();
  ctx.moveTo(-1, bankAt(-1) + dy);
  for (let x = 0; x <= WIDTH; x += 8) ctx.lineTo(x, bankAt(x) + dy);
  ctx.lineTo(WIDTH + 8, HEIGHT + 2);
  ctx.lineTo(-1, HEIGHT + 2);
  ctx.closePath();
}

function canal(ctx: Brush): void {
  const water = ctx.createLinearGradient(0, CANAL_Y - 2, 0, HEIGHT);
  water.addColorStop(0, '#64adaa');
  water.addColorStop(0.065, '#388b93');
  water.addColorStop(0.2, '#287080');
  water.addColorStop(0.55, '#245063');
  water.addColorStop(1, '#172c55');
  for (const [offset, pigment] of [[-7, '#171a31'], [-4, '#777088'], [0, '#353c54'], [2, water]] as const) {
    canalShape(ctx, offset);
    ctx.fillStyle = pigment;
    ctx.fill();
  }
  ctx.save();
  ctx.clip();
  for (const x of [64, 207, 357, 483, 628, 769, 891]) {
    wash(ctx, x, CANAL_Y + 23, 51, 21, x % 2 ? '#79697c76' : '#45939e51');
  }
  for (let i = 0; i < 260; i++) {
    const x = grain(i, 37) * WIDTH;
    const y = CANAL_Y + grain(i, 38) * (HEIGHT - CANAL_Y);
    const width = 2 + grain(i, 39) * 10;
    oval(ctx, x, y, width, 0.5 + grain(i, 40) * 0.51, i % 4 ? '#91bdca42' : '#1e29537b');
  }
  for (let x = 18; x < WIDTH; x += 12) {
    const y = bankAt(x) + 3.3;
    const width = 1.2 + grain(x, 41) * 3.8;
    oval(ctx, x, y, width, 1.2, '#9da8ae9c');
  }
  ctx.restore();
  for (let i = 0; i < 88; i++) {
    const x = grain(i, 42) * WIDTH;
    const y = bankAt(x) - 4.5 - grain(i, 43) * 4;
    if (i % 5 === 0) {
      line(ctx, [{ x: x - 2, y: y - 3 }, { x, y }, { x: x + 1, y: y - 6.2 }], 1.1, '#7a8e86');
    } else {
      oval(ctx, x, y, 1.2 + grain(i, 44) * 2.4, 1.35, '#868195aa', 0.18);
    }
  }
}

function road(ctx: Brush, path: readonly Point[], district?: District,
  approaches: readonly (readonly Point[])[] = [], wheels: readonly Point[] = WHEELS): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const clay = ctx.createLinearGradient(50, 10, 875, 480);
  clay.addColorStop(0, '#b97851');
  clay.addColorStop(0.4, '#bb885b');
  clay.addColorStop(0.75, '#be8a61');
  clay.addColorStop(1, '#ad775a');
  const honey = ctx.createLinearGradient(50, 0, 950, 470);
  const colors = district?.honey ?? ['#d2a47a', '#edc488', '#dfb273', '#cfa176'];
  [0, 0.36, 0.68, 1].forEach((stop, index) => honey.addColorStop(stop, colors[index]));
  const roads = [path, ...approaches];
  const passes = [
    { x: 2, y: 4, width: 61, pigment: '#151426a0' }, { x: 0, y: 0, width: 54, pigment: '#563a39' },
    { x: 0, y: 0, width: 49, pigment: clay }, { x: 0, y: 0, width: 43, pigment: '#c69a71' },
    { x: -0.8, y: -1.4, width: 39, pigment: honey },
  ];
  for (const { x, y, width, pigment } of passes) {
    ctx.beginPath();
    for (const road of roads) {
      ctx.moveTo(road[0].x + x, road[0].y + y);
      for (const p of road.slice(1)) ctx.lineTo(p.x + x, p.y + y);
    }
    ctx.lineWidth = width;
    ctx.strokeStyle = pigment;
    ctx.stroke();
  }
  const floor = district && !district.edgeCanal ? HEIGHT : CANAL_Y;
  for (let i = 0; i < 4000; i++) {
    const p = { x: grain(i, 53) * WIDTH, y: grain(i, 54) * floor };
    const radius = 0.5 + grain(i, 55) * 2.3;
    if (roads.every(road => distanceToRoad(road, p) > ROAD_HALF - radius)) continue;
    oval(ctx, p.x, p.y, radius, 0.55 + grain(i, 56) * 0.95, i % 4 ? '#8e5d4756' : '#fff0b1a5',
      grain(i, 57) * Math.PI);
  }
  for (const route of roads) roadHints(ctx, route, wheels, path);
  ctx.restore();
}

function roadHints(ctx: Brush, route: readonly Point[], wheels: readonly Point[], main: readonly Point[]): void {
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1];
    const b = route[i];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const dx = (b.x - a.x) / length;
    const dy = (b.y - a.y) / length;
    for (let d = 65; d < length - 44; d += 86) {
      const p = { x: a.x + d * dx, y: a.y + d * dy };
      if (wheels.some(wheel => Math.hypot(wheel.x - p.x, wheel.y - p.y) < 31) ||
          (route !== main && distanceToRoad(main, p) < 3)) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(dy, dx));
      line(ctx, [{ x: -2.4, y: -5.5 }, { x: 2.7, y: 0 }, { x: -2.4, y: 5.5 }], 4.7, '#ffe3a77e');
      line(ctx, [{ x: -3.4, y: -6 }, { x: 2, y: -0.6 }, { x: -3.4, y: 5 }], 2.7, '#82574dbe');
      ctx.restore();
    }
  }
}

function paradeTrim(ctx: Brush, route: readonly Point[]): void {
  const start = route[0];
  const a = route[1];
  if (start.x !== a.x || start.y <= a.y) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const x = start.x + side * 15.5;
    const runner = [{ x, y: start.y - 8 }, { x, y: a.y + 31 }];
    line(ctx, runner, 5.4, '#ba7c6c');
    line(ctx, runner, 3.6, '#8d4a60');
    line(ctx, runner.map(p => ({ x: p.x - side * 1.25, y: p.y })), 0.9, '#e8bf86');
    for (let y = a.y + 38; y < start.y - 8; y += 18) {
      oval(ctx, x, y, 1.15, 2.0, '#e7b780');
    }
  }
  ctx.restore();
}

function pine(ctx: Brush, point: Point, scale: number, seed: number, portrait: boolean): void {
  ctx.save();
  upright(ctx, point, portrait);
  ctx.scale(scale, scale);
  wash(ctx, 6, 8, 24, 15, '#121626dc');
  rect(ctx, -2, 3, 3.8, 9, '#67534c');
  for (let layer = 2; layer >= 0; layer--) {
    const width = 8 + layer * 4.5;
    const y = layer * 8 - 24;
    const dusk = ctx.createLinearGradient(-width, y + 7, width, y + 14);
    dusk.addColorStop(0, ['#527276', '#576f78', '#52666e'][seed % 3]);
    dusk.addColorStop(0.49, '#3a5863');
    dusk.addColorStop(1, '#273b51');
    polygon(ctx, [{ x: -0.5, y: y - 8 }, { x: width - 4, y: y + 8 }, { x: width, y: y + 13 },
      { x: width * 0.35, y: y + 15 }, { x: -width * 0.42, y: y + 16 }, { x: -width, y: y + 12 }], dusk);
    line(ctx, [{ x: -0.8, y: y - 6 }, { x: -width * 0.5, y: y + 8 }, { x: -width + 1, y: y + 11 }],
      0.95, '#80969378');
    polygon(ctx, [{ x: -0.3, y: y - 6 }, { x: width * 0.47, y: y + 11 }, { x: 0.5, y: y + 15 }], '#182b4551');
    for (let tip = 0; tip < 5; tip++) {
      const x = (grain(seed * 16 + layer * 5 + tip, 66) - 0.5) * width * 1.52;
      oval(ctx, x, y + 9 + grain(seed * 16 + tip, 67) * 4, 1.5, 0.48, '#9aaba552', 0.15);
    }
  }
  ctx.restore();
}

function trees(ctx: Brush, path: readonly Point[], portrait: boolean, tents = TENTS, lamps = LANTERNS,
  clear = (p: Point, radius: number) => openGround(path, p, radius)): void {
  const groves = [
    { x: 13, y: 17 }, { x: 86, y: 23 }, { x: 180, y: 18 }, { x: 300, y: 22 },
    { x: 432, y: 19 }, { x: 702, y: 35 }, { x: 773, y: 14 }, { x: 953, y: 17 },
    { x: 20, y: 108 }, { x: 11, y: 245 }, { x: 45, y: 277 }, { x: 218, y: 229 },
    { x: 49, y: 404 }, { x: 113, y: 424 }, { x: 218, y: 414 }, { x: 289, y: 418 },
    { x: 374, y: 398 }, { x: 438, y: 417 }, { x: 653, y: 401 }, { x: 780, y: 411 },
    { x: 934, y: 415 }, { x: 954, y: 228 }, { x: 606, y: 109 }, { x: 346, y: 85 },
  ];
  for (const [i, grove] of groves.entries()) {
    for (let j = 0; j < 4; j++) {
      const index = i * 4 + j;
      const scale = 0.46 + grain(index, 62) * 0.8;
      const p = { x: grove.x + (grain(index, 63) - 0.5) * 52, y: grove.y + (grain(index, 64) - 0.5) * 26 };
      if (clear(p, scale * 19) &&
          tents.every(tent => Math.hypot(tent.x - p.x, tent.y - p.y) > tent.scale * 34 + scale * 14) &&
          lamps.every(lamp => Math.hypot(lamp.x - p.x, lamp.y - p.y) > 16 + scale * 11)) {
        pine(ctx, p, scale, index, portrait);
      }
    }
  }
}

function prizeCrate(ctx: Brush, x: number, y: number): void {
  rect(ctx, x + 1.5, y + 2, 15, 10, '#1d1e32a1');
  rect(ctx, x, y, 14, 9, '#5d3e4d');
  rect(ctx, x + 1, y + 1, 12, 5, '#956452');
  rect(ctx, x, y + 0.2, 14, 0.9, '#d9a672');
  rect(ctx, x, y + 6.7, 14, 0.85, '#bc895f');
  for (let i = 0; i < 4; i++) oval(ctx, x + 2.9 + i * 2.8, y + 3.1, 1.4, 1, i % 2 ? '#e9ae71' : '#bc6660');
}

function tent(ctx: Brush, stand: Tent, portrait: boolean): void {
  ctx.save();
  upright(ctx, stand, portrait);
  ctx.scale(stand.scale, stand.scale);
  wash(ctx, 10, 20, 44, 31, '#0e1226d5');
  oval(ctx, 0, 24, 33, 15, '#7f53607a');
  polygon(ctx, [{ x: -29, y: 4 }, { x: 28, y: 4 }, { x: 27, y: 25 }, { x: -28, y: 27 }], '#442e45');
  polygon(ctx, [{ x: -24, y: 5 }, { x: 23, y: 5 }, { x: 24, y: 25 }, { x: -24, y: 25 }], '#7d5260');
  rect(ctx, -11, 5, 23, 22, '#392b49');
  const amber = ctx.createRadialGradient(0, 18, 1, 0, 18, 20);
  amber.addColorStop(0, '#ffdc939c');
  amber.addColorStop(1, 'transparent');
  rect(ctx, -8, 10, 16, 16, '#a97768');
  oval(ctx, 0, 17, 17, 13, amber);
  for (const x of [-24, 22]) rect(ctx, x, 5, 2.5, 24, '#cc956f');
  prizeCrate(ctx, 22, 24);
  prizeCrate(ctx, -31, 24);
  const cream = ctx.createLinearGradient(0, -37, 0, 13);
  cream.addColorStop(0, '#fff1c8');
  cream.addColorStop(0.62, '#dbb3a3');
  cream.addColorStop(1, '#ab777c');
  const color = ctx.createLinearGradient(0, -37, 0, 13);
  color.addColorStop(0, '#e1a1a9');
  color.addColorStop(0.29, stand.stripe);
  color.addColorStop(0.84, stand.stripe);
  color.addColorStop(1, '#643656');
  for (let i = 0; i < 9; i++) {
    const x = -36 + i * 8;
    const y = 6 + Math.sin((i + 0.5) * Math.PI / 9) * 5;
    const seam = (i - 4.5) * 1.15;
    ctx.fillStyle = i % 2 ? cream : color;
    ctx.beginPath();
    ctx.moveTo(seam, -33);
    ctx.quadraticCurveTo(seam - 1.4, -23, x, y);
    ctx.quadraticCurveTo(x + 4.1, y + 7.8, x + 8.2, y);
    ctx.quadraticCurveTo(seam + 2.8, -22, seam + 1.4, -33);
    ctx.closePath();
    ctx.fill();
    line(ctx, [{ x: x + 1, y: y - 1 }, { x: x + 4.2, y: y + 1.6 }, { x: x + 7.1, y }],
      0.7, i % 2 ? '#ffe7b99c' : '#f3a7a14d');
  }
  oval(ctx, 0, -33, 6, 2.5, '#bb8d68');
  oval(ctx, -0.7, -36, 2.35, 2.7, '#efbd75');
  oval(ctx, -1.5, -36.7, 0.8, 0.9, '#fff1c8');
  for (const x of [-25, -12, 13, 25]) oval(ctx, x, 11.5 + 3 * Math.cos(x / 26), 0.95, 1.15, '#ffe3a6');
  ctx.restore();
}

function lightBox(ctx: Brush, size: number, ruby = false): void {
  ctx.save();
  ctx.scale(size, size);
  oval(ctx, 0.3, 0, 5.7, 6.2, '#d57a4e');
  oval(ctx, 0, -0.8, 4.55, 5.3, ruby ? '#ffd18a' : '#ffe5a1');
  line(ctx, [{ x: -3.7, y: 2.9 }, { x: -3.9, y: -3.1 }, { x: 3.9, y: -3.1 }, { x: 3.9, y: 2.9 }], 0.67, '#935e56');
  line(ctx, [{ x: -3.6, y: 3.1 }, { x: 4, y: 3.1 }], 0.86, '#864e4a');
  line(ctx, [{ x: 0, y: -4.5 }, { x: 0, y: 3.6 }], 0.8, '#fff0bcaa');
  oval(ctx, 0, -5, 3.4, 0.95, '#7e4f4b');
  oval(ctx, 0, 4.9, 3.2, 0.95, '#884f4c');
  ctx.restore();
}

function lantern(ctx: Brush, p: Point, portrait: boolean): void {
  ctx.save();
  upright(ctx, p, portrait);
  wash(ctx, 1, -7, 19, 20, '#feca608d');
  oval(ctx, 1, 6, 4.4, 2.5, '#302432bc');
  line(ctx, [{ x: -0.8, y: 8.5 }, { x: -0.8, y: -15.4 }, { x: 4.2, y: -15.4 }], 2.6, '#755651');
  line(ctx, [{ x: -1.4, y: 7.9 }, { x: -1.4, y: -15.4 }, { x: 4.2, y: -15.4 }], 0.8, '#c28c6a');
  ctx.translate(4.2, -9.3);
  lightBox(ctx, 0.92);
  ctx.restore();
}

function garland(ctx: Brush, a: Point, b: Point, portrait: boolean): void {
  ctx.save();
  upright(ctx, a, portrait);
  const tip = portrait ? { x: b.y - a.y, y: a.x - b.x } : { x: b.x - a.x, y: b.y - a.y };
  for (const p of [{ x: 0, y: 0 }, tip]) {
    oval(ctx, p.x, p.y + 12, 5.5, 3, '#0e172a65');
    line(ctx, [{ x: p.x, y: p.y + 12 }, { x: p.x, y: p.y - 4 }], 2.7, '#806563');
    line(ctx, [{ x: p.x - 0.7, y: p.y + 11 }, { x: p.x - 0.7, y: p.y - 4 }], 0.8, '#d2ac84');
    oval(ctx, p.x, p.y - 4.7, 1.85, 2.1, '#e1ae74');
  }
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(tip.x / 2, tip.y / 2 + 24, tip.x, tip.y);
  ctx.strokeStyle = '#775655';
  ctx.lineWidth = 1.7;
  ctx.stroke();
  const count = Math.floor(Math.hypot(tip.x, tip.y) / 13);
  const pennants = ['#bc567d', '#e7b56f', '#8e67ad', '#da7587'];
  for (let i = 1; i < count; i++) {
    const fraction = i / count;
    const x = tip.x * fraction;
    const y = tip.y * fraction + 48 * fraction * (1 - fraction);
    if (i % 4 === 1) {
      wash(ctx, x, y + 8.4, 14, 13, '#ffb65588');
      rect(ctx, x - 0.65, y - 0.7, 1.3, 4, '#bc956d');
      ctx.save();
      ctx.translate(x, y + 6.6);
      lightBox(ctx, 0.69, true);
      ctx.restore();
    } else {
      polygon(ctx, [{ x: x - 4.3, y }, { x: x + 4.5, y: y + 0.6 }, { x: x + 0.7, y: y + 10.5 }], '#4c3651');
      polygon(ctx, [{ x: x - 3.7, y }, { x: x + 3.7, y: y + 0.5 }, { x: x + 0.1, y: y + 9.6 }],
        pennants[(i + Math.floor(i / 4)) % pennants.length]);
    }
  }
  ctx.restore();
}

function fireBed(ctx: Brush, p: typeof FIRES[number], portrait: boolean): void {
  ctx.save();
  upright(ctx, p, portrait);
  ctx.scale(p.scale, p.scale);
  wash(ctx, 0, 6, 42, 29, '#febb614a');
  oval(ctx, 2, 4, 21, 13.5, '#1f203494');
  oval(ctx, 0, 3, 18, 12.4, '#765454a3');
  for (let i = 0; i < 13; i++) {
    const angle = i * TAU / 13 + 0.13 * grain(i, 72);
    const x = Math.cos(angle) * (13.5 + grain(i, 73) * 4);
    const y = Math.sin(angle) * (7.5 + grain(i, 74) * 3) + 4;
    oval(ctx, x + 0.3, y + 1, 3.8, 2.65, '#442e41', angle);
    oval(ctx, x - 0.8, y, 2.95, 2, '#ad8b7b', angle);
  }
  const logs = [{ x: -13, y: 8 }, { x: 13, y: 1 }];
  line(ctx, logs, 6, '#71453d');
  line(ctx, [{ x: 12, y: 9 }, { x: -11, y: 0 }], 6.5, '#966044');
  line(ctx, [{ x: 11, y: 8 }, { x: -11.6, y: -0.8 }], 1, '#de9464');
  oval(ctx, 12, 8.7, 3, 2.5, '#d3965d', 0.45);
  oval(ctx, 12, 8.7, 1.15, 1.3, '#ae7454', 0.45);
  oval(ctx, -13, 7.2, 3, 2.35, '#e7a46a', -0.37);
  oval(ctx, 0, 4, 7, 3.45, '#ef895b');
  oval(ctx, 0.6, 3.5, 4.5, 2.7, '#ffd480');
  ctx.restore();
}

function fireFlame(ctx: Brush, fire: typeof FIRES[number], time: number, portrait: boolean): void {
  ctx.save();
  upright(ctx, fire, portrait);
  ctx.scale(fire.scale, fire.scale);
  const lean = Math.sin(time * 5.4 + fire.x) * 3.3 + 1.5;
  wash(ctx, 0, -9, 26 + Math.sin(time * 2) * 2, 34, '#ff9d4f86');
  const flame = ctx.createLinearGradient(0, 9, 0, -32);
  flame.addColorStop(0, '#fff2ac');
  flame.addColorStop(0.32, '#ffc15c');
  flame.addColorStop(0.72, '#eb7643');
  flame.addColorStop(1, '#be5274');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.moveTo(-7.5, 3.5);
  ctx.bezierCurveTo(-16, -2, -6, -8, -11 + lean / 2, -19);
  ctx.bezierCurveTo(-7, -17, -5, -11, -4, -12);
  ctx.bezierCurveTo(-5, -18, 4 + lean, -24, 2 + lean, -33);
  ctx.bezierCurveTo(9 + lean, -28, 9, -14, 7, -13);
  ctx.bezierCurveTo(10.3, -13, 12.4, -14, 13.4, -18.3);
  ctx.bezierCurveTo(15.7, -9, 13, 1, 7.5, 4.1);
  ctx.quadraticCurveTo(1.6, 8.7, -7.5, 3.5);
  ctx.fill();
  ctx.fillStyle = '#ffedac';
  ctx.beginPath();
  ctx.moveTo(-5, 4);
  ctx.quadraticCurveTo(-7, -1, -1, -7);
  ctx.quadraticCurveTo(4 + lean, -12, 4 + lean, -18);
  ctx.quadraticCurveTo(9, -10, 6.5, -4);
  ctx.quadraticCurveTo(11.5, -1.6, 7.7, 4.5);
  ctx.quadraticCurveTo(2.5, 7, -5, 4);
  ctx.fill();
  for (let i = 0; i < 8; i++) {
    const phase = (grain(i, 76) + time * (0.42 + grain(i, 77) * 0.4)) % 1;
    const x = (grain(i, 78) - 0.5) * (9 + phase * 42) + Math.sin(time * 2 + i) * 2;
    const y = -11 - phase * 54;
    oval(ctx, x, y, 1 + (1 - phase) * 0.8, 1.2, i % 2 ? '#ffad677e' : '#ffc363bd');
  }
  ctx.restore();
}

function skiff(ctx: Brush): void {
  ctx.save();
  ctx.translate(307, 456);
  ctx.rotate(0.06);
  oval(ctx, 4, 4, 25, 11, '#142538a8');
  oval(ctx, 0, 0, 24, 8.5, '#594759');
  oval(ctx, 0, -0.4, 22.4, 6.6, '#987064');
  oval(ctx, 0, -0.9, 19.6, 4.2, '#4a3e55');
  for (const x of [-8, 7]) line(ctx, [{ x, y: -4.3 }, { x: x + 0.5, y: 4 }], 1.7, '#b58a6d');
  wash(ctx, -12, 0, 13, 11, '#f5b66a7e');
  oval(ctx, -12, 0, 2.2, 2, '#ffe59e');
  line(ctx, [{ x: -22, y: -1 }, { x: -36, y: -6 }, { x: -41, y: -19 }], 0.7, '#98797896');
  ctx.restore();
}

function waterLights(ctx: Brush, time: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 56; i++) {
    const x = (grain(i, 81) * WIDTH + time * (4.5 + grain(i, 82) * 3)) % WIDTH;
    const min = bankAt(x) + 3;
    const y = min + grain(i, 83) * (HEIGHT - min);
    const wave = Math.sin(time * 2.1 + i);
    const width = 1 + (2.8 + grain(i, 84) * 7) * (0.72 + 0.28 * wave);
    ctx.strokeStyle = i % 7 ? '#aee1df62' : '#d3efedad';
    ctx.lineWidth = 0.6 + grain(i, 85) * 0.65;
    ctx.beginPath();
    ctx.moveTo(x - width / 2, y);
    ctx.quadraticCurveTo(x + width * 0.22, y - 0.7, x + width / 2, y + 0.5);
    ctx.stroke();
  }
  for (const x of [173, 307, 514, 737, 887]) {
    for (let i = 0; i < 9; i++) {
      const y = bankAt(x) + 8 + i * 4.1;
      const shift = Math.sin(time * 4.6 + y * 0.69) * (0.6 + i * 0.31);
      const width = 0.6 + (2 + i * 0.65) * (0.6 + grain(i + x, 86));
      oval(ctx, x + shift, y, width, 0.55 + grain(i, 87) * 0.6, i % 2 ? '#e6ae747a' : '#f9bd7b61');
    }
  }
  ctx.restore();
}

const FIREFLIES: readonly Point[] = [
  { x: 24, y: 194 }, { x: 49, y: 259 }, { x: 157, y: 179 }, { x: 211, y: 230 },
  { x: 222, y: 371 }, { x: 146, y: 405 }, { x: 361, y: 375 }, { x: 353, y: 264 },
  { x: 412, y: 401 }, { x: 402, y: 76 }, { x: 495, y: 111 }, { x: 570, y: 173 },
  { x: 607, y: 219 }, { x: 628, y: 381 }, { x: 693, y: 403 }, { x: 726, y: 328 },
  { x: 751, y: 61 }, { x: 779, y: 53 }, { x: 806, y: 382 }, { x: 872, y: 401 },
  { x: 945, y: 222 }, { x: 922, y: 268 }, { x: 938, y: 347 }, { x: 937, y: 415 },
];

function fireflies(ctx: Brush, time: number, lights: readonly Point[] = FIREFLIES): void {
  for (const [i, p] of lights.entries()) {
    const x = p.x + Math.sin(time * 0.85 + i * 2) * (2.4 + grain(i, 93) * 6);
    const y = p.y + Math.cos(time * 1.47 + i * 3) * (1 + grain(i, 94) * 3);
    const glow = (1 + Math.sin(time * (0.81 + grain(i, 95)) + i * 1.7)) / 2;
    oval(ctx, x, y, 3 + 2 * glow, 2.8 + 1.7 * glow, i % 3 ? '#dfac7764' : '#bc9c9e55');
    oval(ctx, x, y, 0.7 + 1.15 * glow, 0.7 + 0.94 * glow, i % 3 ? '#ffd889ad' : '#e4c4d7b6');
  }
}

interface FairLayout {
  approaches: readonly (readonly Point[])[];
  wheels: readonly Point[];
  tents: Tent[];
  fires: typeof FIRES;
  lamps: Point[];
  features: Feature[];
  glints: Point[];
  channels: { water: Rect; bridges: number[] }[];
  free: (p: Point, radius: number) => boolean;
  freeString: (a: Point, b: Point, portrait: boolean) => boolean;
}

const layouts = new WeakMap<MapDef, FairLayout>();

function placeNear<T extends Point>(shape: T, placeable: (p: Point) => boolean, steps: number): T | undefined {
  if (placeable(shape)) return shape;
  for (let step = 18; step <= steps; step += 18) {
    for (let side = 0; side < 12; side++) {
      const angle = side * TAU / 12;
      const p = { ...shape, x: shape.x + Math.cos(angle) * step, y: shape.y + Math.sin(angle) * step };
      if (placeable(p)) return p;
    }
  }
  return undefined;
}

function layoutFair(id: number, map: MapDef, district: District): FairLayout {
  const cached = layouts.get(map);
  if (cached) return cached;
  const config = BONFIRE_BOARDS[id];
  const wheels = config.lower ? [...config.wheels, config.lower] : config.wheels;
  const approaches = (map.otherRoads ?? []).map(road => [...road.approach, map.path[road.joinIndex]]);
  const routes = [map.path, ...approaches];
  const towers = (map.buildSites ?? []).map(cellCenter);
  const ends = [map.path[0], map.path[map.path.length - 1], ...approaches.map(path => path[0])];
  const bottom = district.edgeCanal ? CANAL_Y : HEIGHT;
  const royal = id === 10 ? { x: 837.5, y: 354, w: 87.5, h: 89 } : { x: 840, y: 300, w: 61, h: 59 };
  const features: Feature[] = [];
  const lamps: Point[] = [];
  const tents: Tent[] = [];
  const fires: typeof FIRES = [];
  const distant = (p: Point, q: Point, distance: number) => Math.hypot(p.x - q.x, p.y - q.y) > distance;
  const clear = (p: Point, radius: number, wheelSpace: number, wet = false) =>
    p.y + radius * 0.64 < bottom &&
    routes.every(route => distanceToRoad(route, p) > ROAD_HALF + radius) &&
    wheels.every(wheel => distant(wheel, p, wheelSpace + radius)) &&
    towers.every(tower => distant(tower, p, 34 + radius)) &&
    ends.every(end => distant(end, p, 24 + radius)) &&
    (Math.abs(p.x - royal.x) > royal.w + radius || Math.abs(p.y - royal.y) > royal.h + radius) &&
    (wet || (map.water ?? []).every(water => p.x < water.x - radius - 4 ||
      p.x > water.x + water.width + radius + 4 || p.y < water.y - radius || p.y > water.y + water.height + radius));
  const avoidFeatures = (p: Point, radius: number) => features.every(feature => distant(p, feature, feature.radius + radius));
  const avoidTents = (p: Point, radius: number) => tents.every(tent => distant(p, tent, tent.scale * 32 + radius));
  const avoidFires = (p: Point, radius: number) => fires.every(fire => distant(p, fire, fire.scale * 25 + radius));

  for (const feature of district.features) {
    const radius = feature.kind === 'stand' ? feature.radius - 3 : feature.radius;
    const p = placeNear(feature, p => p.x > 28 && p.x < WIDTH - 28 && p.y > radius * 0.79 &&
      clear(p, radius, 15, feature.kind === 'mooring') && avoidFeatures(p, radius), 108);
    if (p) features.push(p);
  }
  for (const fire of district.fires) {
    const p = placeNear(fire, p => clear(p, 18 * fire.scale, 52) && avoidFeatures(p, 21), 72);
    if (p) fires.push(p);
  }
  for (const [i, site] of district.tentSites.entries()) {
    const scale = 0.74 + grain(i + id * 12, 206) * 0.35;
    const radius = 33 * scale;
    const tent = { ...site, scale, stripe: district.cloth[i % 3] };
    const p = placeNear(tent, p => p.x > 28 && p.x < WIDTH - 29 && p.y > 32 &&
      clear(p, radius, 31) && avoidFeatures(p, radius) && avoidTents(p, radius) && avoidFires(p, radius), 54);
    if (p) tents.push(p);
  }
  for (const [i, lamp] of LANTERNS.entries()) {
    const marker = { x: lamp.x, y: lamp.y + (grain(id * 16 + i, 219) - 0.5) * 49 };
    const p = placeNear(marker, p => clear(p, 10, 48) && avoidFeatures(p, 9) && avoidTents(p, 7) &&
      avoidFires(p, 12) && lamps.every(q => distant(p, q, 36)), 54);
    if (p) lamps.push(p);
  }
  const layout = {
    approaches, wheels, tents, fires, lamps, features,
    glints: FIREFLIES.filter(p => clear(p, 3, 36) && avoidFeatures(p, 4)),
    channels: (map.water ?? []).map(water => ({ water, bridges: channelCrossings(routes, water) })),
    free: (p: Point, radius: number) => clear(p, radius, 42) && avoidFeatures(p, radius) && avoidFires(p, radius),
    freeString: (a: Point, b: Point, portrait: boolean) => {
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const sag = 48 * t * (1 - t);
        const p = { x: a.x + (b.x - a.x) * t - (portrait ? sag + 5 : 0),
          y: a.y + (b.y - a.y) * t + (portrait ? 0 : sag + 5) };
        if (!clear(p, 3, 43)) return false;
      }
      return true;
    },
  };
  layouts.set(map, layout);
  return layout;
}

/** The terrain plate uses board coordinates even when the camera turns for a phone. */
export function drawFair(ctx: Brush, path: readonly Point[], portrait: boolean,
  id = 3, map = BONFIRE_BOARDS[id]?.map): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, WIDTH, HEIGHT);
  ctx.clip();
  const district = fairDistrict(id);
  if (district && map) {
    const plan = layoutFair(id, map, district);
    fairground(ctx, district, plan.tents, plan.lamps, plan.fires);
    if (district.edgeCanal) canal(ctx);
    for (const { water } of plan.channels) drawChannel(ctx, water);
    road(ctx, path, district, plan.approaches, plan.wheels);
    if (id === 10 && plan.approaches[0]) paradeTrim(ctx, plan.approaches[0]);
    for (const { water, bridges } of plan.channels) {
      for (const row of bridges) drawChannelBridge(ctx, water, row);
    }
    trees(ctx, path, portrait, plan.tents, plan.lamps, plan.free);
    for (const stand of plan.tents) tent(ctx, stand, portrait);
    for (const feature of plan.features) drawFeature(ctx, feature, portrait);
    for (const p of plan.lamps) lantern(ctx, p, portrait);
    for (const [a, b] of district.strings) if (plan.freeString(a, b, portrait)) garland(ctx, a, b, portrait);
    for (const fire of plan.fires) fireBed(ctx, fire, portrait);
    if (district.edgeCanal) skiff(ctx);
    ctx.restore();
    return;
  }
  fairground(ctx);
  canal(ctx);
  road(ctx, path);
  trees(ctx, path, portrait);
  for (const stand of TENTS) {
    if (openGround(path, stand, 34 * stand.scale)) tent(ctx, stand, portrait);
  }
  for (const p of LANTERNS) lantern(ctx, p, portrait);
  for (const [a, b] of GARLANDS) garland(ctx, a, b, portrait);
  for (const fire of FIRES) fireBed(ctx, fire, portrait);
  skiff(ctx);
  ctx.restore();
}

/** Quiet ambient motion underneath the units and fuse effects. */
export function drawFairLights(ctx: Brush, time: number, portrait: boolean,
  id = 3, map = BONFIRE_BOARDS[id]?.map): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, WIDTH, HEIGHT);
  ctx.clip();
  const district = fairDistrict(id);
  const plan = district && map ? layoutFair(id, map, district) : undefined;
  if (!plan || district?.edgeCanal) waterLights(ctx, time);
  for (const { water, bridges } of plan?.channels ?? []) drawChannelGlints(ctx, water, bridges, time);
  fireflies(ctx, time, plan?.glints);
  for (const fire of plan?.fires ?? FIRES) fireFlame(ctx, fire, time, portrait);
  ctx.restore();
}
