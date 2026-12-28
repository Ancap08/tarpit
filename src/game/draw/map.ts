// Static map: grass, the dirt path, spawn and exit markers, drawn from the
// game's map data (milestone 27). No grid lines: the build grid shows only
// through the placement highlight. Drawn once into its own Graphics object.
// Milestone 34: the grass and the trail carry the fixed texture of
// decor/recipe.ts (patches, tufts, flowers, stones; a soft edge, colour
// spots, ruts and pebbles), drawn once and baked into one image by
// decor/livingMap.ts. Trees, bushes and the moving things are not here.

import type Phaser from 'phaser';
import type { MapDef, Point, Rect } from '../../sim';
import { COLORS } from '../palette';
import { CELL, isTierBoard, roadIds, roadPath, sameCell, TIER_BOARDS, type Cell } from '../../sim';
import { cragsOf, decorFor, hash01, type Decor } from '../decor/recipe';
import { drawCitadelGround, drawCitadelRoad, drawCitadelThumbnail, drawCitadelWorks } from './citadel';
import { drawTierTwoGround, drawTierTwoRoad, drawTierTwoThumbnail, drawTierTwoWorks } from './citadelTwo';
import { terrain } from './realmPalette';
import { drawBridgetown } from './bridgetown';

export const PATH_WIDTH = 40;

/** Fill a thick polyline with round joins: a rectangle per segment plus a disc per waypoint. */
/** Walkers keep to a road's centreline; the goat track is drawn narrower than the road it joins. */
const GOAT_TRACK_WIDTH = 30;

function thickPath(g: Phaser.GameObjects.Graphics, pts: readonly Point[], width: number, color: number): void {
  const half = width / 2;
  g.fillStyle(color, 1);
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    // The v1 path is axis-aligned, so each segment is an axis-aligned rectangle.
    const x = Math.min(a.x, b.x) - (a.y === b.y ? 0 : half);
    const y = Math.min(a.y, b.y) - (a.x === b.x ? 0 : half);
    const w = Math.abs(b.x - a.x) + (a.y === b.y ? 0 : width);
    const h = Math.abs(b.y - a.y) + (a.x === b.x ? 0 : width);
    g.fillRect(x, y, w, h);
  }
  for (let i = 1; i < pts.length - 1; i++) g.fillCircle(pts[i].x, pts[i].y, half);
}

/** The colour `t` of the way from `a` to `b`. */
function mix(a: number, b: number, t: number): number {
  const ch = (shift: number) => Math.round(((a >> shift) & 0xff) * (1 - t) + ((b >> shift) & 0xff) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

function spawnMarker(g: Phaser.GameObjects.Graphics, s: Point): void {
  // A dark cave mouth half off the left edge.
  g.fillStyle(COLORS.spawnRim, 1);
  g.fillCircle(s.x, s.y, 30);
  g.fillStyle(COLORS.spawn, 1);
  g.fillCircle(s.x, s.y, 23);
  // A lighter inner arc on the visible half: the cave's back wall, for depth.
  g.lineStyle(3, COLORS.caveInner, 1);
  g.beginPath();
  g.arc(s.x, s.y, 14, -Math.PI * 0.4, Math.PI * 0.4);
  g.strokePath();
}

/**
 * A water box (milestone 27): a flat blue strip filling the box with a
 * darker bank edge (milestone 34: and a soft damp bank outside it). When the box runs off the bottom of the map its top
 * end is a pool with corners rounded by POOL_CORNER px (milestone 27
 * follow-up: a half disc left the top corner cells, which the build rule
 * refuses as water, mostly grass), so every water cell looks like water and
 * the drawing stays inside the box the rule uses.
 */
const POOL_CORNER = 12;

function water(g: Phaser.GameObjects.Graphics, box: Rect, mapHeight: number): void {
  const bank = 3;
  const pool = box.y + box.height >= mapHeight;
  const shape = (inset: number, color: number) => {
    g.fillStyle(color, 1);
    const radius = pool ? POOL_CORNER - inset : 0;
    g.fillRoundedRect(box.x + inset, box.y + inset, box.width - 2 * inset, box.height - (pool ? inset : 2 * inset), { tl: radius, tr: radius, bl: 0, br: 0 });
  };
  // Milestone 34: a soft, damp bank just outside the box.
  g.fillStyle(COLORS.bankSoft, 0.5);
  g.fillRoundedRect(box.x - 4, box.y - 4, box.width + 8, box.height + (pool ? 4 : 8), { tl: POOL_CORNER + 4, tr: POOL_CORNER + 4, bl: 0, br: 0 });
  shape(0, COLORS.waterBank);
  shape(bank, COLORS.water);
  // Milestone 34: the old fixed ripple strokes gave way to flow lines and glints (decor/livingMap.ts).
}

/** The Mountain Pass's high ground; the Old Keep's high sites are drawn by its own art. */
const highGround = (map: MapDef): readonly Cell[] => map.id === 'pass' ? map.highSites ?? [] : [];

/**
 * Crags (milestone 67, the Mountain Pass): each block of cells is bare rock
 * seen from above, a field of peaks lit from the north-west. A peak covers
 * one cell, or four where the block has room, so the rock never reads as a
 * grid and never leaves the cells the build rule refuses.
 */
function crags(g: Phaser.GameObjects.Graphics, rocks: readonly Rect[]): void {
  // A shadow thrown south-east onto the ground, under every block.
  g.fillStyle(COLORS.treeShadow, 0.22);
  for (const r of rocks) g.fillRect(r.x + 3, r.y + 4, r.width, r.height);
  for (const [index, r] of rocks.entries()) {
    g.fillStyle(COLORS.cragGap, 1);
    g.fillRect(r.x, r.y, r.width, r.height);
    const cols = r.width / CELL;
    const rows = r.height / CELL;
    const taken = new Set<number>();
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        if (taken.has(row * cols + col)) continue;
        const k = (r.y / CELL + row) * 100 + r.x / CELL + col;
        const big = col + 1 < cols && row + 1 < rows && !taken.has(row * cols + col + 1) && hash01(977 + index, k, 0) < 0.42;
        const span = big ? 2 : 1;
        for (let dy = 0; dy < span; dy++) for (let dx = 0; dx < span; dx++) taken.add((row + dy) * cols + col + dx);
        peak(g, r.x + col * CELL, r.y + row * CELL, span * CELL, hash01(977 + index, k, 1), hash01(977 + index, k, 2), big);
      }
    }
  }
}

