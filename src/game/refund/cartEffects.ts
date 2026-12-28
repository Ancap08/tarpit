import type { Point } from '../../sim';
import { grain, line, oval, polygon, TAU, wash } from '../market/paint';
import type { Journey } from './cart';

const LAUNCH_SECONDS = 1.18;
const THEFT_SECONDS = 1.05;
const ARRIVAL_SECONDS = 0.84;
const COINS = Array.from({ length: 20 }, (_, i) => ({
  x: (grain(i, 21) - 0.5) * 56,
  y: 13 + grain(i, 28) * 24,
  turn: grain(i, 31) * TAU,
  speed: 34 + grain(i, 33) * 95,
  radius: 2.1 + grain(i, 37) * 2.7,
  delay: i % 5 * 0.034,
}));

function place(ctx: CanvasRenderingContext2D, at: Point, portrait: boolean): void {
  ctx.save();
  ctx.translate(at.x, at.y);
  if (portrait) ctx.rotate(Math.PI / 2);
}

function active(age: number, duration: number): boolean {
  return age >= 0 && age < duration;
}

function coin(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, turn: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn * 0.36);
  ctx.scale(Math.max(0.24, Math.abs(Math.cos(turn))), 1);
  oval(ctx, 0, 0, radius, radius, '#7b492a');
  oval(ctx, 0, -0.35, radius - 0.55, radius - 0.5, '#ffc75d');
  oval(ctx, -radius * 0.22, -radius * 0.23, radius * 0.4, radius * 0.34, '#ffefa9');
  ctx.restore();
}

function ring(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, ink: string, width: number): void {
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.55, 0, 0, TAU);
  ctx.strokeStyle = ink;
  ctx.lineWidth = width;
  ctx.stroke();
}

export function drawLaunch(ctx: CanvasRenderingContext2D, s: Journey): void {
  const age = s.launchAge;
  const start = s.route[0];
  if (!start || !active(age, LAUNCH_SECONDS)) return;
  const dx = s.portrait ? s.at.y - start.y : s.at.x - start.x;
  const dy = s.portrait ? start.x - s.at.x : s.at.y - start.y;
  place(ctx, start, s.portrait);
  ctx.globalAlpha = 1 - age / LAUNCH_SECONDS;
  wash(ctx, 0, 0, 36, 32, '#ffd76d9e');
  ring(ctx, 0, 0, s.reduced ? 24 : 18 + age * 32, '#ffe59d', 2.8);
  if (!s.reduced) {
    for (const c of COINS) {
      if (age < c.delay) continue;
      const rise = Math.min(1, (age - c.delay) * 1.32);
      const pull = rise * (2 - rise);
      // Lift the coins from either side of the road, keeping the sacks in view.
      const x = (c.x * 2.3 + Math.sign(c.x) * 19) * (1 - pull) + dx * pull;
      const y = c.y * 1.8 * (1 - pull) + (dy - 29) * pull - 48 * Math.sin(rise * Math.PI);
      ctx.globalAlpha = (1 - age / LAUNCH_SECONDS) * (1 - Math.max(0, (rise - 0.8) * 4));
      coin(ctx, x, y, c.radius * 1.45, c.turn + age * 14);
    }
  }
  ctx.restore();
}

function hat(ctx: CanvasRenderingContext2D, x: number, y: number, spin: number, size: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.scale(size, size);
  polygon(ctx, [
    { x: -16, y: 1 }, { x: -12, y: -5 }, { x: -6, y: -3 }, { x: 0, y: -13 },
    { x: 7, y: -3 }, { x: 15, y: -5 }, { x: 17, y: 3 }, { x: 5, y: 9 }, { x: -7, y: 8 },
  ], '#443142');
  ctx.strokeStyle = '#e5ae6c';
  ctx.lineWidth = 1.7;
  ctx.stroke();
  oval(ctx, 2, 0, 7.8, 3.9, '#72506a');
  oval(ctx, 2, -0.5, 3.3, 1.5, '#a86770');
  ctx.restore();
}

