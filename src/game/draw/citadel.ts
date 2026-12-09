// The citadel's first tier (level 31) in the Classic drawing: the low ground,
// two terraces, the ravine with its stream, the stone bridge, the plateau
// inside the wall, the wall with its two bastions and two wall-foot
// platforms, the gatehouse and the ten build cells. Classic and Painted
// players both see this drawing (docs/SCOPE-v5.md, "The citadel, tier one").
// The shapes follow round four's plan (citadel_plan.py, branch
// citadel-stills): the ravine fills 612 <= x + y <= 800, the wall runs along
// x + y = 588, and the terraces are the boxes of its height31(). The rules
// know none of this: they see the road, the gate and the cells (src/sim/citadel.ts).

import type Phaser from 'phaser';
import { CELL, CITADEL_GROUND_SITES, CITADEL_HIGH_SITES, type Cell, type MapDef, type Point } from '../../sim';
import { COLORS } from '../palette';

type Graphics = Phaser.GameObjects.Graphics;
type Project = (p: Point) => Point;

const W = 960;
const H = 480;
/** The ravine: x + y between these. */
const RAVINE = [612, 800] as const;
/** The wall's centre line, x + y. */
const WALL = 582;
const WALL_HALF = 8;
/** The road's corner where the bridge starts, and the gate it ends at (the sim places the gate within 0.5 px of it). */
const BRIDGEHEAD = { x: 590, y: 222 };
const GATE = { x: 452, y: 104 };
/** A building inside the wall: centre, width, depth. */
const HOUSES: readonly (readonly [number, number, number, number])[] = [[252, 98, 24, 16], [318, 108, 22, 16], [372, 134, 20, 15], [214, 136, 22, 15]];

/** Points of the band c0 <= x + y <= c1, clipped to the board. */
function band(c0: number, c1: number): Point[] {
  const edge = (c: number): Point[] => c <= H ? [{ x: c, y: 0 }, { x: 0, y: c }] : [{ x: c, y: 0 }, { x: c - H, y: H }];
  const [a0, b0] = edge(c0);
  const [a1, b1] = edge(c1);
  const corner = c0 < H && c1 > H ? [{ x: 0, y: H }] : [];
  return [a0, a1, b1, ...corner, b0];
}

const unit = (a: Point, b: Point) => {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  return { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
};

/** A thick polyline at any angle: one quad per segment and a disc at each joint. */
export function thickLine(g: Graphics, pts: readonly Point[], width: number, color: number, alpha = 1): void {
  const half = width / 2;
  g.fillStyle(color, alpha);
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const d = unit(a, b);
    const n = { x: -d.y * half, y: d.x * half };
    g.fillPoints([
      { x: a.x + n.x, y: a.y + n.y }, { x: b.x + n.x, y: b.y + n.y },
      { x: b.x - n.x, y: b.y - n.y }, { x: a.x - n.x, y: a.y - n.y },
    ], true);
  }
  for (let i = 1; i < pts.length - 1; i++) g.fillCircle(pts[i].x, pts[i].y, half);
}

const shift = (pts: readonly Point[], dx: number, dy: number) => pts.map(p => ({ x: p.x + dx, y: p.y + dy }));

/** The upper terrace (48 px in the plan), with the notch the second climb rises in. */
const TERRACE_HIGH: readonly Point[] = [
  { x: 800, y: 0 }, { x: W, y: 0 }, { x: W, y: 262 }, { x: 904, y: 262 }, { x: 904, y: 238 }, { x: 852, y: 238 },
  { x: 852, y: 290 }, { x: 548, y: 290 }, { x: 548, y: 252 },
];
/** The lower terrace (24 px). */
const TERRACE_LOW: readonly Point[] = [
  { x: 540, y: 260 }, { x: W, y: 260 }, { x: W, y: 386 }, { x: 584, y: 386 }, { x: 584, y: 340 }, { x: 540, y: 340 },
];

function fill(g: Graphics, pts: readonly Point[], color: number, alpha = 1, project: Project = p => p): void {
  g.fillStyle(color, alpha).fillPoints(pts.map(project), true);
}

