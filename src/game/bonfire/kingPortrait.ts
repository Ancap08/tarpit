import type { Point } from '../../sim';

const TAU = Math.PI * 2;
const STAGE: Point = { x: 835, y: 354 };
const CROWN_PEAK: Point = { x: -10, y: -61 };
const TUB: Point = { x: 48, y: 56 };
const TOSS_START = 0.13;
export const KING_SPLASH_SECONDS = 0.98;

type Ink = string | CanvasGradient;

function shape(ctx: CanvasRenderingContext2D, points: readonly (readonly [number, number])[],
  ink: Ink, edge?: string, width = 1.6): void {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fillStyle = ink;
  ctx.fill();
  if (!edge) return;
  ctx.strokeStyle = edge;
  ctx.lineWidth = width;
  ctx.stroke();
}

function oval(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number,
  ink: Ink, edge?: string, width = 1.6): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fillStyle = ink;
  ctx.fill();
  if (!edge) return;
  ctx.strokeStyle = edge;
  ctx.lineWidth = width;
  ctx.stroke();
}

function line(ctx: CanvasRenderingContext2D, ink: string, width: number,
  points: readonly (readonly [number, number])[]): void {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.strokeStyle = ink;
  ctx.lineWidth = width;
  ctx.stroke();
}

function tones(ctx: CanvasRenderingContext2D, top: number, bottom: number, colors: string[]): CanvasGradient {
  const gradient = ctx.createLinearGradient(0, top, 0, bottom);
  colors.forEach((ink, i) => gradient.addColorStop(i / (colors.length - 1), ink));
  return gradient;
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, ink: string): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, ink + '7a');
  g.addColorStop(0.53, ink + '32');
  g.addColorStop(1, ink + '00');
  oval(ctx, x, y, radius, radius, g);
}

function stand(ctx: CanvasRenderingContext2D, hits: readonly number[]): void {
  oval(ctx, -5, 68, 81, 14, '#0c102da6');
  for (const x of [-76, 60]) {
    const post = ctx.createLinearGradient(x - 5, 0, x + 5, 0);
    post.addColorStop(0, '#53314a');
    post.addColorStop(0.33, '#bc7754');
    post.addColorStop(0.68, '#94553f');
    post.addColorStop(1, '#482334');
    shape(ctx, [[x - 5, -60], [x + 5, -60], [x + 5, 53], [x - 5, 53]], post, '#442c40');
    shape(ctx, [[x - 8, 51], [x + 8, 51], [x + 13, 61], [x - 13, 61]], '#654140', '#42283c');
    oval(ctx, x, -61, 6.8, 7.4, '#ad764c', '#5f3847');
    oval(ctx, x - 1.4, -63, 3.5, 3.3, '#ffc67c');
    line(ctx, '#df985e', 1.2, [[x - 2, -53], [x - 2.8, 48]]);
  }
  shape(ctx, [[-74, 42], [55, 42], [64, 49], [59, 58], [-77, 58], [-84, 51]], '#502f40', '#361d35');
  line(ctx, '#bd8054', 2, [[-78, 50], [59, 50]]);
  const lampColors = ['#ffac65', '#ffe38a', '#aca6ff'];
  for (let i = 0; i < 3; i++) {
    const x = -39 + i * 25;
    const live = hits[i] > 0;
    if (live) glow(ctx, x, 53, 17, lampColors[i]);
    oval(ctx, x, 52.5, 6, 4.9, live ? lampColors[i] : '#573c56', '#da9d65');
    oval(ctx, x - 1.2, 51.3, 1.8, 1.4, live ? '#fff4bf' : '#92738a');
  }
}

function panelOutline(ctx: CanvasRenderingContext2D, inset: number): void {
  const side = 62 - inset;
  ctx.beginPath();
  ctx.moveTo(-side, 47 - inset);
  ctx.lineTo(-side, -24);
  ctx.quadraticCurveTo(-side + 2, -50 + inset, 0, -53 + inset);
  ctx.quadraticCurveTo(side - 2, -50 + inset, side, -24);
  ctx.lineTo(side, 47 - inset);
  ctx.closePath();
}

