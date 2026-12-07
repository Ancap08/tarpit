// Milestone 70, "show before building big": a ROUGH blockout of the
// Mountain Pass in the 3D look, reached for review with ?look=3d&board=pass.
// It reuses the Switchback kit (no Pass kit yet): grey crags stood on the
// map's crag rects where they hide nothing, low scree on the southern ones,
// peaks and a thin wood of pines beyond the board. The ground carries the
// rest: rock under every crag rect, the tarn as still dark water, the
// crest's high ground painted as a raised ledge and the goat track as a
// narrow ledge path. Everything here is flat on the ground plane; real
// height (the ledge, the drop below the first lane) is a later step.
import {
  MAP_HEIGHT, MAP_WIDTH, PASS_CRAGS, PASS_GOAT_ROAD, PASS_GOAT_TRACK, PASS_HIGH_GROUND,
  type MapDef, type Point, type Rect,
} from '../../../sim';
import { PATH_WIDTH } from '../../draw/map';
import type { LayoutKind } from '../../layout';
import { BOARD_CAMERA, PORTRAIT_CAMERA, type CameraSpec } from '../camera';
import { mulberry, PATCH, TRAIL_OVERRUN, type GroundKind } from '../ground';
import type { BoardKind, Laid } from '../tables';
import { cameraSide, depthOf, openGround, settlement, shades, undergrowth, wood, type Spot } from './lay';

const CELL = 32;
/** The crag rects tall rock may stand on: the north-west heights, the skyline, the north-east wall and the gorge's east wall. */
const HIGH_CRAGS = PASS_CRAGS.filter((r) => r.y + r.height <= 8 * CELL);
/** The southern crag rects: the drop below the first lane, the scree, the south-east corner, the coil's western bend. Low things only. */
const LOW_CRAGS = PASS_CRAGS.filter((r) => r.y + r.height > 8 * CELL);

/** Cools the Switchback kit's warm sandstone to grey granite. */
const GREY = '#c4cede';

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

/**
 * True when a piece `reach` wide about (x, y) and `height` tall covers, seen
 * from the camera, only crag rock or ground past the board's far edges: no
 * build cell, no road, no goat track, no tarn. Its foot must be on rock too.
 */
function onlyRock(camera: CameraSpec, map: MapDef, goat: readonly Point[], x: number, y: number, reach: number, height: number): boolean {
  const eye = camera.position, grow = eye.y / (eye.y - height);
  const fx = eye.x + (x - eye.x) * grow, fy = eye.z + (y - eye.z) * grow;
  const road = mainLine(map);
  for (let i = 0; i <= 8; i++) {
    const t = i / 8, cx = x + (fx - x) * t, cy = y + (fy - y) * t, r = reach * (1 + (grow - 1) * t);
    for (let k = 0; k <= 8; k++) {
      const a = (k / 8) * Math.PI * 2, px = k === 8 ? cx : cx + Math.cos(a) * r, py = k === 8 ? cy : cy + Math.sin(a) * r;
      if (py > MAP_HEIGHT) return false;
      const offBoard = px < 0 || px > MAP_WIDTH || py < 0;
      if (!offBoard && !onCrag(px, py)) return false;
      if (lineDistance({ x: px, y: py }, goat) < 16 || lineDistance({ x: px, y: py }, road) < PATH_WIDTH / 2 + 6) return false;
    }
  }
  return true;
}

