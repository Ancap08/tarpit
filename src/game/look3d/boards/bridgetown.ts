// The toll-bridge town (levels 106 to 115) in the 3D look, in grey
// (docs/SCOPE-v5.md, "The Toll-Bridge Town", step 1): Riverbend's kit, ground,
// water and cameras, no new art. The ground paints the main road (the North
// bridge's); this board paints its other roads (the South bridge's and, where
// it is open, the ford) with the same trail colours, lays the kit's bridge
// where each bridge road crosses the river, a cave at each road's entrance,
// a plain house on each house box and the wood and town off the board.
import { BRIDGE_FORD, BRIDGE_HOUSES, roadIds, roadPath, type MapDef, type Point } from '../../../sim';
import type { LayoutKind } from '../../layout';
import type { CameraSpec } from '../camera';
import { mulberry, TRAIL_OVERRUN, waterShapes, type GroundKind } from '../ground';
import type { BoardKind, Laid } from '../tables';
import { openGround, settlement, wood, type Spot } from './lay';
import { RIVERBEND } from './riverbend';

/** Each other road as painted: from past the west edge, along its approach, to where it joins the main road. */
function otherLines(map: MapDef): Point[][] {
  return (map.otherRoads ?? []).map((road) => {
    const first = road.approach[0];
    return [{ x: first.x - TRAIL_OVERRUN, y: first.y }, ...road.approach, map.path[road.joinIndex]];
  });
}

const ground: GroundKind = {
  ...RIVERBEND.ground,
  // The other roads, painted like the main one: bank, packed earth, crown.
  over(ctx, map) {
    const { trail } = RIVERBEND.ground;
    for (const line of otherLines(map)) {
      for (const { width, colour } of [trail.bank, trail.earth, trail.crown]) {
        ctx.save();
        ctx.lineJoin = 'round';
        ctx.lineCap = 'butt';
        ctx.lineWidth = width;
        ctx.strokeStyle = colour;
        ctx.beginPath();
        line.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.stroke();
        ctx.restore();
      }
    }
  },
};

function bridgetownScenery(map: MapDef, kind: LayoutKind, camera: CameraSpec = RIVERBEND.cameras[kind]): Laid[] {
  const rand = mulberry(10606);
  const rivers = waterShapes(map);
  const entrances = roadIds(map).map((id) => roadPath(map, id).path[0]);
  const river = (x: number, y: number, margin: number): boolean => rivers.some((w) => x > w.left - margin && x < w.right + margin && y > w.top - margin && y < w.bottom + margin);
  const mouth = (x: number, y: number): boolean => x <= 0 && entrances.some((p) => Math.abs(y - p.y) < 62);
  const trees = wood(rand, kind, camera, [
    { piece: 'OakA', height: 84, reach: 42, share: 0.35 },
    { piece: 'OakB', height: 78, reach: 42, share: 0.3 },
    { piece: 'Birch', height: 88, reach: 24, share: 0.2 },
    { piece: 'Spruce', height: 96, reach: 34, share: 0.15 },
  ], 150, 38, (x, y) => openGround(map, x, y, 26) && !river(x, y, 44) && !mouth(x, y));
  const laid: Laid[] = [...trees.laid];
  // The kit's bridge on each bridge road where it crosses the river; the ford has none.
  const bridges: Spot[] = [];
  for (const id of roadIds(map)) {
    if (id === BRIDGE_FORD) continue;
    const path = roadPath(map, id).path;
    for (const w of rivers) {
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1], b = path[i];
        if (a.y === b.y && Math.min(a.x, b.x) < w.left && Math.max(a.x, b.x) > w.right) bridges.push({ x: (w.left + w.right) / 2, y: a.y, turn: 0, scale: 1 });
      }
    }
  }
  laid.push({ piece: 'Bridge', span: 100, spots: bridges, thins: false, carriesRoad: true });
  // A plain house on each house box the level has, inside its cells.
  const houses = (map.landmarks ?? []).filter((box) => BRIDGE_HOUSES.some((house) => house.x === box.x && house.y === box.y))
    .map((box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2, turn: 0, scale: 1 }));
  if (houses.length) laid.push({ piece: 'HouseB', height: 40, spots: houses, thins: false });
  // A cave at the other roads' entrances; settlement() lays the main road's, the cottage and the town.
  const caves = entrances.slice(1).map((p) => ({ x: p.x - 62, y: p.y, turn: 0, scale: 1 }));
  laid.push({ piece: 'Cave', height: 74, spots: caves, thins: false });
  laid.push(...settlement(map));
  return laid;
}

export const BRIDGETOWN_BOARD: BoardKind = {
  ...RIVERBEND,
  ground,
  // Open cells beside each road, in range of it (sim/bridgetown.ts).
  cells: [{ col: 5, row: 4 }, { col: 10, row: 1 }, { col: 5, row: 10 }, { col: 10, row: 13 }, { col: 22, row: 5 }, { col: 27, row: 9 }],
  scenery: bridgetownScenery,
  paintedRoads: otherLines,
};
