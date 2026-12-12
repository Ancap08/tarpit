// Citadel finishing batch, step F2: the painted ground of an upper tier
// (levels 32 to 35), laid over its lattice (tierTwoMesh.ts) as level 31's is
// laid over its art (paint.ts): seen from above, one picture over the whole
// tier. What each part is comes from the rules' board and the tier's relief
// (tierRelief.ts), so the picture cannot disagree with where a tower may stand;
// its colours from the tier's look (tierLook.ts).
//
// Two passes, as level 31's: the broad fields per pixel at half density (turf in
// patches, snow, banks worn to earth, rock on every face too steep to stand on,
// the ravine's floor, the plateau's paving and the ward), drawn up; then at full
// density the paving's joints, stones, the roads in their bands, the climbs'
// treads, the yard's road, level 35's siege ramp and the strip between its two
// roads where they climb side by side.
//
// The roads are what the owner found faint on the grey tiers: here each is
// edged by a dark verge (the kerb) on light packed earth, so it reads as a band
// with edges at phone size, on every tier (tierLook.test.ts holds the ratio).
import { inPolygon, patchAt, pathLength, positionAlongPath, roadIds, roadPath, type Point, type TierMapId } from '../../../sim';
import { mulberry } from '../ground';
import type { TierRelief } from './tierRelief';
import { TIER_LOOKS, type RoadBands, type TierLook } from './tierLook';

/** What the picture covers, in sim px; past its edge the ground takes its edge's colour (clamped). */
export const TIER_GROUND_RECT = { x: -700, y: -700, width: 2400, height: 1700 } as const;
const FIELD = 0.5;
/** The paved part of the castle, board px: round the yard and the keep, to the board's sides and a little north of its edge. */
export const PAVED = { x0: -40, x1: 1000, y0: -90 } as const;
/** The road's painted bands across, px: verge (the dark kerb), bank, earth, crown. */
export const ROAD_BANDS = { verge: 50, bank: 42, earth: 34, crown: 16 } as const;
/**
 * Where two roads climb side by side and would read as one wide band (the owner on level 35's join): a strip of
 * kerb stones between them, board px. Level 35: the west road up x 800 and the east road up x 840, from the
 * middle shelf (y 352) to the berm (y 256), where they meet and turn west to the siege ramp.
 */
export const TIER_ROAD_STRIPS: Readonly<Partial<Record<TierMapId, readonly (readonly [Point, Point])[]>>> = {
  citadel5: [[{ x: 820, y: 286 }, { x: 820, y: 378 }]],
};

const hex = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const smooth = (e0: number, e1: number, v: number): number => {
  const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** Value noise in [0, 1] over sim px (paint.ts's). */
function noise(seed: number, scale: number, octaves = 3): (x: number, y: number) => number {
  const R = TIER_GROUND_RECT, rand = mulberry(seed);
  const layers = Array.from({ length: octaves }, (_, o) => {
    const s = scale / 2 ** o, w = Math.ceil(R.width / s) + 3, h = Math.ceil(R.height / s) + 3;
    return { s, w, grid: Float32Array.from({ length: w * h }, rand), amp: 0.5 ** o };
  });
  const total = layers.reduce((sum, l) => sum + l.amp, 0);
  return (x, y) => {
    let out = 0;
    for (const { s, w, grid, amp } of layers) {
      const fx = (x - R.x) / s, fy = (y - R.y) / s, ix = Math.floor(fx), iy = Math.floor(fy);
      let tx = fx - ix, ty = fy - iy;
      tx = tx * tx * (3 - 2 * tx);
      ty = ty * ty * (3 - 2 * ty);
      const i = iy * w + ix;
      out += amp * ((grid[i] * (1 - tx) + grid[i + 1] * tx) * (1 - ty) + (grid[i + w] * (1 - tx) + grid[i + w + 1] * tx) * ty);
    }
    return out / total;
  };
}

/** Every road's centre line (the main road last, so it is painted on top where they share their end). */
function roadLines(tier: TierRelief): { id: string | undefined; line: Point[] }[] {
  const map = tier.board.map;
  const ids = [...roadIds(map)].sort((a, b) => (a === map.mainRoad ? 1 : 0) - (b === map.mainRoad ? 1 : 0));
  return ids.map((id) => ({ id, line: [...roadPath(map, id).path] }));
}

/** The distance from (x, y) to a polyline. */
function lineDistance(x: number, y: number, line: readonly Point[]): number {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], dx = b.x - a.x, dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(x - a.x - t * dx, y - a.y - t * dy));
  }
  return best;
}

