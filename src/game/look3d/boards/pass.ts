// Milestone 70: the Mountain Pass in the 3D look (?look=3d&board=pass), on
// its own kit (scripts/art/m70_pass_kit.py). Snow-capped granite packed over
// the map's northern crag rects where it hides nothing, big peaks standing
// back in the haze, pines thinning out toward the heights, and only low
// things (scree, snowy boulders, the drop's lip, shore stones) on the
// southern crags, which are on the camera's side. The ground does the rest:
// cold turf that pales and takes snow as it climbs, rock under every crag
// rect, painted steps showing the climb from the first lane to the shelf and
// on to the crest, the goat track as a narrow ledge path with a marked
// entrance at each end, and the tarn as still dark water.
import {
  MAP_HEIGHT, MAP_WIDTH, PASS_CRAGS, PASS_GOAT_ROAD, PASS_GOAT_TRACK, PASS_HIGH_GROUND, PASS_TARN,
  type MapDef, type Point, type Rect,
} from '../../../sim';
import { PATH_WIDTH } from '../../draw/map';
import type { LayoutKind } from '../../layout';
import { BOARD_CAMERA, PORTRAIT_CAMERA, type CameraSpec } from '../camera';
import { mulberry, PATCH, TRAIL_OVERRUN, type GroundKind } from '../ground';
import type { BoardKind, Laid } from '../tables';
import { cameraSide, depthOf, openGround, settlement, townBox, undergrowth, wood, type Spot } from './lay';

const CELL = 32;

/**
 * Each rock piece's footprint per sim px of drawn height: its width (model X)
 * and depth (model Z), from the kit as built (scripts/art/m70_pass_kit.py
 * prints them). pass.test.ts holds these to the kit file.
 */
export const FOOTPRINTS: Record<string, { w: number; d: number }> = {
  MountainTall: { w: 1.94, d: 1.38 },
  MountainBroad: { w: 2.21, d: 1.64 },
  MountainWall: { w: 3.88, d: 2.07 },
  MountainLow: { w: 2.46, d: 2.29 },
  PeakA: { w: 1.72, d: 1.05 },
  PeakB: { w: 1.76, d: 1.06 },
  PeakC: { w: 1.33, d: 0.83 },
  SnowBoulder: { w: 2.3, d: 1.36 },
  Boulder: { w: 2.27, d: 1.38 },
  Scree: { w: 12.2, d: 7.6 },
  Lip: { w: 12.9, d: 2.18 },
  Shore: { w: 22.3, d: 3.4 },
  Cairn: { w: 0.62, d: 0.66 },
  Waymark: { w: 0.5, d: 0.31 },
  SnowPine: { w: 0.43, d: 0.5 },
};

const inRect = (x: number, y: number, r: Rect): boolean => x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height;
const onCrag = (x: number, y: number): boolean => PASS_CRAGS.some((r) => inRect(x, y, r));

function segmentDistance(p: Point, a: Point, b: Point): number {
  const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (length * length)));
  return Math.hypot(p.x - (a.x + (b.x - a.x) * t), p.y - (a.y + (b.y - a.y) * t));
}
const lineDistance = (p: Point, line: readonly Point[]): number =>
  Math.min(...line.slice(1).map((b, i) => segmentDistance(p, line[i], b)));

/** The goat track as painted: from past the west edge, along its approach, to where it joins the main road. */
export function goatLine(map: MapDef): Point[] {
  const road = (map.otherRoads ?? PASS_GOAT_TRACK.otherRoads!).find((r) => r.id === PASS_GOAT_ROAD) ?? PASS_GOAT_TRACK.otherRoads![0];
  const first = road.approach[0];
  return [{ x: first.x - TRAIL_OVERRUN, y: first.y }, ...road.approach, map.path[road.joinIndex]];
}

/** The main road with its ends carried past the board. */
const mainLine = (map: MapDef): Point[] => [
  { x: map.path[0].x - TRAIL_OVERRUN, y: map.path[0].y },
  ...map.path,
  { x: map.path[map.path.length - 1].x + TRAIL_OVERRUN, y: map.path[map.path.length - 1].y },
];