function panelFront(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  panelOutline(ctx, 7);
  ctx.clip();
  const dusk = ctx.createRadialGradient(-13, -11, 3, 0, -6, 63);
  dusk.addColorStop(0, '#efb76c');
  dusk.addColorStop(0.48, '#a55865');
  dusk.addColorStop(1, '#472a59');
  ctx.fillStyle = dusk;
  ctx.fillRect(-62, -55, 124, 104);
  for (let i = 0; i < 14; i++) {
    const a = i * TAU / 14;
    shape(ctx, [[0, -4], [69 * Math.cos(a), -4 + 69 * Math.sin(a)],
      [69 * Math.cos(a + 0.12), -4 + 69 * Math.sin(a + 0.12)]], '#ffe09728');
  }

  // Distinctive Grumblemaw silhouette printed in layers of dyed paper.
  shape(ctx, [[-34, 11], [-47, 23], [-57, 45], [-39, 56], [36, 53], [52, 41], [40, 19], [26, 12]],
    tones(ctx, 15, 55, ['#de5a69', '#a82e59', '#622746']), '#482a49', 2.2);
  shape(ctx, [[-28, 20], [-31, 43], [-36, 48], [-13, 45], [-17, 24]], '#e46372');
  shape(ctx, [[25, 20], [31, 45], [39, 44], [44, 43], [36, 22]], '#813056');
  for (const side of [-1, 1]) {
    oval(ctx, side * 30, 20, 15, 12, tones(ctx, 10, 32, ['#ffe49b', '#d99153', '#a85842']), '#633847');
    line(ctx, '#ffe193', 2, [[side * 21, 13], [side * 28, 11], [side * 35, 13]]);
    oval(ctx, side * 32, 22, 3.1, 2.3, '#fff2ae', '#9a5546');
    oval(ctx, side * 20, -6, 7, 8, '#67597e', '#342849');
  }

  shape(ctx, [[-23, -14], [-18, -26], [0, -30], [19, -22], [24, -10], [21, 7], [16, 22],
    [1, 28], [-14, 22], [-22, 11]], tones(ctx, -22, 27, ['#9c91ad', '#706488', '#4e466c']), '#3e304e', 2.3);
  shape(ctx, [[-21, -16], [-13, -21], [-3, -12], [-11, -6], [-21, -8]], '#c7b0aa');
  shape(ctx, [[20, -18], [11, -20], [4, -10], [12, -5], [22, -9]], '#ac929f');
  for (const side of [-1, 1]) {
    oval(ctx, side * 9.5, -4, 5.9, 3.5, '#381f3d');
    oval(ctx, side * 9, -3, 2.8, 2.1, '#ffcd74');
    oval(ctx, side * 8.8, -3, 1.2, 1.4, '#4f233b');
    oval(ctx, side * 14, 8, 5.4, 3.4, '#786584');
  }
  oval(ctx, 0, 4.4, 5.9, 4.3, '#baa1a4', '#5d4668');
  shape(ctx, [[-14, 11], [-7, 13], [0, 15], [7, 14], [14, 10], [11, 19], [0, 22], [-11, 19]],
    '#3a2a44', '#4e3653');
  shape(ctx, [[-12, 14], [-8, 17], [-5, 10], [-7, 8]], '#fff1c8');
  shape(ctx, [[12, 13], [8, 17], [5, 10], [7, 8]], '#eadab9');
  line(ctx, '#e0b1a8', 1.4, [[-4, 23], [2, 24], [6, 22]]);

  // Sceptre and ornamental ink stars survive even at phone scale.
  line(ctx, '#513244', 5, [[41, 32], [46, -17]]);
  line(ctx, '#e4ad67', 2.3, [[42, 31], [47, -17]]);
  oval(ctx, 46, -18, 5.6, 5.1, '#ffd982', '#6b4755');
  oval(ctx, 47, -19, 2.3, 2.1, '#b13d66');
  for (const [x, y] of [[-43, -13], [-36, -27], [31, -29], [34, 1], [-40, 6]]) {
    shape(ctx, [[x - 3, y], [x, y - 4], [x + 3, y], [x, y + 4]], '#ffdf86');
  }
  ctx.restore();
}

