// A board's ground and trail, painted once to a canvas and laid on the ground
// plane. The trail follows the sim's path exactly, so what the player sees is
// where the Goblins walk. What is painted (grass, trail, stone, the banks of
// any water) comes from the board's GroundKind (boards/); nothing here names
// a board. Colours start from the Classic and Painted palettes
// (src/game/palette.ts).
import { MAP_HEIGHT, type MapDef, type Point, type Rect } from '../../sim';
import { PATH_WIDTH } from '../draw/map';

/** How a board's ground is painted. Widths are in sim px, across the trail. */
export interface GroundKind {
  grass: { base: string; patches: readonly string[]; blades: readonly string[] };
  trail: {
    /** Trodden grass beside the trail: a tint, not road. */
    trodden: { width: number; colour: string };
    /** The road as drawn: its bank, the packed earth on it and the lighter crown. */
    bank: { width: number; colour: string };
    earth: { width: number; colour: string };
    crown: { width: number; colour: string };
    /** Wear on the earth, as `r, g, b`. */
    dark: string;
    light: string;
    rut: string;
    stones: readonly string[];
    /** The furthest a stone lies from the centre line. */
    verge: number;
  };
  flowers: readonly string[];
  /** Flat stone showing through the grass, off the trail. */
  stone?: { patches: number; colours: readonly string[]; shade: string };
  water?: WaterKind;
  /** Anything else of the board's own painted over the grass and under the trail (the Pass's rock and ledge), in sim px. */
  under?(ctx: CanvasRenderingContext2D, map: MapDef): void;
  /** Anything of the board's own painted over the trail, before the wildflowers (the Pass's goat track, clear of the stones laid off the trail, and its stone risers where the road climbs), in sim px. */
  over?(ctx: CanvasRenderingContext2D, map: MapDef): void;
}

/** A board's water: its colours, and how fast its surface drifts downstream. */
export interface WaterKind {
  deep: string;
  shallow: string;
  glint: string;
  /** The wet earth between the grass and the water. */
  bank: string;
  bankStones: readonly string[];
  /** Sim px a tick. */
  flow: number;
  /** A lake (the Pass's tarn): an end at the board's edge is rounded just past it instead of running on. */
  still?: boolean;
}

/** The furthest from its centre line a board's road is drawn. */
export function roadReach(ground: GroundKind): number {
  return Math.max(ground.trail.bank.width / 2, ground.trail.verge);
}

/** Wet earth between a water box's edge and the water drawn in it. */
export const BANK = 6;
/** How far water that reaches the board's edge runs on past it. */
export const WATER_RUN = 1500;
/** How far a lake that reaches the board's edge runs on past it. */
const LAKE_RUN = 36;
const POOL_RADIUS = 26;

/**
 * Where a water box (MapDef.water) is drawn as water: inside the box by the
 * width of its bank. An end at the board's edge runs on past it; an end
 * inside the board is a pool's rounded end. `left`..`bottom` are sim px.
 */
export interface WaterShape { left: number; right: number; top: number; bottom: number; roundTop: boolean; roundBottom: boolean; radius: number }

export function waterShapes(map: MapDef, kind?: WaterKind): WaterShape[] {
  return (map.water ?? []).map((box: Rect) => {
    const atTop = box.y <= 0, atBottom = box.y + box.height >= MAP_HEIGHT;
    const runsTop = atTop && !kind?.still, runsBottom = atBottom && !kind?.still;
    return {
      left: box.x + BANK,
      right: box.x + box.width - BANK,
      top: runsTop ? -WATER_RUN : atTop ? -LAKE_RUN : box.y + BANK,
      bottom: runsBottom ? MAP_HEIGHT + WATER_RUN : atBottom ? MAP_HEIGHT + LAKE_RUN : box.y + box.height - BANK,
      roundTop: !runsTop,
      roundBottom: !runsBottom,
      radius: Math.min(POOL_RADIUS, (box.width - BANK * 2) / 2),
    };
  });
}