/** A piece laid at a spot, `height` sim px tall at scale 1. */
interface Try { piece: string; height: number; x: number; y: number; turn: number; scale: number }

/**
 * True when a rock piece at `t` covers, seen from the camera, only crag rock
 * or ground off the board (not the camera's side, not the town's ground): no
 * build cell, no road, no goat track, no tarn. Its footprint (FOOTPRINTS) is
 * sampled, each point at the height a cone of the piece's height has there,
 * and followed to where that height falls on the ground from the eye.
 */
function fits(camera: CameraSpec, map: MapDef, goat: readonly Point[], kind: LayoutKind, t: Try, clearance = 16): boolean {
  const eye = camera.position, foot = FOOTPRINTS[t.piece], h = t.height * t.scale;
  const hx = (foot.w * h) / 2 + 2, hz = (foot.d * h) / 2 + 2, cos = Math.cos(t.turn), sin = Math.sin(t.turn);
  const road = mainLine(map), town = townBox(map);
  const ok = (px: number, py: number): boolean => {
    if (py > MAP_HEIGHT || cameraSide(kind, px, py)) return false;
    const offBoard = px < 0 || px > MAP_WIDTH || py < 0;
    if (offBoard ? px > town.x && px < town.x + town.width && py > town.y && py < town.y + town.height : !onCrag(px, py)) return false;
    return lineDistance({ x: px, y: py }, goat) >= clearance && lineDistance({ x: px, y: py }, road) >= PATH_WIDTH / 2 + 6;
  };
  for (const u of [-1, -0.5, 0, 0.5, 1]) {
    for (const v of [-1, -0.5, 0, 0.5, 1]) {
      const lx = u * hx, lz = v * hz;
      const px = t.x + lx * cos + lz * sin, py = t.y - lx * sin + lz * cos;
      // A cone: full height at the middle, a quarter of it at the rim (the rock's scree skirt and lower faces).
      const up = h * (1 - 0.75 * Math.max(Math.abs(u), Math.abs(v)));
      const grow = eye.y / (eye.y - up);
      const fx = eye.x + (px - eye.x) * grow, fy = eye.z + (py - eye.z) * grow;
      for (let i = 0; i <= 4; i++) if (!ok(px + ((fx - px) * i) / 4, py + ((fy - py) * i) / 4)) return false;
    }
  }
  return true;
}