function panelBack(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  panelOutline(ctx, 7);
  ctx.clip();
  ctx.fillStyle = tones(ctx, -52, 45, ['#d0a27e', '#9c6557', '#693d4d']);
  ctx.fillRect(-64, -55, 128, 106);
  for (let i = 0; i < 12; i++) {
    const y = i * 8 - 49;
    line(ctx, i % 2 ? '#e9bf873a' : '#3d264044', 1, [[-60, y], [-31, y + 1], [22, y - 1], [61, y + 1]]);
  }
  for (const sign of [-1, 1]) {
    const x = sign * 50;
    shape(ctx, [[x, -41], [x - sign * 8, -43], [-x, 42], [-x + sign * 7, 43]], '#694357', '#55334c');
  }
  oval(ctx, 0, 0, 18, 15, '#6d3f57', '#e2b279', 2);
  // A torn gold print, visible on the back of the overturned portrait.
  shape(ctx, [[-10, 4], [-13, -7], [-5, -3], [0, -9], [0, 0], [-4, 5]], '#f0ca84');
  shape(ctx, [[3, -8], [8, -2], [14, -7], [10, 4], [2, 6], [4, 0]], '#d49b69');
  ctx.restore();
}

function portraitPanel(ctx: CanvasRenderingContext2D, theta: number): void {
  const tilt = Math.cos(theta);
  ctx.save();
  ctx.translate(-8, -7 - 9 * Math.sin(theta));
  ctx.scale(1, Math.sign(tilt || 1) * Math.max(0.045, Math.abs(tilt)));
  panelOutline(ctx, 0);
  ctx.fillStyle = tones(ctx, -50, 47, ['#ffe1a2', '#bd7c56', '#603b51']);
  ctx.fill();
  ctx.strokeStyle = '#33213b';
  ctx.lineWidth = 4;
  ctx.stroke();
  panelOutline(ctx, 4);
  ctx.strokeStyle = '#ffd887';
  ctx.lineWidth = 1.7;
  ctx.stroke();
  if (tilt >= 0) panelFront(ctx);
  else {
    ctx.scale(1, -1);
    panelBack(ctx);
  }
  ctx.restore();
  for (const x of [-73, 58]) {
    line(ctx, '#ae7954', 4, [[x, -7], [x - Math.sign(x) * 9, -7]]);
    oval(ctx, x, -7, 4.6, 3.6, '#e6ac6d', '#593747');
  }
}

function crown(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, size = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  shape(ctx, [[-25, -11], [-15, -4], [-12, -15], [-5, -7], [0, -19], [5, -7], [12, -15],
    [15, -4], [25, -11], [20, 9], [11, 12], [-11, 12], [-20, 9]],
    tones(ctx, -19, 12, ['#fff6b7', '#ffcf70', '#c47341']), '#5a3549', 2.2);
  line(ctx, '#fff2b0', 1.6, [[-20, 6], [-9, 8.5], [10, 8.5], [20, 6]]);
  for (const x of [-12, 0, 12]) {
    shape(ctx, [[x - 3, 3], [x, -1], [x + 3, 3], [x, 6]], x === 0 ? '#a74778' : '#e66a64', '#9d4f51', 0.7);
  }
  ctx.restore();
}

function tub(ctx: CanvasRenderingContext2D, foreground: boolean): void {
  ctx.save();
  ctx.translate(TUB.x, TUB.y);
  if (foreground) {
    ctx.beginPath();
    ctx.ellipse(0, 0, 28.5, 10, 0, 0, Math.PI);
    ctx.strokeStyle = '#e0a16d';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
    return;
  }
  oval(ctx, 2, 15, 32, 10, '#241a37bb');
  shape(ctx, [[-30, -1], [-26, 15], [-17, 20], [17, 20], [26, 15], [30, -1]],
    tones(ctx, -1, 20, ['#995e49', '#7d4850', '#4f3046']), '#43283e', 1.8);
  for (const x of [-22, -14, -6, 6, 14, 22]) {
    line(ctx, '#cf8b653f', 1.8, [[x, 4], [x * 0.8, 18]]);
  }
  line(ctx, '#b98b75', 2, [[-26, 9], [-15, 14], [15, 14], [26, 9]]);
  oval(ctx, 0, 0, 29, 10.5, '#513b57', '#d59c6a', 2.6);
  oval(ctx, 0, 1, 25, 7, tones(ctx, -6, 7, ['#26475f', '#4c95a0', '#9ccbc2']));
  line(ctx, '#dbf4c6', 1.3, [[-18, 1], [-12, 2], [-7, 1]]);
  ctx.restore();
}

