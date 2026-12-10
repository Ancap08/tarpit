// Step T1 of the citadel's tiers: level 32's board (tier two) in the Classic
// drawing, in grey, from the rules' own ground (src/sim/citadelTwo.ts). Seen
// from above: the low ground, the bank up to the middle shelf, the bank up to
// the berm under the wall, the ravine that cuts the east of the shelves, the
// castle's plateau behind the wall along row 6 with the yard shelf (open turf)
// east of it and the keep's ward (higher ground, a lighter stone with a lip and
// a shadow), a bastion on each wall spot, the gate passage, the two houses
// whose windows are the pillow windows and the keep at the yard's end. Classic and Painted players both see
// this drawing, as on level 31.
import type Phaser from 'phaser';
import {
  CELL, CITADEL_TWO_CASTLE, CITADEL_TWO_CLIMBS, CITADEL_TWO_GATE, CITADEL_TWO_HOUSES, CITADEL_TWO_KEEP, CITADEL_TWO_RAVINE, CITADEL_TWO_WALL, CITADEL_TWO_YARD_SHELF,
  CITADEL_TWO_WALL_SPOTS, CITADEL_TWO_WARD, inPolygon, type MapDef, type Point,
} from '../../sim';
import { COLORS } from '../palette';
import { thickLine } from './citadel';

type Graphics = Phaser.GameObjects.Graphics;
type Project = (p: Point) => Point;

const W = 960;
const H = 480;
/** The shelves' edges (board y): the low ground's bank, the middle shelf's bank, the wall. */
const EDGE = { lowFoot: 432, lowBank: 416, middleTop: 336, bermBank: 320, wall: CITADEL_TWO_WALL.y0, castle: CITADEL_TWO_WALL.y1 } as const;
/** The gate passage through the wall (board x). */
const PASSAGE = CITADEL_TWO_WALL.passage;
/** The yard shelf: the open plateau inside the wall (citadelTwo.ts). */
const SHELF = CITADEL_TWO_YARD_SHELF;
/** The keep's ward: x from, x to, its south edge. */
const WARD = { x0: CITADEL_TWO_WARD[0].x, x1: CITADEL_TWO_WARD[1].x, y1: CITADEL_TWO_WARD[2].y } as const;

const rect = (g: Graphics, x0: number, y0: number, x1: number, y1: number, color: number, alpha = 1, project: Project = p => p) =>
  g.fillStyle(color, alpha).fillPoints([{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }].map(project), true);

