// Milestone 60: Meadow's ground and trail, painted once to a canvas and laid
// on the ground plane. The trail follows the sim's path exactly, so what the
// player sees is where the Goblins walk. Colours start from the Classic and
// Painted palettes (src/game/palette.ts).
import type { MapDef, Point } from '../../sim';
import { PATH_WIDTH } from '../draw/map';

/** Deterministic noise: the ground is the same on every visit. */
export function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The painted patch: the board and a margin around it, in sim px. */
export const PATCH = { x: -160, y: -128, width: 1280, height: 736 };
/** Texels per sim px. */
const DENSITY = 2;
/** How far the trail runs past the board at each end (to the cave and the town). */
export const TRAIL_OVERRUN = 150;

/** The path with its ends carried past the board's edges. */
export function trailLine(map: MapDef): Point[] {
  const path = map.path;
  const first = path[0], second = path[1], last = path[path.length - 1], before = path[path.length - 2];
  const out = (a: Point, b: Point): Point => {
    const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    return { x: a.x + ((a.x - b.x) / d) * TRAIL_OVERRUN, y: a.y + ((a.y - b.y) / d) * TRAIL_OVERRUN };
  };
  return [out(first, second), ...path, out(last, before)];
}

/** A tiling square of grass. */
export function grassTile(size = 256): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry(60);
  ctx.fillStyle = '#5c8040';
  ctx.fillRect(0, 0, size, size);
  // Soft patches first, then short blades; each is drawn at its wrapped copies so the tile has no seam.
  const wrapped = (x: number, y: number, r: number, draw: (x: number, y: number) => void) => {
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
      if (x + dx > -r && x + dx < size + r && y + dy > -r && y + dy < size + r) draw(x + dx, y + dy);
    }
  };
  for (let i = 0; i < 70; i++) {
    const x = rand() * size, y = rand() * size, r = 14 + rand() * 30;
    const tone = ['#6a9148', '#527638', '#648a42', '#4d7036', '#73994c'][Math.floor(rand() * 5)];
    wrapped(x, y, r, (px, py) => {
      const g = ctx.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, tone + '66');
      g.addColorStop(1, tone + '00');
      ctx.fillStyle = g;
      ctx.fillRect(px - r, py - r, r * 2, r * 2);
    });
  }
  ctx.lineCap = 'round';
  for (let i = 0; i < 2600; i++) {
    const x = rand() * size, y = rand() * size, len = 2 + rand() * 4, lean = (rand() - 0.5) * 2.4;
    ctx.strokeStyle = ['#7aa353', '#4a6c33', '#86ad5a', '#557b3a', '#3f6030'][Math.floor(rand() * 5)] + 'b0';
    ctx.lineWidth = 0.7 + rand() * 0.6;
    wrapped(x, y, 6, (px, py) => {
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + lean, py - len);
      ctx.stroke();
    });
  }
  return canvas;
}

