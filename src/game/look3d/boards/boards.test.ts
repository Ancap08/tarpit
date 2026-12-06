// Milestone 62: what every board in the 3D look must hold, in both layouts.
// Nothing buildable is drawn as water or road, and no scenery stands between
// the camera and a build cell or the road. The scenery is measured from the
// kit files as built, and seen from the camera that places the taps
// (lens.test.ts holds that one to the camera that draws).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  CELL, cellCenter, distanceToPath, GRID_COLS, GRID_ROWS, isBuildableTerrain, MAP_HEIGHT, MAP_IDS, MAP_WIDTH, MAPS, TOWER_DEFS,
  type Cell, type MapDef, type Point,
} from '../../../sim';
import type { LayoutKind } from '../../layout';
import type { CameraSpec } from '../camera';
import { glbJson } from '../glb';
import { roadReach, trailLine, waterShapes } from '../ground';
import { boardFor } from '../index';
import { spikeLevel } from '../scenario';
import { BOARDS, ENEMY_KINDS, laidUnit, type BoardKind, type KitName, type Laid } from '../tables';

const KIT_FILES: Record<KitName, string> = { meadowKit: 'meadow-kit.glb', riverbendKit: 'riverbend-kit.glb', switchbackKit: 'switchback-kit.glb' };
const LAYOUTS: LayoutKind[] = ['landscape', 'portrait'];
const boards = MAP_IDS.map((id) => [id, BOARDS[id]!, MAPS[id]] as const);
const cases = boards.flatMap(([id, board, map]) => LAYOUTS.map((kind) => [`${id}, ${kind}`, board, map, kind] as const));

interface Box { min: { x: number; y: number; z: number }; max: { x: number; y: number; z: number } }
/** A kit piece as built: its box and its triangles (nine numbers each), in model units. */
interface Shape extends Box { triangles: Float32Array }

/** Each piece in a kit file (the exporter leaves the pieces unturned and at scale 1). */
function kitShapes(kit: KitName): Map<string, Shape> {
  const bytes = readFileSync(new URL(`../../../../assets/art-3d/${KIT_FILES[kit]}`, import.meta.url));
  const gltf = glbJson(bytes) as unknown as {
    nodes: { name: string; mesh?: number; rotation?: number[]; scale?: number[] }[];
    meshes: { primitives: { attributes: { POSITION: number }; indices: number; mode?: number }[] }[];
    accessors: { bufferView: number; byteOffset?: number; componentType: number; count: number; min: number[]; max: number[] }[];
    bufferViews: { byteOffset?: number; byteStride?: number }[];
  };
  // The binary chunk follows the JSON chunk: 12 bytes of header, then each chunk's 8 byte header and its data.
  const all = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const bin = 20 + all.getUint32(12, true) + 8;
  const read = (index: number, width: number): number[] => {
    const accessor = gltf.accessors[index], view = gltf.bufferViews[accessor.bufferView];
    const size = accessor.componentType === 5126 || accessor.componentType === 5125 ? 4 : accessor.componentType === 5123 ? 2 : 1;
    const start = bin + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0), stride = view.byteStride ?? size * width;
    const out: number[] = [];
    for (let i = 0; i < accessor.count; i++) {
      for (let j = 0; j < width; j++) {
        const at = start + i * stride + j * size;
        out.push(accessor.componentType === 5126 ? all.getFloat32(at, true) : size === 4 ? all.getUint32(at, true) : size === 2 ? all.getUint16(at, true) : all.getUint8(at));
      }
    }
    return out;
  };
  const shapes = new Map<string, Shape>();
  for (const node of gltf.nodes) {
    if (node.mesh === undefined) continue;
    expect(node.rotation ?? [0, 0, 0, 1], `${kit} ${node.name} is not turned in the file`).toEqual([0, 0, 0, 1]);
    expect(node.scale ?? [1, 1, 1], `${kit} ${node.name} is at scale 1 in the file`).toEqual([1, 1, 1]);
    const box: Box = { min: { x: Infinity, y: Infinity, z: Infinity }, max: { x: -Infinity, y: -Infinity, z: -Infinity } };
    const triangles: number[] = [];
    for (const primitive of gltf.meshes[node.mesh].primitives) {
      expect(primitive.mode ?? 4, `${kit} ${node.name} is triangles`).toBe(4);
      const { min, max } = gltf.accessors[primitive.attributes.POSITION];
      box.min = { x: Math.min(box.min.x, min[0]), y: Math.min(box.min.y, min[1]), z: Math.min(box.min.z, min[2]) };
      box.max = { x: Math.max(box.max.x, max[0]), y: Math.max(box.max.y, max[1]), z: Math.max(box.max.z, max[2]) };
      const positions = read(primitive.attributes.POSITION, 3);
      for (const i of read(primitive.indices, 1)) triangles.push(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
    }
    shapes.set(node.name, { ...box, triangles: new Float32Array(triangles) });
  }
  return shapes;
}