/** The ground under the road: terraces, ravine, stream and plateau. Grass is already down. */
export function drawCitadelGround(g: Graphics): void {
  // Each terrace throws a shadow down its south and east faces, then a stone lip rims it.
  for (const [shape, turf] of [[TERRACE_LOW, COLORS.terraceLow], [TERRACE_HIGH, COLORS.terraceHigh]] as const) {
    fill(g, shift(shape, 3, 5), COLORS.wallShadow, 0.35);
    fill(g, shape, turf);
    g.lineStyle(2, COLORS.highLip, 0.9).strokePoints([...shape], true);
  }
  // The ravine: rock walls, a dark floor, a stream down the middle.
  fill(g, band(RAVINE[0], RAVINE[1]), COLORS.ravineWall);
  fill(g, band(RAVINE[0] + 14, RAVINE[1] - 16), COLORS.ravine);
  const mid = (RAVINE[0] + RAVINE[1]) / 2;
  const stream: Point[] = [];
  for (let y = -10; y <= H + 10; y += 20) stream.push({ x: mid - y + Math.sin(y / 23) * 5, y });
  thickLine(g, stream, 9, COLORS.waterBank);
  thickLine(g, stream, 5, COLORS.water);
  // Rock ticks on both cliff tops, so the edges read as drops.
  g.lineStyle(1.5, COLORS.cragLight, 0.8);
  for (let y = 6; y < H + 300; y += 14) {
    for (const c of RAVINE) {
      const x = c - y;
      if (x < -4 || x > W + 4) continue;
      const out = c === RAVINE[0] ? 1 : -1;
      g.lineBetween(x, y, x + out * 4, y + out * 4);
    }
  }
  // The plateau inside the wall, paved and slightly shaded along the wall's foot.
  fill(g, band(0, RAVINE[0]), COLORS.plateau);
  fill(g, band(WALL + WALL_HALF, RAVINE[0]), COLORS.plateauShade);
  g.lineStyle(2, COLORS.highLip, 1).lineBetween(RAVINE[0], 0, RAVINE[0] - H, H);
  g.lineStyle(2, COLORS.cragLight, 1).lineBetween(RAVINE[1], 0, RAVINE[1] - H, H);
}

/** The road; the bridge carries its stretch over the ravine on a stone deck with parapets. */
export function drawCitadelRoad(g: Graphics, map: MapDef, roadWidth: number): void {
  const deckFrom = along(BRIDGEHEAD, GATE, RAVINE[1] + 14);
  const deckTo = along(BRIDGEHEAD, GATE, RAVINE[0] - 4);
  thickLine(g, shift([deckFrom, deckTo], 5, 8), roadWidth + 14, COLORS.wallShadow, 0.5);
  thickLine(g, map.path, roadWidth + 4, COLORS.pathEdge);
  thickLine(g, map.path, roadWidth, COLORS.path);
  thickLine(g, [deckFrom, deckTo], roadWidth + 14, COLORS.wallStone);
  thickLine(g, [deckFrom, deckTo], roadWidth + 4, COLORS.wallWalk);
  thickLine(g, [deckFrom, deckTo], roadWidth - 4, COLORS.path);
}

