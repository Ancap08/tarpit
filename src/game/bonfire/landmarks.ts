import type { Point } from '../../sim/types';
import { grain, line, oval, polygon, TAU, wash, type Brush } from '../market/paint';

export type Attraction = 'paper' | 'bell' | 'torch' | 'mooring' | 'ballroom' | 'feathers' | 'stand' | 'workshop' | 'royal';

export interface Feature extends Point {
  kind: Attraction;
  scale: number;
  radius: number;
  trim: string;
}

function rect(ctx: Brush, x: number, y: number, width: number, height: number, paint: string): void {
  ctx.fillStyle = paint;
  ctx.fillRect(x, y, width, height);
}

function beam(ctx: Brush, x: number, y: number, h: number, gold = false): void {
  rect(ctx, x - 2.5, y + 1.6, 6, h, '#211d35');
  rect(ctx, x - 2.5, y, 5, h, gold ? '#af805d' : '#815b61');
  rect(ctx, x - 2.5, y, 1.4, h, gold ? '#edac6c' : '#bd8272');
}

function shelf(ctx: Brush, x: number, y: number, w: number, h: number): void {
  rect(ctx, x + 1, y + 2, w, h, '#291e34c9');
  rect(ctx, x, y, w, h, '#885560');
  rect(ctx, x, y + 0.5, w, 1.5, '#d79b71');
  for (let i = 1; i < w - 2; i += 3) rect(ctx, x + i, y + h - 3, 1, 1.6, '#d79b718e');
}

function paperShop(ctx: Brush, trim: string): void {
  oval(ctx, 0, 15, 40, 19, '#8e5e575e');
  rect(ctx, -31, -15, 62, 17, '#613f54');
  beam(ctx, -29, -18, 38);
  beam(ctx, 28, -18, 39);
  for (let i = 0; i < 11; i++) {
    const x = -33 + i * 6;
    polygon(ctx, [{ x: x + 1, y: -27 }, { x: x + 7, y: -27 }, { x: x + 6, y: -7 }, { x, y: -7 }],
      i % 2 ? '#e5aa72' : trim);
    oval(ctx, x + 3, -7, 3, 2.4, i % 2 ? '#c48a64' : '#6c4762');
  }
  shelf(ctx, -29, -2, 58, 22);
  for (let i = 0; i < 9; i++) {
    const x = -24 + 5.8 * i;
    const y = 4 + grain(i, 201) * 3.4;
    oval(ctx, x, y + 3, 1.7, 4.5, i % 3 ? '#da774f' : '#d7ac7a', 0.19);
    line(ctx, [{ x: x - 1.3, y: y + 2 }, { x: x + 1.3, y: y + 2.7 }], 0.8, '#ffe2a0');
  }
  for (const [x, y] of [[-35, 18], [25, 20], [8, 23]]) shelf(ctx, x, y, 11, 7);
  wash(ctx, 12, -7, 21, 19, '#f5a35d56');
}

function bellTower(ctx: Brush, trim: string): void {
  oval(ctx, 1, 21, 29, 13, '#282437b9');
  oval(ctx, 0, 18, 25, 10, '#a27e6a');
  oval(ctx, 0, 16, 22, 7.6, '#786665');
  beam(ctx, -19, -27, 45, true);
  beam(ctx, 19, -27, 45, true);
  line(ctx, [{ x: -19, y: -21 }, { x: 19, y: -21 }], 6, '#473049');
  line(ctx, [{ x: -18, y: -23 }, { x: 18, y: -23 }], 1.7, '#ab7765');
  rect(ctx, -0.7, -22, 1.5, 11, '#c49b72');
  const bronze = ctx.createLinearGradient(-13, -5, 16, 14);
  bronze.addColorStop(0, '#fdda8d');
  bronze.addColorStop(0.42, '#ba8a61');
  bronze.addColorStop(1, '#7c5660');
  oval(ctx, 0, 0, 13.5, 13, '#523b4d');
  oval(ctx, -0.8, -1, 11.7, 11.6, bronze);
  oval(ctx, 0, 0.2, 6.5, 6.4, '#ddaf75');
  oval(ctx, 0, 0.9, 3.1, 3.15, '#bd875d');
  polygon(ctx, [{ x: -27, y: -25 }, { x: 0, y: -47 }, { x: 27, y: -25 }, { x: 10, y: -27 }, { x: -11, y: -25 }], trim);
  line(ctx, [{ x: -24, y: -27 }, { x: 0, y: -46 }, { x: 25, y: -26 }], 1.4, '#e6ad85');
  oval(ctx, 0, -46, 2.3, 2.3, '#ffda90');
  for (const x of [-16, 16]) oval(ctx, x, -24.5, 1.8, 1.7, '#ffd387');
}

