import type { Gate, MapDef, Point } from '../../sim';
import type { Layout } from '../layout';
import keepSite from '../../sim/keepSite.json';

type Context = CanvasRenderingContext2D;

export const RENT_GATE = { width: 176, height: 180, sill: 138 };
export const RENT_GATE_TEXTURE = 'keep:rent-gate';
export const RENT_ROAD_WIDTH = 54;

const ridge = [
  [-.4, -.13], [-.23, -.05], [-.1, .08], [.03, .12], [.16, .03], [.24, -.12],
  [.31, -.15], [.39, -.25], [.46, -.19], [.56, -.24], [.66, -.09], [.76, -.04],
  [.85, -.12], [.96, -.22], [1.06, -.13], [1.23, -.21], [1.4, -.31],
] as const;

function polygon(ctx: Context, fill: string, points: readonly (readonly [number, number])[]): void {
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function trace(ctx: Context, points: readonly Point[]): void {
  ctx.beginPath();
  for (const { x, y } of points) ctx.lineTo(x, y);
}

export function rentLocal(layout: Layout, point: Point): Point {
  const p = layout.toScreen(point);
  return { x: p.x - layout.map.x, y: p.y - layout.map.y };
}

function soilDetail(ctx: Context, left: number, top: number, width: number, height: number): void {
  // Repeatable brush marks at several scales. Low contrast away from the road
  // leaves the strong silhouettes for units, sockets and the gate.
  let seed = 405;
  const next = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  for (let i = 0; i < 155; i++) {
    const x = left + next() * width, y = top + next() * height;
    const w = 5 + next() * 25, h = 1 + next() * 4;
    ctx.fillStyle = i % 3 ? '#b6b48b26' : '#3c563733';
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, .12, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 130; i++) {
    const x = left + next() * width, y = top + next() * height;
    if (i % 3) {
      ctx.strokeStyle = '#405d3b82';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - 5, y - 3);
      ctx.lineTo(x, y);
      ctx.lineTo(x - 1, y - 6);
      ctx.moveTo(x + 2, y);
      ctx.lineTo(x + 6, y - 4);
      ctx.stroke();
    } else {
      const stone = 1 + next() * .7;
      polygon(ctx, '#526248', [[x - 7 * stone, y], [x - 2, y - 4 * stone], [x + 6 * stone, y - 3],
        [x + 9 * stone, y + 1], [x + 2, y + 3 * stone]]);
      polygon(ctx, '#a2a38a', [[x - 7 * stone, y], [x - 2, y - 4 * stone], [x + 6 * stone, y - 3], [x + 1, y]]);
    }
  }
}

function pave(ctx: Context, points: readonly Point[], width: number, closed: boolean): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  trace(ctx, points.map(({ x, y }) => ({ x: x + 2, y: y + 3 })));
  ctx.strokeStyle = '#40503a';
  ctx.lineWidth = width + 8;
  ctx.stroke();
  trace(ctx, points);
  ctx.strokeStyle = closed ? '#858172' : '#dad2b4';
  ctx.lineWidth = width + 3;
  ctx.stroke();
  ctx.strokeStyle = closed ? '#837e66' : '#bdb08f';
  ctx.lineWidth = width - 4;
  ctx.stroke();
  ctx.lineCap = 'butt';
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const dx = (b.x - a.x) / length, dy = (b.y - a.y) / length;
    for (let along = 9, row = 0; along < length - 8; along += 13, row++) {
      const x = a.x + dx * along, y = a.y + dy * along;
      const cross = width * .37;
      const inset = row % 2 ? 5 : 0;
      ctx.strokeStyle = closed ? '#544e415e' : '#72665061';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - dy * cross, y + dx * cross);
      ctx.lineTo(x + dy * cross, y - dx * cross);
      ctx.moveTo(x + dy * inset, y - dx * inset);
      ctx.lineTo(x + dx * 9 + dy * inset, y + dy * 9 - dx * inset);
      ctx.stroke();
    }
  }
}