/** The board patch: grass, the trail with worn edges, ruts and stones; its rim fades out to nothing. */
export function boardPatch(map: MapDef, grass: HTMLCanvasElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = PATCH.width * DENSITY;
  canvas.height = PATCH.height * DENSITY;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(DENSITY, DENSITY);
  ctx.translate(-PATCH.x, -PATCH.y);
  ctx.save();
  // The tile is drawn at half size here so one texel of it is one texel of the patch.
  ctx.scale(1 / DENSITY, 1 / DENSITY);
  ctx.fillStyle = ctx.createPattern(grass, 'repeat')!;
  ctx.fillRect(PATCH.x * DENSITY, PATCH.y * DENSITY, PATCH.width * DENSITY, PATCH.height * DENSITY);
  ctx.restore();

  const line = trailLine(map);
  const stroke = (width: number, style: string, blur = 0) => {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'butt';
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
  // Trodden grass, the bank, then the packed earth.
  stroke(PATH_WIDTH + 12, 'rgba(70, 92, 48, 0.55)', 5);
  stroke(PATH_WIDTH + 3, '#8a7048', 1.5);
  stroke(PATH_WIDTH - 3, '#b89868', 1);
  stroke(PATH_WIDTH - 16, 'rgba(203, 176, 132, 0.55)', 3);

  // Wear along the trail: darker and lighter blotches, cart ruts, stones.
  const rand = mulberry(6060);
  const segments = line.slice(1).map((b, i) => ({ a: line[i], b, length: Math.hypot(b.x - line[i].x, b.y - line[i].y) }));
  const total = segments.reduce((sum, s) => sum + s.length, 0);
  const along = (distance: number, side: number): Point & { angle: number } => {
    let d = distance;
    for (const s of segments) {
      if (d <= s.length) {
        const t = d / s.length, ux = (s.b.x - s.a.x) / s.length, uy = (s.b.y - s.a.y) / s.length;
        return { x: s.a.x + (s.b.x - s.a.x) * t - uy * side, y: s.a.y + (s.b.y - s.a.y) * t + ux * side, angle: Math.atan2(uy, ux) };
      }
      d -= s.length;
    }
    const s = segments[segments.length - 1];
    return { ...s.b, angle: 0 };
  };
  for (let i = 0; i < 520; i++) {
    const p = along(rand() * total, (rand() - 0.5) * (PATH_WIDTH - 8));
    const r = 2 + rand() * 6;
    ctx.fillStyle = rand() < 0.5 ? `rgba(120, 96, 62, ${0.10 + rand() * 0.14})` : `rgba(226, 204, 160, ${0.08 + rand() * 0.12})`;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 1.6, r, p.angle, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const side of [-8, 8]) {
    ctx.strokeStyle = 'rgba(112, 88, 56, 0.34)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (let d = 0; d < total; d += 9 + rand() * 22) {
      const a = along(d, side + (rand() - 0.5) * 1.5), b = along(Math.min(total, d + 5 + rand() * 12), side + (rand() - 0.5) * 1.5);
      if (Math.hypot(a.x - b.x, a.y - b.y) > 20) continue;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }
  for (let i = 0; i < 230; i++) {
    const edge = rand() < 0.7;
    const p = along(rand() * total, (rand() < 0.5 ? -1 : 1) * (edge ? PATH_WIDTH / 2 - 2 + rand() * 5 : rand() * (PATH_WIDTH / 2 - 4)));
    const r = 0.8 + rand() * (edge ? 2.2 : 1.2);
    ctx.fillStyle = 'rgba(60, 52, 42, 0.35)';
    ctx.beginPath();
    ctx.ellipse(p.x + 0.6, p.y + 0.7, r * 1.25, r, rand() * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = ['#a9a294', '#8f897c', '#bdb5a2', '#7d7a70'][Math.floor(rand() * 4)];
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 1.2, r * 0.9, rand() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Wildflowers off the trail.
  for (let i = 0; i < 420; i++) {
    const x = PATCH.x + rand() * PATCH.width, y = PATCH.y + rand() * PATCH.height;
    if (segments.some((s) => {
      const t = Math.max(0, Math.min(1, ((x - s.a.x) * (s.b.x - s.a.x) + (y - s.a.y) * (s.b.y - s.a.y)) / (s.length * s.length)));
      return Math.hypot(x - (s.a.x + (s.b.x - s.a.x) * t), y - (s.a.y + (s.b.y - s.a.y) * t)) < PATH_WIDTH / 2 + 8;
    })) continue;
    ctx.fillStyle = ['#f4ecc0', '#f0c84a', '#e8e4f2', '#d98fb0'][Math.floor(rand() * 4)];
    ctx.beginPath();
    ctx.arc(x, y, 0.7 + rand() * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fade the rim so the patch melts into the tiled grass around it.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'destination-in';
  const w = canvas.width, h = canvas.height, rim = 48 * DENSITY;
  for (const [x0, y0, x1, y1] of [[0, 0, rim, 0], [w, 0, w - rim, 0], [0, 0, 0, rim], [0, h, 0, h - rim]]) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.fillStyle = g;
    // Each pass keeps the whole canvas except its own rim.
    ctx.fillRect(0, 0, w, h);
  }
  return canvas;
}