function torchGate(ctx: Brush, trim: string): void {
  oval(ctx, 0, 18, 31, 10, '#815f6272');
  for (const x of [-20, 20]) {
    beam(ctx, x, -25, 47, true);
    oval(ctx, x, 21, 5, 2.4, '#ae7b61');
    oval(ctx, x, -26, 3.4, 2, '#e9ac6a');
    wash(ctx, x, -24, 12, 16, '#ffd29871');
  }
  ctx.strokeStyle = '#b58665';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-19, -24);
  ctx.quadraticCurveTo(0, -48, 19, -24);
  ctx.stroke();
  for (const x of [-15, -6, 6, 15]) {
    const y = -35 + x * x / 27;
    polygon(ctx, [{ x: x - 3, y }, { x: x + 3, y }, { x, y: y + 13 }], trim);
    oval(ctx, x, y, 1.15, 1.3, '#ffd289');
  }
}

function mooring(ctx: Brush, trim: string): void {
  oval(ctx, 1, 10, 22, 12, '#1724369e');
  oval(ctx, 0, 3, 17, 9, '#374154');
  oval(ctx, 0, 1, 16, 8, '#927a70');
  oval(ctx, 0, -1, 13, 6.8, '#c7a080');
  beam(ctx, -7, -23, 24, true);
  line(ctx, [{ x: -8, y: -21 }, { x: 5, y: -24 }], 2.3, '#ba8d73');
  wash(ctx, 4, -16, 29, 22, '#f0c98866');
  oval(ctx, 5, -16.5, 4.1, 5.5, trim);
  oval(ctx, 5, -16.5, 3.1, 4.2, '#ffe8a7');
  for (const r of [5.5, 4]) {
    ctx.beginPath();
    ctx.ellipse(3, 1, r, r * 0.57, 0, 0, TAU);
    ctx.strokeStyle = '#e6b883';
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }
}

function ballroom(ctx: Brush, trim: string): void {
  oval(ctx, 0, 18, 67, 35, '#221a35bb');
  oval(ctx, 0, 15, 62, 33, '#7e5957');
  oval(ctx, 0, 12, 58, 32, '#c38d6c');
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 12, 53, 28, 0, 0, TAU);
  ctx.clip();
  for (let col = -6; col <= 6; col++) {
    for (let row = -3; row <= 3; row++) {
      const x = col * 10;
      const y = 12 + row * 9.4;
      polygon(ctx, [{ x, y: y - 6 }, { x: x + 8, y }, { x, y: y + 6 }, { x: x - 8, y }],
        (col + row) % 2 ? '#9d665b' : '#aa7869');
    }
  }
  wash(ctx, 0, 8, 53, 32, '#f2bf7c84');
  ctx.restore();
  for (const x of [-45, 43]) {
    beam(ctx, x, -18, 40, true);
    oval(ctx, x, 20, 2.8, 2.4, '#eab77e');
  }
  polygon(ctx, [{ x: -51, y: -14 }, { x: -35, y: -43 }, { x: 35, y: -43 }, { x: 52, y: -15 }], trim);
  for (let i = 0; i < 14; i++) {
    const x = -50 + 7.2 * i;
    polygon(ctx, [{ x: x * 0.69, y: -43 }, { x: (x + 6.5) * 0.69, y: -43 }, { x: x + 7, y: -14 }, { x, y: -14 }],
      i % 2 ? '#d5a47e' : '#776a8f');
    oval(ctx, x + 3.6, -13.8, 3.6, 2.6, i % 2 ? '#c89072' : '#503e6c');
  }
  for (let i = 0; i <= 10; i++) {
    const x = -45 + i * 8.8;
    const y = -13 + 6 * Math.sin(i * Math.PI / 10);
    oval(ctx, x, y, 2.2, 2.6, '#dfa275');
    oval(ctx, x - 0.6, y - 0.7, 1.4, 1.6, '#ffe3a5');
  }
}

function plume(ctx: Brush, x: number, y: number, angle: number, paint: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = paint;
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.bezierCurveTo(-3.4, -4, -5.3, -11.6, 1.4, -20);
  ctx.bezierCurveTo(5.9, -16.8, 7.3, -7, 0, 2);
  ctx.fill();
  line(ctx, [{ x: -0.8, y: 5 }, { x: 1, y: -16 }], 0.7, '#eee2d2a8');
  for (let y = -13; y < -2; y += 3) {
    line(ctx, [{ x: -1.9, y: y - 1.3 }, { x: 0.9, y }, { x: 3.6, y: y - 0.7 }], 0.58, '#563b6e83');
  }
  ctx.restore();
}

function feathers(ctx: Brush, trim: string): void {
  paperShop(ctx, trim);
  const paints = ['#b598cf', '#e5afa5', '#92c4c6', '#b4a2da'];
  for (let i = 0; i < 8; i++) {
    plume(ctx, -26 + i * 7, 15, (grain(i, 241) - 0.5) * 0.78, paints[i % paints.length]);
  }
  for (let i = 0; i < 4; i++) plume(ctx, 24 + i * 2.7, 27, 0.5 + i * 0.24, paints[i % paints.length]);
}

