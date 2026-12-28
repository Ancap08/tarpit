import type { Point, Rect } from '../../sim/types';
import { grain, line, oval, polygon, TAU, wash, type Brush } from './paint';

export type Landmark = 'slipway' | 'workshop' | 'fishStall' | 'guardCamp' | 'potteryYard' | 'customs' | 'pavilion';

function rectangle(ctx: Brush, x: number, y: number, width: number, height: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width, height);
}

function fish(ctx: Brush, x: number, y: number, size: number, angle: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  polygon(ctx, [{ x: 4, y: 0 }, { x: 9, y: -3.7 }, { x: 8.6, y: 3.7 }], '#44768a');
  oval(ctx, 0, 0, 6, 2.6, '#709baa');
  oval(ctx, -1, 0.65, 4.7, 1.4, '#c3e3da');
  oval(ctx, -4, -0.4, 0.85, 0.85, '#293d47');
  ctx.restore();
}

function crate(ctx: Brush, x: number, y: number, width: number, height: number, empty = false): void {
  rectangle(ctx, x + 1.5, y + 2.4, width + 1, height, '#3729278a');
  rectangle(ctx, x, y, width, height, '#785333');
  rectangle(ctx, x + 1.5, y + 1.5, width - 3, height - 5, empty ? '#523b31' : '#ab784a');
  rectangle(ctx, x, y, width, 1.4, '#e0b379');
  rectangle(ctx, x, y + height - 3.5, width, 1.2, '#d3a772');
  for (let rib = 3; rib < width - 2; rib += 5) rectangle(ctx, x + rib, y + height - 3, 0.65, 2.7, '#4e3729');
}

function pitchedRoof(ctx: Brush, half: number, peak: number, edge: number, color: string, bright: string): void {
  polygon(ctx, [{ x: -half, y: edge }, { x: -half + 4, y: peak }, { x: half - 4, y: peak - 2 },
    { x: half + 4, y: edge + 3 }], '#433937');
  polygon(ctx, [{ x: -half + 1, y: edge - 2 }, { x: -half + 5, y: peak + 1 }, { x: half - 6, y: peak - 1 },
    { x: half + 2, y: edge + 1 }], color);
  line(ctx, [{ x: -half + 5, y: peak + 2 }, { x: half - 6, y: peak }], 2, bright);
  for (let i = 0; i < 7; i++) {
    const x = -half + 10 + i * (half * 2 - 17) / 7;
    line(ctx, [{ x, y: peak + 2 }, { x: x - 1 + i * 0.8, y: edge }], 0.9, '#221d294c');
  }
  for (let row = peak + 8; row < edge - 2; row += 6) {
    line(ctx, [{ x: -half + 4, y: row }, { x: half - 2, y: row }], 1, '#ffe7b23d');
  }
}

function slipway(ctx: Brush): void {
  oval(ctx, 0, 5, 44, 30, '#beab6b77');
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.translate(-21 + i * 22, i % 2 ? 12 : -5);
    ctx.rotate(0.48);
    oval(ctx, 2, 3, 8.8, 24, '#34402f85');
    oval(ctx, 0, 0, 8.5, 22.2, i % 2 ? '#536c75' : '#79513b');
    oval(ctx, 0, -0.9, 6.7, 20, i % 2 ? '#83a5a4' : '#be8a51');
    oval(ctx, 0, -0.9, 4.6, 17.4, i % 2 ? '#394857' : '#614236');
    line(ctx, [{ x: -3.5, y: -5 }, { x: 3.8, y: -5 }], 2.4, '#d1ab73');
    line(ctx, [{ x: -4.3, y: 7 }, { x: 4.3, y: 7 }], 2.4, '#d1ab73');
    line(ctx, [{ x: 5, y: 15 }, { x: 11, y: -11 }], 1.8, '#d4ab66');
    ctx.restore();
  }
  crate(ctx, -8, 28, 16, 8, true);
}

function workshop(ctx: Brush): void {
  rectangle(ctx, -31, -10, 65, 32, '#523e39');
  rectangle(ctx, -29, -7, 61, 26, '#ae8663');
  for (const x of [-28, -11, 8, 29]) rectangle(ctx, x, -12, 3, 34, '#654f46');
  rectangle(ctx, -10, -7, 18, 26, '#3c363b');
  pitchedRoof(ctx, 34, -31, -5, '#675d70', '#bca6b9');
  crate(ctx, -44, 16, 18, 12, true);
  crate(ctx, 27, 22, 16, 11);
  ctx.strokeStyle = '#734926';
  ctx.lineWidth = 3.5;
  for (const x of [-23, 20, 34]) {
    ctx.beginPath();
    ctx.moveTo(x - 6, 19);
    ctx.quadraticCurveTo(x + 10, 8, x - 1, 0);
    ctx.stroke();
    line(ctx, [{ x: x - 6, y: 19 }, { x: x - 1, y: 0 }], 0.75, '#f3d6a2');
  }
}