function passScenery(map: MapDef, kind: LayoutKind, camera: CameraSpec = CAMERAS[kind]): Laid[] {
  const rand = mulberry(7070);
  const goat = goatLine(map);
  const taken: (Spot & { r: number })[] = [];
  const clear = (x: number, y: number, r: number, gap: number) => !taken.some((p) => Math.hypot(p.x - x, p.y - y) < (p.r + r) * gap);
  /** Up to `most` of a piece on `rects`, each `height * scale` tall, laid only where it covers nothing but rock. */
  const scatter = (rects: readonly Rect[], height: number, widthPerHeight: number, scales: [number, number], most: number, gap: number): Spot[] => {
    const spots: Spot[] = [];
    const area = rects.reduce((sum, r) => sum + r.width * r.height, 0);
    for (let i = 0; i < 3000 && spots.length < most; i++) {
      let pick = rand() * area;
      const rect = rects.find((r) => (pick -= r.width * r.height) < 0) ?? rects[rects.length - 1];
      const x = rect.x + rand() * rect.width, y = rect.y + rand() * rect.height;
      const scale = scales[0] + rand() * (scales[1] - scales[0]), turn = rand() * Math.PI * 2;
      const reach = (height * scale * widthPerHeight) / 2 + 2;
      if (!clear(x, y, reach, gap) || !onlyRock(camera, map, goat, x, y, reach, height * scale)) continue;
      spots.push({ x, y, turn, scale });
      taken.push({ x, y, turn, scale, r: reach });
    }
    return spots;
  };

  // On the board: tall crags first, where they fit; then lower rock between them; then the scree on the southern rects.
  const crags = scatter(HIGH_CRAGS, 150, 0.62, [0.55, 1.05], 40, 0.8);
  const lowCrags = scatter(HIGH_CRAGS, 70, 0.62, [0.5, 1], 30, 0.75);
  const boulders = scatter(PASS_CRAGS, 26, 1.97, [0.6, 1.2], 60, 0.7);
  const outcrops = scatter(PASS_CRAGS, 9, 5.1, [0.7, 1.3], 50, 0.6);
  const scree = scatter(LOW_CRAGS, 13, 1.98, [0.5, 1.1], 90, 0.5);

  // Beyond the board: peaks behind the north rocks and off the west and east edges, never on the camera's side.
  const peaks: Spot[] = [];
  for (let i = 0; i < 1500 && peaks.length < 26; i++) {
    const x = -560 + rand() * (MAP_WIDTH + 1120), y = -520 + rand() * 860;
    const depth = depthOf({ x, y });
    if (depth < 50 || cameraSide(kind, x, y) || !openGround(map, x, y, 30) || peaks.some((p) => Math.hypot(p.x - x, p.y - y) < 105 + depth * 0.1)) continue;
    if (Math.abs(y - goat[0].y) < 50 && x < 0) continue;
    const scale = 0.9 + Math.min(1, depth / 300) * 0.6 + rand() * 0.35, turn = rand() * Math.PI * 2;
    if (!shades(camera, x, y, 48 * scale, 150 * scale)) peaks.push({ x, y, turn, scale });
  }
  const nearPeak = (x: number, y: number, gap: number): boolean => peaks.some((p) => Math.hypot(p.x - x, p.y - y) < gap * p.scale);
  // A thin wood of pines and spruces, thinning toward the peaks.
  const trees = wood(rand, kind, camera, [
    { piece: 'Pine', height: 112, reach: 30, share: 0.45 },
    { piece: 'Spruce', height: 92, reach: 34, share: 0.55 },
  ], 70, 52, (x, y) => openGround(map, x, y, 26) && !nearPeak(x, y, 70) && !(x < 0 && Math.abs(y - goat[0].y) < 34));

  const laid: Laid[] = [
    { piece: 'Crag', height: 150, spots: [...crags, ...peaks], thins: false, tint: GREY },
    { piece: 'Crag', height: 70, spots: lowCrags, thins: false, tint: GREY },
    { piece: 'Boulder', height: 26, spots: boulders, thins: false, tint: GREY },
    { piece: 'Outcrop', height: 9, spots: outcrops, thins: false, tint: GREY },
    { piece: 'Rock', height: 13, spots: scree, thins: false, tint: GREY },
    ...trees.laid,
  ];
  laid.push(...undergrowth(rand, camera, [
    { piece: 'Boulder', height: 26, reach: 27, share: 0.3, most: 40 },
    { piece: 'Outcrop', height: 9, reach: 24, share: 0.3, most: 40 },
    { piece: 'Rock', height: 13, reach: 14, share: 0.25, most: 40 },
    { piece: 'Gorse', height: 14, reach: 18, share: 0.15, most: 30 },
  ], (x, y) => openGround(map, x, y, 12) && !nearPeak(x, y, 52) && !trees.trunks.some((p) => Math.hypot(p.x - x, p.y - y) < 22))
    .map((l) => (l.piece === 'Gorse' ? l : { ...l, tint: GREY })));
  // Cairns mark where the road and the goat track come out of the hills, and the crest.
  const start = map.path[0];
  laid.push({ piece: 'Cairn', height: 20, thins: false, spots: [
    { x: start.x - 22, y: start.y - 40, turn: 0.4, scale: 1 },
    { x: goat[0].x + 100, y: goat[0].y - 24, turn: 1.1, scale: 0.9 },
    { x: goat[0].x + 120, y: goat[0].y + 26, turn: 2.6, scale: 0.8 },
  ] });
  laid.push(...settlement(map));
  return laid;
}