/** What the ground at (x, y) is, for its colour. Exported for the unit tests. */
export type Kind = 'turf' | 'bank' | 'rock' | 'ravine' | 'paving' | 'ward' | 'yardTurf';
export function kindAt(tier: TierRelief, x: number, y: number, slope: number): Kind {
  const { board } = tier, ground = board.map.ground!;
  const patch = patchAt(ground, x, y);
  if (patch?.kind === 'ravine') return slope > 2 ? 'rock' : 'ravine';
  if (slope > 2.2) return 'rock';
  if (inPolygon(x, y, board.ward)) return 'ward';
  if (y < board.wall.y1) {
    if (inPolygon(x, y, board.yardShelf)) return 'yardTurf';
    // The castle's paving round its yard and keep; past it the mountain's rough ground (the tier above's foot).
    return x > PAVED.x0 && x < PAVED.x1 && y > PAVED.y0 ? 'paving' : 'turf';
  }
  if (slope > 0.45 && !board.climbs.some((c) => c.poly === patch?.poly)) return 'bank';
  return 'turf';
}

/** The broad fields, per pixel at FIELD texels per sim px. */
function fields(tier: TierRelief, look: TierLook): HTMLCanvasElement {
  const R = TIER_GROUND_RECT, w = Math.round(R.width * FIELD), h = Math.round(R.height * FIELD);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(w, h), data = image.data;
  // The drawn heights at every texel, for the slope (a face of the lattice is 8 px across: 4 texels).
  const heights = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) heights[j * w + i] = tier.drawnHeight(R.x + (i + 0.5) / FIELD, R.y + (j + 0.5) / FIELD);
  const n1 = noise(4171, 120), n2 = noise(4172, 44), n3 = noise(4173, 16, 2), snowA = noise(4174, 40), snowB = noise(4175, 12, 2), grit = noise(4176, 6, 2);
  const [turf, turfDark, turfLight] = look.turf.map(hex);
  const C = {
    bank: hex(look.bank), rock: hex(look.rock), ravine: hex(look.ravine), snow: hex(look.snowColour), paving: hex(look.paving),
    ward: hex(look.ward), rockDark: hex(look.ravine),
  };
  const px = [0, 0, 0];
  const set = (c: readonly number[]) => { px[0] = c[0]; px[1] = c[1]; px[2] = c[2]; };
  const lay = (c: readonly number[], m: number) => {
    if (m <= 0) return;
    px[0] += (c[0] - px[0]) * m;
    px[1] += (c[1] - px[1]) * m;
    px[2] += (c[2] - px[2]) * m;
  };
  const roads = roadLines(tier).map((r) => r.line);
  for (let j = 0; j < h; j++) {
    const y = R.y + (j + 0.5) / FIELD;
    for (let i = 0; i < w; i++) {
      const x = R.x + (i + 0.5) / FIELD, k = j * w + i;
      const hx = heights[k + (i + 1 < w ? 1 : 0)] - heights[k - (i > 0 ? 1 : 0)];
      const hy = heights[k + (j + 1 < h ? w : 0)] - heights[k - (j > 0 ? w : 0)];
      const slope = Math.hypot(hx, hy) / (2 / FIELD);
      const kind = kindAt(tier, x, y, slope);
      const a = n1(x, y), b = n2(x, y), fine = n3(x, y);
      if (kind === 'turf' || kind === 'yardTurf' || kind === 'bank') {
        set(turf);
        lay(turfDark, smooth(0.42, 0.3, a) * 0.85);
        lay(turfLight, smooth(0.58, 0.7, a) * 0.7);
        lay(turfDark, smooth(0.36, 0.26, b) * 0.5);
        lay(turfLight, smooth(0.66, 0.74, fine) * 0.35);
        // The yard's lawn, where towers stand inside the wall: kept green and plain, so it reads apart from the paving.
        if (kind === 'yardTurf') { set(look.lawn ? hex(look.lawn) : turf); lay(turfLight, 0.1 + 0.2 * fine); }
        if (kind === 'bank') lay(C.bank, 0.55 + 0.3 * fine);
        // Snow: in drifts on the open ground, more to the north and on the banks' tops; never on a road.
        const near = Math.min(...roads.map((l) => lineDistance(x, y, l)));
        const sn = snowA(x, y) * 0.7 + snowB(x, y) * 0.3, frac = Math.min(0.95, look.snow * (1 + smooth(300, -300, y) * 0.6));
        lay(C.snow, smooth(1 - frac, 1 - frac + 0.06, sn) * smooth(30, 44, near) * (kind === 'yardTurf' ? 0.5 : 1));
      } else if (kind === 'rock') {
        set(C.rock);
        // Bedded rock: darker in bands down the face, broken by the grit.
        lay(C.rockDark, 0.25 + 0.35 * smooth(0.35, 0.65, grit(x, y)) + 0.2 * smooth(0.5, 0.2, b));
      } else if (kind === 'ravine') {
        set(C.ravine);
        lay(C.rock, 0.3 * smooth(0.4, 0.7, b) + 0.2 * fine);
        if (look.snow > 0.3) lay(C.snow, 0.35 * smooth(0.45, 0.6, snowA(x, y)));
      } else if (kind === 'ward') {
        set(C.ward);
        lay(C.paving, 0.18 * smooth(0.4, 0.7, b));
      } else {
        set(C.paving);
        lay(C.ward, 0.16 * smooth(0.55, 0.75, a));
        lay(turfDark, 0.18 * smooth(0.7, 0.8, b));
      }
      const o = k * 4;
      data[o] = px[0];
      data[o + 1] = px[1];
      data[o + 2] = px[2];
      data[o + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** A polygon as a canvas path. */
function polyPath(ctx: CanvasRenderingContext2D, poly: readonly Point[]): void {
  poly.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
}

/** The plateau's paving: courses of stones with dark joints, on the plateau and the ward (not the yard shelf's turf). */
function paving(ctx: CanvasRenderingContext2D, tier: TierRelief, look: TierLook): void {
  const { board } = tier, rand = mulberry(4180);
  ctx.save();
  ctx.beginPath();
  polyPath(ctx, board.castle);
  polyPath(ctx, board.yardShelf);
  ctx.clip('evenodd');
  ctx.beginPath();
  ctx.rect(PAVED.x0, PAVED.y0, PAVED.x1 - PAVED.x0, board.wall.y1 - PAVED.y0);
  ctx.clip();
  ctx.strokeStyle = look.joints;
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = 1.4;
  for (let y = -700; y < board.wall.y0; y += 12) {
    ctx.beginPath();
    ctx.moveTo(-700, y);
    ctx.lineTo(1700, y);
    const shift = ((y / 12) % 2) * 9;
    for (let x = -700 + shift; x < 1700; x += 18) {
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 12);
    }
    ctx.stroke();
  }
  // Wear: paler and darker stones here and there.
  ctx.globalAlpha = 1;
  for (let i = 0; i < 500; i++) {
    const x = PAVED.x0 + rand() * (PAVED.x1 - PAVED.x0), y = PAVED.y0 + rand() * (board.wall.y0 - PAVED.y0);
    const sx = Math.floor((x + 700) / 18) * 18 - 700 + (Math.floor(y / 12) % 2 ? 9 : 0), sy = Math.floor(y / 12) * 12;
    ctx.fillStyle = rand() < 0.5 ? 'rgba(255, 250, 235, 0.10)' : 'rgba(20, 18, 16, 0.12)';
    ctx.fillRect(sx + 0.7, sy + 0.7, 16.6, 10.6);
  }
  ctx.restore();
  // A kerb of dark stone round the yard's lawn.
  ctx.save();
  ctx.strokeStyle = look.joints;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  polyPath(ctx, board.yardShelf);
  ctx.stroke();
  ctx.restore();
}

/** Stones scattered on the open ground, thicker at the banks' feet. */
function stones(ctx: CanvasRenderingContext2D, tier: TierRelief): void {
  const rand = mulberry(4190), roads = roadLines(tier).map((r) => r.line);
  const tones = ['#A6A6A0', '#94958F', '#B8B7AE', '#878883'];
  for (let i = 0; i < 160; i++) {
    const cx = -300 + rand() * 1600, cy = tier.board.wall.y1 + 8 + rand() * 700;
    if (Math.min(...roads.map((l) => lineDistance(cx, cy, l))) < 30) continue;
    for (let k = 0, n = 3 + Math.floor(rand() * 5); k < n; k++) {
      const sx = cx + (rand() - 0.5) * 16, sy = cy + (rand() - 0.5) * 10, rx = 1.4 + rand() * 3, ry = 1 + rand() * 1.8;
      ctx.fillStyle = 'rgba(30, 30, 28, 0.45)';
      ctx.beginPath();
      ctx.ellipse(sx + 0.8, sy + 1.1, rx * 1.1, ry * 1.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
      ctx.beginPath();
      ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** A line stroked in one style. */
function stroke(ctx: CanvasRenderingContext2D, line: readonly Point[], width: number, style: string, alpha = 1): void {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  line.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.stroke();
  ctx.restore();
}

/** Points along a line every `step` px, with its direction. */
function along(line: readonly Point[], step: number): { x: number; y: number; ux: number; uy: number }[] {
  const out: { x: number; y: number; ux: number; uy: number }[] = [];
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], l = Math.hypot(b.x - a.x, b.y - a.y);
    if (!l) continue;
    const ux = (b.x - a.x) / l, uy = (b.y - a.y) / l;
    for (let d = 0; d < l; d += step) out.push({ x: a.x + ux * d, y: a.y + uy * d, ux, uy });
  }
  return out;
}

/** One road outside the wall, in its bands: the dark verge (its kerb), the bank, the packed earth, the crown, ruts. */
function road(ctx: CanvasRenderingContext2D, line: readonly Point[], bands: RoadBands, seed: number, alpha = 1): void {
  stroke(ctx, line, ROAD_BANDS.verge, bands.verge, 0.9 * alpha);
  stroke(ctx, line, ROAD_BANDS.bank, bands.bank, alpha);
  stroke(ctx, line, ROAD_BANDS.earth, bands.earth, alpha);
  stroke(ctx, line, ROAD_BANDS.crown, bands.crown, 0.55 * alpha);
  const rand = mulberry(seed), points = along(line, 2);
  // Ruts either side of the crown, in broken lengths, and wear on the earth.
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = bands.bank;
  ctx.globalAlpha = 0.5 * alpha;
  for (const side of [-7, 7]) {
    for (let k = 0; k < points.length - 4; k += 3 + Math.floor(rand() * 6)) {
      const a = points[k], b = points[k + 2 + Math.floor(rand() * 3)];
      if (Math.hypot(a.x - b.x, a.y - b.y) > 12) continue;
      ctx.beginPath();
      ctx.moveTo(a.x - a.uy * side, a.y + a.ux * side);
      ctx.lineTo(b.x - b.uy * side, b.y + b.ux * side);
      ctx.stroke();
    }
  }
  ctx.restore();
  for (let i = 0; i < points.length / 3; i++) {
    const p = points[Math.floor(rand() * points.length)], off = (rand() - 0.5) * 26, r = 2 + rand() * 4;
    ctx.fillStyle = rand() < 0.5 ? `rgba(90, 76, 56, ${(0.06 + rand() * 0.1) * alpha})` : `rgba(255, 250, 232, ${(0.06 + rand() * 0.1) * alpha})`;
    ctx.beginPath();
    ctx.ellipse(p.x - p.uy * off, p.y + p.ux * off, r * 1.6, r, Math.atan2(p.uy, p.ux), 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Treads across each climb of the road outside the wall and in the yard: a dark riser and a pale nosing every `steps` px. */
function treads(ctx: CanvasRenderingContext2D, tier: TierRelief): void {
  for (const c of tier.board.climbs) {
    if (!c.steps || c === tier.board.siegeRamp?.ramp) continue;
    const dx = c.to.x - c.from.x, dy = c.to.y - c.from.y, l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l;
    for (let d = c.steps; d < l; d += c.steps) {
      const x = c.from.x + ux * d, y = c.from.y + uy * d;
      for (const [off, style, width] of [[0, 'rgba(40, 32, 24, 0.45)', 2], [1.6, 'rgba(255, 248, 230, 0.35)', 1.2]] as const) {
        ctx.strokeStyle = style;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(x + ux * off - uy * 17, y + uy * off + ux * 17);
        ctx.lineTo(x + ux * off + uy * 17, y + uy * off - ux * 17);
        ctx.stroke();
      }
    }
  }
}

/**
 * Level 35's siege ramp: timber heaped against the wall's face, planks laid across its climb with a dark gap
 * between each and a heavier cleat every tread, a log edge along its open side; the road worn over the middle.
 * Its open side's face (the lattice draws it on the ramp's last 8 px) shows the log ends.
 */
function siegeRamp(ctx: CanvasRenderingContext2D, tier: TierRelief): void {
  const siege = tier.board.siegeRamp;
  if (!siege) return;
  const xs = siege.ramp.poly.map((p) => p.x), ys = siege.ramp.poly.map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const rand = mulberry(4200);
  const planks = ['#8A6038', '#7C5430', '#93683E', '#7A5232', '#86603A'];
  for (let x = x0, n = 0; x < x1; x += 8, n++) {
    ctx.fillStyle = planks[Math.floor(rand() * planks.length)];
    ctx.fillRect(x, y0, 8, y1 - y0);
    ctx.fillStyle = 'rgba(30, 18, 8, 0.75)';
    ctx.fillRect(x, y0, 1.4, y1 - y0);
    // A cleat across every tread (siege.ramp.steps px).
    if (n % (siege.ramp.steps / 8) === 0) {
      ctx.fillStyle = '#4A3018';
      ctx.fillRect(x, y0, 3.2, y1 - y0);
      ctx.fillStyle = 'rgba(255, 230, 190, 0.35)';
      ctx.fillRect(x + 3.2, y0, 1, y1 - y0);
    }
    // Nail heads.
    ctx.fillStyle = '#2E2A26';
    for (const y of [y0 + 6, y1 - 14]) ctx.fillRect(x + 3, y, 1.4, 1.4);
  }
  // The open side's face: log ends in a row, and a dark band where the face meets the berm.
  for (let x = x0; x < x1; x += 7) {
    ctx.fillStyle = rand() < 0.5 ? '#6A4626' : '#5C3C20';
    ctx.beginPath();
    ctx.ellipse(x + 3.5, y1 - 4, 3.2, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(200, 160, 110, 0.55)';
    ctx.beginPath();
    ctx.ellipse(x + 3.5, y1 - 4, 1.4, 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(20, 12, 6, 0.6)';
  ctx.fillRect(x0, y1 - 0.8, x1 - x0, 2);
}

/**
 * F4: seen from above (upright) level 35's ramp read as a flat plank deck. The climb is shaded from dark at its foot
 * to light at its head, and both long sides fall into shadow, so it reads as a slope rising to the gate.
 */
function siegeRampShade(ctx: CanvasRenderingContext2D, tier: TierRelief): void {
  const siege = tier.board.siegeRamp;
  if (!siege) return;
  const xs = siege.ramp.poly.map((p) => p.x), ys = siege.ramp.poly.map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const [low, high] = siege.ramp.h0 <= siege.ramp.h1 ? [siege.ramp.from, siege.ramp.to] : [siege.ramp.to, siege.ramp.from];
  const climb = ctx.createLinearGradient(low.x, low.y, high.x, high.y);
  climb.addColorStop(0, 'rgba(18, 10, 4, 0.5)');
  climb.addColorStop(0.55, 'rgba(18, 10, 4, 0.12)');
  climb.addColorStop(1, 'rgba(255, 236, 200, 0.22)');
  ctx.fillStyle = climb;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  for (const [from, to] of [[y0, y0 + 7], [y1, y1 - 9]] as const) {
    const side = ctx.createLinearGradient(0, from, 0, to);
    side.addColorStop(0, 'rgba(14, 8, 3, 0.55)');
    side.addColorStop(1, 'rgba(14, 8, 3, 0)');
    ctx.fillStyle = side;
    ctx.fillRect(x0, Math.min(from, to), x1 - x0, Math.abs(to - from));
  }
}

/** The strip of kerb stones between two roads that climb side by side. */
function roadStrips(ctx: CanvasRenderingContext2D, id: TierMapId, look: TierLook): void {
  const rand = mulberry(4210);
  for (const [a, b] of TIER_ROAD_STRIPS[id] ?? []) {
    // A verge of turf between two kerbs: each road keeps its own edge.
    stroke(ctx, [a, b], 13, look.road.verge, 0.95);
    stroke(ctx, [a, b], 6, look.turf[0], 1);
    for (const p of along([a, b], 7)) {
      ctx.fillStyle = rand() < 0.5 ? '#9C988C' : '#7E7A70';
      ctx.fillRect(p.x - 1.4 + (rand() - 0.5) * 2, p.y, 2.8, 2.4);
    }
  }
}

/** Tier `id`'s ground picture: TIER_GROUND_RECT at one texel per sim px. Deterministic: the same on every visit. */
export function paintTierGround(id: TierMapId, tier: TierRelief): HTMLCanvasElement {
  const look = TIER_LOOKS[id], R = TIER_GROUND_RECT;
  const canvas = document.createElement('canvas');
  canvas.width = R.width;
  canvas.height = R.height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(fields(tier, look), 0, 0, canvas.width, canvas.height);
  ctx.translate(-R.x, -R.y);
  paving(ctx, tier, look);
  stones(ctx, tier);
  siegeRamp(ctx, tier);
  const { board } = tier, map = board.map, inside = board.gateDistance;
  // Each road outside the wall, to the gate, the other roads first; the main road last.
  for (const [n, { id: road0 }] of roadLines(tier).entries()) {
    const path = roadPath(map, road0), main = road0 === undefined || road0 === map.mainRoad;
    road(ctx, cutAt(path, gateAlong(path, board.gate)), main ? look.road : look.otherRoad, 4220 + n);
  }
  if (board.siegeRamp) {
    // The planks show through the road's earth on the ramp.
    ctx.save();
    ctx.globalAlpha = 0.45;
    siegeRamp(ctx, tier);
    ctx.restore();
    // Over the planks and the road alike: the slope's light and its side shadows.
    siegeRampShade(ctx, tier);
  }
  roadStrips(ctx, id, look);
  treads(ctx, tier);
  // The yard's road behind the wall, from the gate to the keep's door: sand on the paving, a dark edge.
  const yardRoad = cutFrom(roadPath(map, map.mainRoad), inside - 24);
  stroke(ctx, yardRoad, 44, look.yardEdge, 0.9);
  stroke(ctx, yardRoad, 36, look.yard, 1);
  stroke(ctx, yardRoad, 14, '#FFF4D8', 0.3);
  return canvas;
}

/** How far along `path` it first reaches the gate. */
function gateAlong(path: ReturnType<typeof roadPath>, gate: Point): number {
  const end = pathLength(path);
  for (let d = 0; d < end; d += 2) {
    const p = positionAlongPath(path, d);
    if (Math.hypot(p.x - gate.x, p.y - gate.y) < 2) return d;
  }
  return end;
}

/** The road from its start to `d` px along it. */
function cutAt(path: ReturnType<typeof roadPath>, d: number): Point[] {
  const out: Point[] = [];
  for (let s = 0; s < d; s += 8) out.push(positionAlongPath(path, s));
  out.push(positionAlongPath(path, d));
  return out;
}

/** The road from `d` px along it to its end. */
function cutFrom(path: ReturnType<typeof roadPath>, d: number): Point[] {
  const out: Point[] = [], end = pathLength(path);
  for (let s = d; s < end; s += 8) out.push(positionAlongPath(path, s));
  out.push(positionAlongPath(path, end));
  return out;
}
