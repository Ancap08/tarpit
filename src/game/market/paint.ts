import type { Point } from '../../sim/types';

export type Brush = CanvasRenderingContext2D;
export type Pigment = string | CanvasGradient;

export const TAU = Math.PI * 2;

export function grain(index: number, salt = 0): number {
  const mixed = Math.imul(index + 1, 0x1f123bb5) ^ Math.imul(salt + 1, 0x6c50b47c);
  // Decorrelate the two axes so grass and ripples don't fall into stripes.
  const bits = Math.imul(mixed ^ (mixed >>> 16), 0x85ebca6b);
  return ((bits ^ (bits >>> 13)) >>> 0) / 0x100000000;
}

export function oval(ctx: Brush, x: number, y: number, rx: number, ry: number, color: Pigment, angle = 0): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, TAU);
  ctx.fill();
}

export function line(ctx: Brush, points: readonly Point[], width: number, color: Pigment): void {
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (const p of points.slice(1)) ctx.lineTo(p.x, p.y);
  ctx.stroke();
}

export function polygon(ctx: Brush, points: readonly Point[], color: Pigment): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (const p of points.slice(1)) ctx.lineTo(p.x, p.y);
  ctx.closePath();
  ctx.fill();
}

export function wash(ctx: Brush, x: number, y: number, rx: number, ry: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  const paint = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  paint.addColorStop(0, color);
  paint.addColorStop(1, 'transparent');
  oval(ctx, 0, 0, 1, 1, paint);
  ctx.restore();
}
