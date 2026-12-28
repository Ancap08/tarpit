import { cellCenter } from '../../sim/grid';
import type { RefundState } from '../../sim/refund';
import { refundBoard, type RefundBoard } from '../../sim/refundBoards';
import type { Point } from '../../sim/types';
import { grain, line, oval, polygon, TAU, wash, type Brush } from '../market/paint';
import {
  districtGround, districtLayout, districtRoutes, drawDistrictFurniture, drawDistrictGlints,
  mintDistrict, type DistrictGear, type MintGeometry,
} from './mintDistrict';

export type { MintGeometry } from './mintDistrict';

const WIDTH = 960;
const HEIGHT = 480;
const ROAD_HALF = 22;
const VILLAGE = { x: 64, y: 336 };
const SPUR_GATE = { x: 240, y: 336 };
const STOPS = [{ x: 720, y: 128 }, { x: 464, y: 336 }, SPUR_GATE];
const BLOCK = { x: 240, y: 256 };

const GEARS = [
  { x: 584, y: 252, radius: 82, teeth: 20, spokes: 6, speed: 0.18 },
  { x: 342, y: 71, radius: 50, teeth: 14, spokes: 5, speed: -0.24 },
  { x: 109, y: 246, radius: 49, teeth: 14, spokes: 6, speed: 0.23 },
  { x: 338, y: 413, radius: 49, teeth: 14, spokes: 6, speed: -0.21 },
  { x: 890, y: 418, radius: 51, teeth: 14, spokes: 5, speed: -0.19 },
  { x: 635, y: 55, radius: 29, teeth: 12, spokes: 4, speed: 0.29 },
];

const PRESSES = [
  { x: 125, y: 74, scale: 1.05 },
  { x: 389, y: 157, scale: 0.72 },
  { x: 822, y: 68, scale: 1.03 },
];

const geometryCache = new WeakMap<RefundBoard, MintGeometry>();
const defaultGeometry = new Map<number, MintGeometry>();

function boardGeometry(board: RefundBoard, lower = false): MintGeometry {
  const cached = geometryCache.get(board);
  if (cached) return cached;
  const other = board.otherSpur;
  const spurs = other ? lower ? [other, board.spur] : [board.spur, other] : [board.spur];
  const art: MintGeometry = {
    spurs,
    activeSpur: lower ? 1 : 0,
    shelters: board.stops.slice(0, -1),
    towers: board.map.buildSites?.map(cellCenter),
    special: board.specialPoint ?? undefined,
    approaches: board.map.otherRoads?.map(({ approach, joinIndex }) => [...approach, board.map.path[joinIndex]]),
  };
  geometryCache.set(board, art);
  return art;
}

export function mintGeometry(state: RefundState): MintGeometry {
  return boardGeometry(state.board, state.choice === 'lower');
}

function geometryFor(id: number): MintGeometry {
  let art = defaultGeometry.get(id);
  if (!art) {
    art = boardGeometry(refundBoard(id));
    defaultGeometry.set(id, art);
  }
  return art;
}

function rect(ctx: Brush, x: number, y: number, w: number, h: number, color: string | CanvasGradient): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function upright(ctx: Brush, p: Point, portrait: boolean): void {
  ctx.translate(p.x, p.y);
  if (portrait) ctx.rotate(Math.PI / 2);
}

function gradient(ctx: Brush, x1: number, y1: number, x2: number, y2: number, tones: readonly string[]): CanvasGradient {
  const result = ctx.createLinearGradient(x1, y1, x2, y2);
  for (const [i, tone] of tones.entries()) result.addColorStop(i / (tones.length - 1), tone);
  return result;
}

function distanceToRoad(path: readonly Point[], p: Point): number {
  let shortest = Infinity;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const along = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
    shortest = Math.min(shortest, Math.hypot(p.x - a.x - dx * along, p.y - a.y - dy * along));
  }
  return shortest;
}

