import type { Point } from '../../sim';
import { oval, TAU, wash } from '../market/paint';
import { drawArrival, drawLaunch, drawTheft, drawWelcome } from './cartEffects';

export interface Journey {
  portrait: boolean;
  reduced: boolean;
  time: number;
  at: Point;
  angle: number;
  route: readonly Point[];
  stops: readonly Point[];
  sacks: number;
  moving: boolean;
  distance: number;
  launchAge: number;
  theftAge: number;
  theftAt?: Point | null;
  arrivalAge: number;
  delivered: boolean;
}

const GOLD = '#ffd585';
const EDGE = '#543222';
const SYNC_COLOR = '#b5fff4';

function faceScreen(ctx: CanvasRenderingContext2D, at: Point, portrait: boolean): void {
  ctx.translate(at.x, at.y);
  if (portrait) ctx.rotate(Math.PI / 2);
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = i * TAU / 10 - Math.PI / 2;
    const r = i % 2 ? radius * 0.43 : radius;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
}

function stopBadge(ctx: CanvasRenderingContext2D, at: Point, s: Journey, target: boolean, village: boolean): void {
  ctx.save();
  faceScreen(ctx, at, s.portrait);
  const radius = village ? 20 : 18;
  const glint = s.reduced ? 0 : Math.sin(s.time * 3) * 0.08;
  if (target) {
    wash(ctx, 0, 0, radius * 2.5, radius * 2.5, '#ffd57b45');
    ctx.globalAlpha = 0.72 + glint;
    oval(ctx, 0, 0, radius + 4, radius + 4, '#fff0ad80');
    ctx.globalAlpha = 1;
  }
  oval(ctx, 1, 3, radius + 1, radius + 1, '#392332b0');
  oval(ctx, 0, 0, radius, radius, village ? '#f7be63' : '#eab96b');
  oval(ctx, 0, 0, radius - 2.4, radius - 2.4, village ? '#2c5750' : '#6a3a33');
  ctx.beginPath();
  ctx.arc(0, 0, radius - 5, 0, TAU);
  ctx.strokeStyle = village ? '#92e2be' : '#b77b58';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  star(ctx, 0, -0.6, village ? 12 : 10.8);
  ctx.fillStyle = '#fff1bd';
  ctx.fill();
  ctx.restore();
}

function traceRemaining(ctx: CanvasRenderingContext2D, route: readonly Point[], walked: number): boolean {
  let previous = route[0];
  let remaining = walked;
  let started = false;
  ctx.beginPath();
  for (const next of route.slice(1)) {
    const dx = next.x - previous.x;
    const dy = next.y - previous.y;
    const length = Math.hypot(dx, dy);
    if (!started && remaining < length) {
      ctx.moveTo(previous.x + dx * remaining / length, previous.y + dy * remaining / length);
      started = true;
    }
    if (started) ctx.lineTo(next.x, next.y);
    remaining -= length;
    previous = next;
  }
  return started;
}

export function drawRoute(ctx: CanvasRenderingContext2D, s: Journey): void {
  const target = s.route.at(-1);
  ctx.save();
  if (!s.delivered && s.route.length > 1 && traceRemaining(ctx, s.route, Math.max(0, s.distance))) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([8, 9]);
    ctx.lineDashOffset = s.moving && !s.reduced ? -s.time * 18 : 0;
    ctx.lineWidth = 8.2;
    ctx.strokeStyle = '#273333';
    ctx.stroke();
    ctx.lineWidth = 4.3;
    ctx.strokeStyle = SYNC_COLOR;
    ctx.stroke();
  }
  for (const [i, at] of s.stops.slice(1).entries()) {
    const active = !s.delivered && target?.x === at.x && target.y === at.y;
    stopBadge(ctx, at, s, active, i === s.stops.length - 2);
  }
  ctx.restore();
}

function lacquer(ctx: CanvasRenderingContext2D, top: number, bottom: number): CanvasGradient {
  const g = ctx.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, '#fff0ab');
  g.addColorStop(0.25, '#e4a955');
  g.addColorStop(0.6, '#b07238');
  g.addColorStop(1, '#704327');
  return g;
}

function clothSack(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, lean: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean);
  ctx.scale(size, size);
  const belly = ctx.createRadialGradient(-5, -5, 2, 2, 4, 20);
  belly.addColorStop(0, '#ffeaae');
  belly.addColorStop(0.48, '#edb759');
  belly.addColorStop(1, '#a56130');
  ctx.beginPath();
  ctx.moveTo(-5, -13);
  ctx.bezierCurveTo(-16, -7, -21, 8, -13, 14);
  ctx.bezierCurveTo(-5, 20, 17, 17, 17, 8);
  ctx.bezierCurveTo(17, -1, 12, -9, 6, -13);
  ctx.quadraticCurveTo(9, -17, 9, -20);
  ctx.lineTo(-8, -21);
  ctx.quadraticCurveTo(-8, -17, -5, -13);
  ctx.closePath();
  ctx.fillStyle = belly;
  ctx.fill();
  ctx.strokeStyle = '#6b3f2a';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-9, 9);
  ctx.quadraticCurveTo(-14, 1, -7, -6);
  ctx.moveTo(12, 6);
  ctx.quadraticCurveTo(12, -1, 7, -6);
  ctx.strokeStyle = '#cd893d';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-7, -14);
  ctx.quadraticCurveTo(1, -11, 8, -14);
  ctx.quadraticCurveTo(19, -20, 14, -11);
  ctx.quadraticCurveTo(10, -9, 8, -14);
  ctx.strokeStyle = '#794528';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.restore();
}