/** One peak filling the square at (x, y): four faces meeting at a summit set off-centre. */
function peak(g: Phaser.GameObjects.Graphics, x: number, y: number, size: number, u: number, v: number, snow: boolean): void {
  const inset = 1;
  const [l, t, r, b] = [x + inset, y + inset, x + size - inset, y + size - inset];
  const sx = x + size * (0.36 + u * 0.28);
  const sy = y + size * (0.34 + v * 0.28);
  const face = (color: number, ax: number, ay: number, bx: number, by: number) => {
    g.fillStyle(color, 1);
    g.fillTriangle(ax, ay, bx, by, sx, sy);
  };
  face(COLORS.cragFace, l, t, r, t);
  face(COLORS.cragLight, l, b, l, t);
  face(COLORS.cragShade, r, t, r, b);
  face(COLORS.cragDark, r, b, l, b);
  if (!snow) return;
  // Snow on the tallest: a small cap round the summit, wider on the lit side.
  const cap = size * 0.2;
  g.fillStyle(COLORS.cragSnow, 1);
  g.fillPoints([
    { x: sx - cap, y: sy + cap * 0.35 }, { x: sx - cap * 0.3, y: sy - cap }, { x: sx + cap * 0.55, y: sy - cap * 0.35 },
    { x: sx + cap * 0.2, y: sy + cap * 0.3 }, { x: sx - cap * 0.25, y: sy + cap * 0.8 },
  ], true);
}

/**
 * High ground (milestone 67): each marked cell is a raised step of paler
 * turf. Where the next cell is not high the step ends in a stone lip, with
 * slope ticks on the downhill (south) side as a map would draw them.
 */
function highTurf(g: Phaser.GameObjects.Graphics, sites: readonly Cell[]): void {
  const high = (col: number, row: number) => sites.some(site => sameCell(site, { col, row }));
  for (const { col, row } of sites) {
    const x = col * CELL;
    const y = row * CELL;
    g.fillStyle(COLORS.highTurf, 1);
    g.fillRect(x, y, CELL, CELL);
    g.fillStyle(COLORS.highLip, 1);
    if (!high(col, row - 1)) g.fillRect(x, y, CELL, 2);
    if (!high(col - 1, row)) g.fillRect(x, y, 2, CELL);
    if (!high(col + 1, row)) g.fillRect(x + CELL - 2, y, 2, CELL);
    if (high(col, row + 1)) continue;
    g.fillRect(x, y + CELL - 4, CELL, 4);
    g.fillStyle(COLORS.stoneShade, 1);
    g.fillRect(x, y + CELL - 1, CELL, 2);
    g.lineStyle(1.5, COLORS.bankSoft, 0.9);
    for (let i = 0; i < 4; i++) g.lineBetween(x + 4 + i * 8, y + CELL + 2, x + 4 + i * 8, y + CELL + 6);
  }
}