/** A laid piece as it stands on the board: its shape, `unit` sim px to the model unit, turned about its spot. */
interface Standing { piece: string; x: number; y: number; cos: number; sin: number; unit: number; shape: Shape; carriesRoad: boolean }

function standing(board: BoardKind, map: MapDef, kind: LayoutKind): Standing[] {
  const shapes = kitShapes(board.kit);
  return board.scenery(map, kind).flatMap((laid: Laid) => {
    const shape = shapes.get(laid.piece);
    if (!shape) throw new Error(`${board.kit} has no piece named ${laid.piece}`);
    const unit = laidUnit(laid, shape.min, shape.max);
    return laid.spots.map((spot) => ({ piece: laid.piece, x: spot.x, y: spot.y, cos: Math.cos(spot.turn), sin: Math.sin(spot.turn), unit: unit * spot.scale, shape, carriesRoad: !!laid.carriesRoad }));
  });
}

/** The drawn height of a standing piece, in sim px. */
const heightOf = (piece: Standing): number => piece.shape.max.y * piece.unit;

/**
 * True when the straight line from the camera to a ground point passes
 * through the piece: through its box first, then through one of its
 * triangles. The last hundredth of the line is the ground point itself: a
 * piece may touch it, not cover it.
 */
function hides(piece: Standing, camera: CameraSpec, target: Point): boolean {
  // Into the piece's own axes and units: three.js turns a piece by `turn` about the up axis, so world = spot + R(turn) * unit * model.
  const local = (wx: number, wy: number, wz: number): [number, number, number] => {
    const dx = wx - piece.x, dz = wz - piece.y;
    return [(dx * piece.cos - dz * piece.sin) / piece.unit, wy / piece.unit, (dx * piece.sin + dz * piece.cos) / piece.unit];
  };
  const o = local(camera.position.x, camera.position.y, camera.position.z), to = local(target.x, 0, target.y);
  const d = [to[0] - o[0], to[1] - o[1], to[2] - o[2]];
  const { min, max, triangles } = piece.shape;
  const lo = [min.x, min.y, min.z], hi = [max.x, max.y, max.z];
  let near = 0, far = 0.99;
  for (let axis = 0; axis < 3; axis++) {
    if (Math.abs(d[axis]) < 1e-9) {
      if (o[axis] < lo[axis] || o[axis] > hi[axis]) return false;
      continue;
    }
    const a = (lo[axis] - o[axis]) / d[axis], b = (hi[axis] - o[axis]) / d[axis];
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
    if (near > far) return false;
  }
  // Moller and Trumbore's test against each triangle.
  for (let i = 0; i < triangles.length; i += 9) {
    const ax = triangles[i], ay = triangles[i + 1], az = triangles[i + 2];
    const e1x = triangles[i + 3] - ax, e1y = triangles[i + 4] - ay, e1z = triangles[i + 5] - az;
    const e2x = triangles[i + 6] - ax, e2y = triangles[i + 7] - ay, e2z = triangles[i + 8] - az;
    const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x;
    const det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-12) continue;
    const tx = o[0] - ax, ty = o[1] - ay, tz = o[2] - az;
    const u = (tx * px + ty * py + tz * pz) / det;
    if (u < 0 || u > 1) continue;
    const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
    const v = (d[0] * qx + d[1] * qy + d[2] * qz) / det;
    if (v < 0 || u + v > 1) continue;
    const t = (e2x * qx + e2y * qy + e2z * qz) / det;
    if (t > 0 && t < 0.99) return true;
  }
  return false;
}

