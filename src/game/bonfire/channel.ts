import type { Point, Rect } from '../../sim/types';
import { grain, line, oval, type Brush } from '../market/paint';

function bank(water: Rect, side: number, y: number): number {
  const edge = side === 0 ? water.x : water.x + water.width;
  return edge + Math.sin(y * 0.027 + side * 2.1) * 2.6 + Math.sin(y * 0.057) * 1.25;
}

function channelShape(ctx: Brush, water: Rect, inset: number): void {
  ctx.beginPath();
  ctx.moveTo(bank(water, 0, -8) + inset, -8);
  for (let y = -8; y <= water.height + 8; y += 8) ctx.lineTo(bank(water, 0, y) + inset, y);
  for (let y = water.height + 8; y >= -8; y -= 8) ctx.lineTo(bank(water, 1, y) - inset, y);
  ctx.closePath();
}

export function drawChannel(ctx: Brush, water: Rect): void {
  const { x, width, height } = water;
  const depth = ctx.createLinearGradient(x, 0, x + width, 0);
  depth.addColorStop(0, '#69b7ac');
  depth.addColorStop(0.12, '#428e9a');
  depth.addColorStop(0.43, '#28536d');
  depth.addColorStop(0.76, '#276979');
  depth.addColorStop(0.92, '#4c969e');
  depth.addColorStop(1, '#82bbab');
  for (const [inset, color] of [[-7, '#172738'], [-3, '#817b86'], [0, depth]] as const) {
    channelShape(ctx, water, inset);
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.save();
  ctx.clip();
  for (let i = 0; i < 140; i++) {
    const px = x + grain(i, 302) * width;
    const py = grain(i, 303) * height;
    oval(ctx, px, py, 0.4 + grain(i, 304) * 0.8, 1.5 + grain(i, 305) * 7,
      i % 3 ? '#8fc8c982' : '#14294389', -0.09);
  }
  ctx.restore();
  for (let i = 0; i < 80; i++) {
    const side = i % 2;
    const y = grain(i, 308) * height;
    const px = bank(water, side, y) + (side ? 2.8 : -2.8);
    oval(ctx, px, y, 1.35 + grain(i, 309) * 1.2, 1.5 + grain(i, 310) * 1.7,
      i % 3 ? '#b2a7a097' : '#536f7491', 0.5);
    if (i % 7 === 0) {
      line(ctx, [{ x: px - 3, y: y - 4 }, { x: px, y }, { x: px + 1.3, y: y - 5.1 }], 0.95, '#88a6968c');
    }
  }
}

export function channelCrossings(routes: readonly (readonly Point[])[], water: Rect): number[] {
  const crossings = new Set<number>();
  for (const route of routes) {
    for (let i = 1; i < route.length; i++) {
      const a = route[i - 1];
      const b = route[i];
      if (a.y === b.y && Math.min(a.x, b.x) <= water.x && Math.max(a.x, b.x) >= water.x + water.width) {
        crossings.add(a.y);
      }
    }
  }
  return [...crossings];
}

export function drawChannelBridge(ctx: Brush, water: Rect, y: number): void {
  const x = water.x - 7;
  const w = water.width + 14;
  ctx.fillStyle = '#23314395';
  ctx.fillRect(x, y - 19, w + 2, 48);
  ctx.fillStyle = '#624c54';
  ctx.fillRect(x, y - 24, w, 48);
  const timber = ctx.createLinearGradient(0, y - 22, 0, y + 22);
  timber.addColorStop(0, '#d3a176');
  timber.addColorStop(1, '#99685d');
  ctx.fillStyle = timber;
  ctx.fillRect(x + 1, y - 21, w - 2, 42);
  for (let offset = 2; offset < w - 3; offset += 6.5) {
    ctx.fillStyle = '#573b4880';
    ctx.fillRect(x + offset, y - 23, 1.2, 46);
    ctx.fillStyle = '#ffe2b07e';
    ctx.fillRect(x + offset + 1.1, y - 22, 0.7, 44);
    oval(ctx, x + offset + 3.5, y - 9 + grain(Math.round(offset), 311) * 25, 0.85, 2.3, '#7351518c');
  }
  for (const rail of [y - 23, y + 23]) {
    line(ctx, [{ x: x - 2, y: rail }, { x: x + w + 2, y: rail }], 3.7, '#744f53');
    line(ctx, [{ x, y: rail - 1.3 }, { x: x + w, y: rail - 1.3 }], 1.25, '#d4a579');
    for (const px of [x + 2, x + w / 2, x + w - 2]) {
      oval(ctx, px, rail + 0.7, 3.7, 3.3, '#6d4d53');
      oval(ctx, px - 0.5, rail - 0.6, 2.95, 2.55, '#dfae7e');
    }
  }
}

export function drawChannelGlints(ctx: Brush, water: Rect, crossings: readonly number[], time: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 36; i++) {
    const x = water.x + 7 + (water.width - 14) * grain(i, 318);
    const y = (grain(i, 319) * water.height + time * (9.5 + 5.2 * grain(i, 320))) % water.height;
    if (crossings.some(row => Math.abs(row - y) < 34)) continue;
    const w = 1 + 4.2 * grain(i, 321);
    const amount = 0.62 + 0.38 * Math.sin(time * 2.1 + i);
    oval(ctx, x, y, 0.6 + amount * 0.43, w * amount, i % 5 ? '#aee4d895' : '#f4cd9cbe', -0.09);
  }
  ctx.restore();
}
