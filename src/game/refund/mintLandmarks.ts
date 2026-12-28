import type { Point } from '../../sim/types';
import { grain, line, oval, polygon, TAU, wash, type Brush } from '../market/paint';

export type LandmarkKind = 'shelter' | 'scale' | 'guard' | 'rookery' | 'feathers' | 'arcade' | 'bell' | 'penny' | 'exchange';

export interface Landmark extends Point {
  kind: LandmarkKind;
  radius: number;
  scale: number;
  trim: string;
}

function rect(ctx: Brush, x: number, y: number, w: number, h: number, tone: string | CanvasGradient): void {
  ctx.fillStyle = tone;
  ctx.fillRect(x, y, w, h);
}

function gradient(ctx: Brush, x1: number, y1: number, x2: number, y2: number, a: string, b: string): CanvasGradient {
  const paint = ctx.createLinearGradient(x1, y1, x2, y2);
  paint.addColorStop(0, a);
  paint.addColorStop(1, b);
  return paint;
}

function masonry(ctx: Brush, x: number, y: number, w: number, h: number, tone: string): void {
  rect(ctx, x + 2, y + 3, w, h, '#2b2935a7');
  rect(ctx, x, y, w, h, '#5f5361');
  rect(ctx, x + 1.25, y + 1.5, w - 2.5, h - 3, tone);
  for (let row = 1; row < h / 5; row++) {
    const py = y + row * 5;
    line(ctx, [{ x, y: py }, { x: x + w, y: py }], 0.8, '#5946507e');
    for (let col = 1; col < w / 7; col++) {
      const px = x + col * 7 - row % 2 * 3.6;
      line(ctx, [{ x: px, y: py - 4.5 }, { x: px, y: py }], 0.73, '#5946507e');
    }
  }
  rect(ctx, x + 1.25, y + 1.5, w - 2.5, 1.1, '#f5cfae87');
}

function timber(ctx: Brush, x: number, y: number, h: number): void {
  rect(ctx, x + 1.3, y + 1.3, 5, h, '#3e3543');
  rect(ctx, x, y, 4.6, h, '#997361');
  rect(ctx, x + 0.1, y, 1.2, h, '#e0ae86');
}

function roof(ctx: Brush, x: number, y: number, w: number, h: number, trim: string): void {
  polygon(ctx, [{ x: x - 3, y: y + h }, { x: x + 4, y }, { x: x + w - 4, y: y - 3 },
    { x: x + w + 4, y: y + h }], '#534555');
  polygon(ctx, [{ x: x - 1.5, y: y + h - 1 }, { x: x + 4, y: y + 1.5 }, { x: x + w - 4, y: y - 1 },
    { x: x + w + 2.2, y: y + h - 1 }], trim);
  line(ctx, [{ x: x + 4, y: y + 1.1 }, { x: x + w - 5, y: y - 1 }], 1.4, '#f7c397b1');
  for (let row = 5; row < h - 2; row += 4.1) {
    line(ctx, [{ x: x + 5 - h * 0.06 * row / h, y: y + row }, { x: x + w - 5 + row / h * 5, y: y + row }],
      0.94, '#42334c60');
    for (let col = 1; col < w / 7; col++) {
      const tileX = x + col * 7 - Math.round(row * 0.24) % 2 * 2.6;
      rect(ctx, tileX, y + row - 3.5, 0.85, 3.2, '#f1bf9991');
    }
  }
}

function windowLight(ctx: Brush, x: number, y: number, w: number, h: number): void {
  rect(ctx, x, y, w, h, '#51424e');
  wash(ctx, x + w / 2, y + h / 2, w * 1.35, h, '#f9b9746b');
  rect(ctx, x + 1.25, y + 1.3, w - 2.5, h - 2.6, '#f0c483');
  rect(ctx, x + w / 2 - 0.5, y + 0.5, 1, h - 1.5, '#91674f');
  rect(ctx, x + 0.6, y + h / 2 - 0.3, w - 1.2, 0.85, '#91674f');
}