function flag(ctx: CanvasRenderingContext2D, s: Journey): void {
  const flick = s.reduced ? 0 : Math.sin(s.time * (s.moving ? 14 : 5)) * (s.moving ? 3.8 : 2.3);
  ctx.beginPath();
  ctx.moveTo(-24, -11);
  ctx.lineTo(-24, -60);
  ctx.strokeStyle = '#663b29';
  ctx.lineWidth = 4.3;
  ctx.stroke();
  ctx.strokeStyle = '#ffdc85';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  oval(ctx, -24, -61, 3.6, 3.6, GOLD);
  ctx.beginPath();
  ctx.moveTo(-23, -58);
  ctx.quadraticCurveTo(-38, -65 + flick, -56, -55 + flick);
  ctx.lineTo(-49, -49 + flick);
  ctx.lineTo(-56, -43 + flick);
  ctx.quadraticCurveTo(-39, -49, -23, -43);
  ctx.closePath();
  ctx.fillStyle = '#28696a';
  ctx.fill();
  ctx.strokeStyle = '#513c3a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-24, -56);
  ctx.quadraticCurveTo(-35, -60 + flick, -49, -54 + flick);
  ctx.strokeStyle = '#a7e8bf';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  star(ctx, -36, -51 + flick * 0.42, 5.7);
  ctx.fillStyle = '#f7dda2';
  ctx.fill();
}

function wheel(ctx: CanvasRenderingContext2D, x: number, y: number, spin: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  oval(ctx, 0, 0, 13.2, 13.2, '#4c2c24');
  oval(ctx, 0, 0, 11.8, 11.8, '#e1a451');
  oval(ctx, 0, 0, 9.7, 9.7, '#53312d');
  for (let i = 0; i < 5; i++) {
    ctx.rotate(TAU / 5);
    ctx.fillStyle = '#a46f41';
    ctx.fillRect(-1.25, -9.8, 2.5, 9.8);
  }
  ctx.restore();
  oval(ctx, x, y, 4.6, 4.6, '#cb8d4f');
  oval(ctx, x - 0.9, y - 1.1, 2.5, 2.5, '#fee199');
  ctx.beginPath();
  ctx.arc(x, y, 11.6, Math.PI * 1.05, Math.PI * 1.57);
  ctx.strokeStyle = '#ffdf91';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function body(ctx: CanvasRenderingContext2D, s: Journey): void {
  ctx.save();
  faceScreen(ctx, s.at, s.portrait);
  const heading = s.angle - (s.portrait ? Math.PI / 2 : 0);
  const face = Math.cos(heading) < -0.001 ? -1 : 1;
  const narrow = 1 - 0.13 * Math.abs(Math.sin(heading));
  oval(ctx, 1, 3, 40 * narrow, 14, '#41283186');
  ctx.scale(face * narrow, 1);
  const bob = s.moving && !s.reduced ? Math.sin(s.distance * 0.27) * 1.35 : 0;
  ctx.translate(0, bob);
  ctx.lineJoin = 'round';

  flag(ctx, s);
  ctx.beginPath();
  ctx.moveTo(-34, -23);
  ctx.lineTo(-25, -30);
  ctx.lineTo(24, -30);
  ctx.lineTo(34, -22);
  ctx.lineTo(24, -10);
  ctx.lineTo(-30, -13);
  ctx.closePath();
  ctx.fillStyle = '#a27448';
  ctx.fill();
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  if (s.sacks > 2) clothSack(ctx, -1, -38, 1.02, -0.04);
  if (s.sacks > 1) clothSack(ctx, -17, -25, 0.88, -0.24);
  if (s.sacks > 0) clothSack(ctx, 15, -24, 0.94, 0.17);

  ctx.beginPath();
  ctx.moveTo(-33, -22);
  ctx.lineTo(27, -22);
  ctx.lineTo(36, -17);
  ctx.lineTo(29, 1);
  ctx.lineTo(-28, 1);
  ctx.closePath();
  ctx.fillStyle = lacquer(ctx, -25, 4);
  ctx.fill();
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 2.9;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-32, -21);
  ctx.lineTo(27, -21);
  ctx.lineTo(35, -17);
  ctx.strokeStyle = '#fff1a4';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  for (const x of [-24, 24]) {
    oval(ctx, x, -13, 2.4, 2.4, '#68422a');
    oval(ctx, x - 0.5, -13.7, 1.1, 1.1, '#fff1aa');
  }
  oval(ctx, 0, -12.5, 10.5, 8, '#98733e');
  oval(ctx, 0, -12.5, 9, 6.7, '#e7ad54');
  star(ctx, 0, -12.5, 6.2);
  ctx.fillStyle = '#fff2bd';
  ctx.fill();

  const spin = s.reduced ? 0 : s.distance / 12;
  wheel(ctx, -23, 2.8, spin);
  wheel(ctx, 24, 2.8, spin + 0.3);
  ctx.restore();
}

export function drawCart(ctx: CanvasRenderingContext2D, s: Journey): void {
  if (s.delivered && s.sacks > 0) drawWelcome(ctx, s);
  drawArrival(ctx, s);
  body(ctx, s);
  drawLaunch(ctx, s);
  drawTheft(ctx, s);
}