function courtyard(ctx: Brush): void {
  const stone = gradient(ctx, 22, 465, 945, 70, ['#674052', '#4e314b', '#483146', '#302639']);
  rect(ctx, 0, 0, WIDTH, HEIGHT, stone);
  for (let i = 0; i < 130; i++) {
    const x = grain(i, 401) * WIDTH;
    const y = grain(i, 402) * HEIGHT;
    wash(ctx, x, y, 28 + 90 * grain(i, 403), 15 + 59 * grain(i, 404),
      i % 3 ? '#9e5f684d' : '#251e37ab');
  }
  for (let row = 0; row < 11; row++) {
    for (let col = -1; col < 16; col++) {
      const i = row * 16 + col;
      const x = col * 67 + row % 2 * 33;
      const y = row * 49 - 6;
      const a = x + 1 + grain(i, 405) * 3;
      const b = y + 1 + grain(i, 406) * 3;
      polygon(ctx, [{ x: a + 2, y: b }, { x: x + 65, y: y + 2 }, { x: x + 65, y: y + 46 },
        { x: x + 2, y: y + 46 }, { x: a, y: b + 3 }], i % 4 ? '#893f5014' : '#1d183191');
      line(ctx, [{ x: x + 3, y: y + 44 }, { x: x + 64, y: y + 46 }, { x: x + 65, y: y + 4 }],
        0.9, '#241c3a71');
      line(ctx, [{ x: x + 2, y: y + 44 }, { x: a, y: b + 3 }, { x: x + 64, y: y + 2 }],
        0.8, '#c78a8144');
      if (i % 5 === 0) {
        line(ctx, [{ x: x + 40, y: y + 46 }, { x: x + 39, y: y + 38 }, { x: x + 46, y: y + 30 },
          { x: x + 43, y: y + 24 }], 0.95, '#281c3288');
      }
    }
  }
  for (let i = 0; i < 3200; i++) {
    const x = grain(i, 407) * WIDTH;
    const y = grain(i, 408) * HEIGHT;
    const radius = 0.4 + grain(i, 409) * 1.55;
    oval(ctx, x, y, radius * 1.3, radius * 0.65,
      i % 3 ? '#eeaa8a32' : '#241b3b85', (grain(i, 410) - 0.5) * Math.PI);
  }
  for (const g of GEARS) wash(ctx, g.x, g.y, g.radius * 1.58, g.radius * 1.39, '#d3764c63');
  for (const p of PRESSES) wash(ctx, p.x, p.y, p.scale * 74, p.scale * 51, '#d9955e65');
}

function bolt(ctx: Brush, x: number, y: number, r: number): void {
  oval(ctx, x + 0.3, y + 0.75, r + 0.55, r + 0.45, '#4f3443');
  oval(ctx, x, y, r, r * 0.94, '#c88c63');
  oval(ctx, x - 0.4, y - 0.66, r * 0.63, r * 0.45, '#f8c994');
  line(ctx, [{ x: x + r * 0.2, y: y - r * 0.44 }, { x: x - r * 0.23, y: y + r * 0.44 }],
    0.48, '#835342');
}

function conductor(ctx: Brush, y: number): void {
  const shine = ctx.createLinearGradient(0, y - 30, 0, y + 30);
  shine.addColorStop(0, '#b4473c00');
  shine.addColorStop(0.42, '#ed7c407a');
  shine.addColorStop(0.5, '#ffad6486');
  shine.addColorStop(0.58, '#ed7c407a');
  shine.addColorStop(1, '#b4473c00');
  rect(ctx, 0, y - 30, WIDTH, 60, shine);
  rect(ctx, 0, y - 7, WIDTH, 14, '#2d2334');
  rect(ctx, 0, y - 5, WIDTH, 9.5, '#986048');
  rect(ctx, 0, y - 3, WIDTH, 6.2, '#d5804e');
  rect(ctx, 0, y - 1.5, WIDTH, 3, '#ffbb72');
  rect(ctx, 0, y - 0.45, WIDTH, 0.95, '#ffdaa3');
  for (let x = 24; x < WIDTH; x += 65) {
    rect(ctx, x - 4.3, y - 6.5, 8.6, 13, '#553a48');
    rect(ctx, x - 2.7, y - 6.6, 1.7, 13, '#d19870');
    bolt(ctx, x + 1.1, y - 4.4, 1.0);
    bolt(ctx, x + 1.1, y + 4.3, 1.0);
  }
}

function trench(ctx: Brush, gear: DistrictGear): void {
  const y = gear.y > HEIGHT * 0.56 ? HEIGHT - 15 : 15;
  const finish = gear.y + (y > gear.y ? gear.radius * 0.72 : -gear.radius * 0.72);
  line(ctx, [{ x: gear.x - 1.25, y }, { x: gear.x - 1.25, y: finish }], 12.7, '#2c2137a5');
  line(ctx, [{ x: gear.x, y }, { x: gear.x, y: finish }], 8.9, '#7d4b56');
  line(ctx, [{ x: gear.x - 1.35, y }, { x: gear.x - 1.35, y: finish }], 2.3, '#c0846e');
  for (let i = 0; i < 7; i++) {
    const py = y + Math.sign(finish - y) * (11 + 16 * i);
    if ((py - finish) * Math.sign(finish - y) > 0) break;
    rect(ctx, gear.x - 5.2, py, 10.4, 1.6, '#ad735c');
  }
}