function buildCells(map: MapDef): Cell[] {
  const cells: Cell[] = [];
  for (let col = 0; col < GRID_COLS; col++) for (let row = 0; row < GRID_ROWS; row++) if (isBuildableTerrain({ col, row }, map)) cells.push({ col, row });
  return cells;
}

/** The nearest a cell's square comes to the road's centre line. */
function squareToRoad(cell: Cell, map: MapDef): number {
  let nearest = Infinity;
  for (let i = 0; i <= 8; i++) {
    for (let j = 0; j <= 8; j++) nearest = Math.min(nearest, distanceToPath({ x: (cell.col + i / 8) * CELL, y: (cell.row + j / 8) * CELL }, map));
  }
  return nearest;
}

/** The road on the board as figures walk it: its centre line and as far each side as a crowd spreads. */
function roadPoints(map: MapDef): Point[] {
  const spread = Math.max(...Object.values(ENEMY_KINDS).map((kind) => kind.spread)) + 2;
  const points: Point[] = [];
  for (let i = 1; i < map.path.length; i++) {
    const a = map.path[i - 1], b = map.path[i], length = Math.hypot(b.x - a.x, b.y - a.y);
    const ux = (b.x - a.x) / length, uy = (b.y - a.y) / length;
    for (let d = 0; d <= length; d += 8) {
      for (const side of [-spread, 0, spread]) {
        const p = { x: a.x + ux * d - uy * side, y: a.y + uy * d + ux * side };
        if (p.x >= 0 && p.x <= MAP_WIDTH && p.y >= 0 && p.y <= MAP_HEIGHT) points.push(p);
      }
    }
  }
  return points;
}

/**
 * The one thing that does hide build cells, and cannot be laid elsewhere:
 * the exit cottage stands on the map's own landmark box, which has build
 * cells straight behind it from the landscape camera (south of the board).
 * The cells it covers part of are listed, so any other hiding fails, and so
 * does a change to these. A tower built on one stands above the roof and a
 * tap where the cell is drawn still reaches it. Reported to the coordinator
 * with milestone 62.
 */
const BEHIND_THE_COTTAGE: Record<string, string[]> = {
  'meadow, landscape': ['cell 28,3', 'cell 29,3'],
  'riverbend, landscape': ['cell 28,9', 'cell 29,8', 'cell 29,9'],
  'switchback, landscape': ['cell 28,9', 'cell 29,8', 'cell 29,9'],
};