function splash(ctx: CanvasRenderingContext2D, age: number): void {
  if (age < 0 || age > 0.66) return;
  const fade = 1 - age / 0.66;
  ctx.save();
  ctx.translate(TUB.x, TUB.y);
  ctx.globalAlpha = fade;
  for (let i = 0; i < 2; i++) {
    const progress = Math.min(1, Math.max(0, age * 2.9 - i * 0.21));
    if (!progress) continue;
    ctx.beginPath();
    ctx.ellipse(0, 1, 6 + 52 * progress, 2 + 14 * progress, 0, 0, TAU);
    ctx.strokeStyle = i ? '#82d6d6' : '#e9ffe4';
    ctx.lineWidth = 2.8 - progress;
    ctx.stroke();
  }
  // Fan of water beads after impact, rising before gravity brings them back.
  for (let i = 0; i < 16; i++) {
    const a = Math.PI * (0.14 + 0.72 * i / 15);
    const speed = 77 + i % 5 * 36;
    const x = Math.cos(a) * speed * age;
    const y = -Math.sin(a) * speed * age + 246 * age * age;
    if (y > 3) continue;
    const ink = i % 3 ? '#92e5e3' : '#f5ffe9';
    line(ctx, ink, 1.8, [[x, y], [x - Math.cos(a) * 7, y + Math.sin(a) * 6]]);
    oval(ctx, x, y, 2.3 + (i % 2) * 0.6, 1.9, ink);
  }
  ctx.restore();
}

function paperSparks(ctx: CanvasRenderingContext2D, age: number): void {
  if (age > 1.25) return;
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - age / 1.25);
  const inks = ['#ffe68b', '#ff8d78', '#af97ee', '#94e2c9'];
  glow(ctx, -8, -16, 68, '#ffa557');
  for (let i = 0; i < 24; i++) {
    const t = age - (i % 5) * 0.028;
    if (t < 0) continue;
    const a = i * 2.39996323;
    const speed = 53 + (i * 23) % 81;
    const x = -8 + Math.cos(a) * (13 + speed * t);
    const y = -34 + Math.sin(a) * (13 + speed * t) + 55 * t * t;
    line(ctx, inks[i % inks.length], 1.7, [[x, y], [x - Math.cos(a) * 6, y - Math.sin(a) * 6]]);
    oval(ctx, x, y, 1.9, 1.7, inks[i % inks.length]);
  }
  ctx.restore();
}

export function drawKingPortrait(ctx: CanvasRenderingContext2D, age: number, clean: boolean,
  hits: readonly number[], portrait: boolean, reduced: boolean): void {
  ctx.save();
  ctx.translate(STAGE.x, STAGE.y);
  if (portrait) ctx.rotate(Math.PI / 2);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  stand(ctx, hits);
  tub(ctx, false);
  const flip = clean ? (reduced ? 1 : Math.min(1, age / 0.74)) : 0;
  const theta = Math.PI * (flip * flip * (3 - 2 * flip));
  const overshoot = clean && !reduced && age > 0.74 ? Math.max(0, 1 - (age - 0.74) / 0.25) : 0;
  portraitPanel(ctx, theta + 0.28 * overshoot * Math.sin((age - 0.74) * 16));

  if (clean && !reduced) paperSparks(ctx, age);
  if (!clean || age < TOSS_START && !reduced) {
    crown(ctx, CROWN_PEAK.x, CROWN_PEAK.y, -0.055);
  } else if (age < KING_SPLASH_SECONDS && !reduced) {
    const t = (age - TOSS_START) / (KING_SPLASH_SECONDS - TOSS_START);
    const x = CROWN_PEAK.x + (TUB.x - CROWN_PEAK.x) * t;
    const y = CROWN_PEAK.y + (TUB.y - CROWN_PEAK.y) * t * t - 21 * 4 * t * (1 - t);
    crown(ctx, x, y, -0.055 + 1.05 * t, 1 - 0.23 * t);
  } else {
    crown(ctx, TUB.x, TUB.y + 2, 0.23, 0.63);
    tub(ctx, true);
    if (!reduced) splash(ctx, age - KING_SPLASH_SECONDS);
  }
  ctx.restore();
}
