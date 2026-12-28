import type { Point } from '../../sim';
import { grain, line, oval, polygon, wash } from '../market/paint';
import type { Journey } from './cart';

export const REFUND_RECEIPT_SECONDS = 1.12;
const RECEIPT_START = 0.72;
const MARKET = {
  landscape: { receipt: { x: 132, y: 188 }, stalls: [{ x: 58, y: 257 }, { x: 132, y: 257 }, { x: 206, y: 257 }] },
  portrait: { receipt: { x: 220, y: 214 }, stalls: [{ x: 145, y: 182 }, { x: 145, y: 246 }, { x: 82, y: 214 }] },
};
const AWNINGS = [
  { top: '#568e80', drape: '#236157', deep: '#263e47', goods: '#ffd67d' },
  { top: '#c56c74', drape: '#914758', deep: '#50394f', goods: '#f5b56f' },
  { top: '#7593ad', drape: '#456c90', deep: '#324564', goods: '#a6d9a0' },
];

interface ReceiptLabels {
  receipt: string;
  zero: string;
}

function ease(n: number): number {
  return 1 - (1 - Math.min(1, Math.max(0, n))) ** 3;
}

function stand(ctx: CanvasRenderingContext2D, at: Point, portrait: boolean): void {
  ctx.save();
  ctx.translate(at.x, at.y);
  if (portrait) ctx.rotate(Math.PI / 2);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
}

function studs(ctx: CanvasRenderingContext2D, y: number): void {
  for (const x of [-24, 24]) oval(ctx, x, y, 1.8, 1.8, '#ffd08c');
}

function stall(ctx: CanvasRenderingContext2D, at: Point, i: number, open: number, portrait: boolean): void {
  const awning = AWNINGS[i];
  stand(ctx, at, portrait);
  oval(ctx, 0, 4, 31, 9, '#281a2ca6');
  if (open) wash(ctx, 0, -12, 39, 29, '#ffd3956e');
  polygon(ctx, [
    { x: -28, y: -34 }, { x: 27, y: -34 }, { x: 28, y: 2 }, { x: -28, y: 2 },
  ], '#4a3541');
  ctx.fillStyle = open ? '#98644c' : awning.deep;
  ctx.fillRect(-23, -27, 46, 26);
  if (open) {
    for (let k = 0; k < 6; k++) {
      const x = k * 6.6 - 17;
      const height = 5 + (k % 3) * 2.5;
      oval(ctx, x, -5, 4.1, height * 0.56, '#583b40');
      oval(ctx, x, -6.4, 3.7, height * 0.54, awning.goods);
      oval(ctx, x - 0.8, -7.6, 1.25, 1.35, '#fff1ba');
    }
    for (const x of [-19, 18]) {
      oval(ctx, x, -23, 3, 3.5, '#ffe69f');
      wash(ctx, x, -21, 11, 11, '#ffeeaa70');
    }
  }

  // The wooden shutter rolls up to reveal goods only at the funded stalls.
  const shutter = 25 * (1 - open);
  if (shutter > 0.35) {
    ctx.fillStyle = '#8a5b48';
    ctx.fillRect(-24, -27, 48, shutter);
    for (let y = -23; y < -27 + shutter; y += 4.2) {
      line(ctx, [{ x: -22, y }, { x: 22, y }], 1.1, '#5d4042');
    }
    const bottom = -27 + shutter;
    line(ctx, [{ x: -24, y: bottom }, { x: 24, y: bottom }], 2, '#c48b5e');
  }
  ctx.fillStyle = '#ba865f';
  ctx.fillRect(-28, -27, 4, 30);
  ctx.fillRect(24, -27, 4, 30);
  ctx.fillStyle = '#c79466';
  ctx.fillRect(-29, -5, 58, 6);
  ctx.fillStyle = '#824f4c';
  ctx.fillRect(-27, 1, 54, 3);
  studs(ctx, -2);

  polygon(ctx, [
    { x: -33, y: -26 }, { x: -23, y: -42 }, { x: 23, y: -42 }, { x: 33, y: -26 },
  ], awning.top);
  for (let k = 0; k < 3; k++) {
    const top = -23 + 15.5 * k;
    const bottom = -32 + 21.5 * k;
    polygon(ctx, [
      { x: top, y: -42 }, { x: top + 6.2, y: -42 },
      { x: bottom + 9.3, y: -26 }, { x: bottom, y: -26 },
    ], '#ffedc1');
  }
  ctx.fillStyle = awning.drape;
  ctx.fillRect(-33, -26, 66, 4);
  for (let k = 0; k < 7; k++) oval(ctx, k * 9.1 - 27.3, -22, 4.5, 2.4, awning.drape);
  line(ctx, [{ x: -23, y: -42 }, { x: 23, y: -42 }], 1.7, '#f3d590');
  ctx.restore();
}