function gearWell(ctx: Brush, gear: DistrictGear): void {
  const { x, y, radius } = gear;
  oval(ctx, x + 3.6, y + 5.4, radius + 10.5, radius + 10, '#21172be0');
  oval(ctx, x, y, radius + 8, radius + 8, gradient(ctx, x - radius, y - radius, x + radius, y + radius,
    ['#d3a16f', '#916047', '#654448', '#553646']));
  oval(ctx, x, y, radius + 5.6, radius + 5.6, '#704754');
  oval(ctx, x, y, radius + 2.5, radius + 2.5, '#4b3145');
  oval(ctx, x - 0.6, y + 0.8, radius, radius, gradient(ctx, x, y - radius, x, y + radius,
    ['#251d33', '#2f243b', '#44303f']));
  for (let i = 0; i < gear.teeth; i++) {
    const t = (i + 0.26) * TAU / gear.teeth;
    const r = radius + 5.1;
    bolt(ctx, x + Math.cos(t) * r, y + Math.sin(t) * r, 1.6 + radius * 0.008);
  }
  for (let i = 0; i < 5; i++) {
    const t = (i + 0.6) * TAU / 5;
    const end = radius * 0.83;
    line(ctx, [{ x: x + Math.cos(t) * 6, y: y + Math.sin(t) * 6 },
      { x: x + Math.cos(t) * end, y: y + Math.sin(t) * end }], 1.5, '#95635a5c');
  }
}

function toothPath(ctx: Brush, radius: number, teeth: number, island: number, offset = 0): void {
  ctx.beginPath();
  const edge = [0.85, 0.85, 1, 1, 0.85, 0.85];
  for (let i = 0; i < teeth; i++) {
    for (const [step, factor] of edge.entries()) {
      const angle = (i + (step + 0.6) / 7) * TAU / teeth;
      const r = factor * radius + offset;
      if (i === 0 && step === 0) ctx.moveTo(Math.cos(angle) * r, Math.sin(angle) * r);
      else ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    }
  }
  ctx.closePath();
  ctx.moveTo(island, 0);
  ctx.arc(0, 0, island, 0, TAU);
  ctx.closePath();
}

function rotorFace(ctx: Brush, g: DistrictGear): void {
  const r = g.radius;
  ctx.save();
  ctx.translate(1.55, 2.65);
  toothPath(ctx, r, g.teeth, r * 0.59);
  ctx.fillStyle = '#3e243c';
  ctx.fill('evenodd');
  ctx.restore();

  toothPath(ctx, r, g.teeth, r * 0.62);
  ctx.fillStyle = gradient(ctx, -r, -r, r, r, ['#ffd18a', '#b37654', '#ba865c', '#754954']);
  ctx.fill('evenodd');
  toothPath(ctx, r, g.teeth, r * 0.62, -2.15);
  ctx.fillStyle = gradient(ctx, -r, -r, r, r, ['#b48462', '#ba7b55', '#975d4f', '#845747']);
  ctx.fill('evenodd');

  ctx.beginPath();
  ctx.arc(0, 0, r * 0.622, 0, TAU);
  ctx.strokeStyle = '#e5ab73';
  ctx.lineWidth = r * 0.044;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-0.4, -0.7, r * 0.714, 0, TAU);
  ctx.strokeStyle = '#6d454b99';
  ctx.lineWidth = 1.05;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-0.4, -0.95, r * 0.765, 0, TAU);
  ctx.strokeStyle = '#e5af7e8e';
  ctx.lineWidth = 1.35;
  ctx.stroke();

  for (let i = 0; i < g.spokes; i++) {
    ctx.save();
    ctx.rotate(TAU * i / g.spokes);
    const spoke = gradient(ctx, 0, -r * 0.1, 0, r * 0.12, ['#f0b77a', '#b17a5a', '#78504f']);
    polygon(ctx, [{ x: 0, y: -r * 0.11 }, { x: r * 0.63, y: -r * 0.10 }, { x: r * 0.694, y: r * 0.096 },
      { x: 0, y: r * 0.09 }], spoke);
    line(ctx, [{ x: r * 0.23, y: r * 0.048 }, { x: r * 0.59, y: r * 0.052 }], 0.8, '#d9aa794e');
    bolt(ctx, r * 0.67, -r * 0.015, 1.45 + r * 0.012);
    ctx.restore();
  }
  for (let i = 0; i < g.teeth; i++) {
    ctx.save();
    ctx.rotate((i + 0.46) * TAU / g.teeth);
    line(ctx, [{ x: r * 0.91, y: -r * 0.038 }, { x: r * 0.95, y: -r * 0.028 }], 1, '#ffd6a1a4');
    bolt(ctx, r * 0.806, 0, 1.05 + r * 0.009);
    ctx.restore();
  }
  oval(ctx, 1.25, 1.85, r * 0.205, r * 0.205, '#34283c');
  oval(ctx, 0, 0, r * 0.20, r * 0.20, gradient(ctx, -r * 0.2, -r * 0.18, r * 0.2, r * 0.2,
    ['#ffca80', '#c08f62', '#79534e']));
  oval(ctx, 0, 0.2, r * 0.127, r * 0.127, '#ad7251');
  oval(ctx, -0.5, -1, r * 0.102, r * 0.102, '#d99461');
  oval(ctx, 0, 0, r * 0.054, r * 0.052, '#50374a');
  oval(ctx, -0.6, -0.8, r * 0.026, r * 0.020, '#efbc85');
}