/** The ground under the road: banks, shelves, ravine, plateau, yard shelf and ward. Grass is already down. */
export function drawTierTwoGround(g: Graphics): void {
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
  // The ravine: rock walls, a dark floor, a stream down the middle.
  const [r0, r1] = [CITADEL_TWO_RAVINE[0].x, CITADEL_TWO_RAVINE[1].x], top = CITADEL_TWO_RAVINE[0].y;
  rect(g, r0, top, r1, H, COLORS.ravineWall);
  rect(g, r0 + 8, top + 8, r1 - 8, H, COLORS.ravine);
  const stream: Point[] = [];
  for (let y = top + 10; y <= H + 10; y += 20) stream.push({ x: (r0 + r1) / 2 + Math.sin(y / 23) * 4, y });
  thickLine(g, stream, 7, COLORS.waterBank);
  thickLine(g, stream, 4, COLORS.water);
  g.lineStyle(2, COLORS.cragLight, 1).lineBetween(r0, top, r0, H).lineBetween(r1, top, r1, H).lineBetween(r0, top, r1, top);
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

/** The road, with its ramps and stairs in stone across it. */
export function drawTierTwoRoad(g: Graphics, map: MapDef, roadWidth: number): void {
  thickLine(g, map.path, roadWidth + 4, COLORS.pathEdge);
  thickLine(g, map.path, roadWidth, COLORS.path);
  for (const climb of CITADEL_TWO_CLIMBS) {
    const x0 = climb.poly[0].x + 4, x1 = climb.poly[1].x - 4;
    g.lineStyle(1.5, COLORS.stoneShade, 0.9);
    for (let y = climb.to.y + climb.steps / 2; y < climb.from.y; y += climb.steps) g.lineBetween(x0, y, x1, y);
  }
}

/** The wall with its gate passage, the bastions on the wall spots, the houses and the keep. Drawn over the road. */
export function drawTierTwoWorks(g: Graphics): void {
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
  g.lineStyle(3, COLORS.cottageDoor, 1).lineBetween(PASSAGE[0] + 3, CITADEL_TWO_GATE.y, PASSAGE[1] - 3, CITADEL_TWO_GATE.y);
  // A bastion on each wall spot: a round tower in the wall with a crenellated rim, a tower's place on its top.
  for (const cell of CITADEL_TWO_WALL_SPOTS) {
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
  for (const { x, y } of CITADEL_TWO_HOUSES) {
    const w = 44, h = 30;
    g.fillStyle(COLORS.wallShadow, 0.35).fillRect(x - w / 2 + 2, y - h / 2 + 3, w, h);
    g.fillStyle(COLORS.cottageRoof, 1).fillRect(x - w / 2, y - h / 2, w, h / 2);
    g.fillStyle(COLORS.cottageChimney, 1).fillRect(x - w / 2, y, w, h / 2);
    g.lineStyle(1.5, COLORS.cottageDoor, 1).lineBetween(x - w / 2, y, x + w / 2, y);
  }
  // The keep on its ward, its door on the south face at the road's end.
  const k = CITADEL_TWO_KEEP, kx = k.c.x - k.width / 2, ky = k.c.y - k.depth / 2;
  g.fillStyle(COLORS.wallShadow, 0.45).fillRect(kx + 3, ky + 5, k.width, k.depth);
  g.fillStyle(COLORS.wallStone, 1).fillRoundedRect(kx, ky, k.width, k.depth, 5);
  g.lineStyle(2, COLORS.stoneShade, 1).strokeRoundedRect(kx + 5, ky + 5, k.width - 10, k.depth - 10, 3);
  g.fillStyle(COLORS.spawn, 1).fillRoundedRect(k.c.x - 7, ky + k.depth - 12, 14, 12, 4);
}

/** Tier two in a level card's or the map row's small picture: shelves, ravine, plateau, ward and wall. */
export function drawTierTwoThumbnail(g: Graphics, project: Project): void {
  rect(g, 0, EDGE.middleTop, W, EDGE.lowBank, COLORS.terraceLow, 1, project);
  rect(g, 0, EDGE.castle, W, EDGE.bermBank, COLORS.terraceHigh, 1, project);
  rect(g, CITADEL_TWO_RAVINE[0].x, CITADEL_TWO_RAVINE[0].y, CITADEL_TWO_RAVINE[1].x, H, COLORS.ravine, 1, project);
  rect(g, 0, 0, W, EDGE.castle, COLORS.plateau, 1, project);
  g.fillStyle(COLORS.terraceHigh, 1).fillPoints(SHELF.map(project), true);
  rect(g, WARD.x0, 0, WARD.x1, WARD.y1, COLORS.wallWalk, 1, project);
  rect(g, 0, EDGE.wall, W, EDGE.castle, COLORS.wallStone, 1, project);
}

/** True for a point where the Classic drawing has no grass: the plateau, the wall and the ravine. */
export const tierTwoBare = (p: Point): boolean => p.y < EDGE.castle + 6 || inPolygon(p.x, p.y, CITADEL_TWO_RAVINE) ||
  (p.x > CITADEL_TWO_RAVINE[0].x - 6 && p.x < CITADEL_TWO_RAVINE[1].x + 6 && p.y > CITADEL_TWO_RAVINE[0].y - 6) ||
  inPolygon(p.x, p.y, CITADEL_TWO_CASTLE);