function receipt(ctx: CanvasRenderingContext2D, at: Point, winAge: number,
  labels: ReceiptLabels, portrait: boolean, reduced: boolean): void {
  if (winAge < RECEIPT_START && !reduced) return;
  stand(ctx, at, portrait);
  const reveal = reduced ? 1 : ease((winAge - RECEIPT_START) / 0.29);
  ctx.globalAlpha = reveal;
  ctx.translate(0, -11 * (1 - reveal));
  oval(ctx, 1, 32, 56, 10, '#302234a4');
  const sheet = ctx.createLinearGradient(0, -33, 0, 34);
  sheet.addColorStop(0, '#fff3c4');
  sheet.addColorStop(0.52, '#eed29a');
  sheet.addColorStop(1, '#cf9c64');
  polygon(ctx, [
    { x: -56, y: -31 }, { x: -42, y: -34 }, { x: 47, y: -32 }, { x: 55, y: -24 },
    { x: 54, y: 30 }, { x: 42, y: 27 }, { x: 30, y: 33 }, { x: 16, y: 28 }, { x: 4, y: 33 },
    { x: -9, y: 29 }, { x: -25, y: 33 }, { x: -42, y: 27 }, { x: -55, y: 31 },
  ], sheet);
  ctx.strokeStyle = '#774951';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = '#9f6d5e';
  ctx.lineWidth = 1;
  ctx.strokeRect(-49, -24, 98, 47);
  ctx.fillStyle = '#7a3f4c';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 10px Inter, sans-serif';
  ctx.fillText(labels.receipt, 0, -15);
  line(ctx, [{ x: -40, y: -6 }, { x: 40, y: -6 }], 1.2, '#b47e5d');

  const seal = winAge - REFUND_RECEIPT_SECONDS;
  if (reduced || seal >= 0) {
    ctx.save();
    const settle = reduced ? 1 : ease(seal / 0.21);
    ctx.translate(0, 8 - 7 * (1 - settle));
    ctx.rotate(-0.055);
    ctx.scale(1 + 0.24 * (1 - settle), 1 + 0.24 * (1 - settle));
    ctx.strokeStyle = '#a64d61';
    ctx.lineWidth = 2;
    ctx.strokeRect(-36, -10, 72, 26);
    ctx.fillStyle = '#90394b';
    ctx.font = 'bold 25px Georgia, serif';
    ctx.fillText(labels.zero, 0, 3);
    ctx.restore();
  }
  for (const side of [-1, 1]) {
    oval(ctx, side * 42, -14, 3.4, 3.4, '#a65968');
    oval(ctx, side * 42 - 0.8, -15, 1.45, 1.5, '#e8a680');
  }
  ctx.restore();
}

function fallingCoins(ctx: CanvasRenderingContext2D, at: Point, age: number, portrait: boolean): void {
  if (age < 0 || age > 0.88) return;
  stand(ctx, at, portrait);
  ctx.globalAlpha = 1 - age / 0.88;
  wash(ctx, 0, 0, 39, 33, '#fff1a079');
  for (let i = 0; i < 17; i++) {
    const x = (grain(i, 45) - 0.5) * (43 + 55 * age);
    const y = (-47 - 31 * grain(i, 46)) * age + (55 + 25 * grain(i, 49)) * age * age;
    const width = 1.1 + 2.8 * Math.abs(Math.cos(i + 12 * age));
    oval(ctx, x, y, width, 3.2, i % 4 ? '#ffd071' : '#f7a483');
  }
  ctx.restore();
}

export function drawRefundFinale(ctx: CanvasRenderingContext2D, journey: Journey, winAge: number,
  labels: ReceiptLabels): void {
  const { receipt: page, stalls } = journey.portrait ? MARKET.portrait : MARKET.landscape;
  const won = winAge >= 0;
  for (const [i, at] of stalls.entries()) {
    const earned = won && i < journey.sacks;
    const age = winAge - (0.15 + i * 0.24);
    const open = earned ? (journey.reduced ? 1 : ease(age / 0.39)) : 0;
    stall(ctx, at, i, open, journey.portrait);
    if (earned && !journey.reduced) fallingCoins(ctx, at, age, journey.portrait);
  }
  if (won) receipt(ctx, page, winAge, labels, journey.portrait, journey.reduced);
}