const rotors = new WeakMap<DistrictGear, HTMLCanvasElement>();

function rotor(ctx: Brush, gear: DistrictGear, index: number, time: number): void {
  let tile = rotors.get(gear);
  const half = gear.radius + 7;
  if (!tile) {
    tile = document.createElement('canvas');
    tile.width = tile.height = half * 4;
    const brush = tile.getContext('2d');
    if (!brush) return;
    brush.scale(2, 2);
    brush.translate(half, half);
    rotorFace(brush, gear);
    rotors.set(gear, tile);
  }
  ctx.save();
  ctx.translate(gear.x, gear.y);
  ctx.rotate(index * 0.23 + time * gear.speed);
  ctx.drawImage(tile, -half, -half, half * 2, half * 2);
  ctx.restore();
}

function roads(ctx: Brush, path: readonly Point[]): void {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const clay = gradient(ctx, 14, 15, 950, 445, ['#d9a36b', '#bd8d61', '#aa7459', '#bf8c6c']);
  const stone = gradient(ctx, 25, 310, 913, 77, ['#dba977', '#e2b880', '#ebca91', '#d1a578']);
  line(ctx, path.map(p => ({ x: p.x + 2, y: p.y + 5 })), 61, '#231a32b5');
  line(ctx, path, 55, '#5b3b48');
  line(ctx, path, 50, clay);
  line(ctx, path, 44, '#c79a71');
  line(ctx, path.map(p => ({ x: p.x - 0.9, y: p.y - 1.45 })), 39.5, stone);

  for (let i = 0; i < 6700; i++) {
    const p = { x: grain(i, 430) * WIDTH, y: grain(i, 431) * HEIGHT };
    const f = 0.58 + grain(i, 432) * 1.9;
    if (distanceToRoad(path, p) > ROAD_HALF - f) continue;
    oval(ctx, p.x, p.y, f, 0.55 + grain(i, 433) * 0.82,
      i % 3 ? '#97634c50' : '#ffeeac9f', grain(i, 434) * Math.PI);
  }
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const dx = (b.x - a.x) / length;
    const dy = (b.y - a.y) / length;
    for (let d = 28; d < length - 25; d += 16.5) {
      for (const sign of [-1, 1]) {
        const x = a.x + d * dx - sign * dy * 19.5;
        const y = a.y + d * dy + sign * dx * 19.5;
        oval(ctx, x, y, 1.9, 0.75, '#956449bb', Math.atan2(dy, dx));
      }
    }
    for (let d = 61; d < length - 34; d += 79) {
      const p = { x: a.x + d * dx, y: a.y + d * dy };
      if (STOPS.some(stop => Math.hypot(stop.x - p.x, stop.y - p.y) < 41) ||
          Math.hypot(BLOCK.x - p.x, BLOCK.y - p.y) < 29) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(dy, dx));
      line(ctx, [{ x: -2.8, y: -5.1 }, { x: 2.4, y: 0 }, { x: -2.8, y: 5.4 }], 4.9, '#ffe8b08c');
      line(ctx, [{ x: -3.2, y: -5.7 }, { x: 1.8, y: -0.4 }, { x: -3.2, y: 4.6 }], 2.85, '#704c4ab9');
      ctx.restore();
    }
  }
  ctx.restore();
}