/** A soft-edged block of rock: grey with blotches and cracks. */
function paintRock(ctx: CanvasRenderingContext2D, rect: Rect, rand: () => number, dark: boolean): void {
  ctx.save();
  ctx.shadowColor = 'rgba(70, 72, 68, 0.8)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = dark ? '#77766f' : '#8a8880';
  ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
  ctx.restore();
  const tones = ['#9c9a91', '#6d6c66', '#a8a69c', '#5f605c', '#838178'];
  const count = Math.round((rect.width * rect.height) / 140);
  for (let i = 0; i < count; i++) {
    const x = rect.x + rand() * rect.width, y = rect.y + rand() * rect.height, r = 3 + rand() * 9;
    ctx.globalAlpha = 0.35 + rand() * 0.35;
    ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.4, r * 0.8, rand() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = '#4a4a46';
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

/** The Pass's own ground under the trail: rock, the drop, the high-ground ledge and the goat track. */
function paintPass(ctx: CanvasRenderingContext2D, map: MapDef): void {
  const rand = mulberry(7171);
  // Rock under every crag rect; those at the board's far edges carry on past it to the painted patch's edge.
  for (const rect of PASS_CRAGS) {
    const north = rect.y === 0, west = rect.x === 0 && rect.y === 0, east = rect.x + rect.width === MAP_WIDTH && rect.y === 0;
    const x = west ? PATCH.x : rect.x, y = north ? PATCH.y : rect.y;
    const right = east ? PATCH.x + PATCH.width : rect.x + rect.width;
    paintRock(ctx, { x, y, width: right - x, height: rect.y + rect.height - y }, rand, north);
  }
  // The drop below the first lane and the south-east corner: a dark fall past the board's near edge.
  const drop = ctx.createLinearGradient(0, MAP_HEIGHT - 8, 0, MAP_HEIGHT + 40);
  drop.addColorStop(0, 'rgba(40, 42, 40, 0)');
  drop.addColorStop(0.35, 'rgba(40, 42, 40, 0.55)');
  drop.addColorStop(1, 'rgba(40, 42, 40, 0)');
  ctx.fillStyle = drop;
  for (const rect of LOW_CRAGS.filter((r) => r.y + r.height === MAP_HEIGHT && r.height <= 2 * CELL)) ctx.fillRect(rect.x - 10, MAP_HEIGHT - 8, rect.width + 20, 48);

  // The high ground: a lit turf top, a pale lip along its south edge and a dark face and shadow below it.
  const cols = PASS_HIGH_GROUND.map((c) => c.col), row = PASS_HIGH_GROUND[0].row;
  const left = Math.min(...cols) * CELL, right = (Math.max(...cols) + 1) * CELL, top = row * CELL, bottom = top + CELL;
  ctx.fillStyle = 'rgba(196, 204, 150, 0.55)';
  ctx.fillRect(left, top, right - left, bottom - top);
  ctx.fillStyle = 'rgba(70, 70, 64, 0.45)';
  ctx.fillRect(left, top, right - left, 3);
  const face = ctx.createLinearGradient(0, bottom - 2, 0, bottom + 16);
  face.addColorStop(0, 'rgba(46, 46, 42, 0.85)');
  face.addColorStop(0.45, 'rgba(46, 46, 42, 0.55)');
  face.addColorStop(1, 'rgba(46, 46, 42, 0)');
  ctx.fillStyle = face;
  ctx.fillRect(left - 4, bottom - 2, right - left + 8, 18);
  ctx.fillStyle = 'rgba(236, 238, 214, 0.75)';
  ctx.fillRect(left, bottom - 4, right - left, 2.5);
  for (const x of [left, right]) {
    ctx.fillStyle = 'rgba(46, 46, 42, 0.6)';
    ctx.fillRect(x - 2, top, 4, bottom - top + 6);
  }

  // The goat track: a narrow pale ledge path, about half the road's width, with a dark lip on its downhill side.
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
  stroke(PATH_WIDTH / 2 + 6, 'rgba(40, 40, 36, 0.6)', 3);
  stroke(PATH_WIDTH / 2, '#a49d8a');
  stroke(PATH_WIDTH / 2 - 6, 'rgba(214, 206, 182, 0.8)');
  for (let i = 0; i < 160; i++) {
    const s = Math.floor(rand() * (goat.length - 1)), t = rand(), a = goat[s], b = goat[s + 1];
    const x = a.x + (b.x - a.x) * t + (rand() - 0.5) * 14, y = a.y + (b.y - a.y) * t + (rand() - 0.5) * 14;
    ctx.fillStyle = rand() < 0.5 ? 'rgba(90, 86, 76, 0.5)' : 'rgba(230, 224, 204, 0.5)';
    ctx.beginPath();
    ctx.arc(x, y, 0.8 + rand() * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

const GROUND: GroundKind = {
  // Cold alpine turf: grey-green, thin.
  grass: {
    base: '#66745c',
    patches: ['#748066', '#5a6852', '#7c8670', '#55604e', '#848c74'],
    blades: ['#86907a', '#56624e', '#939c84', '#68745c', '#4c5846'],
  },
  // A pale worn mountain track.
  trail: {
    trodden: { width: PATH_WIDTH + 10, colour: 'rgba(84, 88, 74, 0.5)' },
    bank: { width: PATH_WIDTH, colour: '#8a8678' },
    earth: { width: PATH_WIDTH - 5, colour: '#c4beac' },
    crown: { width: PATH_WIDTH - 18, colour: 'rgba(226, 220, 200, 0.6)' },
    dark: '120, 114, 98',
    light: '236, 232, 214',
    rut: '112, 106, 92',
    stones: ['#aeaca4', '#93918a', '#c6c3b8', '#7f7e78'],
    verge: PATH_WIDTH / 2,
  },
  flowers: ['#eeeee6', '#d8d4e8', '#e8d870', '#c4c8d8'],
  stone: { patches: 70, colours: ['#a9a8a0', '#97968f', '#bab8ae', '#8a8a84'], shade: 'rgba(44, 46, 42, 0.45)' },
  // The tarn: cold, dark and still, with a stony shore.
  water: {
    deep: '#1d3440',
    shallow: '#41606a',
    glint: '#d4e2e6',
    bank: '#77756c',
    bankStones: ['#9a9890', '#7a7a74', '#b0aea4', '#64655f'],
    flow: 0.01,
    still: true,
  },
  under: paintPass,
};

// Clear mountain air: the haze starts as far off as Switchback's.
const CAMERAS: Record<LayoutKind, CameraSpec> = {
  landscape: { ...BOARD_CAMERA, haze: { near: 1170, far: 1950 } },
  portrait: { ...PORTRAIT_CAMERA, haze: { near: 2850, far: 3850 } },
};

export const PASS_BOARD: BoardKind = {
  kit: 'switchbackKit',
  ground: GROUND,
  cameras: CAMERAS,
  // Beside the road, on the shelf, the crest's ledge, the gorge's west bank and past the gorge.
  cells: [{ col: 4, row: 6 }, { col: 12, row: 4 }, { col: 15, row: 1 }, { col: 21, row: 6 }, { col: 20, row: 10 }, { col: 24, row: 11 }],
  scenery: passScenery,
};
