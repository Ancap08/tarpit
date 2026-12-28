import type { Point } from '../../sim';
import { drawKingPortrait } from './kingPortrait';

export interface Show {
  id: number;
  wheels: readonly Point[];
  radius: number;
  beat: number;
  gaps: readonly number[];
  spare?: Point;
  time: number;
  age: number;
  hits: readonly number[];
  portrait: boolean;
  reduced: boolean;
  occupied: readonly boolean[];
}

const TAU = Math.PI * 2;
const CROWN = { x: 840, y: 300 };
const BURST_SECONDS = 1.55;
const CROWN_SECONDS = 1.45;
const PALETTES = [
  { main: '#ff663f', bright: '#ffd39a', edge: '#ed4763' },
  { main: '#ffc95b', bright: '#fff2aa', edge: '#ff9044' },
  { main: '#a087ff', bright: '#e3f1ff', edge: '#66dafa' },
] as const;
const MISS = { main: '#8398bf', bright: '#c1d7e7', edge: '#7198a8' };

function cap(n: number): number {
  return Math.min(1, Math.max(0, n));
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
}

function poly(ctx: CanvasRenderingContext2D, points: readonly (readonly [number, number])[]): void {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
}

function upright(ctx: CanvasRenderingContext2D, at: Point, portrait: boolean): void {
  ctx.translate(at.x, at.y);
  if (portrait) ctx.rotate(Math.PI / 2);
}

function palette(i: number) {
  return PALETTES[i % PALETTES.length];
}

function fired(s: Show, i: number): boolean {
  return i < s.hits.length;
}

function gap(s: Show, i: number): number {
  return s.id === 3 ? s.beat : s.gaps[i] ?? s.beat;
}

function burstAge(s: Show, i: number): number {
  if (s.id === 3) return s.age - i * s.beat;
  let age = s.age;
  for (let hop = 0; hop < i; hop++) age -= gap(s, hop);
  return age;
}

interface Cord {
  a: Point;
  dx: number;
  dy: number;
  nx: number;
  ny: number;
  length: number;
  loop: number;
}

function cord(a: Point, b: Point, looped = false): Cord {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy);
  const loop = looped ? Math.min(34, Math.max(22, length / TAU)) : 0;
  return { a, dx, dy, length, nx: -dy / (length || 1), ny: dx / (length || 1), loop };
}

function liveCord(s: Show, i: number): Cord {
  const loop = s.id === 5 && gap(s, i) > s.beat;
  return cord(s.wheels[i], s.wheels[i + 1], loop);
}

function cordPoint(c: Cord, t: number, strand = 0): Point {
  if (c.loop > 0) {
    const lap = TAU * c.loop;
    const travel = t * (c.length + lap);
    const lead = c.length / 2;
    const twist = strand * Math.sin(travel * 0.34);
    if (travel >= lead && travel <= lead + lap) {
      const angle = (travel - lead) / c.loop;
      const direction = c.a.y + c.dy * 0.5 < 240 ? 1 : -1;
      const rise = c.loop - (c.loop + direction * twist) * Math.cos(angle);
      const along = Math.sin(angle) * (c.loop + direction * twist);
      return {
        x: c.a.x + c.dx * 0.5 - c.ny * along + c.nx * rise * direction,
        y: c.a.y + c.dy * 0.5 + c.nx * along + c.ny * rise * direction,
      };
    }
    const along = (travel < lead ? travel : travel - lap) / c.length;
    return { x: c.a.x + c.dx * along + c.nx * twist, y: c.a.y + c.dy * along + c.ny * twist };
  }
  const sway = Math.sin(Math.PI * t) * 13 + strand * Math.sin(t * c.length * 0.34);
  return { x: c.a.x + c.dx * t + c.nx * sway, y: c.a.y + c.dy * t + c.ny * sway };
}