function fishStall(ctx: Brush): void {
  rectangle(ctx, -56, -22, 112, 58, '#685847');
  rectangle(ctx, -54, -23, 108, 56, '#c29869');
  for (let x = -53; x < 54; x += 7) {
    rectangle(ctx, x, -22, 0.85, 55, '#6d4d3b8e');
    rectangle(ctx, x + 1, -22, 0.65, 55, '#edd1a17e');
  }
  rectangle(ctx, -49, -10, 98, 27, '#413e3a');
  rectangle(ctx, -47, -9, 94, 26, '#697b7d');
  for (let i = 0; i < 18; i++) {
    fish(ctx, (i % 9) * 10.4 - 42, Math.floor(i / 9) * 10 + 0.5, 0.65, -0.32 + grain(i, 127) * 0.6);
  }
  rectangle(ctx, -49, 16, 98, 2, '#edcd99');
  for (const x of [-50, 48]) rectangle(ctx, x, -23, 2.6, 49, '#74503c');
  for (let i = 0; i < 14; i++) {
    const x = -51 + i * 7.3;
    const paint = i % 2 ? '#efdbac' : '#367c7d';
    polygon(ctx, [{ x: x + 2, y: -38 }, { x: x + 9.3, y: -38 }, { x: x + 7.3, y: -8 }, { x, y: -8 }], paint);
    oval(ctx, x + 3.7, -8, 3.7, 3.2, i % 2 ? '#d6b080' : '#286267');
    rectangle(ctx, x + 2, -38, 7, 1.6, '#fff0c29d');
  }
  crate(ctx, -50, 21, 21, 13, true);
  crate(ctx, 36, 20, 19, 12);
  fish(ctx, -40, 25, 0.85, 0.32);
  fish(ctx, -40, 31, 0.73, -0.09);
}

function guardCamp(ctx: Brush): void {
  oval(ctx, 7, 7, 44, 34, '#b0a77985');
  polygon(ctx, [{ x: -30, y: 18 }, { x: -27, y: -15 }, { x: -7, y: -33 }, { x: 16, y: -28 }, { x: 32, y: 17 }], '#554f42');
  polygon(ctx, [{ x: -28, y: 14 }, { x: -8, y: -31 }, { x: 16, y: -28 }, { x: 30, y: 13 }], '#a6a36b');
  polygon(ctx, [{ x: -28, y: 14 }, { x: -8, y: -31 }, { x: 3, y: 13 }], '#cbc48b');
  polygon(ctx, [{ x: -6, y: -21 }, { x: -11, y: 13 }, { x: 2, y: 13 }], '#4a503c');
  line(ctx, [{ x: -31, y: 25 }, { x: -8, y: -32 }, { x: 16, y: -29 }, { x: 33, y: 18 }], 0.9, '#dfd098');
  oval(ctx, 16, 22, 8, 7, '#5f4737');
  for (let i = 0; i < 7; i++) {
    oval(ctx, 16 + Math.cos(i) * 8, 22 + Math.sin(i) * 6, 2.4, 1.8, '#aca58e');
  }
  oval(ctx, 16, 21, 4, 3.2, '#b85c37');
  oval(ctx, 15, 20, 2.2, 1.6, '#ffc085');
  crate(ctx, -27, 24, 14, 9);
}

function potteryYard(ctx: Brush): void {
  oval(ctx, 0, 4, 48, 38, '#d3a7767d');
  oval(ctx, -10, 7, 28, 25, '#7557435f');
  oval(ctx, -14, -1, 26, 24, '#7e4f38');
  const dome = ctx.createRadialGradient(-24, -12, 1, -14, -4, 27);
  dome.addColorStop(0, '#d6a079');
  dome.addColorStop(0.64, '#b77d5b');
  dome.addColorStop(1, '#8d5240');
  oval(ctx, -15, -5, 25, 23, dome);
  oval(ctx, -9, 12, 13, 7.6, '#5c3b35');
  oval(ctx, -9, 13.7, 9, 3.3, '#4a2e2e');
  oval(ctx, -11, 14.7, 5, 1.9, '#da7e46');
  for (let i = 0; i < 11; i++) {
    const x = 14 + grain(i + 11, 135) * 25;
    const y = -23 + i * 5.1;
    const paint = ['#b96e49', '#cc9972', '#527c78'][i % 3];
    oval(ctx, x + 1.2, y + 2.2, 7.1, 4.4, '#66473485');
    oval(ctx, x, y, 6.4, 5.2, paint);
    oval(ctx, x, y - 3, 4.2, 2.9, '#ebbd8b');
    oval(ctx, x, y - 3.2, 3.1, 1.8, '#6e453a');
  }
}