describe('every board the 3D look draws', () => {
  it('has an entry for each map a player can pick', () => {
    for (const id of MAP_IDS) expect(BOARDS[id], id).toBeDefined();
  });

  it.each(boards)('%s: the road drawn is every road its enemies walk', (_id, _board, map) => {
    // The ground paints one trail, along map.path, carried past the board at each end. A board with a second road would need it painted too.
    expect(map.otherRoads).toBeUndefined();
    const line = trailLine(map);
    expect(line.slice(1, -1)).toEqual(map.path);
    expect(line[0].x).toBeLessThan(0);
    expect(line[line.length - 1].x).toBeGreaterThan(MAP_WIDTH);
    for (const wave of spikeLevel(map.id as (typeof MAP_IDS)[number]).waves) for (const group of wave.groups) expect(group.road).toBeUndefined();
  });

  it.each(boards)('%s: nothing buildable is drawn as road', (_id, board, map) => {
    const reach = roadReach(board.ground);
    for (const cell of buildCells(map)) expect(squareToRoad(cell, map), `cell ${cell.col},${cell.row}`).toBeGreaterThanOrEqual(reach);
  });

  it.each(boards)('%s: nothing buildable is drawn as water, and all water is drawn where the map has it', (_id, board, map) => {
    const shapes = waterShapes(map);
    expect(shapes.length).toBe(map.water?.length ?? 0);
    expect(!!board.ground.water).toBe(shapes.length > 0);
    for (const cell of buildCells(map)) {
      const x = cell.col * CELL, y = cell.row * CELL;
      for (const w of shapes) {
        expect(x < w.right && w.left < x + CELL && y < w.bottom && w.top < y + CELL, `cell ${cell.col},${cell.row} is under water`).toBe(false);
      }
    }
    // On the board the water (and the bank painted around it) stays inside the map's own water boxes.
    shapes.forEach((w, i) => {
      const box = map.water![i];
      expect(w.left).toBeGreaterThan(box.x);
      expect(w.right).toBeLessThan(box.x + box.width);
      expect(Math.max(w.top, 0)).toBeGreaterThanOrEqual(box.y);
      expect(Math.min(w.bottom, MAP_HEIGHT)).toBeLessThanOrEqual(box.y + box.height);
    });
  });

  it.each(boards)('%s: its six cells can be built on, in Longbow range of the road', (_id, board, map) => {
    expect(board.cells).toHaveLength(6);
    for (const cell of board.cells) {
      expect(isBuildableTerrain(cell, map), `cell ${cell.col},${cell.row}`).toBe(true);
      expect(distanceToPath(cellCenter(cell), map)).toBeLessThan(TOWER_DEFS.longbow.base.range);
    }
  });

  it.each(cases)('%s: every piece laid is in the kit', (_name, board, map, kind) => {
    expect(standing(board, map, kind).length).toBeGreaterThan(100);
  });

  it.each(cases)('%s: no scenery hides a build cell from the camera (but the exit cottage, the cells behind it listed)', (name, board, map, kind) => {
    const camera = board.cameras[kind], pieces = standing(board, map, kind);
    const hidden: string[] = [];
    for (const cell of buildCells(map)) {
      const c = cellCenter(cell);
      // The cell's centre and the middle of each of its quarters.
      for (const p of [c, { x: c.x - 8, y: c.y - 8 }, { x: c.x + 8, y: c.y - 8 }, { x: c.x - 8, y: c.y + 8 }, { x: c.x + 8, y: c.y + 8 }]) {
        const by = pieces.find((piece) => hides(piece, camera, p));
        if (by) hidden.push(by.piece === 'Cottage' ? `cell ${cell.col},${cell.row}` : `cell ${cell.col},${cell.row} behind ${by.piece} at ${Math.round(by.x)},${Math.round(by.y)}`);
      }
    }
    expect([...new Set(hidden)]).toEqual(BEHIND_THE_COTTAGE[name] ?? []);
  });

  it.each(cases)('%s: no scenery hides the road from the camera', (_name, board, map, kind) => {
    const camera = board.cameras[kind], pieces = standing(board, map, kind);
    const hidden: string[] = [];
    for (const p of roadPoints(map)) {
      const by = pieces.find((piece) => !piece.carriesRoad && hides(piece, camera, p));
      if (by) hidden.push(`road at ${Math.round(p.x)},${Math.round(p.y)} behind ${by.piece} at ${Math.round(by.x)},${Math.round(by.y)}`);
    }
    expect(hidden).toEqual([]);
    // A piece the road runs over (a bridge) is low: a Goblin crossing it stands clear of it from the chest up.
    const chest = Math.min(...Object.values(ENEMY_KINDS).map((enemy) => enemy.chest * enemy.scale));
    for (const piece of pieces) if (piece.carriesRoad) expect(heightOf(piece), piece.piece).toBeLessThan(chest);
  });

  it('the hiding test can fail: a tree stood south of a cell hides it from the landscape camera', () => {
    const board = BOARDS.meadow!, cell = buildCells(MAPS.meadow)[40], c = cellCenter(cell);
    const spruce = kitShapes(board.kit).get('Spruce')!;
    const tree: Standing = { piece: 'Spruce', x: c.x, y: c.y + 30, cos: 1, sin: 0, carriesRoad: false, unit: 96 / spruce.max.y, shape: spruce };
    expect(hides(tree, board.cameras.landscape, c)).toBe(true);
    expect(hides({ ...tree, y: c.y - 60 }, board.cameras.landscape, c)).toBe(false);
  });
});

describe('the scenario on each board', () => {
  it.each(boards)('%s is played by ?board=%s on its own map', (id) => {
    expect(boardFor(id)).toBe(id);
    expect(spikeLevel(id).map).toBe(id);
    expect(spikeLevel(id).waves).toBe(spikeLevel('meadow').waves);
  });

  it('an unknown board is Meadow', () => {
    expect(boardFor(null)).toBe('meadow');
    expect(boardFor('keep')).toBe('meadow');
    expect(boardFor('nowhere')).toBe('meadow');
  });
});