const FLOWER_TONES = [COLORS.flowerCream, COLORS.flowerYellow, COLORS.flowerLilac];

/** Milestone 34: the grass texture under everything: patches, flowers, stones and the still tufts. */
function grassTexture(g: Phaser.GameObjects.Graphics, d: Decor): void {
  for (const shade of ['dark', 'light'] as const) {
    // Two passes per patch: a faint wider halo, then the body, for a soft edge.
    const color = shade === 'light' ? COLORS.grassLight : COLORS.grassDark;
    for (const [grow, alpha] of [
      [5, 0.35],
      [0, 0.6],
    ] as const) {
      g.fillStyle(color, alpha);
      for (const p of d.patches) if (p.shade === shade) for (const l of p.lobes) g.fillCircle(l.x, l.y, l.r + grow);
    }
  }
  for (const t of d.tufts) drawTuft(g, t.x, t.y, t.angles, t.len, t.tone);
  for (const s of d.stones) {
    g.fillStyle(COLORS.stoneShade, 1);
    g.fillEllipse(s.x + 0.8, s.y + 0.8, s.r * 2.2, s.r * 1.7);
    g.fillStyle(COLORS.stone, 1);
    g.fillEllipse(s.x, s.y, s.r * 2, s.r * 1.5);
  }
  for (const f of d.flowers) {
    g.fillStyle(FLOWER_TONES[f.tone], 0.95);
    g.fillCircle(f.x, f.y, f.r);
    // A small centre, so each reads as a flower and not a dot.
    g.fillStyle(f.tone === 1 ? COLORS.flowerCentreDark : COLORS.flowerCentre, 1);
    g.fillCircle(f.x, f.y, f.r * 0.42);
  }
}

/** A tuft seen from above: a few short strokes fanning out from one point. */
export function drawTuft(g: Phaser.GameObjects.Graphics, x: number, y: number, angles: readonly number[], len: number, tone: number, dx = 0, dy = 0): void {
  g.lineStyle(1.5, tone === 0 ? COLORS.tuftDark : COLORS.tuftLight, 0.9);
  for (const a of angles) g.lineBetween(x, y, x + Math.cos(a) * len + dx, y + Math.sin(a) * len + dy);
}

/** Milestone 34: the worn trail: colour spots, two broken ruts along its direction and pebbles. */
function trailTexture(g: Phaser.GameObjects.Graphics, d: Decor): void {
  for (const s of d.trailSpots) {
    g.fillStyle(s.tone === 0 ? COLORS.pathLight : COLORS.pathDark, 0.35);
    g.fillCircle(s.x, s.y, s.r);
  }
  g.lineStyle(1.5, COLORS.pathRut, 0.24);
  for (const r of d.ruts) g.lineBetween(r.a.x, r.a.y, r.b.x, r.b.y);
  for (const p of d.pebbles) {
    g.fillStyle(p.tone === 0 ? COLORS.pebbleDark : COLORS.pebbleLight, 0.9);
    g.fillCircle(p.x, p.y, p.r);
  }
}

/**
 * A small picture of `map` in the box (x, y, w, h), for the title menu's map
 * row (milestone 27): grass, the path as a thick line, the water, the cave
 * mouth and a dot for the cottage, all scaled from the map data.
 */