function customs(ctx: Brush): void {
  rectangle(ctx, -38, -15, 78, 44, '#655148');
  rectangle(ctx, -36, -12, 74, 38, '#b7aa87');
  for (let row = 0; row < 8; row++) {
    for (let x = -34 + row % 2 * 4; x < 34; x += 8) {
      rectangle(ctx, x, -10 + row * 4.6, 7.2, 3.8, grain(x + row + 50, 133) < 0.4 ? '#a3967f' : '#c3b798');
    }
  }
  rectangle(ctx, -12, -8, 24, 34, '#4a433c');
  rectangle(ctx, -9, -4, 18, 30, '#796b51');
  rectangle(ctx, -8, -4, 1.1, 29, '#ac956d');
  oval(ctx, 5.5, 15.6, 1.65, 1.65, '#e0b155');
  pitchedRoof(ctx, 42, -36, -9, '#8d624c', '#d5a275');
  for (const x of [-24, 24]) {
    rectangle(ctx, x - 6, 0, 12, 13, '#60564a');
    rectangle(ctx, x - 4, 2, 8, 8, '#f4ce83');
    rectangle(ctx, x - 0.4, 2, 1, 8, '#9a7854');
  }
  oval(ctx, 0, -15, 11, 11, '#584637');
  oval(ctx, 0, -16, 9, 9, '#c59549');
  oval(ctx, 0, -16, 6.8, 6.8, '#7c4f37');
  line(ctx, [{ x: -4, y: -14 }, { x: -5, y: -19 }, { x: -2, y: -16 }, { x: 0, y: -21 },
    { x: 3, y: -16 }, { x: 5, y: -19 }, { x: 4, y: -14 }, { x: -4, y: -14 }], 1.15, '#f1cb75');
  crate(ctx, 31, 24, 17, 10);
  crate(ctx, -37, 23, 15, 11);
}

function pavilion(ctx: Brush): void {
  oval(ctx, 1, 12, 44, 33, '#c39a626b');
  oval(ctx, 1, 14, 38, 28, '#55473d');
  oval(ctx, 0, 12, 37, 26.8, '#bea16f');
  oval(ctx, 0, 13, 31, 22, '#8e6047');
  for (const x of [-29, -12, 12, 29]) {
    rectangle(ctx, x - 2, -8, 4, 41, '#67503f');
    rectangle(ctx, x - 1.5, -8, 1.4, 41, '#f1ca75');
    oval(ctx, x, 27, 2.2, 2.8, '#bb7851');
  }
  oval(ctx, 0, -13, 42, 21, '#502d3e');
  for (let i = 0; i < 9; i++) {
    const x = -40.5 + i * 9;
    const y = -10.5 + Math.sin((i + 0.5) * Math.PI / 9) * 7;
    ctx.fillStyle = i % 2 ? '#f0ce7d' : '#aa4655';
    ctx.beginPath();
    ctx.moveTo(-2, -47);
    ctx.quadraticCurveTo(x * 0.39, -23, x, y);
    ctx.quadraticCurveTo(x + 4.5, y + 6, x + 9, y);
    ctx.quadraticCurveTo(x * 0.34 + 3, -23, 1, -47);
    ctx.closePath();
    ctx.fill();
  }
  oval(ctx, 0, -46, 4.2, 3.2, '#b98544');
  oval(ctx, -1.2, -50, 2, 2.8, '#ffe19d');
  for (const x of [-32, -19, -6, 7, 20, 33]) oval(ctx, x, -3 + Math.cos(x * 0.08) * 6, 1.9, 2.2, '#fff0a6');
}

const scenery: Record<Landmark, (ctx: Brush) => void> = {
  slipway, workshop, fishStall, guardCamp, potteryYard, customs, pavilion,
};

export function drawLandmark(ctx: Brush, kind: Landmark, p: Point, scale: number, portrait: boolean): void {
  ctx.save();
  ctx.translate(p.x, p.y);
  if (portrait) ctx.rotate(Math.PI / 2);
  ctx.scale(scale, scale);
  wash(ctx, 8, 18, kind === 'fishStall' ? 65 : 49, 38, '#23372eb3');
  scenery[kind](ctx);
  ctx.restore();
}