function shelter(ctx: Brush, trim: string): void {
  oval(ctx, 2, 14, 48, 20, '#45424a78');
  masonry(ctx, -37, 5, 74, 19, '#b09178');
  masonry(ctx, -32, -16, 64, 30, '#b89c88');
  timber(ctx, -35, -16, 37);
  timber(ctx, 29, -17, 38);
  rect(ctx, -13, -11, 26, 27, '#5f4f55');
  rect(ctx, -11, 8, 22, 3, '#bb987a');
  windowLight(ctx, -28, -4, 10, 12);
  windowLight(ctx, 18, -4, 10, 12);
  roof(ctx, -39, -36, 78, 27, trim);
  for (const x of [-23, 22]) {
    line(ctx, [{ x, y: 14 }, { x, y: 24 }], 2.2, '#8b6c59');
    oval(ctx, x, 12, 3, 2.65, '#ebc48b');
  }
}

function coin(ctx: Brush, x: number, y: number, r: number): void {
  oval(ctx, x + 0.6, y + 1.2, r, r * 0.68, '#865742');
  oval(ctx, x, y, r, r * 0.65, '#f3c079');
  oval(ctx, x - 0.2, y - 0.2, r * 0.66, r * 0.41, '#d49862');
  line(ctx, [{ x: x - r * 0.4, y: y - r * 0.2 }, { x: x + r * 0.3, y: y + r * 0.16 }],
    0.49, '#f3d09b');
}

function countingScale(ctx: Brush, trim: string): void {
  oval(ctx, 1, 13, 55, 23, '#4c2e3b87');
  masonry(ctx, -43, -4, 86, 29, '#91655e');
  masonry(ctx, -43, -8, 86, 7, '#bf9473');
  rect(ctx, -39, -6, 77, 1.2, '#edd0a0');
  timber(ctx, -2.3, -35, 37);
  line(ctx, [{ x: -31, y: -27 }, { x: 28, y: -30 }], 3.1, '#dcaa66');
  oval(ctx, 0, -32, 4.7, 4.8, '#f1c382');
  for (const x of [-30, 28]) {
    line(ctx, [{ x, y: -29 }, { x: x - 7, y: -10 }, { x: x + 6, y: -10 }, { x, y: -29 }], 0.9, '#cda079');
    oval(ctx, x, -10, 9, 3.5, '#b77f58');
    oval(ctx, x - 0.35, -10.7, 7.4, 1.9, '#efd098');
  }
  rect(ctx, -22, 6, 43, 12, trim);
  rect(ctx, -20, 7, 39, 0.8, '#ecc999');
  for (let i = 0; i < 11; i++) {
    coin(ctx, -34 + grain(i, 524) * 67, 1.1 + grain(i, 525) * 14, 2.3 + grain(i, 526) * 2.9);
  }
}

function guardHouse(ctx: Brush, trim: string): void {
  masonry(ctx, -37, -26, 75, 53, '#a3a0a1');
  masonry(ctx, -42, -13, 14, 39, '#8f909c');
  masonry(ctx, 28, -13, 14, 39, '#8f909c');
  for (const x of [-39, -27, -15, -3, 9, 21, 33]) masonry(ctx, x, -27, 7.5, 8, '#b6aba1');
  rect(ctx, -30, -10, 60, 3, '#c3aa9c');
  ctx.beginPath();
  ctx.roundRect(-11, -9, 22, 32, [11, 11, 2, 2]);
  ctx.fillStyle = '#4e5061';
  ctx.fill();
  for (const x of [-23, 19]) windowLight(ctx, x, -6, 6, 14);
  for (const x of [-43, 42]) {
    timber(ctx, x, -31, 35);
    polygon(ctx, [{ x: x + 3, y: -29 }, { x: x + 3, y: -12 }, { x: x + 15, y: -19 }], trim);
    oval(ctx, x + 4.3, -24.1, 1.8, 1.7, '#e5ba80');
  }
  for (const x of [-24, 22]) {
    polygon(ctx, [{ x: x - 7, y: 14 }, { x: x + 7, y: 14 }, { x: x + 5, y: 24 }, { x, y: 30 },
      { x: x - 5, y: 24 }], '#655561');
    polygon(ctx, [{ x: x - 5.6, y: 15 }, { x: x + 5.6, y: 15 }, { x: x + 4.1, y: 23 }, { x, y: 27 },
      { x: x - 4.4, y: 23 }], trim);
    oval(ctx, x, 20, 2.1, 2.1, '#ecbf81');
  }
}

