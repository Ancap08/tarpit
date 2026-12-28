// Where the gate plate and its Repair button go (GateHud). On the Old Keep
// they sit at the top left of the map box, beside the boss readout. On the
// citadel (step C1, fixed after the C1 verification) the road ends in the
// board's top-left corner and the build cells are spread over the board, so
// the pair tries the four corners of the map box in turn and takes the first
// where neither the plate nor Repair (nor the space Repair takes above a
// short plate) covers a build cell, the road's two ends, or one of the
// floating layout's own plates. No Phaser here, so it is unit tested.
import { CELL, type Cell, type Point, type Rect } from '../../sim';
import { CLEAN_SIEGE_PHONE_HEADER } from '../layout';

export interface GateSizes {
  /** In flat portrait the centered map leaves a margin on both sides of the canvas. */
  portraitWidth?: number;
  /** The plate's top-left corner when nothing is in the way. */
  left: number;
  top: number;
  width: number;
  height: number;
  gap: number;
  repairWidth: number;
  repairHeight: number;
}

/** The plate's and Repair's sizes in a layout: `clean` in the new interface, `siege` with the siege plate. */
export function gateSizes(layout: { turned: boolean; map: Rect }, clean: boolean, siege: boolean): GateSizes {
  // Beside the boss readout in landscape. On phones its bottom edge
  // stays above the wave banner, including when the Repair plaque opens.
  const portrait = layout.turned;
  const height = clean ? portrait ? 96 : 63 : portrait ? siege ? 68 : 60 : 62;
  return {
    portraitWidth: clean && portrait ? layout.map.x * 2 + layout.map.width : undefined,
    top: (clean && portrait ? CLEAN_SIEGE_PHONE_HEADER : layout.map.y) + (clean ? 10 : portrait ? siege ? 68 : 58 : 8),
    width: clean ? portrait ? 250 : 222 : portrait ? 214 : 196,
    height,
    left: clean ? 12 : portrait ? 8 : 4,
    gap: clean ? 8 : 4,
    repairWidth: clean ? portrait ? 302 : 222 : portrait ? 212 : 176,
    repairHeight: clean ? height : portrait ? 80 : height,
  };
}

export interface GateAvoid {
  /** The road's ends (the citadel's gate yard and its spawn). */
  ends: readonly Point[];
  cells: readonly Cell[];
  /** Other controls on the board (the floating layout's plates), and in the 3D look the towers standing on the cells. */
  others?: readonly Rect[];
  /** The road's centre line: kept clear too where a corner allows it, so the plate hides no walker. */
  road?: readonly Point[];
  /** Step F1: the other roads' approaches (a tier with two roads), kept clear with the road where a place allows it. */
  otherRoads?: readonly (readonly Point[])[];
  /** When no corner is clear, take the one covering the fewest cells (tier two) instead of the usual place. */
  fewest?: boolean;
  /** Other buttons on the board (tier two's pillow windows): kept clear, and never covered where a corner allows. */
  controls?: readonly Rect[];
}

/** How the layout puts the board on the canvas: enough of Layout for placing the plate. */
export interface GateLayout {
  map: Rect;
  toScreen(p: Point): Point;
  cellRect(cell: Cell): Rect;
}

/** The road is 40 px wide; its end is kept clear by this much around its point, in board px scaled as the cells are. */
const END_CLEAR = 24;
/** Space kept between the pair and what it avoids. */
const MARGIN = 4;
const ROAD_CLEAR = 18;

const overlaps = (a: Rect, b: Rect, m = 0) =>
  a.x < b.x + b.width + m && b.x < a.x + a.width + m && a.y < b.y + b.height + m && b.y < a.y + a.height + m;

export interface GatePlacement {
  plate: Rect;
  repair: Rect;
  /**
   * Which place was taken: 0 to 3 Repair beside the plate, at the top left (the
   * usual place), bottom left, top right and bottom right; 4 to 7 Repair under
   * the plate, in the same corners; 8 along the lower edge in portrait; -1 when none was clear (the usual one is used).
   */
  corner: number;
}

/** The pair with its plate's left edge at x and its top at `top`, or its bottom at `bottom`. */
function pair(s: GateSizes, x: number, top: number | null, bottom: number, stacked: boolean): GatePlacement {
  if (stacked) {
    const y = top ?? bottom - s.height - s.gap - s.repairHeight;
    return { plate: { x, y, width: s.width, height: s.height }, repair: { x, y: y + s.height + s.gap, width: s.repairWidth, height: s.repairHeight }, corner: 0 };
  }
  const y = top ?? bottom - s.height;
  const plate = { x, y, width: s.width, height: s.height };
  const repair = { x: x + s.width + s.gap, y: y + s.height - s.repairHeight, width: s.repairWidth, height: s.repairHeight };
  return { plate, repair, corner: 0 };
}

/** Everything the pair takes on screen. */
export function gateRoom(p: GatePlacement): Rect {
  const x = Math.min(p.plate.x, p.repair.x), y = Math.min(p.plate.y, p.repair.y);
  return { x, y, width: Math.max(p.plate.x + p.plate.width, p.repair.x + p.repair.width) - x, height: Math.max(p.plate.y + p.plate.height, p.repair.y + p.repair.height) - y };
}