function groundShadow(ctx: Context, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = '#47584330';
  ctx.beginPath();
  ctx.ellipse(x + 5, y + 3, w, h, .08, 0, Math.PI * 2);
  ctx.fill();
}

function tree(ctx: Context, x: number, y: number, size: number, distant = false): void {
  if (!distant) groundShadow(ctx, x, y, size * .64, size * .24);
  ctx.fillStyle = distant ? '#636f63' : '#656d4f';
  ctx.fillRect(x - size * .045, y - size * .67, size * .09, size * .67);
  const boughs = [[-.29, -.65, .31], [.16, -.66, .37], [-.04, -.96, .34], [.33, -.82, .24]] as const;
  for (const [dx, dy, r] of boughs) {
    ctx.fillStyle = distant ? '#647365' : '#657953';
    ctx.beginPath();
    ctx.ellipse(x + dx * size, y + dy * size, r * size, r * size * .87, -.24, 0, Math.PI * 2);
    ctx.fill();
    if (distant) continue;
    ctx.fillStyle = '#819068';
    ctx.beginPath();
    ctx.ellipse(x + (dx - .045) * size, y + (dy - .075) * size, r * size * .72, r * size * .58, -.24, 0, Math.PI * 2);
    ctx.fill();
  }
}

function fieldWall(ctx: Context, x: number, y: number, length: number, angle: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  for (let at = -length / 2, i = 0; at < length / 2 - 6; at += 13, i++) {
    if (i % 7 === 5) continue;
    const rise = i % 3;
    polygon(ctx, '#637051', [[at - 2, 4], [at, -3 - rise], [at + 10, -5], [at + 13, 0],
      [at + 12, 7], [at, 8]]);
    polygon(ctx, '#96977a', [[at, -3 - rise], [at + 9, -5], [at + 13, 0], [at + 2, 3]]);
    polygon(ctx, '#777d60', [[at + 2, 3], [at + 13, 0], [at + 12, 6], [at + 1, 7]]);
  }
  ctx.restore();
}

function tent(ctx: Context, x: number, y: number, w: number): void {
  groundShadow(ctx, x, y, w * .6, w * .24);
  const half = w / 2;
  polygon(ctx, '#9a9470', [[x - half, y], [x - 3, y - w * .52], [x + w * .39, y - w * .44], [x + half, y - 2]]);
  polygon(ctx, '#7c7959', [[x - half, y], [x - 3, y - w * .52], [x + half * .48, y + w * .12]]);
  polygon(ctx, '#5f654b', [[x - 10, y + 1], [x - 4, y - w * .34], [x + 5, y + 3]]);
  ctx.strokeStyle = '#656d50';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - half - 5, y + 5);
  ctx.lineTo(x - 3, y - w * .52);
  ctx.lineTo(x + half + 7, y + 2);
  ctx.stroke();
}

function ridgeTrees(ctx: Context, edge: readonly (readonly [number, number])[]): void {
  for (let i = 1; i < edge.length; i++) {
    const [left, top] = edge[i - 1], [right, bottom] = edge[i];
    for (const t of [.18, .31, .52, .77, .85]) {
      const x = left + (right - left) * t;
      const y = top + (bottom - top) * t;
      const height = 8 + (i * 17 + Math.floor(t * 100)) % 16;
      if (t === .52) {
        polygon(ctx, '#737c6c', [[x - 12, y + 4], [x - 5, y - 6], [x + 4, y - 10], [x + 11, y + 3]]);
      } else if (t !== .31 || i % 3) {
        tree(ctx, x, y + 6, height, true);
      }
    }
  }
}

