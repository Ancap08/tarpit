// Step T1 of the citadel's tiers: level 32's board (tier two) in the Classic
// drawing, in grey, from the rules' own ground (src/sim/citadelTwo.ts). Seen
// from above: the low ground, the bank up to the middle shelf, the bank up to
// the berm under the wall, the ravine that cuts the east of the shelves, the
// castle's plateau behind the wall along row 6 with the yard shelf (open turf)
// east of it and the keep's ward (higher ground, a lighter stone with a lip and
// a shadow), a bastion on each wall spot, the gate passage, the two houses
// whose windows are the pillow windows and the keep at the yard's end. Classic and Painted players both see
// this drawing, as on level 31. From step T2 it draws any upper tier from its board (src/sim/citadelTier.ts):
// levels 33 and 34 too, each with its own roads, ravine, gate, ward and wall spots.
import type Phaser from 'phaser';
import { CELL, CITADEL_TWO_TIER, inPolygon, roadIds, roadPath, TIER_BANDS, TIER_WALL_ROWS, type MapDef, type Point, type TierBoard } from '../../sim';
import { COLORS } from '../palette';
import { thickLine } from './citadel';

type Graphics = Phaser.GameObjects.Graphics;
type Project = (p: Point) => Point;

const W = 960;
const H = 480;
/** The shelves' edges (board y): the low ground's bank, the middle shelf's bank, the wall. */
const EDGE = { ...TIER_BANDS, wall: TIER_WALL_ROWS.y0, castle: TIER_WALL_ROWS.y1 } as const;
/** The keep's ward: x from, x to, its south edge. */
const wardOf = (b: TierBoard) => ({ x0: b.ward[0].x, x1: b.ward[1].x, y1: b.ward[2].y });
/** A ravine's box, clipped to a little past the board. */
const ravineBox = (poly: readonly Point[]) =>
  ({ x0: Math.max(poly[0].x, -8), x1: Math.min(poly[1].x, W + 8), y0: poly[0].y, y1: Math.min(poly[2].y, H) });

const rect = (g: Graphics, x0: number, y0: number, x1: number, y1: number, color: number, alpha = 1, project: Project = p => p) =>
  g.fillStyle(color, alpha).fillPoints([{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }].map(project), true);

/** The ground under the road: banks, shelves, ravine, plateau, yard shelf and ward. Grass is already down. */
export function drawTierTwoGround(g: Graphics, board: TierBoard = CITADEL_TWO_TIER): void {
  const SHELF = board.yardShelf, WARD = wardOf(board);
  // The banks: shaded slopes, darker at their foot.
  rect(g, 0, EDGE.lowBank, W, EDGE.lowFoot, COLORS.bankSoft);
  rect(g, 0, EDGE.lowFoot - 6, W, EDGE.lowFoot, COLORS.wallShadow, 0.25);
  // The middle shelf and the berm, each rimmed with a lip on its edge.
  rect(g, 0, EDGE.middleTop, W, EDGE.lowBank, COLORS.terraceLow);
  g.lineStyle(2, COLORS.highLip, 0.9).lineBetween(0, EDGE.lowBank, W, EDGE.lowBank);
  rect(g, 0, EDGE.bermBank, W, EDGE.middleTop, COLORS.bankSoft);
  rect(g, 0, EDGE.middleTop - 6, W, EDGE.middleTop, COLORS.wallShadow, 0.25);
  rect(g, 0, EDGE.castle, W, EDGE.bermBank, COLORS.terraceHigh);
  g.lineStyle(2, COLORS.highLip, 0.9).lineBetween(0, EDGE.bermBank, W, EDGE.bermBank);
  // Each ravine: rock walls, a dark floor, a stream down the middle.
  for (const poly of board.ravines) {
    const { x0: r0, x1: r1, y0: top, y1: foot } = ravineBox(poly), open = foot >= H;
    rect(g, r0, top, r1, foot, COLORS.ravineWall);
    rect(g, r0 + 8, top + 8, r1 - 8, open ? foot : foot - 8, COLORS.ravine);
    const stream: Point[] = [];
    for (let y = top + 10; y <= (open ? H + 10 : foot - 10); y += 20) stream.push({ x: (r0 + r1) / 2 + Math.sin(y / 23) * 4, y });
    thickLine(g, stream, 7, COLORS.waterBank);
    thickLine(g, stream, 4, COLORS.water);
    g.lineStyle(2, COLORS.cragLight, 1).lineBetween(r0, top, r0, foot).lineBetween(r1, top, r1, foot).lineBetween(r0, top, r1, top);
    if (!open) g.lineBetween(r0, foot, r1, foot);
  }
  // The plateau inside the wall, its east part the yard shelf (open turf), and the keep's ward over it.
  rect(g, 0, 0, W, EDGE.castle, COLORS.plateau);
  g.fillStyle(COLORS.terraceHigh, 1).fillPoints([...SHELF], true);
  g.lineStyle(2, COLORS.highLip, 0.9).strokePoints([...SHELF], true);
  rect(g, 0, EDGE.wall - 10, W, EDGE.wall, COLORS.plateauShade);
  // The ward: higher ground, a lighter stone with a lip, its south face in shadow.
  rect(g, WARD.x0 + 3, WARD.y1, WARD.x1 + 3, WARD.y1 + 10, COLORS.wallShadow, 0.45);
  rect(g, WARD.x0, 0, WARD.x1, WARD.y1, COLORS.wallWalk);
  g.lineStyle(2, COLORS.highLip, 1).strokePoints([{ x: WARD.x0, y: 0 }, { x: WARD.x0, y: WARD.y1 }, { x: WARD.x1, y: WARD.y1 }, { x: WARD.x1, y: 0 }]);
}