function rookery(ctx: Brush, trim: string): void {
  oval(ctx, 0.5, 18, 44, 20, '#2638458a');
  for (const x of [-24, 21]) {
    masonry(ctx, x - 14, -31, 28, 62, '#8b9ea4');
    roof(ctx, x - 17, -42, 33, 25, trim);
    for (const y of [-13, 5, 22]) {
      oval(ctx, x, y, 6.4, 6.5, '#4c5c68');
      oval(ctx, x, y + 0.9, 4.6, 4.7, '#2e465b');
      oval(ctx, x - 1.6, y + 1.8, 2, 1.6, '#d3c1a2');
      line(ctx, [{ x: x - 5, y: y + 4.8 }, { x: x + 6, y: y + 4.8 }], 1.1, '#d8d4bc');
    }
  }
  timber(ctx, -17, 4, 13);
  timber(ctx, 13, 4, 13);
  line(ctx, [{ x: -15, y: 6 }, { x: 15, y: 6 }], 3.2, '#bca891');
}

function feather(ctx: Brush, x: number, y: number, rotation: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 1);
  ctx.bezierCurveTo(-4.5, -6, -4.9, -14, 2, -22);
  ctx.bezierCurveTo(7.2, -16, 7.2, -4, 0, 1);
  ctx.fill();
  line(ctx, [{ x: -1, y: 5 }, { x: 1.8, y: -17 }], 0.77, '#ffd7adad');
  for (let dy = -13; dy < 0; dy += 3.8) {
    line(ctx, [{ x: -2, y: dy - 1 }, { x: 0, y: dy + 0.9 }, { x: 3.2, y: dy }], 0.63, '#6f4c747e');
  }
  ctx.restore();
}

function featherShop(ctx: Brush, trim: string): void {
  oval(ctx, 1, 15, 51, 20, '#4b365186');
  timber(ctx, -39, -22, 45);
  timber(ctx, 35, -22, 46);
  masonry(ctx, -39, 4, 78, 18, '#ad7f7c');
  rect(ctx, -39, 3.8, 78, 2.2, '#e1b38d');
  for (let i = 0; i < 12; i++) {
    const x = i * 7.2 - 43;
    polygon(ctx, [{ x: x + 4, y: -34 }, { x: x + 11, y: -34 }, { x: x + 7.2, y: -11 }, { x, y: -11 }],
      i % 2 ? '#f2c59b' : trim);
    oval(ctx, x + 3.6, -10.9, 3.6, 2.75, i % 2 ? '#d1a282' : '#734e74');
  }
  const plumes = ['#ca9ccb', '#748ba8', '#b7a1d4', '#dfa69f'];
  for (let i = 0; i < 11; i++) {
    feather(ctx, -32 + i * 6, 7, (grain(i, 548) - 0.5) * 0.8, plumes[i % plumes.length]);
  }
  for (let i = 0; i < 3; i++) feather(ctx, 31 + 2.3 * i, 25, 0.25 + i * 0.37, plumes[i]);
}

function arcade(ctx: Brush, trim: string): void {
  for (const x of [-29, -9, 9, 29]) {
    masonry(ctx, x - 4.6, -15, 9.2, 32, '#b3a286');
    masonry(ctx, x - 6.4, 15, 12.8, 4.5, '#cbb292');
  }
  for (const x of [-19, 0, 19]) {
    ctx.beginPath();
    ctx.ellipse(x, -12, 10, 11.6, 0, Math.PI, TAU);
    ctx.strokeStyle = '#654e59';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.strokeStyle = '#ccb18f';
    ctx.lineWidth = 3.1;
    ctx.stroke();
    oval(ctx, x, -24, 1.7, 2.15, '#f0d0a7');
  }
  roof(ctx, -37, -41, 74, 14, trim);
}