export function drawMapThumbnail(g: Phaser.GameObjects.Graphics, map: MapDef, x: number, y: number, w: number, h: number): void {
  const s = Math.min(w / map.width, h / map.height);
  const px = (p: Point) => ({ x: x + p.x * s, y: y + p.y * s });
  g.fillStyle(COLORS.grass, 1);
  g.fillRect(x, y, map.width * s, map.height * s);
  if (map.id === 'citadel') drawCitadelThumbnail(g, px);
  if (isTierBoard(map.id)) drawTierTwoThumbnail(g, px, TIER_BOARDS[map.id]);
  g.fillStyle(COLORS.highTurf, 1);
  for (const site of highGround(map)) g.fillRect(x + site.col * CELL * s, y + site.row * CELL * s, CELL * s, CELL * s);
  for (const rock of cragsOf(map)) {
    g.fillStyle(COLORS.cragShade, 1);
    g.fillRect(x + rock.x * s, y + rock.y * s, rock.width * s, rock.height * s);
    g.fillStyle(COLORS.cragLight, 1);
    g.fillRect(x + rock.x * s, y + rock.y * s, rock.width * s, Math.min(1.5, rock.height * s));
  }
  for (const box of map.water ?? []) {
    const top = px({ x: box.x, y: box.y });
    const r = box.y + box.height >= map.height ? POOL_CORNER * s : 0;
    g.fillStyle(COLORS.water, 1);
    g.fillRoundedRect(top.x, top.y, box.width * s, box.height * s, { tl: r, tr: r, bl: 0, br: 0 });
  }
  for (const [width, color] of [
    [(PATH_WIDTH + 4) * s, COLORS.pathEdge],
    [PATH_WIDTH * s, COLORS.path],
  ] as const) {
    g.lineStyle(width, color, 1);
    g.beginPath();
    const first = px(map.path[0]);
    g.moveTo(first.x, first.y);
    for (const p of map.path.slice(1)) {
      const q = px(p);
      g.lineTo(q.x, q.y);
    }
    g.strokePath();
    // Round the corners like the full-size path.
    g.fillStyle(color, 1);
    for (const p of map.path.slice(1, -1)) {
      const q = px(p);
      g.fillCircle(q.x, q.y, width / 2);
    }
  }
  for (const road of map.otherRoads ?? []) {
    g.lineStyle(PATH_WIDTH * s, COLORS.path, 1)
      .strokePoints([...road.approach, map.path[road.joinIndex]].map(px));
  }
  // The cave mouth as a dot just inside the picture (the full-size cave hangs off the edge).
  const cave = px(map.path[0]);
  g.fillStyle(COLORS.spawn, 1);
  g.fillCircle(cave.x + 2, cave.y, 2.5);
  for (const box of map.landmarks ?? []) {
    const c = px({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
    g.fillStyle(COLORS.cottageRoof, 1);
    g.fillRect(c.x - 2, c.y - 2, 4, 4);
  }
}

/** Bake the terrain. The town stays upright on its own layer in both layouts. */
export function drawMap(g: Phaser.GameObjects.Graphics, map: MapDef, decor: Decor = decorFor(map)): void {
  const palette = map.works && terrain[map.works.kind];
  g.fillStyle(palette?.[0] ?? COLORS.grass, 1);
  g.fillRect(0, 0, map.width, map.height);
  highTurf(g, highGround(map));
  grassTexture(g, decor);
  crags(g, cragsOf(map));
  if (map.id === 'citadel') {
    // The citadel's road runs at angles and over a bridge: its own drawing (draw/citadel.ts).
    drawCitadelGround(g);
    drawCitadelRoad(g, map, PATH_WIDTH);
    trailTexture(g, decor);
    spawnMarker(g, map.path[0]);
    drawCitadelWorks(g);
    return;
  }
  if (isTierBoard(map.id)) {
    // Steps T1 and T2: the upper tiers (levels 32 to 34), in grey (draw/citadelTwo.ts).
    const board = TIER_BOARDS[map.id];
    drawTierTwoGround(g, board);
    drawTierTwoRoad(g, map, PATH_WIDTH, board);
    trailTexture(g, decor);
    for (const id of roadIds(map)) spawnMarker(g, roadPath(map, id).path[0]);
    drawTierTwoWorks(g, board);
    return;
  }

  for (const box of map.water ?? []) water(g, box, map.height);
  // Milestone 34: a soft darker margin outside the trail's edge, then the edge and the strip.
  // Opaque blends of grass and pathSoft: overlapping pieces of a translucent path would double up at the corners.
  // The Pass's goat track: a narrower way cut through the crags to the crest.
  if (map.id === 'pass') for (const road of map.otherRoads ?? []) {
    const track = [...road.approach, map.path[road.joinIndex]];
    thickPath(g, track, GOAT_TRACK_WIDTH + 6, COLORS.cragGap);
    thickPath(g, track, GOAT_TRACK_WIDTH, COLORS.pathEdge);
    thickPath(g, track, GOAT_TRACK_WIDTH - 6, COLORS.path);
  }
  thickPath(g, map.path, PATH_WIDTH + 12, mix(COLORS.grass, COLORS.pathSoft, 0.2));
  thickPath(g, map.path, PATH_WIDTH + 7, mix(COLORS.grass, COLORS.pathSoft, 0.45));
  thickPath(g, map.path, PATH_WIDTH + 4, COLORS.pathEdge);
  thickPath(g, map.path, PATH_WIDTH, palette?.[3] ?? COLORS.path);
  trailTexture(g, decor);
  spawnMarker(g, map.path[0]);
  if (map.id === 'bridgetown') drawBridgetown(g, map);
}
