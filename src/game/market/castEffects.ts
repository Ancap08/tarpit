import type { Point } from '../../sim';

export const PUFF_SECONDS = 0.34;
const GULL_SECONDS = 0.78;
const TAU = 2 * Math.PI;

export function drawPuff(ctx: CanvasRenderingContext2D, at: Point, age: number, guard: boolean): void {
  const progress = age / PUFF_SECONDS;
  ctx.save();
  ctx.globalAlpha = 0.82 * (1 - progress);
  ctx.fillStyle = guard ? '#d9f4ec' : '#f7dfab';
  ctx.strokeStyle = guard ? '#75b7bc' : '#ae754f';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 5; i++) {
    const angle = i * TAU / 5;
    const distance = 4 + (18 + (i % 2) * 5) * progress;
    const radius = 3 - 1.5 * progress;
    ctx.beginPath();
    ctx.arc(at.x + Math.cos(angle) * distance, at.y + Math.sin(angle) * distance, radius, 0, TAU);
    ctx.stroke();
    ctx.fill();
  }
  ctx.restore();
}

/** The signal is decorative. Only a real deck shot at the landing can launch it. */
export function drawGull(
  ctx: CanvasRenderingContext2D, deck: Point, portrait: boolean, age: number | null,
): void {
  if (age !== null && (age < 0 || age >= GULL_SECONDS)) return;
  ctx.save();
  ctx.translate(deck.x - 27, deck.y + 19);
  if (portrait) ctx.rotate(Math.PI / 2);
  if (age !== null) {
    const t = age / GULL_SECONDS;
    ctx.translate(67 * t, -54 * Math.sqrt(t));
    ctx.globalAlpha = Math.min(1, 4 * (1 - t));
  }

  const wing = age === null ? 3 : -12 * Math.cos(7 * TAU * age);
  ctx.fillStyle = '#f9eed5';
  ctx.strokeStyle = '#34484b';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(-1, 0, 8, 3.9, -0.16, 0, TAU);
  ctx.stroke();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-4, 0);
  ctx.quadraticCurveTo(-10, wing, -17, wing - 2);
  ctx.quadraticCurveTo(-12, wing + 5, 1, 2);
  ctx.stroke();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(6, -3.7, 3.3, 0, TAU);
  ctx.stroke();
  ctx.fill();
  ctx.fillStyle = '#e8ad50';
  ctx.beginPath();
  ctx.moveTo(8, -4.7);
  ctx.lineTo(13, -3);
  ctx.lineTo(8, -2.1);
  ctx.fill();
  ctx.restore();
}