function strokeCord(ctx: CanvasRenderingContext2D, c: Cord, to = 1, strand = 0, from = 0): void {
  const steps = Math.max(1, Math.ceil((to - from) * (c.length + TAU * c.loop) / 5));
  const start = cordPoint(c, from, strand);
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  for (let i = 1; i <= steps; i++) {
    const p = cordPoint(c, from + (to - from) * i / steps, strand);
    ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
}

function cordProgress(s: Show, i: number): number {
  const seconds = gap(s, i);
  return fired(s, i + 1) ? 1 : fired(s, i) && seconds > 0 ? cap(burstAge(s, i) / seconds) : 0;
}

function drawCord(ctx: CanvasRenderingContext2D, c: Cord, progress: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#1c182f';
  ctx.lineWidth = 11;
  strokeCord(ctx, c);
  ctx.strokeStyle = '#865432';
  ctx.lineWidth = 7;
  strokeCord(ctx, c);
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#b4764b';
  strokeCord(ctx, c, 1, -1.5);
  ctx.strokeStyle = '#f0c594';
  strokeCord(ctx, c, 1, 1.5);

  if (progress > 0) {
    ctx.strokeStyle = '#39242e';
    ctx.lineWidth = 5.5;
    strokeCord(ctx, c, progress);
    ctx.strokeStyle = progress === 1 ? '#a95448' : '#ff6c44';
    ctx.lineWidth = 2.5;
    strokeCord(ctx, c, progress);
  }
  ctx.restore();
}

function drawRange(ctx: CanvasRenderingContext2D, s: Show, at: Point, i: number): void {
  const spent = fired(s, i);
  const near = !spent && s.occupied[i];
  const ink = spent && !s.hits[i] ? MISS.main : palette(i).bright;

  ctx.save();
  ctx.fillStyle = ink;
  ctx.globalAlpha = near ? 0.14 : 0.055;
  circle(ctx, at.x, at.y, s.radius);
  ctx.fill();
  ctx.globalAlpha = near ? 0.92 : spent ? 0.31 : 0.63;
  ctx.strokeStyle = '#221d30';
  ctx.lineWidth = near ? 6 : 4;
  ctx.stroke();
  ctx.strokeStyle = ink;
  ctx.lineWidth = near ? 3 : 2;
  if (!near) ctx.setLineDash([7, 5]);
  ctx.stroke();
  ctx.setLineDash([]);
  if (near) {
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let n = 0; n < 4; n++) {
      const angle = n * Math.PI / 2;
      const x = Math.cos(angle);
      const y = Math.sin(angle);
      ctx.moveTo(at.x + x * (s.radius - 6), at.y + y * (s.radius - 6));
      ctx.lineTo(at.x + x * (s.radius + 6), at.y + y * (s.radius + 6));
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawWheel(ctx: CanvasRenderingContext2D, s: Show, at: Point, i: number): void {
  const spent = fired(s, i);
  const color = spent && !s.hits[i] ? MISS : palette(i);
  const age = Math.max(0, burstAge(s, i));
  ctx.save();
  ctx.translate(at.x, at.y);
  if (spent && !s.reduced) ctx.rotate(Math.min(age, BURST_SECONDS) * 9);
  ctx.shadowColor = '#181323';
  ctx.shadowBlur = 5;
  circle(ctx, 0, 0, 19);
  ctx.fillStyle = '#372639';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#e7a762';
  ctx.stroke();
  ctx.shadowBlur = 0;
  const disk = ctx.createRadialGradient(-5, -7, 1, 0, 0, 16);
  disk.addColorStop(0, '#865342');
  disk.addColorStop(1, '#462d3d');
  circle(ctx, 0, 0, 15.5);
  ctx.fillStyle = disk;
  ctx.fill();
  ctx.strokeStyle = color.bright;
  ctx.lineWidth = 2.5;
  for (let arm = 0; arm < 5; arm++) {
    ctx.rotate(TAU / 5);
    ctx.beginPath();
    ctx.moveTo(2, 1);
    ctx.quadraticCurveTo(7, -1, 12, -8);
    ctx.stroke();
    circle(ctx, 12, -8, 2.4);
    ctx.fillStyle = color.main;
    ctx.fill();
  }
  circle(ctx, 0, 0, 4.2);
  ctx.fillStyle = '#f9d08a';
  ctx.fill();
  ctx.restore();
}

function drawSpareBranch(ctx: CanvasRenderingContext2D, s: Show, spare: Point): void {
  const links = [cord(s.wheels[0], spare), cord(spare, s.wheels[s.wheels.length - 1])];
  ctx.save();
  ctx.lineCap = 'round';
  for (const link of links) {
    ctx.strokeStyle = '#20192b';
    ctx.lineWidth = 7;
    strokeCord(ctx, link);
    ctx.strokeStyle = '#8b7b94';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 6]);
    strokeCord(ctx, link);
    ctx.setLineDash([]);
  }
  circle(ctx, spare.x, spare.y, 18);
  ctx.fillStyle = '#2a2539';
  ctx.fill();
  ctx.strokeStyle = '#8b7b94';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(spare.x - 6, spare.y - 6);
  ctx.lineTo(spare.x + 6, spare.y + 6);
  ctx.moveTo(spare.x + 6, spare.y - 6);
  ctx.lineTo(spare.x - 6, spare.y + 6);
  ctx.stroke();
  ctx.restore();
}

export function drawFuse(ctx: CanvasRenderingContext2D, s: Show): void {
  if (s.spare && s.wheels.length > 1) drawSpareBranch(ctx, s, s.spare);
  s.wheels.forEach((p, i) => drawRange(ctx, s, p, i));
  for (let i = 0; i < s.wheels.length - 1; i++) {
    drawCord(ctx, liveCord(s, i), cordProgress(s, i));
  }
  s.wheels.forEach((p, i) => drawWheel(ctx, s, p, i));
  // On boards with survivors, keep the retreat, health bars and royal parade above the sparks.
  if (s.id !== 3) s.wheels.forEach((p, i) => drawBurst(ctx, s, p, i));
}

function halo(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, ink: string): void {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
  glow.addColorStop(0, ink + 'a8');
  glow.addColorStop(0.44, ink + '43');
  glow.addColorStop(1, ink + '00');
  circle(ctx, x, y, r);
  ctx.fillStyle = glow;
  ctx.fill();
}

function drawSpark(ctx: CanvasRenderingContext2D, s: Show): void {
  const i = s.hits.length - 1;
  if (i < 0 || i >= s.wheels.length - 1) return;
  const c = liveCord(s, i);
  const progress = cordProgress(s, i);
  const pos = cordPoint(c, s.reduced ? Math.floor(progress * 8) / 8 : progress);
  ctx.save();
  ctx.lineCap = 'round';
  if (!s.reduced) {
    const tail = Math.max(0, progress - Math.min(0.19, 38 / (c.length + TAU * c.loop)));
    ctx.strokeStyle = '#ff743f';
    ctx.lineWidth = 8;
    strokeCord(ctx, c, progress, 0, tail);
    ctx.strokeStyle = '#ffe795';
    ctx.lineWidth = 3;
    strokeCord(ctx, c, progress, 0, tail);
    for (let n = 1; n < 6; n++) {
      const t = Math.max(tail, progress - n * 0.014);
      const ember = cordPoint(c, t);
      const drift = 6 * Math.sin(s.time * 17 + n * 4);
      circle(ctx, ember.x + c.nx * drift, ember.y + c.ny * drift, 2.2 - n * 0.18);
      ctx.fillStyle = n % 2 ? '#ffc65c' : '#ff7b59';
      ctx.fill();
    }
  }
  halo(ctx, pos.x, pos.y, s.reduced ? 15 : 35, '#ff9a1d');
  if (!s.reduced) {
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(s.time * 4);
    ctx.fillStyle = '#fffad0';
    poly(ctx, [[0,-16],[3,-3],[13,0],[3,3],[0,16],[-3,3],[-13,0],[-3,-3]]);
    ctx.fill();
    ctx.restore();
  }
  circle(ctx, pos.x, pos.y, 5);
  ctx.fillStyle = '#fffbe2';
  ctx.fill();
  ctx.restore();
}

const SPARKS = Array.from({ length: 64 }, (_, i) => {
  const fraction = (i * 0.754877666) % 1;
  return {
    angle: i * 2.39996323,
    speed: 70 + fraction * 142,
    delay: (i % 7) * 0.019,
    size: 1.15 + fraction * 1.95,
    color: i % 3,
  };
});

function drawBurst(ctx: CanvasRenderingContext2D, s: Show, at: Point, i: number): void {
  const age = burstAge(s, i);
  if (!fired(s, i) || age < 0 || age >= BURST_SECONDS) return;
  const hit = s.hits[i] > 0;
  const colors = hit ? palette(i) : MISS;

  ctx.save();
  upright(ctx, at, s.portrait);
  if (s.reduced) {
    ctx.globalAlpha = Math.max(0, 1 - age / 0.55);
    ctx.strokeStyle = colors.bright;
    ctx.lineWidth = hit ? 4 : 2;
    circle(ctx, 0, 0, hit ? s.radius : 48);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const falloff = 1 - age / BURST_SECONDS;
  const open = cap(age / 0.42);
  const reach = (hit ? s.radius * 1.48 : 48) * (0.39 + 0.61 * open);
  ctx.globalAlpha = falloff * (hit ? 0.94 : 0.58);
  if (hit) {
    const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, reach * 1.3);
    shade.addColorStop(0, '#32102ba6');
    shade.addColorStop(.62, '#29102da0');
    shade.addColorStop(1, '#29102d00');
    ctx.fillStyle = shade;
    ctx.fillRect(-reach * 1.3, -reach * 1.3, reach * 2.6, reach * 2.6);
    ctx.globalCompositeOperation = 'lighter';
    halo(ctx, 0, 0, 26 * falloff, colors.bright);
  }
  halo(ctx, 0, 0, reach, colors.main);
  ctx.lineWidth = hit ? 3.2 : 1.7;
  ctx.strokeStyle = colors.main;
  circle(ctx, 0, 0, (hit ? s.radius : 50) * (0.46 + open * 0.62));
  ctx.stroke();

  // The bright heads coast out from the wheel, leaving curved dotted trails.
  if (hit) {
    const count = 13 + i * 3;
    for (let k = 0; k < count; k++) {
      const angle = k * TAU / count + i;
      for (let dot = 0; dot < 6; dot++) {
        const t = age - .031 * dot;
        if (t < 0) continue;
        const r = (k % 2 ? .8 : 1) * (s.radius + 68) * (1 - Math.exp(-3.65 * t));
        const a = angle + .22 * t;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r + 59 * t * t;
        ctx.globalAlpha = falloff * (1 - dot / 7);
        ctx.fillStyle = dot === 0 ? '#fff7bd' : dot < 3 ? colors.main : colors.edge;
        circle(ctx, x, y, dot ? 1.8 : 2.9);
        ctx.fill();
      }
    }
  }
  const arms = hit ? 7 : 3;
  const spin = i * 0.6 + age * (hit ? 16 : 8);
  ctx.lineCap = 'round';
  for (let k = 0; k < arms; k++) {
    for (let j = 0; j < 3; j++) {
      const a = spin + k * TAU / arms + 0.13 * j;
      const span = reach * (1 - j * 0.17);
      ctx.globalAlpha = falloff * (1 - j * 0.22);
      ctx.strokeStyle = j === 0 ? '#fff3d2' : j === 1 ? colors.bright : colors.edge;
      ctx.lineWidth = j === 0 && hit ? 3.6 : 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - 0.29) * span * 0.45, Math.sin(a - 0.29) * span * 0.45);
      ctx.quadraticCurveTo(Math.cos(a - 0.24) * span * 0.72, Math.sin(a - 0.24) * span * 0.72,
        Math.cos(a) * span, Math.sin(a) * span);
      ctx.stroke();
    }
  }

  const inks = [colors.bright, colors.main, colors.edge];
  for (const p of hit ? SPARKS : SPARKS.slice(0, 13)) {
    const t = age - p.delay;
    if (t < 0) continue;
    const speed = p.speed * (hit ? 1 : 0.48);
    const a = p.angle + i;
    const radius = speed * t * (1 - 0.17 * t);
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius + 64 * t * t;
    ctx.globalAlpha = falloff * (1 - 0.38 * t);
    ctx.strokeStyle = inks[p.color];
    ctx.lineWidth = p.size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - Math.cos(a) * speed * 0.06, y - (Math.sin(a) * speed + 85 * t) * 0.06);
    ctx.stroke();
  }
  ctx.globalAlpha = Math.max(0, 1 - age * 4);
  circle(ctx, 0, 0, hit ? 12 : 7);
  ctx.fillStyle = '#fff6ce';
  ctx.fill();
  ctx.restore();
}