/** The roads, with their ramps and stairs in stone across them. */
export function drawTierTwoRoad(g: Graphics, map: MapDef, roadWidth: number, board: TierBoard = CITADEL_TWO_TIER): void {
  const roads = roadIds(map).map((id) => roadPath(map, id).path);
  for (const path of roads) thickLine(g, path, roadWidth + 4, COLORS.pathEdge);
  for (const path of roads) thickLine(g, path, roadWidth, COLORS.path);
  for (const climb of board.climbs) {
    const x0 = climb.poly[0].x + 4, x1 = climb.poly[1].x - 4;
    g.lineStyle(1.5, COLORS.stoneShade, 0.9);
    for (let y = climb.to.y + climb.steps / 2; y < climb.from.y; y += climb.steps) g.lineBetween(x0, y, x1, y);
  }
  if (board.siegeRamp) drawSiegeRamp(g, board.siegeRamp, roadWidth);
}

/**
 * Level 35's siege ramp (step T3): its south face in shadow, deepening from the ramp's foot to the landing's full
 * height, and timber ties across the road up its length.
 */
function drawSiegeRamp(g: Graphics, { ramp, landing }: NonNullable<TierBoard['siegeRamp']>, roadWidth: number): void {
  const south = ramp.poly[2].y, foot = ramp.from.x, top = ramp.to.x, end = landing.to.x - roadWidth / 2;
  g.fillStyle(COLORS.wallShadow, 0.5).fillPoints([
    { x: foot + 8, y: south }, { x: top, y: south + 12 }, { x: end, y: south + 12 }, { x: end, y: south },
  ], true);
  g.lineStyle(2, COLORS.stoneShade, 0.95);
  const y0 = ramp.from.y - roadWidth / 2 + 3, y1 = ramp.from.y + roadWidth / 2 - 3;
  for (let x = foot - ramp.steps / 2; x > top; x -= ramp.steps) g.lineBetween(x, y0, x, y1);
}