export function fishLadder(ctx: Brush, water: Rect): void {
  const x = water.x + 3;
  const y = water.y + water.height - 153;
  ctx.save();
  ctx.translate(x, y);
  polygon(ctx, [{ x: -7, y: 0 }, { x: 17, y: 4 }, { x: 37, y: 103 }, { x: 10, y: 130 }, { x: -2, y: 114 }], '#314948');
  polygon(ctx, [{ x: 2, y: 2 }, { x: 13, y: 7 }, { x: 34, y: 101 }, { x: 12, y: 125 }, { x: 4, y: 111 }], '#6b8271');
  polygon(ctx, [{ x: 4, y: 6 }, { x: 10, y: 6 }, { x: 27, y: 99 }, { x: 13, y: 119 }, { x: 10, y: 108 }], '#4f8589');
  for (let i = 0; i < 8; i++) {
    const x = Math.min(20, i * 2.4) - Math.max(0, i - 5) * 2.3;
    const y = i * 14.5 + 8;
    line(ctx, [{ x: x - 4, y: y + 2 }, { x: x + 10, y }], 4, '#aaac90');
    line(ctx, [{ x: x - 2, y: y + 4.6 }, { x: x + 8, y: y + 3 }], 1.2, '#d0e3cb');
    oval(ctx, x + 11, y - 1, 3.3, 2.8, '#59685a');
  }
  ctx.restore();
}

export function mudflats(ctx: Brush, water: Rect): void {
  ctx.save();
  ctx.translate(water.x + water.width - 17, water.y + water.height - 98);
  oval(ctx, 7, 12, 35, 74, '#588a7f8c', 0.06);
  oval(ctx, 7, 9, 29, 62, '#b1b390', 0.06);
  oval(ctx, 8, 4, 24, 53, '#c9bc8e', 0.15);
  oval(ctx, 10, 0, 18, 48, '#b5aa7d', 0.23);
  for (let i = 0; i < 35; i++) {
    const x = grain(i, 140) * 34 - 13;
    const y = grain(i, 141) * 83 - 37;
    oval(ctx, x, y, 0.8 + i % 3, 0.9, i % 2 ? '#e2d2a3' : '#938365');
  }
  ctx.restore();
}

export function tidePost(ctx: Brush, p: Point, tide: number, portrait: boolean): void {
  ctx.save();
  ctx.translate(p.x, p.y);
  if (portrait) ctx.rotate(Math.PI / 2);
  oval(ctx, 1, 11, 13, 6, '#1d45558f');
  rectangle(ctx, -4, -26, 9, 38, '#665944');
  rectangle(ctx, -4, -26, 2, 38, '#e4c997');
  for (let i = 0; i < 5; i++) rectangle(ctx, -3, i * 6 - 22, 7, 1.6, i % 2 ? '#bf6645' : '#fff1c7');
  oval(ctx, 0, -27, 5.2, 2.7, '#e6c791');
  const height = 6 - tide * 25;
  rectangle(ctx, -8, height - 2, 18, 4, '#503f34');
  rectangle(ctx, -7, height - 2, 16, 1.5, '#fce298');
  polygon(ctx, [{ x: 7, y: height }, { x: 19, y: height - 6 }, { x: 19, y: height + 6 }],
    tide > 0.5 ? '#b9eaad' : '#f3b076');
  ctx.restore();
}

export function gulls(ctx: Brush, water: Rect, seconds: number, portrait: boolean): void {
  for (let i = 0; i < 3; i++) {
    const x = water.x + water.width - 54 + Math.cos(seconds * 0.43 + i * 0.8) * 20 + i * 17;
    const y = water.y + water.height - 81 + Math.sin(seconds * 0.55 + i * 0.76) * 23 + i * 15;
    const rise = Math.sin(seconds * 4.6 + i) * 5;
    ctx.save();
    ctx.translate(x, y);
    if (portrait) ctx.rotate(Math.PI / 2);
    oval(ctx, 5, 13, 8, 2.7, '#2f524e4b');
    line(ctx, [{ x: -10, y: -rise - 2 }, { x: -3, y: -3 }, { x: 0, y: 0 }, { x: 3, y: -3 },
      { x: 10, y: -rise - 2 }], 3.2, '#fbebcf');
    oval(ctx, -10, -rise - 2, 1.3, 1.25, '#454c53');
    oval(ctx, 10, -rise - 2, 1.3, 1.25, '#454c53');
    oval(ctx, 0, 0, 2.4, 2.8, '#f4e1bd');
    ctx.restore();
  }
}