function drawNumber(ctx: CanvasRenderingContext2D, s: Show, at: Point, i: number): void {
  const spent = fired(s, i);
  const hit = spent && s.hits[i] > 0;
  const color = spent && !hit ? MISS : palette(i);
  ctx.save();
  upright(ctx, at, s.portrait);
  const x = 31;
  const y = -26;
  ctx.beginPath();
  ctx.moveTo(x - 5, y + 7);
  ctx.lineTo(11, -9);
  ctx.strokeStyle = '#1c182c';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = color.bright;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  circle(ctx, x, y, 20);
  ctx.fillStyle = '#1b1831';
  ctx.fill();
  ctx.strokeStyle = hit || s.occupied[i] ? color.bright : '#e4b977';
  ctx.lineWidth = hit ? 4 : 2.4;
  ctx.stroke();
  circle(ctx, x, y, 16.8);
  ctx.fillStyle = hit ? '#682d47' : spent ? '#292943' : '#25243b';
  ctx.fill();
  ctx.fillStyle = '#fff1ba';
  ctx.font = '850 26px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(i + 1), x, y + 1.5);
  if (spent) {
    circle(ctx, x + 14, y + 13, 5);
    ctx.fillStyle = hit ? color.bright : MISS.main;
    ctx.fill();
    ctx.strokeStyle = '#252038';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

const CROWN_OUTLINE = [
  [-45, -13], [-27, -5], [-22, -26], [-7, -11], [0, -20], [7, -11],
  [22, -26], [27, -5], [45, -13], [37, 14], [1, 15], [-37, 14],
] as const;
const CROWN_HALVES = [
  [[-45, -13], [-27, -5], [-22, -26], [-7, -11], [0, -20], [-3, -7], [4, 1], [-3, 7], [1, 15], [-37, 14]],
  [[0, -20], [7, -11], [22, -26], [27, -5], [45, -13], [37, 14], [1, 15], [-3, 7], [4, 1], [-3, -7]],
] as const;

function paper(ctx: CanvasRenderingContext2D, side: 0 | 1, torn: boolean): void {
  const direction = side === 0 ? -1 : 1;
  const foil = ctx.createLinearGradient(0, -25, 0, 15);
  foil.addColorStop(0, '#fff3b8');
  foil.addColorStop(0.56, '#efbd62');
  foil.addColorStop(1, '#c87837');
  poly(ctx, CROWN_HALVES[side]);
  ctx.fillStyle = foil;
  ctx.fill();
  if (torn) {
    ctx.strokeStyle = '#744132';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
  poly(ctx, [[direction * 22, -22], [direction * 16, 8], [direction * 2, 7]]);
  ctx.fillStyle = '#fff3b366';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(direction * 37, 8);
  ctx.lineTo(direction * 4, 9);
  ctx.strokeStyle = '#894835';
  ctx.lineWidth = 3;
  ctx.stroke();
  poly(ctx, [[direction * 21, -4], [direction * 25, 1], [direction * 21, 5], [direction * 17, 1]]);
  ctx.fillStyle = '#ac3663';
  ctx.fill();
}

function drawCrownPips(ctx: CanvasRenderingContext2D, hits: readonly number[]): void {
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 24;
    const hit = hits[i] > 0;
    const missed = i < hits.length && !hit;
    circle(ctx, x, 17, 4.8);
    ctx.fillStyle = hit ? palette(i).bright : '#2b2336';
    ctx.fill();
    ctx.strokeStyle = missed ? MISS.main : '#e5ba78';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    if (missed) {
      ctx.beginPath();
      ctx.moveTo(x - 2, 17);
      ctx.lineTo(x + 2, 17);
      ctx.stroke();
    }
  }
}

function drawCrown(ctx: CanvasRenderingContext2D, s: Show): void {
  const count = s.wheels.length;
  const clean = s.hits.length >= count && s.hits.slice(0, count).every(n => n > 0);
  const age = Math.max(0, burstAge(s, count - 1));
  if (s.id === 10) {
    drawKingPortrait(ctx, age, clean, s.hits, s.portrait, s.reduced);
    return;
  }
  const part = clean ? (s.reduced ? 1 : 1 - (1 - cap(age / 0.45)) ** 3) : 0;
  ctx.save();
  upright(ctx, CROWN, s.portrait);
  if (clean && !s.reduced && age < CROWN_SECONDS) {
    ctx.globalAlpha = 1 - age / CROWN_SECONDS;
    halo(ctx, 0, -4, 73, '#efab5d');
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#21182d';
  ctx.beginPath();
  ctx.ellipse(0, 21, 51, 11, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#734638';
  ctx.beginPath();
  ctx.roundRect(-46, 11, 92, 12, 3);
  ctx.fill();
  ctx.strokeStyle = '#c18456';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  for (const side of [0, 1] as const) {
    const direction = side === 0 ? -1 : 1;
    ctx.save();
    ctx.translate(direction * 23 * part, clean ? part * (side === 0 ? 2 : -7) : 0);
    ctx.rotate(direction * part * 0.43);
    paper(ctx, side, clean);
    ctx.restore();
  }
  if (!clean) {
    poly(ctx, CROWN_OUTLINE);
    ctx.strokeStyle = '#744132';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
  if (s.id === 9) drawCrownPips(ctx, s.hits);
  if (clean && !s.reduced && age < CROWN_SECONDS) {
    const colors = ['#ffe5a3', '#ff7863', '#cc7dca', '#7ee3ed'];
    for (const [i, p] of SPARKS.slice(0, 30).entries()) {
      const a = i * 2.39996323;
      const t = Math.max(0, age - p.delay);
      const distance = p.speed * 0.95 * t;
      ctx.save();
      ctx.translate(Math.cos(a) * distance, Math.sin(a) * distance + 46 * t * t - 9);
      ctx.rotate(a + t * p.speed * 0.054);
      ctx.globalAlpha = 1 - age / CROWN_SECONDS;
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(-3, -1.7, 6, 3.4);
      ctx.restore();
    }
  }
  ctx.restore();
}

export function drawFireworks(ctx: CanvasRenderingContext2D, s: Show): void {
  if (s.id === 3) s.wheels.forEach((p, i) => drawBurst(ctx, s, p, i));
  drawSpark(ctx, s);
  if (s.wheels.length) drawCrown(ctx, s);
  s.wheels.forEach((p, i) => drawNumber(ctx, s, p, i));
}