function villageSpur(ctx: Brush): void {
  ctx.save();
  ctx.lineCap = 'round';
  const tip = { x: SPUR_GATE.x - 4, y: SPUR_GATE.y };
  const path = [VILLAGE, tip];
  line(ctx, path.map(p => ({ x: p.x + 1.8, y: p.y + 3.6 })), 37, '#251a31ac');
  line(ctx, path, 34.5, '#784652');
  line(ctx, path, 30.5, '#cb8b51');
  line(ctx, path, 25.5, '#e7ad62');
  line(ctx, path.map(p => ({ x: p.x, y: p.y - 1 })), 19.2, '#f3c572');
  for (let i = 0; i < 33; i++) {
    const x = VILLAGE.x + i * (tip.x - VILLAGE.x) / 32;
    line(ctx, [{ x, y: tip.y - 10 }, { x: x + 2.1, y: tip.y - 6.4 }], 0.65, '#fff2bd8d');
    line(ctx, [{ x, y: tip.y + 7 }, { x: x + 2.1, y: tip.y + 10.9 }], 0.72, '#98664d7a');
    if (i % 3 === 0) oval(ctx, x + 0.4, tip.y + 2 + (grain(i, 435) - 0.5) * 5, 1.4, 1, '#e3a561');
  }
  ctx.restore();
}

function stampingCoin(ctx: Brush, x: number, y: number, scale: number): void {
  oval(ctx, x + 0.8, y + 1.25, 5.8 * scale, 3.9 * scale, '#69404c');
  oval(ctx, x - 0.52, y - 0.46, 5.5 * scale, 3.9 * scale, '#d89555');
  oval(ctx, x - 0.55, y - 0.75, 4.85 * scale, 3.1 * scale, '#f1bf78');
  oval(ctx, x - 0.45, y - 0.7, 2.8 * scale, 1.65 * scale, '#d29960');
  oval(ctx, x - 1.25, y - 1.4, 1.2 * scale, 0.7 * scale, '#ffe0a2');
}

function ironChest(ctx: Brush, x: number, y: number, w: number, h: number): void {
  rect(ctx, x + 1.5, y + 2.5, w + 0.8, h + 1.3, '#251b3390');
  rect(ctx, x, y, w, h, '#694857');
  rect(ctx, x + 1.2, y + 1.3, w - 2.4, h - 2.6, '#a87565');
  rect(ctx, x + 1.8, y + 1.8, w - 3.6, h * 0.68, '#ad775f');
  rect(ctx, x + 0.9, y + 1, w - 1.8, 0.85, '#d6a37b');
  for (const dx of [3, w - 3.3]) {
    rect(ctx, x + dx - 0.5, y + 0.7, 1, h - 1.8, '#635367');
    bolt(ctx, x + dx, y + h * 0.62, 0.72);
  }
}