export function drawTheft(ctx: CanvasRenderingContext2D, s: Journey): void {
  const age = s.theftAge;
  if (!active(age, THEFT_SECONDS)) return;
  place(ctx, s.theftAt ?? s.at, s.portrait);
  ctx.globalAlpha = 1 - age / THEFT_SECONDS;
  const fall = s.reduced ? 0 : age;
  ring(ctx, 0, 0, 27 + fall * 27, '#ffe2a3', 3);
  ring(ctx, 0, 0, 33 + fall * 31, '#fa705e', 3.8);
  if (!s.reduced) {
    wash(ctx, 0, -9, 39, 33, '#fe806c69');
    for (const c of COINS) {
      const dx = Math.cos(c.turn);
      const dy = Math.sin(c.turn);
      const x = dx * (7 + c.speed * age);
      const y = -21 + dy * c.speed * age - 57 * age + 105 * age * age;
      coin(ctx, x, y, c.radius, c.turn + age * 23);
    }
    hat(ctx, -8 - age * 66, -23 - 147 * age + 152 * age * age, -age * 8.1, 0.89);
    hat(ctx, 12 + age * 48, -20 - 114 * age + 138 * age * age, age * 6.2, 0.67);
  } else {
    hat(ctx, -24, -10, -0.19, 0.74);
    coin(ctx, 26, -12, 4.6, 0.32);
  }
  ctx.restore();
}

export function drawArrival(ctx: CanvasRenderingContext2D, s: Journey): void {
  const age = s.arrivalAge;
  if (!active(age, ARRIVAL_SECONDS)) return;
  place(ctx, s.at, s.portrait);
  const success = s.delivered && s.sacks > 0;
  ctx.globalAlpha = 0.9 * (1 - age / ARRIVAL_SECONDS);
  wash(ctx, 0, -4, 55, 36, success ? '#fff098a4' : '#a9ffdc54');
  ring(ctx, 0, 0, s.reduced ? 37 : 25 + age * 44, success ? '#ffedaa' : '#b0fff0', 2.8);
  if (success && !s.reduced) {
    for (const c of COINS.slice(0, 12)) {
      const t = age - c.delay;
      if (t < 0) continue;
      const x = c.x + c.x * t;
      const y = -36 - t * c.speed + 75 * t * t;
      coin(ctx, x, y, c.radius, c.turn + age * 12);
    }
  }
  ctx.restore();
}

function villager(ctx: CanvasRenderingContext2D, x: number, y: number, coat: string,
  cap: string, angle: number): void {
  ctx.save();
  ctx.translate(x, y);
  oval(ctx, 0, 1, 10, 3.4, '#382034a6');
  oval(ctx, 0, -9, 6.4, 9, coat);
  line(ctx, [{ x: -2, y: -3 }, { x: -4, y: 1 }], 3, '#62403b');
  line(ctx, [{ x: 3, y: -3 }, { x: 5, y: 1 }], 3, '#62403b');
  const hand = { x: Math.cos(angle) * 12, y: -15 + Math.sin(angle) * 10 };
  line(ctx, [{ x: 5, y: -13 }, hand], 3.9, coat);
  oval(ctx, hand.x, hand.y, 2.2, 2.2, '#f6ca9b');
  oval(ctx, 0, -20, 5.7, 5.8, '#f1c094');
  oval(ctx, -0.5, -24, 6.1, 3, cap);
  oval(ctx, 1, -22.5, 7.9, 1.5, cap);
  ctx.restore();
}

export function drawWelcome(ctx: CanvasRenderingContext2D, s: Journey): void {
  const age = s.arrivalAge;
  const approach = s.reduced || !Number.isFinite(age) ? 0 : 1 - Math.min(1, age / 0.64);
  const wave = s.reduced || !active(age, 1.5) ? 0 : Math.sin(age * 14) * 0.75;
  place(ctx, s.at, s.portrait);
  villager(ctx, -44 - 9 * approach, -1, '#479984', '#d59054', -0.63 + wave);
  villager(ctx, 40 + 10 * approach, -6, '#a96264', '#eba75d', -2.56 + wave);
  villager(ctx, 32 + 10 * approach, -27, '#658893', '#b37158', -2.22 - wave);
  ctx.restore();
}
