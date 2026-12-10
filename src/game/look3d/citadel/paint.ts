// Citadel step C5: the painted ground of tier one, laid on every turf top of
// the art (the faces exported as "CitadelGround", scripts/art/c5_citadel_art.py).
// It is round five's ground picture (paint_ground() in
// scripts/art/citadel/citadel_scene.py) painted here instead of shipped as an
// image, as the other boards paint theirs (ground.ts): turf in broad patches,
// snow drifts thicker as the ground climbs, snow along the cliff tops, stone
// patches at the terraces' feet, flowers on the low turf, and the road.
//
// One change from round five, by the owner's decision for C5: the road is
// painted all the way along, through the gate's passage and across the yard
// to its end, in the same bands as outside the wall (trodden verge, bank,
// packed earth and a pale crown). Round five laid the yard road as a pale
// ribbon on pale grey paving, which was hard to tell from the paving and the
// houses at phone size. Only the bridge deck carries a ribbon (mesh.ts).
//
// Two passes: the broad fields (turf, snow) are worked out per pixel at half
// the texture's density and drawn up, which is smooth at their sizes; the road,
// stones and flowers are then drawn at full density on the canvas.
import { CELL, CITADEL_PATH, type Point } from '../../../sim';
import { mulberry } from '../ground';
import { CITADEL_CELLS, RAVINE, TIER_TWO } from './relief';

/** What the picture covers, in sim px; past its edge the ground takes its edge's plain turf. */
export const GROUND_RECT = { x: -700, y: -700, width: 2400, height: 1700 } as const;
/** Texels per sim px of the picture, and of its field pass. */
const DENSITY = 1;
const FIELD = 0.5;
/** The road as painted: from the camp off the board's east edge to the yard's end. */
export const PAINTED_ROAD: readonly Point[] = [{ x: 1160, y: 424 }, ...CITADEL_PATH];

const TURF = '#636D5E';
/** How far inside tier two's edge (px) its pale turf starts. */
const TIER_TWO_INSET = 16;
const hex = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const smooth = (e0: number, e1: number, v: number): number => {
  const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** Value noise in [0, 1] over sim px: `octaves` layers from `scale` px down, each half the last. */
function noise(seed: number, scale: number, octaves = 3): (x: number, y: number) => number {
  const rand = mulberry(seed);
  const layers = Array.from({ length: octaves }, (_, o) => {
    const s = scale / 2 ** o, w = Math.ceil(GROUND_RECT.width / s) + 3, h = Math.ceil(GROUND_RECT.height / s) + 3;
    return { s, w, grid: Float32Array.from({ length: w * h }, rand), amp: 0.5 ** o };
  });
  const total = layers.reduce((sum, l) => sum + l.amp, 0);
  return (x, y) => {
    let out = 0;
    for (const { s, w, grid, amp } of layers) {
      const fx = (x - GROUND_RECT.x) / s, fy = (y - GROUND_RECT.y) / s, ix = Math.floor(fx), iy = Math.floor(fy);
      let tx = fx - ix, ty = fy - iy;
      tx = tx * tx * (3 - 2 * tx);
      ty = ty * ty * (3 - 2 * ty);
      const i = iy * w + ix;
      out += amp * ((grid[i] * (1 - tx) + grid[i + 1] * tx) * (1 - ty) + (grid[i + w] * (1 - tx) + grid[i + w + 1] * tx) * ty);
    }
    return out / total;
  };
}

/** Distance from (x, y) to the painted road's centre line. */
export function roadDistance(x: number, y: number, line: readonly Point[] = PAINTED_ROAD): number {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], dx = b.x - a.x, dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(x - a.x - t * dx, y - a.y - t * dy));
  }
  return best;
}

const CENTRES = CITADEL_CELLS.map(({ cell }) => ({ x: (cell.col + 0.5) * CELL, y: (cell.row + 0.5) * CELL }));
const cellDistance = (x: number, y: number) => Math.min(...CENTRES.map((c) => Math.max(Math.abs(x - c.x), Math.abs(y - c.y))));
/** Round five's second terrace (x >= 548 above y 262, or above 290 west of x 900), east of the ravine. */
const onTopTerrace = (x: number, y: number) => x + y > RAVINE[1] && ((x >= 548 && y < 262) || (x >= 548 && x <= 900 && y < 290));
/** The low ground: east of the ravine, off both terraces (the knoll and the crag stand on their own). */
const onLowGround = (x: number, y: number) => x + y > RAVINE[1] && !onTopTerrace(x, y) && !(x >= 540 && y >= 262 && y < 386 && !(x < 584 && y > 340));