function coinPress(ctx: Brush, p: typeof PRESSES[number], portrait: boolean): void {
  ctx.save();
  upright(ctx, p, portrait);
  ctx.scale(p.scale, p.scale);
  wash(ctx, 5, 12, 58, 36, '#231b35b4');
  ctx.beginPath();
  ctx.roundRect(-40, -23, 82, 53, 5);
  ctx.fillStyle = '#432b42';
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-39, -25, 78, 51, 4);
  ctx.fillStyle = gradient(ctx, -34, -20, 35, 28, ['#cf9b74', '#a77565', '#684858']);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-35, -22, 70, 44, 3);
  ctx.fillStyle = '#684753';
  ctx.fill();
  rect(ctx, -32, -18, 64, 37, '#825259');
  for (const x of [-31, 31]) {
    for (const y of [-19, 19]) bolt(ctx, x, y, 2.55);
    rect(ctx, x - 3.3, -20.5, 6.6, 39, '#643c47');
    rect(ctx, x - 3.3, -20.5, 1.8, 39, '#d59a71');
  }

  // A die set in a sunken bed, with a screw carriage and a long turn arm.
  oval(ctx, 0, 4.8, 20, 18.1, '#3a293e');
  oval(ctx, 0, 2.5, 18.4, 16.4, gradient(ctx, -18, -15, 18, 17,
    ['#e9b785', '#b38066', '#976052', '#724950']));
  oval(ctx, 0.6, 1.9, 12.7, 11.6, '#6b4b59');
  oval(ctx, 0.5, 1.2, 10.8, 9.15, '#b98060');
  oval(ctx, 0, 1.4, 8.9, 6.7, '#d6a06d');
  stampingCoin(ctx, 0.1, 2.4, 1.2);
  for (const x of [-21, 21]) {
    rect(ctx, x - 2.45, -24, 4.9, 20.7, '#70444e');
    rect(ctx, x - 2.45, -24, 1.55, 20.7, '#c18c69');
    oval(ctx, x, -26, 5.4, 2.7, '#d3a079');
  }
  rect(ctx, -23, -26, 46, 6.3, '#6e4651');
  rect(ctx, -23, -27.5, 46, 4.8, '#d5a176');
  oval(ctx, 0, -22, 8.2, 6.2, '#875351');
  rect(ctx, -4.6, -23, 9.2, 10.6, '#ae775c');
  for (let y = -21.6; y < -12; y += 2.5) rect(ctx, -4.8, y, 9.6, 0.9, '#e8b582');
  line(ctx, [{ x: -21, y: -27.5 }, { x: 22, y: -25.5 }], 4.9, '#915b55');
  line(ctx, [{ x: -21, y: -28.8 }, { x: 22, y: -26.8 }], 1.75, '#e9b77e');
  oval(ctx, -21, -28, 4.3, 3.9, '#d59666');
  oval(ctx, 22, -26.6, 3.7, 3.2, '#e9ac6d');

  ironChest(ctx, -21, 17, 21, 13.5);
  for (let i = 0; i < 5; i++) stampingCoin(ctx, -16 + 2.8 * i, 23 - (i % 3) * 1.65, 0.58);
  ironChest(ctx, 12, 16, 19, 12.2);
  for (let i = 0; i < 3; i++) {
    line(ctx, [{ x: 14, y: 18.5 + i * 2.3 }, { x: 24, y: 18.5 + i * 2.3 }], 1.6, '#efb883');
  }
  ctx.restore();
}

function copperRoof(ctx: Brush, w: number, tone: string): void {
  const half = w / 2;
  polygon(ctx, [{ x: -half - 3, y: -8 }, { x: -half + 2, y: -31 }, { x: 0, y: -38 },
    { x: half - 2, y: -29 }, { x: half + 3, y: -7 }], '#4e3447');
  polygon(ctx, [{ x: -half - 1.5, y: -10 }, { x: -half + 4, y: -31 }, { x: 0, y: -37 },
    { x: half - 4, y: -29 }, { x: half + 1.5, y: -10 }], tone);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-half - 2, -9);
  ctx.lineTo(-half + 4, -31);
  ctx.lineTo(0, -37);
  ctx.lineTo(half - 4, -29);
  ctx.lineTo(half + 2, -9);
  ctx.closePath();
  ctx.clip();
  for (let row = 0; row < 7; row++) {
    for (let col = -1; col < 10; col++) {
      const y = -37 + row * 4.4;
      const x = -half - 3 + col * (w + 4) / 9 + row % 2 * 2.1;
      const tile = (w + 4) / 9;
      const value = grain(row * 10 + col, 451);
      rect(ctx, x, y, tile - 0.4, 4.05, value < 0.5 ? '#ffd09451' : '#6539546b');
      rect(ctx, x, y + 3.35, tile - 0.65, 0.68, '#79485894');
    }
  }
  ctx.restore();
  line(ctx, [{ x: -half + 4, y: -30.8 }, { x: 0, y: -36.2 }, { x: half - 3, y: -28.7 }],
    1.2, '#f2bb86');
}

function house(ctx: Brush, p: Point, scale: number, portrait: boolean, color: string): void {
  ctx.save();
  upright(ctx, p, portrait);
  ctx.scale(scale, scale);
  wash(ctx, 5, 12, 43, 27, '#1e1733c7');
  rect(ctx, -25, -14, 50, 37, '#513e4c');
  rect(ctx, -23.6, -12, 47, 34, '#ad826f');
  rect(ctx, -24.6, 17, 49.3, 7.5, '#8b6570');
  rect(ctx, -21.8, 17, 43.3, 1.35, '#cf9c7f');
  for (const x of [-22, -8, 7, 21]) {
    rect(ctx, x, -14, 2.65, 35, '#6a4650');
    rect(ctx, x, -14, 0.9, 35, '#c39172');
  }
  for (const x of [-15, 10]) {
    rect(ctx, x, -0.7, 8.4, 9.6, '#604451');
    wash(ctx, x + 4, 4.6, 11.5, 9.5, '#f7b97370');
    rect(ctx, x + 1.1, 0.1, 6.1, 7.3, '#f5c277');
    rect(ctx, x + 3.7, 0.4, 0.8, 7, '#9d6955');
    rect(ctx, x + 1.4, 3.6, 5.9, 0.72, '#9d6955');
  }
  rect(ctx, -5.5, 4.4, 11.3, 17, '#644751');
  rect(ctx, -3.8, 5.2, 7.9, 15.8, '#8b5c59');
  oval(ctx, 2.3, 13.4, 0.86, 0.8, '#f1bf83');
  copperRoof(ctx, 52, color);
  rect(ctx, 12.5, -33.8, 6, 11.8, '#6e4c51');
  rect(ctx, 12, -34, 7, 3.2, '#b18169');
  rect(ctx, 13.5, -33.3, 3.8, 1.1, '#563d4a');
  ironChest(ctx, -24, 20, 10.9, 7.6);
  ctx.restore();
}