function paintRentFields(ctx: Context, layout: Layout): void {
  // The camp and old field boundaries occupy the slope west of the road.
  // These world anchors keep the same scenery on the board when it turns.
  const local = (x: number, y: number) => rentLocal(layout, { x, y });
  for (const [x, y, span, angle] of [[120, 219, 124, -.18], [216, 277, 100, .23],
    [397, 371, 167, -.19], [490, 181, 123, -.21], [496, 446, 76, .22]]) {
    const p = local(x, y);
    fieldWall(ctx, p.x, p.y, span, angle + (layout.turned ? Math.PI / 2 : 0));
  }
  for (const [x, y, size] of [[51, 184, 31], [71, 192, 22], [165, 194, 32], [191, 199, 25],
    [259, 298, 39], [285, 291, 27], [319, 360, 37], [337, 363, 26],
    [451, 143, 32], [469, 152, 21], [548, 425, 26], [517, 464, 21],
    [444, 351, 31], [461, 352, 20], [550, 177, 23]]) {
    const p = local(x, y);
    tree(ctx, p.x, p.y, layout.turned ? size * .81 : size);
  }
  for (const [x, y, w] of [[372, 302, 55], [498, 241, 44], [496, 300, 49], [364, 243, 36]]) {
    const p = local(x, y);
    tent(ctx, p.x, p.y, layout.turned ? w * .83 : w);
  }
  const cart = local(455, 308);
  groundShadow(ctx, cart.x, cart.y, 19, 8);
  polygon(ctx, '#767657', [[cart.x - 13, cart.y - 8], [cart.x + 10, cart.y - 10], [cart.x + 14, cart.y + 2],
    [cart.x - 12, cart.y + 4]]);
  polygon(ctx, '#a29570', [[cart.x - 12, cart.y - 7], [cart.x + 10, cart.y - 10], [cart.x + 11, cart.y - 4],
    [cart.x - 10, cart.y - 1]]);
  ctx.strokeStyle = '#61684f';
  ctx.lineWidth = 2;
  for (const x of [cart.x - 8, cart.x + 9]) {
    ctx.beginPath();
    ctx.arc(x, cart.y + 4, 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(cart.x + 13, cart.y - 3);
  ctx.lineTo(cart.x + 24, cart.y - 2);
  ctx.stroke();
}

export function paintRentGround(ctx: Context, layout: Layout, inset: number, top: number): void {
  const { width, height } = layout.map;
  const ridgeLine = layout.turned ? 400 : 111;
  const span = width + 2 * inset;
  const edge: readonly (readonly [number, number])[] = ridge.map(([x, y]) =>
    [x * width, ridgeLine + y * (layout.turned ? 62 : 53)]);
  const land = ctx.createLinearGradient(0, top, 0, height);
  // Extend the same field behind the keep, where the old sky used to start.
  const shoulder = (ridgeLine - 20 - top) / (height - top);
  land.addColorStop(0, '#59684d');
  land.addColorStop(shoulder, '#73815e');
  land.addColorStop(shoulder + .15 * (1 - shoulder), '#859267');
  land.addColorStop(shoulder + .52 * (1 - shoulder), '#889568');
  land.addColorStop(1, '#758659');
  ctx.fillStyle = land;
  ctx.fillRect(-inset, top, span, height - top);
  // Keep the old field dressing within its original footprint.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-inset, height + 4);
  for (const [x, y] of edge) ctx.lineTo(x, y);
  ctx.lineTo(width + inset, height + 4);
  ctx.closePath();
  ctx.clip();
  for (let i = 1; i < edge.length; i++) {
    const [x, y] = edge[i], [ax, ay] = edge[i - 1];
    polygon(ctx, i % 2 ? '#55665554' : '#54655232',
      [[ax, ay], [x, y], [x + 22, y + 19], [ax + 13, ay + 33]]);
  }
  soilDetail(ctx, -inset, ridgeLine + 14, span, height - ridgeLine);
  paintRentFields(ctx, layout);
  ctx.restore();
  ridgeTrees(ctx, edge);
}

export function paintRentRoad(ctx: Context, layout: Layout, map: MapDef, foot: Point, approach: Point): void {
  const local = (point: Point) => rentLocal(layout, point);
  const branch = keepSite.otherRoads[0];
  pave(ctx, [...branch.approach, keepSite.path[branch.joinIndex]].map(local), 43, true);
  const route = map.path.map(local);
  const mouth = route[0], next = route[1];
  route.unshift({ x: mouth.x + (mouth.x - next.x), y: mouth.y + (mouth.y - next.y) });
  // Clip the rounded paving cap on the stair's front edge. The paving still
  // follows the simulation centreline all the way under the first tread.
  ctx.save();
  const transform = ctx.getTransform();
  ctx.translate(foot.x, foot.y);
  ctx.rotate(Math.atan2(approach.y, approach.x) - Math.PI / 2);
  const reach = layout.map.width + layout.map.height;
  ctx.beginPath();
  ctx.rect(-reach, -1, 2 * reach, reach);
  ctx.clip();
  ctx.setTransform(transform);
  pave(ctx, route, RENT_ROAD_WIDTH, false);
  ctx.restore();
}

/** Each projection has its own near tower and far post. Both meet the
 * same sill and use the original cell centre for the roof socket. */
export function paintRentGate(ctx: Context, layout: Layout, gate: Gate, map: MapDef, damage: number): void {
  const { width, sill } = RENT_GATE;
  const contact = layout.toScreen(gate);
  const high = map.highSites!.find(cell => cell.col === 22 && cell.row === 7)!;
  const roof = layout.cellCenter(high);
  const rx = roof.x - contact.x, ry = roof.y - contact.y;
  const portrait = layout.turned;
  const approach = layout.screenDir(Math.cos(gate.angle), Math.sin(gate.angle));
  const slope = -approach.x * .30 * Math.sign(approach.y);
  const left = portrait ? -25 : 1;
  const right = portrait ? 34 : 62;
  const middle = (left + right) / 2;
  const peak = -89;
  ctx.translate(width / 2, sill);
  ctx.save();
  ctx.transform(1, slope, 0, 1, 0, 0);
  const opening = () => {
    ctx.beginPath();
    ctx.moveTo(left, 2);
    ctx.lineTo(left, -56);
    ctx.bezierCurveTo(left, -76, middle - 11, peak, middle, peak);
    ctx.bezierCurveTo(middle + 13, peak, right, -76, right, -56);
    ctx.lineTo(right, 2);
    ctx.closePath();
  };

  // The arch keeps a clear hole over the existing road when the leaves fall.
  ctx.fillStyle = '#58656d';
  ctx.fillRect(left - 9, peak - 9, right - left + 18, 101);
  for (let y = peak - 4, row = 0; y < 2; y += 12, row++) {
    ctx.fillStyle = row % 2 === 0 ? '#63717a' : '#5c6972';
    ctx.fillRect(left - 8, y - 2, right - left + 16, 2);
    ctx.fillStyle = '#414e56';
    ctx.fillRect(left - 9, y, right - left + 18, 1);
    if (y < -11) {
      ctx.fillRect(left - 5 - row % 2 * 2, y + 1, 1, 10);
      ctx.fillRect(right + 5 + row % 2 * 2, y + 1, 1, 10);
    }
  }
  polygon(ctx, '#9aa3a2', [[left - 9, peak - 9], [right + 9, peak - 9], [right + 5, peak - 16], [left - 13, peak - 16]]);
  polygon(ctx, '#364650', [[left - 9, peak - 9], [right + 9, peak - 9], [right + 9, peak - 6], [left - 9, peak - 6]]);
  opening();
  if (damage === 3) {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.save();
  ctx.clip();
  if (damage < 3) {
    ctx.fillStyle = '#604632';
    ctx.fillRect(left, peak, right - left, -peak + 2);
    for (let x = left + 2, i = 0; x < right; x += 8, i++) {
      ctx.fillStyle = i % 2 ? '#8c633f' : '#775538';
      ctx.fillRect(x, peak, 7, -peak + 2);
    }
    ctx.fillStyle = '#393b33';
    ctx.fillRect(left, -54, right - left, 6);
    polygon(ctx, '#373b33', [[left, -29], [right, -29 - 5 * damage], [right, -23 - 5 * damage], [left, -23]]);
    ctx.fillStyle = '#c0a477';
    for (let x = left + 5; x < right; x += 13) ctx.fillRect(x, -52, 2.5, 2.5);
    if (damage >= 1) polygon(ctx, '#292b25', [[middle - 6, -86], [middle - 1, -62], [middle - 8, -48],
      [middle - 2, -27], [middle - 9, -44], [middle - 12, -49], [middle - 5, -63]]);
    if (damage === 2) polygon(ctx, '#31332b', [[middle + 6, 2], [middle + 14, -23], [middle + 21, -12], [right, -33], [right, 2]]);
  } else {
    const shade = ctx.createLinearGradient(0, peak, 0, -53);
    shade.addColorStop(0, '#29302ee0');
    shade.addColorStop(1, '#29302e00');
    ctx.fillStyle = shade;
    ctx.fillRect(left, peak, right - left, -peak);
  }
  ctx.restore();
  ctx.strokeStyle = '#aab1ac';
  ctx.lineWidth = 5;
  // Stroke the jambs and curved header, leaving the sill open.
  ctx.beginPath();
  ctx.moveTo(left, -1);
  ctx.lineTo(left, -56);
  ctx.bezierCurveTo(left, -76, middle - 11, peak, middle, peak);
  ctx.bezierCurveTo(middle + 13, peak, right, -76, right, -56);
  ctx.lineTo(right, -1);
  ctx.stroke();

  if (damage === 3) {
    // Broken leaves lie flat by the jambs. The pale middle of the road is exposed.
    polygon(ctx, '#453a2d', [[left - 3, 2], [left + 15, 8], [left + 9, 25], [left - 12, 16]]);
    polygon(ctx, '#8b6744', [[left - 3, 2], [left + 10, 7], [left + 3, 21], [left - 10, 15]]);
    polygon(ctx, '#604732', [[right - 10, 6], [right + 4, -1], [right + 12, 11], [right + 3, 18]]);
    polygon(ctx, '#9d784f', [[right - 7, 5], [right + 4, -1], [right + 10, 7], [right + 2, 12]]);
  }
  ctx.restore();

  // Keep the far pier's foot behind the ground socket in portrait.
  const fx = portrait ? left - 12 : right + 6;
  const foot = portrait ? -37 : -16;
  polygon(ctx, '#39464f', [[fx - 9, -99], [fx + 7, -105], [fx + 12, foot - 7], [fx + 4, foot + 2], [fx - 10, foot - 1]]);
  polygon(ctx, '#677781', [[fx - 10, -97], [fx + 4, -100], [fx + 4, foot + 2], [fx - 10, foot - 1]]);
  polygon(ctx, '#8c9a9e', [[fx - 13, -101], [fx + 7, -105], [fx + 11, -99], [fx - 10, -95]]);
  for (let y = -90; y < foot - 5; y += 13) polygon(ctx, '#47545e',
    [[fx - 10, y], [fx + 4, y - 1], [fx + 4, y + 1], [fx - 10, y + 2]]);

  ctx.clearRect(rx - 17, ry - 28, 34, 17);
  if (portrait) {
    const socket = layout.cellCenter({ col: 22, row: 10 });
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.ellipse(socket.x - contact.x, socket.y - contact.y, 18, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // The socket is centred on the cap itself. There is no second plinth on
  // the ground and the wall beside the cap reads as one connected building.
  ctx.fillStyle = '#343c30a0';
  ctx.beginPath();
  ctx.ellipse(rx + 2, ry + 28, 26, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  polygon(ctx, '#475662', [[rx - 21, ry + 2], [rx + 21, ry + 2], [rx + 19, ry + 26], [rx - 18, ry + 29]]);
  polygon(ctx, '#6b7a83', [[rx - 21, ry + 2], [rx + 9, ry + 6], [rx + 8, ry + 29], [rx - 18, ry + 31]]);
  for (const y of [14, 23]) polygon(ctx, '#3e4b53',
    [[rx - 19, ry + y], [rx + 8, ry + y + 1], [rx + 20, ry + y - 2],
      [rx + 20, ry + y], [rx + 8, ry + y + 3], [rx - 19, ry + y + 2]]);
  polygon(ctx, '#a1aaa9', [[rx - 25, ry + 1], [rx - 14, ry - 10], [rx + 15, ry - 10],
    [rx + 24, ry - 1], [rx + 16, ry + 11], [rx - 17, ry + 12]]);
}