/** The point on the line a -> b where x + y = c. */
function along(a: Point, b: Point, c: number): Point {
  const t = (a.x + a.y - c) / (a.x + a.y - b.x - b.y);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

const centre = ({ col, row }: Cell): Point => ({ x: col * CELL + CELL / 2, y: row * CELL + CELL / 2 });

/** The wall, its towers, the gatehouse, the houses inside and the ten cells. Drawn over the road. */
export function drawCitadelWorks(g: Graphics): void {
  const [bastionWest, bastionEast] = [centre({ col: 12, row: 6 }), centre({ col: 17, row: 1 })];
  const d = unit(BRIDGEHEAD, GATE);
  const across = { x: -d.y, y: d.x };
  // The gatehouse's two drums stand either side of the road, clear of its 40 px width.
  const drums = [1, -1].map(side => ({ x: GATE.x + across.x * 34 * side - d.x * 4, y: GATE.y + across.y * 34 * side - d.y * 4 }));
  const onWall = (p: Point) => ({ x: p.x - (p.x + p.y - WALL) / 2, y: p.y - (p.x + p.y - WALL) / 2 });
  // The curtain from each board edge to its bastion, and a short wall from each bastion back to the gatehouse.
  // The drum nearer the board's bottom edge is the west one.
  const [westDrum, eastDrum] = drums[0].y > drums[1].y ? drums : [drums[1], drums[0]];
  const runs: Point[][] = [
    [{ x: WALL - H, y: H }, onWall(bastionWest)], [onWall(bastionEast), { x: WALL, y: 0 }],
    [bastionWest, westDrum], [bastionEast, eastDrum],
  ];
  for (const run of runs) thickLine(g, shift(run, 3, 5), WALL_HALF * 2 + 2, COLORS.wallShadow, 0.45);
  for (const run of runs) thickLine(g, run, WALL_HALF * 2, COLORS.wallStone);
  for (const run of runs) thickLine(g, run, WALL_HALF, COLORS.wallWalk);
  // Merlons along the outer face of each run.
  g.fillStyle(COLORS.wallStone, 1);
  for (const [a, b] of runs) {
    const t = unit(a, b);
    const out = { x: t.y, y: -t.x };
    const face = out.x + out.y > 0 ? out : { x: -out.x, y: -out.y };
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    for (let s = 6; s < len - 4; s += 9) {
      const p = { x: a.x + t.x * s + face.x * (WALL_HALF + 1), y: a.y + t.y * s + face.y * (WALL_HALF + 1) };
      g.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
  }
  // The gatehouse: its passage walls along the road between the drums, then the drums.
  for (const side of [1, -1]) {
    const edge = { x: GATE.x + across.x * 23 * side, y: GATE.y + across.y * 23 * side };
    thickLine(g, [{ x: edge.x + d.x * 8, y: edge.y + d.y * 8 }, { x: edge.x - d.x * 10, y: edge.y - d.y * 10 }], 6, COLORS.wallStone);
  }
  for (const drum of drums) {
    g.fillStyle(COLORS.wallShadow, 0.45).fillCircle(drum.x + 3, drum.y + 5, 14);
    g.fillStyle(COLORS.wallStone, 1).fillCircle(drum.x, drum.y, 14);
    g.fillStyle(COLORS.roofSlate, 1).fillCircle(drum.x, drum.y, 10);
    g.fillStyle(COLORS.wallWalk, 1).fillCircle(drum.x - 3, drum.y - 3, 3);
  }
  // The yard's inner door at the road's end.
  g.fillStyle(COLORS.wallStone, 1).fillRoundedRect(150, 14, 26, 40, 5);
  g.fillStyle(COLORS.spawn, 1).fillRoundedRect(160, 22, 10, 24, 4);
  // Houses seen from above (the board turns on an upright phone): a pitched roof, lit side and shaded side, and a ridge.
  for (const [x, y, w, h] of HOUSES) {
    g.fillStyle(COLORS.wallShadow, 0.35).fillRect(x - w / 2 + 2, y - h / 2 + 3, w, h);
    g.fillStyle(COLORS.cottageRoof, 1).fillRect(x - w / 2, y - h / 2, w, h / 2);
    g.fillStyle(COLORS.cottageChimney, 1).fillRect(x - w / 2, y, w, h / 2);
    g.lineStyle(1.5, COLORS.cottageDoor, 1).lineBetween(x - w / 2, y, x + w / 2, y);
  }
  // The cells. Bastions and the crag are high ground; the platforms stand on the wall's foot.
  for (const cell of CITADEL_HIGH_SITES) highCell(g, cell);
  for (const cell of CITADEL_GROUND_SITES) groundCell(g, cell);
}

const isPlatform = (cell: Cell) => cell.col + cell.row === 18 && cell.row < 6;

function highCell(g: Graphics, cell: Cell): void {
  const c = centre(cell);
  const onWall = c.x + c.y < RAVINE[0] + 4;
  if (onWall) {
    // A bastion: a round tower in the wall with a crenellated rim.
    g.fillStyle(COLORS.wallShadow, 0.45).fillCircle(c.x + 4, c.y + 6, 26);
    g.fillStyle(COLORS.wallStone, 1).fillCircle(c.x, c.y, 26);
    g.fillStyle(COLORS.wallWalk, 1).fillCircle(c.x, c.y, 20);
    g.fillStyle(COLORS.wallStone, 1);
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      g.fillRect(c.x + Math.cos(a) * 23 - 2, c.y + Math.sin(a) * 23 - 2, 4, 4);
    }
    return;
  }
  // A crag or a knoll: a rise of rock or turf with a flat top for the tower.
  const rock = cell.row < 10;
  g.fillStyle(COLORS.wallShadow, 0.35).fillCircle(c.x + 3, c.y + 5, 18);
  g.fillStyle(rock ? COLORS.cragShade : COLORS.bankSoft, 1).fillCircle(c.x, c.y, 18);
  g.fillStyle(rock ? COLORS.cragLight : COLORS.highTurf, 1).fillCircle(c.x - 1, c.y - 1, 14);
  g.lineStyle(1.5, COLORS.highLip, 1).strokeCircle(c.x - 1, c.y - 1, 14);
}

function groundCell(g: Graphics, cell: Cell): void {
  const c = centre(cell);
  if (isPlatform(cell)) {
    g.fillStyle(COLORS.wallShadow, 0.45).fillCircle(c.x + 3, c.y + 5, 18);
    g.fillStyle(COLORS.wallStone, 1).fillCircle(c.x, c.y, 18);
    g.fillStyle(COLORS.plateau, 1).fillCircle(c.x, c.y, 14);
    return;
  }
  // A cleared plot with a stone kerb.
  g.fillStyle(COLORS.stoneShade, 1).fillRoundedRect(c.x - 14, c.y - 14, 28, 28, 4);
  g.fillStyle(COLORS.pathLight, 1).fillRoundedRect(c.x - 12, c.y - 12, 24, 24, 3);
}

/** The citadel in a level card's or the map row's small picture: terraces, ravine, plateau and wall. */
export function drawCitadelThumbnail(g: Graphics, project: Project): void {
  fill(g, TERRACE_LOW, COLORS.terraceLow, 1, project);
  fill(g, TERRACE_HIGH, COLORS.terraceHigh, 1, project);
  fill(g, band(RAVINE[0], RAVINE[1]), COLORS.ravine, 1, project);
  fill(g, band(0, RAVINE[0]), COLORS.plateau, 1, project);
  fill(g, band(WALL - WALL_HALF, WALL + WALL_HALF), COLORS.wallStone, 1, project);
}

/** True for a point where the Classic drawing has no grass: the plateau, the wall and the ravine. */
export const citadelBare = (p: Point): boolean => p.x + p.y < RAVINE[1] + 12;