/** The screen boxes the pair must keep clear of. */
export function gateObstacles(layout: GateLayout, avoid: GateAvoid, road = false): Rect[] {
  const out: Rect[] = avoid.cells.map((c) => layout.cellRect(c));
  const around = (p: Point, clear: number) => {
    const s = layout.toScreen(p);
    // Scaled as a cell there is drawn (the 3D look draws far things smaller).
    const scale = layout.cellRect({ col: Math.floor(p.x / CELL), row: Math.floor(p.y / CELL) }).width / CELL;
    const r = clear * Math.max(0.5, scale);
    out.push({ x: s.x - r, y: s.y - r, width: 2 * r, height: 2 * r });
  };
  for (const end of avoid.ends) around(end, END_CLEAR);
  if (road && avoid.road) for (const path of [avoid.road, ...(avoid.otherRoads ?? [])]) {
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i], n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 16);
      for (let k = 0; k <= n; k++) around({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n }, ROAD_CLEAR);
    }
  }
  return out.concat(avoid.others ?? [], avoid.controls ?? []);
}

export function placeGate(layout: GateLayout, s: GateSizes, avoid?: GateAvoid): GatePlacement {
  const usual = pair(s, s.left, s.top, 0, false);
  if (!avoid) return usual;
  const m = layout.map;
  const inset = s.left - Math.min(s.left, m.x);
  const bottom = m.y + m.height - 8;
  const blocked = gateObstacles(layout, avoid), clear = gateObstacles(layout, avoid, true);
  const places: GatePlacement[] = [];
  for (const stacked of [false, true]) {
    const across = stacked ? Math.max(s.width, s.repairWidth) : s.width + s.gap + s.repairWidth;
    const right = m.x + m.width - inset - across;
    const upperRight = pair(s, right, s.top, 0, stacked);
    // The King’s health spans the middle of the top edge during the wave. Repair is
    // setup-only, so put it on the inside of this row and keep the gate at the edge.
    if (!stacked && m.width > m.height && avoid.otherRoads?.length) {
      upperRight.repair.x = right;
      upperRight.plate.x = right + s.repairWidth + s.gap;
    }
    places.push(pair(s, s.left, s.top, 0, stacked), pair(s, s.left, null, bottom, stacked), upperRight, pair(s, right, null, bottom, stacked));
  }
  // In flat portrait a second road can enter at bottom left. Before giving up on the roads,
  // try a shorter row against the right edge of the canvas. Keep the full touch height and
  // check both controls together, even when Repair is hidden. 3D uses its projected corners.
  const entry = avoid.otherRoads?.[0]?.[0];
  if (s.portraitWidth && entry && !avoid.others?.length) {
    const right = s.portraitWidth - s.left;
    const mouth = layout.toScreen(entry);
    const room = right - (mouth.x + ROAD_CLEAR + MARGIN) - s.gap;
    const repairWidth = Math.min(s.repairWidth, room - 220);
    const width = Math.min(s.width, room - repairWidth);
    if (repairWidth >= 222) {
      const x = right - width - s.gap - repairWidth;
      places.push(pair({ ...s, width, repairWidth }, x, null, m.y + m.height - 2, false));
    }
  }
  // First a place that also keeps the road clear; failing that, one clear of the cells and the road's ends.
  for (const avoiding of avoid.road ? [clear, blocked] : [blocked]) {
    for (const [i, p] of places.entries()) {
      const room = gateRoom(p);
      if (!avoiding.some((b) => overlaps(room, b, MARGIN))) return { ...p, corner: i };
    }
  }
  // Step T1 of the citadel's tiers: where towers may stand almost anywhere (tier two), no corner may be clear.
  // Then the place whose plate covers the fewest cells, with Repair over none, never over a road's end or another
  // control, where such a place exists.
  if (avoid.fewest) {
    const never = gateObstacles(layout, { ends: avoid.ends, cells: [], controls: avoid.controls });
    const cells = avoid.cells.map((c) => layout.cellRect(c));
    const rest = gateObstacles(layout, { ...avoid, ends: [], controls: [] });
    const count = (r: Rect, boxes: readonly Rect[]) => boxes.filter((b) => overlaps(r, b, MARGIN)).length;
    const cost = (p: GatePlacement) => 1000 * count(gateRoom(p), never) + 1000 * count(p.repair, cells) + count(p.plate, rest);
    let best = -1;
    places.forEach((p, i) => { if (best < 0 || cost(p) < cost(places[best])) best = i; });
    return { ...places[best], corner: best };
  }
  return { ...usual, corner: -1 };
}

/** What the pair placed for `avoid` still covers, or leaves the canvas by: empty when it is clear (the tests). */
export function gateClashes(layout: GateLayout & { width: number; height: number }, s: GateSizes, avoid: GateAvoid): string[] {
  const place = placeGate(layout, s, avoid);
  const room = gateRoom(place);
  const out: string[] = [];
  if (place.corner < 0) out.push('no corner is clear');
  for (const [i, b] of gateObstacles(layout, avoid).entries()) if (overlaps(room, b)) out.push(`covers obstacle ${i} ${JSON.stringify(b)}`);
  if (room.x < 0 || room.x + room.width > layout.width || room.y < 0 || room.y + room.height > layout.height) out.push(`off the canvas ${JSON.stringify(room)}`);
  return out;
}
