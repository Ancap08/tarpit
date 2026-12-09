// Milestone 62: what every board in the 3D look must hold, in both layouts.
// Nothing buildable is drawn as water or road, and no scenery stands between
// the camera and a build cell or the road. The scenery is measured from the
// kit files as built, and seen from the camera that places the taps
// (lens.test.ts holds that one to the camera that draws).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  CELL, cellCenter, distanceToPath, isBuildableTerrain, MAP_HEIGHT, MAP_IDS, MAP_WIDTH, MAPS, PASS, PASS_GOAT_TRACK, roadIds, roadPath, TOWER_DEFS,
  type Cell, type MapDef, type Point,
} from '../../../sim';
import type { LayoutKind } from '../../layout';
import type { CameraSpec } from '../camera';
import { CAMERA_CANDIDATES, landscapeCamera } from '../candidates';
import { glbJson } from '../glb';
import { roadReach, trailLine, waterShapes } from '../ground';
import { boardFor } from '../index';
import { spikeLevel } from '../scenario';
import { BOARDS, ENEMY_KINDS, laidUnit, type BoardKind, type KitName, type Laid } from '../tables';
import { raisedGround } from '../rise';
import { buildCells, cellsBehind, cellsBehindSlabs, cellSights, hides, slabHides, stand, type Shape, type Standing } from './sight';

const KIT_FILES: Record<KitName, string> = { meadowKit: 'meadow-kit.glb', riverbendKit: 'riverbend-kit.glb', switchbackKit: 'switchback-kit.glb', passKit: 'pass-kit.glb', citadelKit: 'citadel-kit.glb' };
const LAYOUTS: LayoutKind[] = ['landscape', 'portrait'];
/** The maps a player can pick, and (milestone 70) the campaign's Mountain Pass, with its goat track shut and open. */
const picked = MAP_IDS.map((id) => [id, BOARDS[id]!, MAPS[id]] as const);
const boards: (readonly [string, BoardKind, MapDef])[] = [...picked, ['pass', BOARDS.pass!, PASS], ['pass with the goat track', BOARDS.pass!, PASS_GOAT_TRACK]];
const cases: (readonly [string, BoardKind, MapDef, LayoutKind, CameraSpec])[] = boards.flatMap(([id, board, map]) => [
  ...LAYOUTS.map((kind) => [`${id}, ${kind}`, board, map, kind, board.cameras[kind]] as const),
  // Milestone 63: each landscape angle under review, with the scenery laid for it.
  ...Object.keys(CAMERA_CANDIDATES).map((name) => [`${id}, landscape, camera ${name}`, board, map, 'landscape', landscapeCamera(name, board.cameras.landscape)] as const),
]);

/** Each piece in a kit file (the exporter leaves the pieces unturned and at scale 1). */
function kitShapes(kit: KitName): Map<string, Shape> {
  type Box = Pick<Shape, 'min' | 'max'>;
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

/** A board's scenery as it stands, each piece with whether the road runs over it. */
function standing(board: BoardKind, map: MapDef, kind: LayoutKind, camera: CameraSpec = board.cameras[kind]): (Standing & { carriesRoad: boolean })[] {
  const shapes = kitShapes(board.kit);
  return board.scenery(map, kind, camera).flatMap((laid: Laid) => {
    const shape = shapes.get(laid.piece);
    if (!shape) throw new Error(`${board.kit} has no piece named ${laid.piece}`);
    const unit = laidUnit(laid, shape.min, shape.max);
    return laid.spots.map((spot) => ({ ...stand(laid.piece, shape, unit, spot), carriesRoad: !!laid.carriesRoad }));
  });
}

/** The drawn height of a standing piece, in sim px. */
const heightOf = (piece: Standing): number => piece.shape.max.y * piece.unit;

/** The nearest a cell's square comes to the road's centre line. */
function squareToRoad(cell: Cell, map: MapDef): number {
  let nearest = Infinity;
  for (let i = 0; i <= 8; i++) {
    for (let j = 0; j <= 8; j++) nearest = Math.min(nearest, distanceToPath({ x: (cell.col + i / 8) * CELL, y: (cell.row + j / 8) * CELL }, map));
  }
  return nearest;
}

/** How far point `p` is from polyline `line`. */
function lineDistance(p: Point, line: readonly Point[]): number {
  let nearest = Infinity;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (length * length)));
    nearest = Math.min(nearest, Math.hypot(p.x - (a.x + (b.x - a.x) * t), p.y - (a.y + (b.y - a.y) * t)));
  }
  return nearest;
}