function village(ctx: Brush, portrait: boolean): void {
  wash(ctx, 69, 381, 76, 66, '#eea96661');
  oval(ctx, 65, 350, 42, 30, '#92635276');
  for (let i = 0; i < 80; i++) {
    const x = 27 + grain(i, 460) * 124;
    const y = 346 + grain(i, 461) * 86;
    if (Math.hypot(x - VILLAGE.x, y - VILLAGE.y) < 21) continue;
    oval(ctx, x, y, 0.8 + grain(i, 462) * 3.3, 0.8 + grain(i, 463) * 1.35,
      i % 3 ? '#9b6f659e' : '#d39d7680', (grain(i, 464) - 0.5) * 0.75);
  }
  house(ctx, { x: 49, y: 388 }, 1.10, portrait, '#b7785e');
  house(ctx, { x: 116, y: 389 }, 0.78, portrait, '#8a6e80');
  house(ctx, { x: 157, y: 396 }, 0.62, portrait, '#a9665c');
  for (const point of [{ x: 168, y: 354 }, { x: 27, y: 371 }]) {
    ctx.save();
    upright(ctx, point, portrait);
    wash(ctx, 0, -8.8, 12.5, 15, '#edac626a');
    line(ctx, [{ x: -1, y: 8 }, { x: -1, y: -12 }, { x: 4.5, y: -12 }], 2.1, '#875762');
    oval(ctx, 3.7, -8.6, 3.6, 3.6, '#c8805a');
    oval(ctx, 3.7, -8.6, 2.3, 2.4, '#ffe3a8');
    ctx.restore();
  }
}

function villageDistrict(ctx: Brush, portrait: boolean, art: MintGeometry, trim: string, id: number): void {
  for (const [index, spur] of art.spurs.entries()) {
    const end = spur[spur.length - 1];
    const bank = end.y < HEIGHT / 2 ? -1 : 1;
    const base = end.y + bank * (end.y > 352 ? 55 : 62);
    const color = index === 1 ? '#aa7669' : trim;
    wash(ctx, end.x + 37, base - 8 * bank, 77, 49, '#d99b675d');
    oval(ctx, end.x + 24, base - bank * 4, 57, 24, '#ab7b6363');
    house(ctx, { x: end.x - 15, y: base }, 0.9, portrait, color);
    house(ctx, { x: end.x + 35, y: base + bank * 8 }, 0.7, portrait, index === 0 ? '#a47361' : '#8f7182');
    if (id !== 1) house(ctx, { x: end.x + 76, y: base }, 0.61, portrait, color);
  }
}

function mintGoods(ctx: Brush, portrait: boolean): void {
  for (const [i, p] of [{ x: 224, y: 61 }, { x: 457, y: 57 }, { x: 724, y: 72 },
    { x: 402, y: 281 }, { x: 575, y: 396 }, { x: 815, y: 357 }].entries()) {
    ctx.save();
    upright(ctx, p, portrait);
    ironChest(ctx, -14, -8, 21, 11);
    ironChest(ctx, -3, -1, 19, 10);
    ironChest(ctx, -11, 5, 16, 8.1);
    if (i % 2 === 0) {
      for (let j = 0; j < 5; j++) {
        stampingCoin(ctx, -8 + grain(j + i, 479) * 19, -3 + grain(j + i, 480) * 7, 0.55 - j * 0.04);
      }
    }
    ctx.restore();
  }
}

const MOTES = [
  { x: 215, y: 94 }, { x: 300, y: 61 }, { x: 440, y: 82 }, { x: 486, y: 65 },
  { x: 527, y: 173 }, { x: 615, y: 318 }, { x: 654, y: 204 }, { x: 710, y: 68 },
  { x: 762, y: 78 }, { x: 913, y: 88 }, { x: 182, y: 261 }, { x: 54, y: 222 },
  { x: 112, y: 286 }, { x: 226, y: 426 }, { x: 399, y: 451 }, { x: 528, y: 411 },
  { x: 677, y: 419 }, { x: 781, y: 395 }, { x: 935, y: 406 },
];