function passScenery(map: MapDef, kind: LayoutKind, camera: CameraSpec = CAMERAS[kind]): Laid[] {
  const rand = mulberry(7070);
  const goat = goatLine(map);
  const placed: Try[] = [];
  const reachOf = (t: Pick<Try, 'piece' | 'height' | 'scale'>) => (FOOTPRINTS[t.piece].w * t.height * t.scale) / 2;
  const clear = (t: Try, gap: number) => !placed.some((p) => Math.hypot(p.x - t.x, p.y - t.y) < (reachOf(p) + reachOf(t)) * gap);
  /** Up to `most` of a piece with its centre in `zone`, each where it fits; tried largest first. */
  const pack = (piece: string, height: number, zones: readonly Rect[], scales: [number, number], most: number, gap: number, turns: [number, number] = [-0.35, 0.35]): void => {
    const area = zones.reduce((sum, r) => sum + r.width * r.height, 0);
    let count = 0;
    for (let i = 0; i < 2600 && count < most; i++) {
      let pick = rand() * area;
      const zone = zones.find((r) => (pick -= r.width * r.height) < 0) ?? zones[zones.length - 1];
      // Larger first: the scale shrinks as the tries go on.
      const scale = scales[1] - (scales[1] - scales[0]) * Math.min(1, i / 1800) * (0.6 + rand() * 0.4);
      const t: Try = { piece, height, x: zone.x + rand() * zone.width, y: zone.y + rand() * zone.height, turn: turns[0] + rand() * (turns[1] - turns[0]), scale };
      if (!clear(t, gap) || !fits(camera, map, goat, kind, t)) continue;
      placed.push(t);
      count++;
    }
  };
  const zone = (x: number, y: number, width: number, height: number): Rect => ({ x, y, width, height });

  // The north-west heights and the north-east wall: tall snow-capped mountains, then broader shoulders between them.
  const northWest = zone(-260, -220, 540, 360), northEast = zone(830, -220, 230, 450);
  pack('MountainTall', 120, [northWest, northEast], [0.75, 1.25], 9, 0.62);
  pack('MountainBroad', 100, [northWest, northEast], [0.6, 1.1], 10, 0.58);
  // The skyline behind the crest: long ridges along row 0, rising behind the high ground.
  pack('MountainWall', 70, [zone(250, -150, 620, 160)], [0.8, 1.35], 7, 0.5, [-0.12, 0.12]);
  pack('MountainTall', 120, [zone(250, -170, 620, 120)], [0.55, 0.85], 4, 0.5);
  pack('MountainBroad', 100, [zone(250, -320, 620, 200)], [0.9, 1.4], 6, 0.55);
  // The gorge's east wall: low rock only, which leaves the cells around it in view.
  pack('MountainLow', 50, [zone(768, 120, 64, 140)], [0.55, 1], 4, 0.5);
  // Snowy boulders filling between the masses, then on the southern rects (low ones there).
  pack('SnowBoulder', 26, [northWest, northEast, zone(250, -150, 620, 160)], [0.6, 1.1], 12, 0.75, [-3.14, 3.14]);
  pack('Boulder', 22, [northWest, northEast, zone(768, 120, 64, 140)], [0.6, 1.1], 10, 0.75, [-3.14, 3.14]);
  const south = PASS_CRAGS.filter((r) => r.y + r.height > 8 * CELL);
  pack('Boulder', 12, south, [0.6, 1.1], 12, 0.8, [-3.14, 3.14]);
  pack('Scree', 5, [...south, zone(0, 168, 160, 24)], [0.6, 1.1], 26, 0.55, [-0.5, 0.5]);
  const rock = new Map<string, Try[]>();
  for (const t of placed) rock.set(`${t.piece}:${t.height}`, [...(rock.get(`${t.piece}:${t.height}`) ?? []), t]);
  const laid: Laid[] = [...rock.entries()].map(([key, spots]) => ({ piece: key.split(':')[0], height: Number(key.split(':')[1]), spots: spots.map(({ x, y, turn, scale }) => ({ x, y, turn, scale })), thins: false }));

  // The drop below the first lane: a rocky lip along row 14, its slabs tipped out over the fall.
  const lips: Spot[] = [];
  for (const x of [80, 240]) {
    const t: Try = { piece: 'Lip', height: 12, x, y: 464, turn: (rand() - 0.5) * 0.06, scale: 1 };
    if (fits(camera, map, goat, kind, t)) lips.push(t);
  }
  laid.push({ piece: 'Lip', height: 12, spots: lips, thins: false });
  // Shore stones along the tarn's sides, lying half in the water.
  const shore: Spot[] = [];
  for (let y = PASS_TARN.y + 50; y < PASS_TARN.y + PASS_TARN.height; y += 74) {
    shore.push({ x: PASS_TARN.x + 6, y: y + (rand() - 0.5) * 20, turn: Math.PI / 2 + (rand() - 0.5) * 0.2, scale: 0.7 + rand() * 0.4 });
    shore.push({ x: PASS_TARN.x + PASS_TARN.width - 6, y: y + 30 + (rand() - 0.5) * 20, turn: Math.PI / 2 + (rand() - 0.5) * 0.2, scale: 0.7 + rand() * 0.4 });
  }
  shore.push({ x: PASS_TARN.x + PASS_TARN.width / 2, y: PASS_TARN.y + 6, turn: 0, scale: 1.4 });
  laid.push({ piece: 'Shore', height: 3, spots: shore, thins: false });

  // Peaks: big snow-capped mountains standing well back to the north, north-west and north-east, in the haze.
  const peaks: Try[] = [];
  const peakPieces = ['PeakA', 'PeakB', 'PeakC'];
  for (let i = 0; i < 2500 && peaks.length < 22; i++) {
    const x = -900 + rand() * (MAP_WIDTH + 1800), y = -900 + rand() * 880;
    const depth = depthOf({ x, y });
    if (depth < 230 || y > 40 || cameraSide(kind, x, y)) continue;
    const piece = peakPieces[peaks.length % 3];
    const scale = 0.85 + Math.min(1, depth / 600) * 0.5 + rand() * 0.3;
    const t: Try = { piece, height: 230, x, y, turn: (rand() - 0.5) * 0.6, scale };
    const reach = reachOf(t);
    // Off the board by its own width, and clear of the other peaks and the rock in front.
    if (x + reach > -20 && x - reach < MAP_WIDTH + 20 && y + reach * 0.6 > -60) continue;
    if (peaks.some((p) => Math.hypot(p.x - x, p.y - y) < (reachOf(p) + reach) * 0.55)) continue;
    if (kind === 'portrait' && x + reach > MAP_WIDTH) continue;
    peaks.push(t);
  }
  for (const piece of peakPieces) laid.push({ piece, height: 230, thins: false, spots: peaks.filter((p) => p.piece === piece).map(({ x, y, turn, scale }) => ({ x, y, turn, scale })) });

  const nearRock = (x: number, y: number, gap: number): boolean =>
    [...placed, ...peaks].some((p) => Math.hypot(p.x - x, (p.y - y) * 1.3) < reachOf(p) * 0.8 + gap);
  // Pines thinning out with height: dense low down and further out to the south-west and east, few near the heights.
  const thinning = (y: number): number => Math.max(0.05, Math.min(1, (y + 360) / 640));
  const trees = wood(rand, kind, camera, [
    { piece: 'AlpinePine', height: 84, reach: 20, share: 0.5 },
    { piece: 'SnowPine', height: 80, reach: 20, share: 0.32 },
    { piece: 'DeadPine', height: 70, reach: 16, share: 0.18 },
  ], 110, 34, (x, y) => openGround(map, x, y, 24) && !nearRock(x, y, 18) && rand() < thinning(y) && lineDistance({ x, y }, goat) > 44);
  laid.push(...trees.laid);
  laid.push(...undergrowth(rand, camera, [
    { piece: 'Shrub', height: 12, reach: 14, share: 0.45, most: 60 },
    { piece: 'SnowBoulder', height: 18, reach: 22, share: 0.25, most: 30 },
    { piece: 'Scree', height: 5, reach: 32, share: 0.3, most: 30 },
  ], (x, y) => openGround(map, x, y, 12) && lineDistance({ x, y }, goat) > 30 && !nearRock(x, y, 4) && !trees.trunks.some((p) => Math.hypot(p.x - x, p.y - y) < 20)));

  // The goat track's entrances. West, where it leaves the cave side: a cleft between a tall shoulder north of the track and
  // low snowy rock south of it, a cairn and a leaning waymark at its mouth. At the crest, where it meets the main road:
  // a pair of cairns and a waymark. Each is laid only where it fits (it hides no cell and no road).
  const entrance = (tries: Try[]): Spot[] => tries.filter((t) => fits(camera, map, goat, kind, t, 13)).map(({ x, y, turn, scale }) => ({ x, y, turn, scale }));
  const g = goat[1], join = goat[goat.length - 1];
  const shoulders = entrance([
    { piece: 'MountainBroad', height: 90, x: g.x - 70, y: g.y - 112, turn: 0.15, scale: 1 },
    { piece: 'MountainLow', height: 44, x: g.x + 50, y: g.y - 90, turn: -0.2, scale: 1 },
  ]);
  laid.push({ piece: 'MountainBroad', height: 90, thins: false, spots: shoulders.filter((_, i) => i === 0 && shoulders.length) });
  laid.push({ piece: 'MountainLow', height: 44, thins: false, spots: shoulders.slice(1) });
  laid.push({ piece: 'SnowBoulder', height: 14, thins: false, spots: entrance([
    { piece: 'SnowBoulder', height: 14, x: g.x - 40, y: g.y + 40, turn: 0.4, scale: 1 },
    { piece: 'SnowBoulder', height: 14, x: g.x - 92, y: g.y + 36, turn: 2.2, scale: 0.9 },
    { piece: 'SnowBoulder', height: 14, x: g.x + 14, y: g.y + 26, turn: 2.2, scale: 0.8 },
  ]) });
  laid.push({ piece: 'Cairn', height: 28, thins: false, spots: entrance([
    { piece: 'Cairn', height: 28, x: g.x + 12, y: g.y - 32, turn: 0.4, scale: 1 },
    { piece: 'Cairn', height: 28, x: join.x - 58, y: join.y - 32, turn: 1.3, scale: 1 },
    { piece: 'Cairn', height: 28, x: join.x - 20, y: join.y - 82, turn: 2.6, scale: 0.85 },
    // Where the main road comes out of the hills by the cave.
    { piece: 'Cairn', height: 28, x: map.path[0].x - 22, y: map.path[0].y - 40, turn: 0.4, scale: 0.9 },
  ]) });
  laid.push({ piece: 'Waymark', height: 42, thins: false, spots: entrance([
    { piece: 'Waymark', height: 42, x: g.x + 40, y: g.y - 34, turn: -0.3, scale: 1 },
    { piece: 'Waymark', height: 42, x: join.x - 80, y: join.y - 28, turn: 0.5, scale: 0.9 },
  ]) });
  laid.push(...settlement(map));
  return laid.filter((l) => l.spots.length);
}