/** The roads on the board as figures walk them: their centre lines and as far each side as a crowd spreads. */
function roadPoints(map: MapDef): Point[] {
  const spread = Math.max(...Object.values(ENEMY_KINDS).map((kind) => kind.spread)) + 2;
  const points: Point[] = [];
  // Milestone 70: every road, the Pass's goat track too.
  for (const path of roadIds(map).map((road) => roadPath(map, road).path)) for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], length = Math.hypot(b.x - a.x, b.y - a.y);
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
  'meadow, landscape': ['cell 28,3', 'cell 29,1', 'cell 29,3'],
  'riverbend, landscape': ['cell 28,9', 'cell 29,7', 'cell 29,9'],
  'switchback, landscape': ['cell 28,9', 'cell 29,7', 'cell 29,9'],
  // Milestone 63, the camera study's angles (b is the default). A lower camera sees further over the roof, so the cottage
  // covers cells further back. The view fades whatever hides a cell while a tower is being placed, at any angle.
  'meadow, landscape, camera was': ['cell 28,3', 'cell 29,3'],
  'riverbend, landscape, camera was': ['cell 28,9', 'cell 29,8', 'cell 29,9'],
  'switchback, landscape, camera was': ['cell 28,9', 'cell 29,8', 'cell 29,9'],
  'meadow, landscape, camera a': ['cell 28,3', 'cell 29,1', 'cell 29,2', 'cell 29,3'],
  'meadow, landscape, camera b': ['cell 28,3', 'cell 29,1', 'cell 29,3'],
  'meadow, landscape, camera c': ['cell 28,3', 'cell 29,3'],
  'riverbend, landscape, camera a': ['cell 28,9', 'cell 29,9'],
  'riverbend, landscape, camera b': ['cell 28,9', 'cell 29,7', 'cell 29,9'],
  'riverbend, landscape, camera c': ['cell 28,9', 'cell 29,8', 'cell 29,9'],
  'switchback, landscape, camera a': ['cell 28,9', 'cell 29,9'],
  'switchback, landscape, camera b': ['cell 28,9', 'cell 29,7', 'cell 29,9'],
  'switchback, landscape, camera c': ['cell 28,9', 'cell 29,8', 'cell 29,9'],
};

/**
 * Milestone 70: what the Pass's raised crest hides. Nothing: it stands 51 px
 * high and steps down at each end (17 and 34 px), so from the portrait
 * camera, east of the board, its west end's shadow falls short of cell 10,1
 * (at a flat 22 px it covered the cell's east half). Listed boards only.
 */
const BEHIND_THE_SLABS: Record<string, string[]> = {};