/** The turf and snow, per pixel, at FIELD texels per sim px. */
function fields(): HTMLCanvasElement {
  const w = Math.round(GROUND_RECT.width * FIELD), h = Math.round(GROUND_RECT.height * FIELD);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(w, h), data = image.data;
  const n1 = noise(3171, 110), n2 = noise(3172, 46), n3 = noise(3173, 18, 2), snowA = noise(3174, 34), snowB = noise(3175, 10, 2);
  const edgeNoise = noise(3176, 12, 2), turfTwo = noise(3177, 64, 3);
  const turf = hex(TURF);
  const layers = {
    dark: hex('#596356'), pale: hex('#77796E'), green: hex('#6E7568'), deep: hex('#525C50'), light: hex('#80847A'),
    driftEdge: hex('#B7C0BE'), snow: hex('#CCD3D8'), rim: hex('#CBD2D7'), high: hex('#6A7266'), highSnow: hex('#C6CDD2'),
  };
  const px = [0, 0, 0];
  const lay = (c: readonly number[], m: number) => {
    if (m <= 0) return;
    px[0] += (c[0] - px[0]) * m;
    px[1] += (c[1] - px[1]) * m;
    px[2] += (c[2] - px[2]) * m;
  };
  for (let j = 0; j < h; j++) {
    const y = GROUND_RECT.y + (j + 0.5) / FIELD;
    for (let i = 0; i < w; i++) {
      const x = GROUND_RECT.x + (i + 0.5) / FIELD, s = x + y;
      px[0] = turf[0];
      px[1] = turf[1];
      px[2] = turf[2];
      const a = n1(x, y), b = n2(x, y);
      lay(layers.dark, smooth(0.4, 0.3, a) * 0.8);
      lay(layers.pale, smooth(0.6, 0.7, a) * 0.7);
      lay(layers.green, smooth(0.62, 0.72, b) * 0.8);
      lay(layers.deep, smooth(0.34, 0.26, b) * 0.7);
      lay(layers.light, smooth(0.66, 0.74, n3(x, y)) * 0.5);
      const plateau = s < RAVINE[0] ? 1 : 0, top = onTopTerrace(x, y) ? 1 : 0;
      const north = smooth(-200, -520, y);
      const d = roadDistance(x, y), c = cellDistance(x, y);
      lay(layers.deep, plateau * smooth(70, 30, d));
      // Snow: little on the low ground, more on the terraces, most on the plateau and to the north; never on the road or a cell.
      const frac = 0.05 + 0.1 * top + 0.14 * plateau + 0.3 * north;
      // In the yard (the plateau, in the wall's shade) the snow keeps further off the road, and the turf
      // beside the road is trodden darker, so the yard's road stands out as the road outside does.
      const keepOff = 30 * plateau;
      const sn = snowA(x, y) * 0.7 + snowB(x, y) * 0.3, clear = smooth(30 + keepOff, 44 + keepOff, d) * smooth(20, 30, c);
      lay(layers.driftEdge, Math.min(1, smooth(1 - frac, 1 - frac + 0.05, sn) * clear * 1.6) * 0.55);
      lay(layers.snow, smooth(1 - frac + 0.03, 1 - frac + 0.07, sn) * clear);
      // Snow along the cliff tops: the ravine's two lips and the terraces' front edges, broken up.
      let rim = 0;
      if (plateau) rim = Math.max(rim, smooth(14, 5, (RAVINE[0] - s) * Math.SQRT1_2));
      if (s > RAVINE[1] && y < 900) rim = Math.max(rim, smooth(14, 5, (s - RAVINE[1]) * Math.SQRT1_2));
      if (top && x > 904) rim = Math.max(rim, smooth(12, 4, 262 - y));
      if (top && x < 852) rim = Math.max(rim, smooth(12, 4, 290 - y));
      if (x >= 540 && y >= 262 && y < 386 && x > 584 && s > RAVINE[1]) rim = Math.max(rim, smooth(12, 4, 386 - y));
      // Not on a cell: the wall-foot platforms' tops sit at the ravine's lip (C5 fix pass: a pale streak in their marks).
      lay(layers.rim, rim * smooth(0.38, 0.5, edgeNoise(x, y)) * smooth(26, 34, d) * smooth(20, 30, c) * 0.95);
      // Tier two and above: turf going pale and snowy as it climbs (round five's snow turf).
      // From a little inside its edge (C5 fix pass): the ground is one texture seen from above, and the yard's turf
      // at the cliff's foot shares its texels with tier two's lip; pale there, it drew a bright line across the yard.
      if (s < TIER_TWO.edge - TIER_TWO_INSET) {
        const t = turfTwo(x, y), high = smooth(0.42, 0.55, t);
        px[0] = layers.high[0] + (layers.highSnow[0] - layers.high[0]) * high;
        px[1] = layers.high[1] + (layers.highSnow[1] - layers.high[1]) * high;
        px[2] = layers.high[2] + (layers.highSnow[2] - layers.high[2]) * high;
      }
      // Plain turf at the picture's edge, so the far ground does not streak.
      const edge = smooth(0, 120, x - GROUND_RECT.x) * smooth(0, 120, GROUND_RECT.x + GROUND_RECT.width - x) *
        smooth(0, 120, y - GROUND_RECT.y) * smooth(0, 120, GROUND_RECT.y + GROUND_RECT.height - y);
      lay(turf, 1 - edge);
      const k = (j * w + i) * 4;
      data[k] = px[0];
      data[k + 1] = px[1];
      data[k + 2] = px[2];
      data[k + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** Points along the road's centre line, every `step` px, with the direction it runs. */
function along(line: readonly Point[], step: number): { x: number; y: number; ux: number; uy: number }[] {
  const out: { x: number; y: number; ux: number; uy: number }[] = [];
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], l = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / l, uy = (b.y - a.y) / l;
    for (let d = 0; d < l; d += step) out.push({ x: a.x + ux * d, y: a.y + uy * d, ux, uy });
  }
  return out;
}

/** The road in its bands, its edges broken up; stones by the terraces' feet; flowers on the low turf. */
function road(ctx: CanvasRenderingContext2D): void {
  const line = PAINTED_ROAD;
  const stroke = (width: number, style: string, blur = 0) => {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.lineWidth = width;
    ctx.strokeStyle = style;
    if (blur) {
      ctx.shadowColor = style;
      ctx.shadowBlur = blur * DENSITY;
    }
    ctx.beginPath();
    line.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke();
    ctx.restore();
  };
  // The trodden verge, the bank, the packed earth and the pale crown (round five's bands: 49, 40, 34 and 20 px across).
  stroke(49, 'rgba(80, 84, 76, 0.5)', 4);
  stroke(40, '#8C897E', 1.5);
  stroke(34, '#C8C2B2', 1);
  stroke(20, 'rgba(230, 226, 210, 0.6)', 3);
  const rand = mulberry(3180);
  const points = along(line, 2);
  // The edges broken up: the bank scuffed out onto the verge, turf grown in over the bank.
  for (let i = 0; i < 1400; i++) {
    const p = points[Math.floor(rand() * points.length)], side = rand() < 0.5 ? -1 : 1, out = rand() < 0.45;
    const off = out ? 19.5 + rand() * 2.5 : 15.5 + rand() * 3.5, r = out ? 1.2 + rand() * 2 : 1.4 + rand() * 2.6;
    ctx.fillStyle = out ? 'rgba(140, 137, 126, 0.8)' : `rgba(99, 108, 90, ${0.6 + rand() * 0.3})`;
    ctx.beginPath();
    ctx.ellipse(p.x - p.uy * side * off, p.y + p.ux * side * off, r * (1.3 + rand()), r * 0.8, Math.atan2(p.uy, p.ux), 0, Math.PI * 2);
    ctx.fill();
  }
  // Cart ruts either side of the crown, in broken lengths.
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(110, 106, 96, 0.45)';
  for (const side of [-7.5, 7.5]) {
    for (let k = 0; k < points.length - 4; k += 3 + Math.floor(rand() * 6)) {
      const a = points[k], b = points[k + 2 + Math.floor(rand() * 3)];
      if (Math.hypot(a.x - b.x, a.y - b.y) > 12) continue;
      ctx.beginPath();
      ctx.moveTo(a.x - a.uy * side, a.y + a.ux * side);
      ctx.lineTo(b.x - b.uy * side, b.y + b.ux * side);
      ctx.stroke();
    }
  }
  // Wear on the earth: darker and lighter blotches.
  for (let i = 0; i < 700; i++) {
    const p = points[Math.floor(rand() * points.length)], off = (rand() - 0.5) * 28, r = 2 + rand() * 5;
    ctx.fillStyle = rand() < 0.5 ? `rgba(120, 110, 96, ${0.08 + rand() * 0.12})` : `rgba(236, 232, 218, ${0.08 + rand() * 0.12})`;
    ctx.beginPath();
    ctx.ellipse(p.x - p.uy * off, p.y + p.ux * off, r * 1.6, r, Math.atan2(p.uy, p.ux), 0, Math.PI * 2);
    ctx.fill();
  }
}

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, turn: number, colour: string, alpha = 1): void {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function stones(ctx: CanvasRenderingContext2D): void {
  const rand = mulberry(3190);
  const tones = ['#A6A6A0', '#94958F', '#B8B7AE', '#878883'];
  // Thicker at the foot of each terrace face and the knoll, and scattered elsewhere.
  const feet: [Point, Point][] = [[{ x: 600, y: 386 }, { x: 1100, y: 386 }], [{ x: 548, y: 262 }, { x: 1100, y: 262 }], [{ x: 900, y: 290 }, { x: 548, y: 290 }], [{ x: 420, y: 340 }, { x: 500, y: 340 }]];
  const inRavine = (x: number, y: number) => x + y >= RAVINE[0] && x + y <= RAVINE[1];
  for (let i = 0; i < 110; i++) {
    let cx: number, cy: number;
    if (i < 60) {
      const [a, b] = feet[Math.floor(rand() * feet.length)], f = rand();
      cx = a.x + (b.x - a.x) * f;
      cy = a.y + (b.y - a.y) * f + 4 + rand() * 18;
    } else {
      cx = -300 + rand() * 1700;
      cy = -300 + rand() * 1100;
    }
    if (inRavine(cx, cy) || roadDistance(cx, cy) < 24 || cellDistance(cx, cy) < 22) continue;
    const count = 3 + Math.floor(rand() * 6);
    for (let k = 0; k < count; k++) {
      const sx = cx + (rand() - 0.5) * 18, sy = cy + (rand() - 0.5) * 12;
      const rx = 1.5 + rand() * 3.5, ry = 1 + rand() * 2, turn = (rand() - 0.5) * 0.8;
      dot(ctx, sx + 0.8, sy + 1.2, rx * 1.1, ry * 1.1, turn, '#2A2E2C', 0.45);
      dot(ctx, sx, sy, rx, ry, turn, tones[Math.floor(rand() * tones.length)]);
    }
  }
  const flowers = ['#F0F0EA', '#D8D6E6', '#E6DC8A', '#C8CCD8'];
  for (let i = 0; i < 450; i++) {
    const cx = -300 + rand() * 1600, cy = 250 + rand() * 550;
    if (!onLowGround(cx, cy) || roadDistance(cx, cy) < 26 || cellDistance(cx, cy) < 20) continue;
    dot(ctx, cx, cy, 0.9, 0.9, 0, flowers[Math.floor(rand() * flowers.length)], 0.9);
  }
}

/** Tier one's ground picture: GROUND_RECT at DENSITY texels per sim px. Deterministic: the same on every visit. */
export function paintCitadelGround(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(GROUND_RECT.width * DENSITY);
  canvas.height = Math.round(GROUND_RECT.height * DENSITY);
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(fields(), 0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.scale(DENSITY, DENSITY);
  ctx.translate(-GROUND_RECT.x, -GROUND_RECT.y);
  stones(ctx);
  road(ctx);
  ctx.restore();
  return canvas;
}