function bellTower(ctx: Brush, trim: string): void {
  masonry(ctx, -21, -36, 42, 78, '#9d8792');
  masonry(ctx, -24, 34, 48, 10, '#b29b9f');
  rect(ctx, -14, -30, 28, 27, '#4f415c');
  const metal = gradient(ctx, -10, -32, 12, -6, '#f3bf7b', '#99694e');
  polygon(ctx, [{ x: -4, y: -29 }, { x: 5, y: -29 }, { x: 9, y: -13 }, { x: 13, y: -10 },
    { x: -13, y: -10 }, { x: -9, y: -13 }], metal);
  oval(ctx, 0, -10.2, 12, 2.75, '#d9a86e');
  oval(ctx, 0, -8.5, 3.2, 2.7, '#b78254');
  oval(ctx, 0, 11, 11.3, 11.3, '#6d5366');
  oval(ctx, 0, 10.5, 9.4, 9.4, '#d7ac82');
  oval(ctx, 0, 10.5, 7.5, 7.5, '#645568');
  for (let i = 0; i < 8; i++) {
    const t = i * TAU / 8;
    oval(ctx, Math.cos(t) * 5.7, 10.5 + Math.sin(t) * 5.7, 0.8, 0.75, '#e4c28f');
  }
  line(ctx, [{ x: -3.4, y: 6 }, { x: 0, y: 10.5 }, { x: 4.4, y: 9 }], 1.35, '#f2d0a1');
  roof(ctx, -28, -49, 56, 18, trim);
  oval(ctx, 0, -50, 3, 3, '#f0bc79');
}

function lastPenny(ctx: Brush, trim: string): void {
  oval(ctx, 3, 17, 46, 23, '#302838bd');
  oval(ctx, 0, 14, 43, 20, '#9b827e');
  oval(ctx, 0, 10, 39, 18, '#765d6a');
  oval(ctx, 0, 9, 35, 15, '#413545');
  wash(ctx, 0, -5, 43, 38, '#e1ad6f77');
  for (const x of [-20, 20]) timber(ctx, x, -9, 30);
  polygon(ctx, [{ x: -21, y: 9 }, { x: -17, y: -4 }, { x: 18, y: -4 }, { x: 22, y: 9 }],
    '#926357');
  oval(ctx, 0, -8, 18.5, 21, '#926445', 0.13);
  oval(ctx, -0.7, -9.2, 16.5, 19.45, gradient(ctx, -15, -21, 14, 9, '#ffdf9b', '#b57e4a'), 0.13);
  oval(ctx, -0.8, -9.3, 12.3, 14.8, '#d2995a', 0.13);
  oval(ctx, -1.5, -9.9, 10.2, 12.4, '#f0ba77', 0.13);
  polygon(ctx, [{ x: -8, y: -5 }, { x: -9, y: -14 }, { x: -4, y: -10 }, { x: -1, y: -17 },
    { x: 3, y: -10 }, { x: 8, y: -14 }, { x: 7, y: -5 }], trim);
  line(ctx, [{ x: -8, y: -3.2 }, { x: 7, y: -3.2 }], 1.2, '#ffe3a5');
}

function exchange(ctx: Brush, trim: string): void {
  oval(ctx, 1, 19, 66, 26, '#2f2a3a8f');
  masonry(ctx, -55, 12, 110, 16, '#af9b8a');
  masonry(ctx, -48, -28, 96, 49, '#b8a599');
  for (const x of [-44, -23, -3, 17, 37]) {
    masonry(ctx, x, -23, 8, 42, '#d1b3a0');
    masonry(ctx, x - 1, 19, 10, 5, '#b99787');
  }
  for (const x of [-34, -13, 7, 27]) {
    rect(ctx, x, -14, 8, 29, '#75636f');
    windowLight(ctx, x + 1, -8, 6, 12);
  }
  roof(ctx, -53, -47, 106, 23, trim);
  polygon(ctx, [{ x: -18, y: -36 }, { x: 0, y: -52 }, { x: 18, y: -36 }], '#c69b73');
  polygon(ctx, [{ x: -15, y: -36 }, { x: 0, y: -49 }, { x: 15, y: -36 }], '#8c6466');
  oval(ctx, 0, -42, 4.1, 3.6, '#eed296');
}

const draw: Record<LandmarkKind, (ctx: Brush, trim: string) => void> = {
  shelter, scale: countingScale, guard: guardHouse, rookery, feathers: featherShop,
  arcade, bell: bellTower, penny: lastPenny, exchange,
};

export function drawMintLandmark(ctx: Brush, feature: Landmark, portrait: boolean): void {
  ctx.save();
  ctx.translate(feature.x, feature.y);
  if (portrait) ctx.rotate(Math.PI / 2);
  ctx.scale(feature.scale, feature.scale);
  wash(ctx, 6, 19, feature.radius / feature.scale + 11, 35, '#302735a1');
  draw[feature.kind](ctx, feature.trim);
  ctx.restore();
}