describe('every board the 3D look draws', () => {
  it('has an entry for each map a player can pick', () => {
    for (const id of MAP_IDS) expect(BOARDS[id], id).toBeDefined();
  });

  it.each(boards)('%s: the road drawn is every road its enemies walk', (_id, board, map) => {
    // The ground paints one trail, along map.path, carried past the board at each end.
    const line = trailLine(map);
    expect(line.slice(1, -1)).toEqual(map.path);
    expect(line[0].x).toBeLessThan(0);
    expect(line[line.length - 1].x).toBeGreaterThan(MAP_WIDTH);
    for (const wave of spikeLevel(map.id as (typeof MAP_IDS)[number]).waves) for (const group of wave.groups) expect(group.road).toBeUndefined();
    // Milestone 70: any other road (the Pass's goat track) is drawn by the board's own painter, which declares where (BoardKind.paintedRoads):
    // from where it enters the board to where it joins the main road, every 4 px of it lies on a declared line, and that line starts off the board.
    const painted = board.paintedRoads?.(map) ?? [];
    for (const road of map.otherRoads ?? []) {
      expect(roadIds(map)).toContain(road.id);
      const own = [...road.approach, map.path[road.joinIndex]];
      expect(roadPath(map, road.id).path.slice(0, own.length)).toEqual(own);
      const missed: string[] = [];
      for (let i = 1; i < own.length; i++) {
        const a = own[i - 1], b = own[i], length = Math.hypot(b.x - a.x, b.y - a.y);
        for (let d = 0; d <= length; d += 4) {
          const p = { x: a.x + ((b.x - a.x) * d) / length, y: a.y + ((b.y - a.y) * d) / length };
          if (!painted.some((drawn) => lineDistance(p, drawn) < 0.5)) missed.push(`${road.id} at ${Math.round(p.x)},${Math.round(p.y)}`);
        }
      }
      expect(missed).toEqual([]);
      const entry = painted.find((drawn) => lineDistance(own[0], drawn) < 0.5)!;
      expect(entry[0].x < 0 || entry[0].x > MAP_WIDTH || entry[0].y < 0 || entry[0].y > MAP_HEIGHT, `${road.id} is drawn in from past the board's edge`).toBe(true);
    }
  });

  it('the painted-road test can fail: a road the painter does not declare is missed', () => {
    const drawn = BOARDS.pass!.paintedRoads!(PASS_GOAT_TRACK)[0];
    // A goat track sent a cell further south than the line the Pass paints is off it.
    const moved = drawn.map((p) => ({ x: p.x, y: p.y + 32 }));
    const [a, b] = PASS_GOAT_TRACK.otherRoads![0].approach, middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    expect(lineDistance(middle, moved)).toBeGreaterThan(30);
    expect(lineDistance(middle, drawn)).toBeLessThan(0.5);
    expect(BOARDS.meadow!.paintedRoads).toBeUndefined();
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

  it.each(cases)('%s: every piece laid is in the kit', (_name, board, map, kind, camera) => {
    expect(standing(board, map, kind, camera).length).toBeGreaterThan(100);
  });

  it.each(cases)('%s: no scenery hides a build cell from the camera (but the exit cottage, the cells behind it listed)', (name, board, map, kind, camera) => {
    const eye = camera.position, pieces = standing(board, map, kind, camera), cells = buildCells(map);
    // Milestone 70: a high cell on raised ground is looked at on its slab's top.
    const raised = raisedGround(board, map), lift = (cell: Cell) => (raised?.raised(cell) ? raised.height : 0);
    const hidden: string[] = [];
    for (const piece of pieces) {
      for (const cell of cellsBehind(piece, eye, cells, lift)) {
        hidden.push(piece.piece === 'Cottage' ? `cell ${cell.col},${cell.row}` : `cell ${cell.col},${cell.row} behind ${piece.piece} at ${Math.round(piece.x)},${Math.round(piece.y)}`);
      }
    }
    hidden.sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
    expect([...new Set(hidden)]).toEqual(BEHIND_THE_COTTAGE[name] ?? []);
  });

  it.each(cases)('%s: no scenery hides the road from the camera', (_name, board, map, kind, camera) => {
    const eye = camera.position, pieces = standing(board, map, kind, camera);
    const hidden: string[] = [];
    for (const p of roadPoints(map)) {
      const by = pieces.find((piece) => !piece.carriesRoad && hides(piece, eye, p));
      if (by) hidden.push(`road at ${Math.round(p.x)},${Math.round(p.y)} behind ${by.piece} at ${Math.round(by.x)},${Math.round(by.y)}`);
    }
    expect(hidden).toEqual([]);
    // A piece the road runs over (a bridge) is low: a Goblin crossing it stands clear of it from the chest up.
    const chest = Math.min(...Object.values(ENEMY_KINDS).map((enemy) => enemy.chest * enemy.scale));
    for (const piece of pieces) if (piece.carriesRoad) expect(heightOf(piece), piece.piece).toBeLessThan(chest);
  });

  it.each(cases)('%s: raised ground hides no build cell and no road from the camera, but those listed', (name, board, map, _kind, camera) => {
    const raised = raisedGround(board, map);
    if (!raised) return;
    const eye = camera.position;
    const hidden = cellsBehindSlabs(raised, eye, buildCells(map)).map((cell) => `cell ${cell.col},${cell.row}`);
    for (const p of roadPoints(map)) if (slabHides(raised, eye, p)) hidden.push(`road at ${Math.round(p.x)},${Math.round(p.y)}`);
    expect(hidden).toEqual(BEHIND_THE_SLABS[name] ?? []);
  });

  it('the slab test can fail: raised ground hides the cells just behind it, and never its own top', () => {
    const raised = raisedGround(BOARDS.pass, PASS)!, eye = BOARDS.pass!.cameras.landscape.position;
    // Row 0, behind the crest from the camera in the south, is crag: as cells, it is hidden.
    const behind = Array.from({ length: 11 }, (_, i) => ({ col: 11 + i, row: 0 }));
    expect(cellsBehindSlabs(raised, eye, behind)).toEqual(behind);
    expect(cellsBehindSlabs(raised, eye, PASS.highSites!)).toEqual([]);
    expect(cellsBehindSlabs(raised, eye, [{ col: 15, row: 2 }])).toEqual([]);
  });

  it('the hiding test can fail: a tree stood south of a cell hides it from the landscape camera', () => {
    const board = BOARDS.meadow!, cell = buildCells(MAPS.meadow)[40], c = cellCenter(cell);
    const spruce = kitShapes(board.kit).get('Spruce')!;
    const eye = board.cameras.landscape.position;
    const tree = stand('Spruce', spruce, 96 / spruce.max.y, { x: c.x, y: c.y + 30, turn: 0, scale: 1 });
    expect(hides(tree, eye, c)).toBe(true);
    expect(cellsBehind(tree, eye, [cell])).toEqual([cell]);
    expect(cellSights(cell)).toHaveLength(5);
    expect(hides({ ...tree, y: c.y - 60 }, eye, c)).toBe(false);
  });
});

describe('the scenario on each board', () => {
  it.each(picked)('%s is played by ?board=%s on its own map', (id) => {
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