export function quayLantern(ctx: Brush, p: Point, portrait: boolean, lit: boolean): void {
  ctx.save();
  ctx.translate(p.x, p.y);
  if (portrait) ctx.rotate(Math.PI / 2);
  if (lit) {
    wash(ctx, 2, -12, 36, 36, '#ff9c2bc9');
    wash(ctx, 1, -16, 12, 12, '#fff395ef');
  }
  oval(ctx, 1, 9, 5, 2.8, '#312d49a0');
  rectangle(ctx, -0.8, -16, 2.6, 26, '#674e43');
  rectangle(ctx, -2.3, -21, 6.4, 10, '#5a4e49');
  rectangle(ctx, -1.3, -20, 4.4, 7.2, lit ? '#fff0b0' : '#c49d79');
  polygon(ctx, [{ x: -3.7, y: -21 }, { x: 1, y: -25 }, { x: 5.7, y: -21 }], '#633f3e');
  if (lit) oval(ctx, 1, -16, 3, 4.2, '#fff7bd');
  ctx.restore();
}

export function royalBarge(ctx: Brush, water: Rect): void {
  ctx.save();
  ctx.translate(water.x + water.width * 0.49, water.y + water.height - 67);
  ctx.rotate(Math.PI / 2);
  oval(ctx, 4, 6, 70, 24, '#21253798');
  oval(ctx, 0, 0, 61, 20, '#473043');
  oval(ctx, 0, 0, 59, 18.5, '#c09156');
  oval(ctx, 0, 0, 56, 16, '#752c43');
  oval(ctx, 0, -1, 52, 13.4, '#aa785a');
  for (let x = -46; x < 50; x += 6) {
    line(ctx, [{ x, y: -10.6 }, { x, y: 8 }], 0.9, '#71473f');
  }
  for (let x = -44; x <= 44; x += 11) {
    for (const side of [-1, 1]) {
      oval(ctx, x, 13.3 * side, 2, 1.5, '#eec169');
    }
  }
  const cloth = ctx.createLinearGradient(-32, 0, 24, 0);
  cloth.addColorStop(0, '#6f314d');
  cloth.addColorStop(0.42, '#b75c68');
  cloth.addColorStop(1, '#692e4a');
  polygon(ctx, [{ x: -32, y: -10 }, { x: 23, y: -10 }, { x: 29, y: 8 }, { x: -29, y: 8 }], cloth);
  for (const row of [-9, 8]) {
    line(ctx, [{ x: -30, y: row }, { x: 26, y: row }], 1.6, '#ecc477');
    for (let x = -28; x < 26; x += 9) oval(ctx, x, row, 1.2, 1.7, '#f2d28c');
  }
  line(ctx, [{ x: 26, y: -1 }, { x: 48, y: -1 }], 2.7, '#c49669');
  oval(ctx, 48, -1, 3, 3, '#e4bb76');
  polygon(ctx, [{ x: 47, y: -1 }, { x: 60, y: -7 }, { x: 57, y: 4 }], '#a94056');
  ctx.restore();
}

export function floatingWig(ctx: Brush, water: Rect, seconds: number, portrait: boolean): void {
  const y = water.y + Math.min(water.height - 30, 129 + seconds * 40);
  const x = water.x + water.width * 0.37 + Math.sin(seconds * 2.4) * 5;
  ctx.save();
  ctx.translate(x, y);
  if (portrait) ctx.rotate(Math.PI / 2);
  ctx.rotate(Math.sin(seconds * 1.6) * 0.17);
  ctx.scale(1.35, 1.35);
  ctx.strokeStyle = '#e0d0a287';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 2, 21, 11, -0.13, 0, TAU);
  ctx.stroke();
  oval(ctx, 2, 2.8, 14, 8, '#283646');
  oval(ctx, 0, -3, 11, 7.5, '#cebdac');
  oval(ctx, 0, -4, 8.8, 6.5, '#fae7ca');
  for (const side of [-1, 1]) {
    for (let curl = 0; curl < 3; curl++) {
      oval(ctx, side * (6 + curl * 2.3), curl * 2.4 - 1, 4.8, 3.7, '#ead9c8');
      oval(ctx, side * (6 + curl * 2.3) - 0.9, curl * 2.4 - 1.8, 2.4, 1.8, '#fff5df');
      oval(ctx, side * (6 + curl * 2.3) + 0.8, curl * 2.4 - 0.8, 0.9, 0.65, '#ba9e95');
    }
  }
  oval(ctx, 0, 4, 2.7, 2.4, '#752f49');
  ctx.restore();
}