function glow(ctx: Brush, time: number): void {
  for (const [i, p] of MOTES.entries()) {
    const intensity = (Math.sin(time * (1.2 + grain(i, 486)) + i * 2.15) + 1) / 2;
    const dx = Math.sin(i + time * 0.7) * 3.5;
    const dy = Math.cos(i * 2 + time) * 2.8;
    oval(ctx, p.x + dx, p.y + dy, 2.7 + 1.5 * intensity, 2.2 + 1.3 * intensity, '#f3a96350');
    oval(ctx, p.x + dx, p.y + dy, 0.9 + 0.45 * intensity, 0.85 + 0.38 * intensity, '#ffcd91b8');
  }
  for (const y of [15, HEIGHT - 15]) {
    for (let i = 0; i < 8; i++) {
      const x = (grain(i, 487) * WIDTH + time * (17 + grain(i, 488) * 6)) % WIDTH;
      oval(ctx, x, y, 7 + grain(i, 489) * 12, 1.05, '#ffe3a29e');
    }
  }
}

/** The mint's permanent features are painted in world coordinates and cached by the board. */
export function drawMint(ctx: Brush, path: readonly Point[], portrait: boolean, id = 3, geometry?: MintGeometry): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, WIDTH, HEIGHT);
  ctx.clip();
  const district = mintDistrict(id);
  if (district) {
    const art = geometry ?? geometryFor(id);
    const plan = districtLayout(id, district, path, art);
    districtGround(ctx, district);
    for (const gear of plan.gears) {
      if (district.style === 'copper' || district.style === 'deep' || district.style === 'vault') trench(ctx, gear);
      gearWell(ctx, gear);
    }
    villageDistrict(ctx, portrait, art, district.trim, id);
    districtRoutes(ctx, district, path, art);
    drawDistrictFurniture(ctx, plan, portrait);
    ctx.restore();
    return;
  }
  courtyard(ctx);
  for (const y of [15, HEIGHT - 15]) conductor(ctx, y);
  for (const gear of GEARS) trench(ctx, gear);
  for (const gear of GEARS) gearWell(ctx, gear);
  for (const p of PRESSES) coinPress(ctx, p, portrait);
  mintGoods(ctx, portrait);
  village(ctx, portrait);
  villageSpur(ctx);
  roads(ctx, path);
  ctx.restore();
}

/** Rotors share a single baked image each. Reduced motion supplies time zero. */
export function drawMintLights(ctx: Brush, time: number, portrait: boolean, id = 3, geometry?: MintGeometry): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, WIDTH, HEIGHT);
  ctx.clip();
  const district = mintDistrict(id);
  if (district) {
    const art = geometry ?? geometryFor(id);
    const plan = districtLayout(id, district, refundBoardPath(id), art);
    for (const [i, gear] of plan.gears.entries()) rotor(ctx, gear, i, time);
    drawDistrictGlints(ctx, plan, time);
    ctx.restore();
    return;
  }
  for (const [i, gear] of GEARS.entries()) rotor(ctx, gear, i, time);
  glow(ctx, time);
  for (const [i, press] of PRESSES.entries()) {
    ctx.save();
    upright(ctx, press, portrait);
    ctx.scale(press.scale, press.scale);
    const pulse = (Math.sin(time * 3.1 + i * 2) + 1) / 2;
    oval(ctx, 0, 1.8, 4 + pulse * 2.4, 2.3 + pulse * 1.4, '#ffd99173');
    oval(ctx, -1, 0.8, 1.4 + pulse * 0.9, 0.8 + pulse * 0.6, '#ffe4aeb1');
    ctx.restore();
  }
  ctx.restore();
}

const paths = new Map<number, readonly Point[]>();

function refundBoardPath(id: number): readonly Point[] {
  let path = paths.get(id);
  if (!path) {
    path = refundBoard(id).map.path;
    paths.set(id, path);
  }
  return path;
}

/** Paint in the regular 960 × 480 coordinates; the chart owns its scaling. */
export function drawMintThumbnail(ctx: Brush, path: readonly Point[], id: number, geometry?: MintGeometry): void {
  drawMint(ctx, path, false, id, geometry);
  drawMintLights(ctx, 0, false, id, geometry);
}