// ---------------------------------------------------------------- ground

/** A soft-edged block of rock: grey granite with blotches, cracks and scree. */
function paintRock(ctx: CanvasRenderingContext2D, rect: Rect, rand: () => number, high: boolean): void {
  ctx.save();
  ctx.shadowColor = 'rgba(70, 74, 78, 0.8)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = high ? '#80848a' : '#7e7f7c';
  ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
  ctx.restore();
  const tones = ['#959a9f', '#6c7076', '#a3a6a8', '#5f6368', '#8a8d90', '#a8a399'];
  const count = Math.round((rect.width * rect.height) / 120);
  for (let i = 0; i < count; i++) {
    const x = rect.x + rand() * rect.width, y = rect.y + rand() * rect.height, r = 2 + rand() * 8;
    ctx.globalAlpha = 0.35 + rand() * 0.4;
    ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.4, r * 0.8, rand() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 0.45;
  ctx.strokeStyle = '#45484c';
  ctx.lineWidth = 1;
  for (let i = 0; i < count / 6; i++) {
    let x = rect.x + rand() * rect.width, y = rect.y + rand() * rect.height;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let j = 0; j < 3; j++) {
      x += (rand() - 0.5) * 14;
      y += (rand() - 0.5) * 10;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** Soft patches of snow: denser and larger the further north, in `area`. */
function paintSnow(ctx: CanvasRenderingContext2D, area: Rect, count: number, rand: () => number): void {
  for (let i = 0; i < count; i++) {
    const x = area.x + rand() * area.width, y = area.y + rand() * area.height;
    const north = Math.max(0, Math.min(1, (area.y + area.height - y) / area.height));
    // Off the rock, snow lies only in the highest places and in thin drifts.
    if (rand() > (onCrag(x, y) || y < 0 ? 0.2 + north * 0.8 : north * north * 0.5)) continue;
    const r = 3 + rand() * 10 * (0.4 + north);
    const patch = ctx.createRadialGradient(x, y, r * 0.3, x, y, r);
    patch.addColorStop(0, 'rgba(240, 244, 250, 0.75)');
    patch.addColorStop(0.6, 'rgba(226, 233, 242, 0.45)');
    patch.addColorStop(1, 'rgba(226, 233, 242, 0)');
    ctx.fillStyle = patch;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1.6, 1);
    ctx.translate(-x, -y);
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
  }
}

/**
 * A step in the ground, rising to the north (away from the camera): a pale lip along the top, a
 * short rock face below it and its shadow on the lower ground. `line` runs west to east.
 */
function paintStep(ctx: CanvasRenderingContext2D, line: readonly Point[], rise: number, rand: () => number): void {
  const along = (dy: number, width: number, style: string) => {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.beginPath();
    line.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y + dy) : ctx.moveTo(p.x, p.y + dy)));
    ctx.stroke();
    ctx.restore();
  };
  along(rise + 4, 8, 'rgba(34, 40, 36, 0.28)');
  along(rise / 2 + 1, rise + 2, 'rgba(92, 96, 98, 0.85)');
  along(rise + 1, 1.6, 'rgba(40, 44, 44, 0.6)');
  along(0, 2, 'rgba(226, 228, 220, 0.75)');
  // Broken stones along the face.
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], n = Math.hypot(b.x - a.x, b.y - a.y) / 6;
    for (let k = 0; k < n; k++) {
      const t = rand(), x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t + 1 + rand() * rise;
      ctx.fillStyle = rand() < 0.5 ? 'rgba(150, 152, 150, 0.8)' : 'rgba(70, 74, 76, 0.6)';
      ctx.beginPath();
      ctx.ellipse(x, y, 1.2 + rand() * 2.2, 0.8 + rand() * 1.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** The Pass's own ground under the trail: altitude, rock, snow, the climb's steps, the drop and the goat track. */
function paintPass(ctx: CanvasRenderingContext2D, map: MapDef): void {
  const rand = mulberry(7171);
  // Altitude: paler, colder and greyer to the north (higher), darker and greener to the south (lower).
  const height = ctx.createLinearGradient(0, PATCH.y, 0, PATCH.y + PATCH.height);
  height.addColorStop(0, 'rgba(214, 222, 228, 0.42)');
  height.addColorStop(0.3, 'rgba(176, 184, 186, 0.22)');
  height.addColorStop(0.62, 'rgba(150, 156, 150, 0.06)');
  height.addColorStop(1, 'rgba(34, 64, 40, 0.2)');
  ctx.fillStyle = height;
  ctx.fillRect(PATCH.x, PATCH.y, PATCH.width, PATCH.height);
  // Thin turf: scree and grit showing through everywhere.
  for (let i = 0; i < 1400; i++) {
    const x = PATCH.x + rand() * PATCH.width, y = PATCH.y + rand() * PATCH.height, r = 0.8 + rand() * 2.6;
    ctx.fillStyle = rand() < 0.5 ? 'rgba(160, 158, 150, 0.5)' : 'rgba(118, 120, 116, 0.45)';
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.3, r, rand() * 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rock under every crag rect; those at the board's far edges carry on past it to the painted patch's edge.
  for (const rect of PASS_CRAGS) {
    const north = rect.y === 0, west = rect.x === 0 && rect.y === 0, east = rect.x + rect.width === MAP_WIDTH && rect.y === 0;
    const x = west ? PATCH.x : rect.x, y = north ? PATCH.y : rect.y;
    const right = east ? PATCH.x + PATCH.width : rect.x + rect.width;
    paintRock(ctx, { x, y, width: right - x, height: rect.y + rect.height - y }, rand, rect.y + rect.height <= 8 * CELL);
  }
  // The goat track's west entrance: a rocky saddle it crosses past the board's edge, between the shoulders.
  const way = goatLine(map);
  paintRock(ctx, { x: PATCH.x, y: way[1].y - 46, width: -PATCH.x + 8, height: 92 }, rand, true);
  // Snow: on and below the northern rock, thinning to the south.
  paintSnow(ctx, { x: PATCH.x, y: PATCH.y, width: PATCH.width, height: 290 }, 300, rand);

  // Terraces: each level up the climb a shade paler and colder than the one below it.
  const levels: [number, number, number, number][] = [[0, 380, 330, 0.07], [0, 318, 352, 0.06], [0, 256, 300, 0.05], [300, 186, 440, 0.05]];
  for (const [x, y, width, alpha] of levels) {
    ctx.fillStyle = `rgba(214, 220, 226, ${alpha})`;
    ctx.fillRect(x - 160, PATCH.y, width + 160, y - PATCH.y);
  }
  // The climb, step by step: between the coil's lanes, up to the shelf, up the climb to the crest, and down into the gorge.
  const step = (rise: number, ...line: Point[]) => paintStep(ctx, line, rise, rand);
  step(7, { x: 0, y: 380 }, { x: 120, y: 383 }, { x: 250, y: 379 }, { x: 318, y: 382 });
  step(7, { x: 30, y: 318 }, { x: 140, y: 321 }, { x: 260, y: 317 }, { x: 352, y: 320 });
  step(6, { x: 0, y: 258 }, { x: 110, y: 254 }, { x: 230, y: 259 }, { x: 300, y: 256 });
  step(6, { x: 340, y: 256 }, { x: 384, y: 252 }, { x: 412, y: 256 });
  step(7, { x: 300, y: 186 }, { x: 360, y: 182 }, { x: 416, y: 186 }, { x: 560, y: 184 }, { x: 700, y: 186 });
  step(6, { x: 756, y: 186 }, { x: 800, y: 182 });
  step(5, { x: 640, y: 262 }, { x: 700, y: 258 }, { x: 716, y: 262 });

  // The drop below the first lane and the south-east corner: a dark fall past the board's near edge.
  const drop = ctx.createLinearGradient(0, MAP_HEIGHT - 6, 0, MAP_HEIGHT + 60);
  drop.addColorStop(0, 'rgba(36, 40, 42, 0)');
  drop.addColorStop(0.2, 'rgba(36, 40, 42, 0.75)');
  drop.addColorStop(1, 'rgba(36, 40, 42, 0.15)');
  ctx.fillStyle = drop;
  for (const rect of PASS_CRAGS.filter((r) => r.y + r.height === MAP_HEIGHT && r.height <= 2 * CELL)) ctx.fillRect(rect.x - 10, MAP_HEIGHT - 6, rect.width + 20, 66);
  paintStep(ctx, [{ x: -10, y: MAP_HEIGHT - 4 }, { x: 362, y: MAP_HEIGHT - 4 }], 6, rand);

  // The high ground: a cold lit top, its south edge's pale lip and its shadow below (the slab is raised in the view).
  const cols = PASS_HIGH_GROUND.map((c) => c.col), row = PASS_HIGH_GROUND[0].row;
  const left = Math.min(...cols) * CELL, right = (Math.max(...cols) + 1) * CELL, top = row * CELL, bottom = top + CELL;
  ctx.fillStyle = 'rgba(206, 214, 210, 0.4)';
  ctx.fillRect(left, top, right - left, bottom - top);
  const face = ctx.createLinearGradient(0, bottom - 2, 0, bottom + 14);
  face.addColorStop(0, 'rgba(40, 44, 46, 0.6)');
  face.addColorStop(1, 'rgba(40, 44, 46, 0)');
  ctx.fillStyle = face;
  ctx.fillRect(left - 4, bottom - 2, right - left + 8, 16);

  // The goat track: a narrow pale ledge path, about half the road's width, a dark lip on its downhill (south) side.
  const goat = goatLine(map);
  const stroke = (width: number, style: string, dy = 0) => {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.lineWidth = width;
    ctx.strokeStyle = style;
    ctx.beginPath();
    goat.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y + dy) : ctx.moveTo(p.x, p.y + dy)));
    ctx.stroke();
    ctx.restore();
  };
  stroke(PATH_WIDTH / 2 + 8, 'rgba(30, 32, 32, 0.6)', 4);
  stroke(PATH_WIDTH / 2 + 2, '#8e8a7e');
  stroke(PATH_WIDTH / 2 - 3, '#cfc8b4');
  stroke(PATH_WIDTH / 2 - 11, 'rgba(236, 230, 212, 0.7)');
  stroke(1.6, 'rgba(240, 240, 232, 0.8)', -(PATH_WIDTH / 4 + 1));
  for (let i = 0; i < 220; i++) {
    const s = Math.floor(rand() * (goat.length - 1)), t = rand(), a = goat[s], b = goat[s + 1];
    const x = a.x + (b.x - a.x) * t + (rand() - 0.5) * 12, y = a.y + (b.y - a.y) * t + (rand() - 0.5) * 12;
    ctx.fillStyle = rand() < 0.5 ? 'rgba(84, 82, 74, 0.55)' : 'rgba(232, 228, 214, 0.55)';
    ctx.beginPath();
    ctx.arc(x, y, 0.8 + rand() * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Over the trail: worn stone risers across the road where it climbs to the crest and drops into the gorge. */
function paintOver(ctx: CanvasRenderingContext2D, map: MapDef): void {
  const rand = mulberry(7272);
  const climb = map.path[5], crest = map.path[6], fall = map.path[7], gorge = map.path[8];
  const riser = (x: number, y: number) => {
    for (const [dy, width, style] of [[2.2, 3, 'rgba(60, 60, 56, 0.4)'], [0, 1.8, 'rgba(238, 234, 220, 0.65)']] as const) {
      ctx.strokeStyle = style;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x - PATH_WIDTH / 2 + 4, y + dy + (rand() - 0.5) * 1.5);
      ctx.lineTo(x + PATH_WIDTH / 2 - 4, y + dy + (rand() - 0.5) * 1.5);
      ctx.stroke();
    }
  };
  for (const y of [256, 214, 172, 130]) if (y < climb.y && y > crest.y) riser(climb.x, y);
  // Where the goat track meets the road: a threshold of flat stones laid across the track.
  const goat = goatLine(map), join = goat[goat.length - 1], before = goat[goat.length - 2];
  if (before.y === join.y) {
    for (const [dx, w] of [[-PATH_WIDTH / 2 - 7, 5], [-PATH_WIDTH / 2 - 15, 4]]) {
      for (let k = -1; k <= 1; k++) {
        ctx.fillStyle = 'rgba(40, 42, 42, 0.45)';
        ctx.fillRect(join.x + dx - w / 2 + 0.8, join.y + k * 3.6 - 1.6 + 1, w, 3.2);
        ctx.fillStyle = k ? '#b9b6ac' : '#cfcbc0';
        ctx.fillRect(join.x + dx - w / 2, join.y + k * 3.6 - 1.6, w, 3.2);
      }
    }
  }
  for (const y of [140, 186, 232, 276]) if (y > fall.y && y < gorge.y) riser(fall.x, y);
}

const GROUND: GroundKind = {
  // Cold alpine turf: thin, grey-green.
  grass: {
    base: '#636d5e',
    patches: ['#6e7568', '#596356', '#77796e', '#525c50', '#80847a'],
    blades: ['#7d8574', '#4f5a4a', '#8a8f80', '#636c5a', '#465042'],
  },
  // A pale worn mountain track.
  trail: {
    trodden: { width: PATH_WIDTH + 10, colour: 'rgba(80, 84, 76, 0.5)' },
    bank: { width: PATH_WIDTH, colour: '#8c897e' },
    earth: { width: PATH_WIDTH - 5, colour: '#c8c2b2' },
    crown: { width: PATH_WIDTH - 18, colour: 'rgba(230, 226, 210, 0.6)' },
    dark: '118, 114, 102',
    light: '240, 236, 222',
    rut: '110, 106, 96',
    stones: ['#b2b0a8', '#96958e', '#c9c6bc', '#828079'],
    verge: PATH_WIDTH / 2,
  },
  flowers: ['#f0f0ea', '#d8d6e6', '#e6dc8a', '#c8ccd8'],
  stone: { patches: 120, colours: ['#a6a6a0', '#94958f', '#b8b7ae', '#878883'], shade: 'rgba(40, 44, 42, 0.45)' },
  // The tarn: cold, dark and still, with a stony shore.
  water: {
    deep: '#143244',
    shallow: '#2f5a6e',
    glint: '#d6e4ea',
    bank: '#75756f',
    bankStones: ['#9c9c96', '#7c7d79', '#b2b1a8', '#64665f'],
    flow: 0.004,
    still: true,
  },
  under: paintPass,
  over: paintOver,
};

// Clear mountain air: the haze starts as far off as Switchback's.
const CAMERAS: Record<LayoutKind, CameraSpec> = {
  landscape: { ...BOARD_CAMERA, haze: { near: 1170, far: 1950 } },
  portrait: { ...PORTRAIT_CAMERA, haze: { near: 2850, far: 3850 } },
};

export const PASS_BOARD: BoardKind = {
  kit: 'passKit',
  ground: GROUND,
  cameras: CAMERAS,
  // Beside the road, on the shelf, the crest's ledge, the gorge's west bank and past the gorge.
  cells: [{ col: 4, row: 6 }, { col: 12, row: 4 }, { col: 15, row: 1 }, { col: 21, row: 6 }, { col: 20, row: 10 }, { col: 24, row: 11 }],
  scenery: passScenery,
  // Milestone 70 (lens agent): the crest's high ground stands this many sim px above the ground (rise.ts); its faces are the kit's granite.
  rise: { height: 22, rock: '#80858a' },
};