/** True where a shape is water, `margin` px inside its edge (negative: outside it). */
export function inWater(shape: WaterShape, x: number, y: number, margin = 0): boolean {
  const l = shape.left + margin, r = shape.right - margin, t = shape.top + margin, b = shape.bottom - margin;
  if (x < l || x > r || y < t || y > b) return false;
  const radius = Math.max(0, shape.radius - margin);
  const cx = Math.max(l + radius, Math.min(r - radius, x));
  if (shape.roundTop && y < t + radius && Math.hypot(x - cx, y - (t + radius)) > radius) return false;
  if (shape.roundBottom && y > b - radius && Math.hypot(x - cx, y - (b - radius)) > radius) return false;
  return true;
}

/** A shape's edge as a canvas path, grown by `grow` px. */
function waterPath(ctx: CanvasRenderingContext2D, shape: WaterShape, grow: number): void {
  const l = shape.left - grow, r = shape.right + grow, t = shape.top - grow, b = shape.bottom + grow, radius = shape.radius + grow;
  ctx.beginPath();
  ctx.roundRect(l, t, r - l, b - t, [shape.roundTop ? radius : 0, shape.roundTop ? radius : 0, shape.roundBottom ? radius : 0, shape.roundBottom ? radius : 0]);
}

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
export function grassTile(ground: GroundKind, size = 256): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry(60);
  ctx.fillStyle = ground.grass.base;
  ctx.fillRect(0, 0, size, size);
  // Soft patches first, then short blades; each is drawn at its wrapped copies so the tile has no seam.
  const wrapped = (x: number, y: number, r: number, draw: (x: number, y: number) => void) => {
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
      if (x + dx > -r && x + dx < size + r && y + dy > -r && y + dy < size + r) draw(x + dx, y + dy);
    }
  };
  for (let i = 0; i < 70; i++) {
    const x = rand() * size, y = rand() * size, r = 14 + rand() * 30;
    const tone = ground.grass.patches[Math.floor(rand() * ground.grass.patches.length)];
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
    ctx.strokeStyle = ground.grass.blades[Math.floor(rand() * ground.grass.blades.length)] + 'b0';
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

/**
 * The board patch: grass, the trail with worn edges, ruts and stones, the banks of any water; its rim fades out to nothing.
 * `worn` (milestone 63) varies the grass's colour across the board and breaks the road's edges up.
 */
export function boardPatch(map: MapDef, grass: HTMLCanvasElement, ground: GroundKind, worn = true): HTMLCanvasElement {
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

  if (worn) varyGrass(ctx);
  ground.under?.(ctx, map);

  const line = trailLine(map);
  const { trail } = ground;
  const waters = waterShapes(map, ground.water);
  const nearTrail = (x: number, y: number, reach: number): boolean => line.slice(1).some((b, i) => {
    const a = line[i], length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / (length * length)));
    return Math.hypot(x - (a.x + (b.x - a.x) * t), y - (a.y + (b.y - a.y) * t)) < reach;
  });
  if (ground.stone) paveStone(ctx, ground.stone, (x, y) => nearTrail(x, y, PATH_WIDTH / 2 + 22) || waters.some((w) => inWater(w, x, y, -24)));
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
  stroke(trail.trodden.width, trail.trodden.colour, 5);
  stroke(trail.bank.width, trail.bank.colour, 1.5);
  stroke(trail.earth.width, trail.earth.colour, 1);
  stroke(trail.crown.width, trail.crown.colour, 3);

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
  if (worn) {
    // The road's edges, broken up: earth scuffed out onto the bank's rim, grass grown in over it, and bare trodden ground inside each bend.
    const wear = mulberry(6363), edge = trail.bank.width / 2, reach = roadReach(ground);
    for (let i = 0; i < 900; i++) {
      const side = wear() < 0.5 ? -1 : 1, out = wear() < 0.4;
      const r = out ? 1.2 + wear() * 2.2 : 1.5 + wear() * 3.2;
      // Scuffs stay inside the road's reach (boards.test.ts holds build cells clear of it); grass bites up to 6 px in.
      const p = along(wear() * total, side * (out ? Math.min(edge + wear() * 2, reach - r * 0.5) : edge - wear() * 6));
      ctx.fillStyle = out ? trail.bank.colour : ground.grass.blades[Math.floor(wear() * ground.grass.blades.length)];
      ctx.globalAlpha = out ? 0.75 : 0.8;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * (1.3 + wear()), r * 0.8, p.angle, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (let i = 1; i < line.length - 1; i++) {
      const a = line[i - 1], b = line[i], c = line[i + 1];
      const inx = (a.x - b.x) / (Math.hypot(a.x - b.x, a.y - b.y) || 1) + (c.x - b.x) / (Math.hypot(c.x - b.x, c.y - b.y) || 1);
      const iny = (a.y - b.y) / (Math.hypot(a.x - b.x, a.y - b.y) || 1) + (c.y - b.y) / (Math.hypot(c.x - b.x, c.y - b.y) || 1);
      const far = Math.hypot(inx, iny) || 1, x = b.x + (inx / far) * (edge * 0.8), y = b.y + (iny / far) * (edge * 0.8);
      const bare = ctx.createRadialGradient(x, y, 2, x, y, edge * 0.75);
      bare.addColorStop(0, `rgba(${trail.light}, 0.3)`);
      bare.addColorStop(1, `rgba(${trail.light}, 0)`);
      ctx.fillStyle = bare;
      ctx.fillRect(x - edge, y - edge, edge * 2, edge * 2);
    }
  }
  for (let i = 0; i < 520; i++) {
    const p = along(rand() * total, (rand() - 0.5) * (trail.earth.width - 5));
    const r = 2 + rand() * 6;
    ctx.fillStyle = rand() < 0.5 ? `rgba(${trail.dark}, ${0.10 + rand() * 0.14})` : `rgba(${trail.light}, ${0.08 + rand() * 0.12})`;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 1.6, r, p.angle, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const side of [-8, 8]) {
    ctx.strokeStyle = `rgba(${trail.rut}, 0.34)`;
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
    const p = along(rand() * total, (rand() < 0.5 ? -1 : 1) * (edge ? trail.verge - 5 + rand() * 5 : rand() * (trail.earth.width / 2 - 2.5)));
    const r = 0.8 + rand() * (edge ? 2.2 : 1.2);
    ctx.fillStyle = 'rgba(60, 52, 42, 0.35)';
    ctx.beginPath();
    ctx.ellipse(p.x + 0.6, p.y + 0.7, r * 1.25, r, rand() * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = trail.stones[Math.floor(rand() * 4)];
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 1.2, r * 0.9, rand() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ground.over?.(ctx, map);
  // Wildflowers off the trail.
  for (let i = 0; i < 420; i++) {
    const x = PATCH.x + rand() * PATCH.width, y = PATCH.y + rand() * PATCH.height;
    if (segments.some((s) => {
      const t = Math.max(0, Math.min(1, ((x - s.a.x) * (s.b.x - s.a.x) + (y - s.a.y) * (s.b.y - s.a.y)) / (s.length * s.length)));
      return Math.hypot(x - (s.a.x + (s.b.x - s.a.x) * t), y - (s.a.y + (s.b.y - s.a.y) * t)) < PATH_WIDTH / 2 + 8;
    })) continue;
    ctx.fillStyle = ground.flowers[Math.floor(rand() * ground.flowers.length)];
    ctx.beginPath();
    ctx.arc(x, y, 0.7 + rand() * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  if (ground.water) for (const shape of waters) paintBank(ctx, shape, ground.water);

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

/** Colour variation across the board: broad soft patches of sun-bleached, lush and mossy grass over the tiled green. */
function varyGrass(ctx: CanvasRenderingContext2D): void {
  const rand = mulberry(6364);
  const tints = ['214, 200, 104', '36, 70, 34', '150, 176, 72', '58, 96, 62'];
  for (let i = 0; i < 110; i++) {
    const x = PATCH.x + rand() * PATCH.width, y = PATCH.y + rand() * PATCH.height, r = 36 + rand() * 96;
    const tint = tints[Math.floor(rand() * tints.length)], strength = 0.07 + rand() * 0.1;
    const patch = ctx.createRadialGradient(x, y, r * 0.15, x, y, r);
    patch.addColorStop(0, `rgba(${tint}, ${strength})`);
    patch.addColorStop(1, `rgba(${tint}, 0)`);
    ctx.fillStyle = patch;
    ctx.save();
    // Deeper than wide on the ground: the board is seen from low in the south, which draws depth squashed.
    ctx.translate(x, y);
    ctx.scale(1, 1.5);
    ctx.translate(-x, -y);
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
  }
}

/** Flat stone showing through the grass: clusters of pale slabs, none where `taken` says the trail or water is. */
function paveStone(ctx: CanvasRenderingContext2D, stone: NonNullable<GroundKind['stone']>, taken: (x: number, y: number) => boolean): void {
  const rand = mulberry(6262);
  for (let i = 0, laid = 0; i < stone.patches * 6 && laid < stone.patches; i++) {
    const cx = PATCH.x + rand() * PATCH.width, cy = PATCH.y + rand() * PATCH.height, slabs = 4 + Math.floor(rand() * 7), reach = 10 + rand() * 16;
    if (taken(cx, cy)) continue;
    laid++;
    for (let j = 0; j < slabs; j++) {
      const angle = rand() * Math.PI * 2, far = Math.sqrt(rand()) * reach;
      const x = cx + Math.cos(angle) * far * 1.5, y = cy + Math.sin(angle) * far * 0.8;
      const rx = 3 + rand() * 6, ry = 2 + rand() * 3.5, turn = (rand() - 0.5) * 0.8, colour = stone.colours[Math.floor(rand() * stone.colours.length)];
      if (taken(x, y)) continue;
      ctx.fillStyle = stone.shade;
      ctx.beginPath();
      ctx.ellipse(x + 0.8, y + 1.1, rx * 1.08, ry * 1.1, turn, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** The ground around a water shape: damp grass, then wet earth with stones, out to the edge of its box. The water itself is a mesh (water.ts). */
function paintBank(ctx: CanvasRenderingContext2D, shape: WaterShape, water: WaterKind): void {
  ctx.save();
  ctx.shadowColor = 'rgba(52, 78, 44, 0.6)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = 'rgba(52, 78, 44, 0.5)';
  waterPath(ctx, shape, BANK);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = water.bank;
  waterPath(ctx, shape, BANK);
  ctx.fill();
  const rand = mulberry(2727);
  const top = Math.max(shape.top, PATCH.y), bottom = Math.min(shape.bottom, PATCH.y + PATCH.height);
  for (let i = 0; i < 520; i++) {
    const x = shape.left - BANK + rand() * (shape.right - shape.left + BANK * 2), y = top - BANK + rand() * (bottom - top + BANK * 2);
    const r = 0.9 + rand() * 1.7, turn = rand() * 3, colour = water.bankStones[Math.floor(rand() * water.bankStones.length)];
    if (!inWater(shape, x, y, -BANK + 1.5) || inWater(shape, x, y, 1)) continue;
    ctx.fillStyle = 'rgba(40, 44, 40, 0.4)';
    ctx.beginPath();
    ctx.ellipse(x + 0.5, y + 0.6, r * 1.3, r, turn, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.2, r * 0.9, turn, 0, Math.PI * 2);
    ctx.fill();
  }
  // A dark line where the bank drops to the water.
  ctx.strokeStyle = 'rgba(30, 44, 48, 0.55)';
  ctx.lineWidth = 1.6;
  waterPath(ctx, shape, 0.4);
  ctx.stroke();
}