function grandstand(ctx: Brush, trim: string): void {
  oval(ctx, 2, 15, 56, 29, '#182137c8');
  polygon(ctx, [{ x: -49, y: -20 }, { x: 49, y: -20 }, { x: 43, y: 27 }, { x: -43, y: 27 }], '#553b53');
  for (let i = 0; i < 5; i++) {
    const width = 94 - i * 2.4;
    const y = -19 + i * 8.6;
    shelf(ctx, -width / 2, y, width, 5.5);
    for (let j = 0; j < 11; j++) {
      if (grain(i * 11 + j, 258) < 0.19) continue;
      const x = -width / 2 + 4.9 + j * (width - 10) / 10;
      oval(ctx, x, y + 0.5, 2.8, 2.45, grain(i * 11 + j, 259) < 0.46 ? trim : '#b48b80');
      oval(ctx, x - 0.9, y - 0.3, 1.2, 0.91, '#d1b39b91');
    }
  }
  for (const x of [-45, 45]) beam(ctx, x, -24, 47);
  polygon(ctx, [{ x: -54, y: -19 }, { x: -42, y: -39 }, { x: 42, y: -39 }, { x: 54, y: -19 }], trim);
  line(ctx, [{ x: -51, y: -20 }, { x: 51, y: -20 }], 2.5, '#d9a477');
  for (let i = 0; i < 9; i++) {
    const x = -44 + i * 11;
    line(ctx, [{ x: x * 0.84, y: -38 }, { x, y: -20 }], 0.9, '#fff5ca5b');
    polygon(ctx, [{ x: x - 2, y: -19 }, { x: x + 3.5, y: -19 }, { x: x + 0.6, y: -10.7 }], '#edbf82');
  }
}

function workshop(ctx: Brush, trim: string): void {
  paperShop(ctx, trim);
  for (let i = 0; i < 3; i++) {
    const x = i * 17 - 17;
    const y = 1 + i % 2 * 3;
    polygon(ctx, [{ x: x - 6, y: y + 5 }, { x: x - 8, y: y - 5 }, { x: x - 4, y }, { x, y: y - 10 },
      { x: x + 3, y }, { x: x + 7, y: y - 4 }, { x: x + 6, y: y + 5 }], '#eab57f');
    line(ctx, [{ x: x - 5, y: y + 4 }, { x: x + 5, y: y + 4 }], 0.6, '#925e66');
  }
  for (let i = 0; i < 4; i++) {
    const x = -6 + i * 6;
    rect(ctx, x, 21, 5, 8, '#b78473');
    rect(ctx, x + 0.5, 22, 4, 1.1, '#f1bf89');
  }
}

function royalBooth(ctx: Brush, trim: string): void {
  oval(ctx, 0, 14, 43, 23, '#22233ab9');
  oval(ctx, 0, 14, 38, 20, '#9b795e');
  oval(ctx, 0, 13, 34, 18, '#bb9072');
  oval(ctx, 0, 13, 29, 15, '#713c54');
  for (const x of [-27, -13, 13, 27]) beam(ctx, x, -8, 36, true);
  oval(ctx, 0, -8, 38, 17, '#623b55');
  for (let i = 0; i < 9; i++) {
    const x = -36 + i * 8;
    const y = -9 + 8 * Math.sin((i + 0.5) * Math.PI / 9);
    ctx.fillStyle = i % 2 ? '#e3ad76' : trim;
    ctx.beginPath();
    ctx.moveTo((i - 4.5) * 0.9, -42);
    ctx.quadraticCurveTo(x * 0.3, -22, x, y);
    ctx.quadraticCurveTo(x + 4, y + 6, x + 8, y);
    ctx.quadraticCurveTo((x + 8) * 0.3, -22, (i - 3.5) * 0.9, -42);
    ctx.closePath();
    ctx.fill();
    oval(ctx, x + 4, y + 1.7, 1.5, 1.55, '#ffe1a6');
  }
  oval(ctx, 0, -41, 4, 2.65, '#bd825c');
  oval(ctx, -0.6, -44, 2.5, 2.65, '#ffd899');
  const runner = [{ x: -9, y: 16 }, { x: 9, y: 16 }, { x: 14, y: 38 }, { x: -15, y: 38 }];
  polygon(ctx, runner, '#ad526b');
  line(ctx, [{ x: -8, y: 17 }, { x: -13.7, y: 37 }, { x: 12.9, y: 37 }, { x: 8, y: 17 }], 1.4, '#edb97b');
}

const art: Record<Attraction, (ctx: Brush, trim: string) => void> = {
  paper: paperShop, bell: bellTower, torch: torchGate, mooring, ballroom,
  feathers, stand: grandstand, workshop, royal: royalBooth,
};

export function drawFeature(ctx: Brush, feature: Feature, portrait: boolean): void {
  ctx.save();
  ctx.translate(feature.x, feature.y);
  if (portrait) ctx.rotate(Math.PI / 2);
  ctx.scale(feature.scale, feature.scale);
  wash(ctx, 5, 12, feature.radius / feature.scale + 8, 34, '#14182bc2');
  art[feature.kind](ctx, feature.trim);
  ctx.restore();
}