/** The wall with its gate passage, the bastions on the wall spots, the houses and the keep. Drawn over the road. */
export function drawTierTwoWorks(g: Graphics, board: TierBoard = CITADEL_TWO_TIER): void {
  const PASSAGE = board.wall.passage;
  const runs = [[0, PASSAGE[0]], [PASSAGE[1], W]] as const;
  for (const [x0, x1] of runs) rect(g, x0 + 3, EDGE.wall + 5, x1 + 3, EDGE.castle + 5, COLORS.wallShadow, 0.45);
  for (const [x0, x1] of runs) {
    rect(g, x0, EDGE.wall, x1, EDGE.castle, COLORS.wallStone);
    rect(g, x0, EDGE.wall + 8, x1, EDGE.castle - 8, COLORS.wallWalk);
    // Merlons along the outer (south) face.
    g.fillStyle(COLORS.wallStone, 1);
    for (let x = x0 + 5; x < x1 - 3; x += 9) g.fillRect(x - 2, EDGE.castle - 2, 4, 4);
  }
  // The gate passage's cheeks.
  g.fillStyle(COLORS.wallStone, 1).fillRect(PASSAGE[0] - 3, EDGE.wall - 6, 6, 40).fillRect(PASSAGE[1] - 3, EDGE.wall - 6, 6, 40);
  g.lineStyle(3, COLORS.cottageDoor, 1).lineBetween(PASSAGE[0] + 3, board.gate.y, PASSAGE[1] - 3, board.gate.y);
  // A bastion on each wall spot: a round tower in the wall with a crenellated rim, a tower's place on its top.
  for (const cell of board.wallSpots) {
    const c = { x: cell.col * CELL + CELL / 2, y: cell.row * CELL + CELL / 2 };
    g.fillStyle(COLORS.wallShadow, 0.45).fillCircle(c.x + 3, c.y + 5, 19);
    g.fillStyle(COLORS.wallStone, 1).fillCircle(c.x, c.y, 19);
    g.fillStyle(COLORS.highTurf, 1).fillCircle(c.x, c.y, 14);
    g.lineStyle(1.5, COLORS.highLip, 1).strokeCircle(c.x, c.y, 14);
    g.fillStyle(COLORS.wallStone, 1);
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5;
      g.fillRect(c.x + Math.cos(a) * 17 - 1.5, c.y + Math.sin(a) * 17 - 1.5, 3, 3);
    }
  }
  // The houses, seen from above: a pitched roof, lit side and shaded side, and a ridge.
  for (const { x, y } of board.houses) {
    const w = 44, h = 30;
    g.fillStyle(COLORS.wallShadow, 0.35).fillRect(x - w / 2 + 2, y - h / 2 + 3, w, h);
    g.fillStyle(COLORS.cottageRoof, 1).fillRect(x - w / 2, y - h / 2, w, h / 2);
    g.fillStyle(COLORS.cottageChimney, 1).fillRect(x - w / 2, y, w, h / 2);
    g.lineStyle(1.5, COLORS.cottageDoor, 1).lineBetween(x - w / 2, y, x + w / 2, y);
  }
  // The keep on its ward, its door on the south face at the road's end.
  const k = board.keep, kx = k.c.x - k.width / 2, ky = k.c.y - k.depth / 2;
  g.fillStyle(COLORS.wallShadow, 0.45).fillRect(kx + 3, ky + 5, k.width, k.depth);
  g.fillStyle(COLORS.wallStone, 1).fillRoundedRect(kx, ky, k.width, k.depth, 5);
  g.lineStyle(2, COLORS.stoneShade, 1).strokeRoundedRect(kx + 5, ky + 5, k.width - 10, k.depth - 10, 3);
  g.fillStyle(COLORS.spawn, 1).fillRoundedRect(k.c.x - 7, ky + k.depth - 12, 14, 12, 4);
}

/** Tier two in a level card's or the map row's small picture: shelves, ravine, plateau, ward and wall. */
export function drawTierTwoThumbnail(g: Graphics, project: Project, board: TierBoard = CITADEL_TWO_TIER): void {
  const SHELF = board.yardShelf, WARD = wardOf(board);
  rect(g, 0, EDGE.middleTop, W, EDGE.lowBank, COLORS.terraceLow, 1, project);
  rect(g, 0, EDGE.castle, W, EDGE.bermBank, COLORS.terraceHigh, 1, project);
  for (const poly of board.ravines) {
    const r = ravineBox(poly);
    rect(g, Math.max(r.x0, 0), r.y0, Math.min(r.x1, W), r.y1, COLORS.ravine, 1, project);
  }
  rect(g, 0, 0, W, EDGE.castle, COLORS.plateau, 1, project);
  g.fillStyle(COLORS.terraceHigh, 1).fillPoints(SHELF.map(project), true);
  rect(g, WARD.x0, 0, WARD.x1, WARD.y1, COLORS.wallWalk, 1, project);
  rect(g, 0, EDGE.wall, W, EDGE.castle, COLORS.wallStone, 1, project);
}

/** True for a point where the Classic drawing has no grass: the plateau, the wall and the ravine. */
export const tierTwoBare = (p: Point, board: TierBoard = CITADEL_TWO_TIER): boolean => p.y < EDGE.castle + 6 ||
  board.ravines.some((poly) => inPolygon(p.x, p.y, poly) ||
    (p.x > poly[0].x - 6 && p.x < poly[1].x + 6 && p.y > poly[0].y - 6 && p.y < poly[2].y + 6)) ||
  inPolygon(p.x, p.y, board.castle);
