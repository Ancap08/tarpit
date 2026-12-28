import cave from '../../../assets/art-painted/cave-2x.png?url';
import caveFrames from '../../../assets/art-painted/cave-2x.json';
import town from '../../../assets/art-painted/town-2x.png?url';
import townFrames from '../../../assets/art-painted/town-2x.json';
import rifle from '../../../assets/art-painted/musketeer-2x.png?url';
import rifleFrames from '../../../assets/art-painted/musketeer-2x.json';
import bow from '../../../assets/art-painted/longbow-2x.png?url';
import bowFrames from '../../../assets/art-painted/longbow-2x.json';
import cannon from '../../../assets/art-painted/cannon-2x.png?url';
import cannonFrames from '../../../assets/art-painted/cannon-2x.json';
import {
  cellCenter, cellKey, projectOntoTrail, SPECIAL_DEFS, trailPointAt, TICKS_PER_SECOND, type Point, type Shot,
} from '../../sim';
import {
  cartPosition, type RefundState,
} from '../../sim/refund';
import { drawRefundFinale, loadRefundCast } from './cast';
import { REFUND_TEXT } from '../names';
import { drawCart, drawRoute, type Journey } from './cart';
import { drawMint, drawMintLights, mintGeometry, type MintGeometry } from './mint';

type Context = CanvasRenderingContext2D;
const upright = Math.PI / 2;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const orientation = matchMedia('(orientation: portrait)');

async function atlas(src: string, frames: { frameSize: number[]; anchor: number[]; columns: number }) {
  const image = new Image();
  image.src = src;
  await image.decode();
  const [w, h] = frames.frameSize;
  const [x, y] = frames.anchor;
  return (ctx: Context, p: Point, index: number, scale: number, turn: number) => {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(turn);
    ctx.scale(scale / 2, scale / 2);
    ctx.drawImage(image, index % frames.columns * w, Math.floor(index / frames.columns) * h, w, h, -x, -y, w, h);
    ctx.restore();
  };
}

export type ShotHistory = Map<number, { at: number; data: Shot }>;

export interface DeliveryEffects {
  launch: number;
  theft: number;
  special: number;
  arrival: number;
  shots: ShotHistory;
}

// Set the posts into the verges so the opening is still visible under a crowd.
function gate(ctx: Context, s: RefundState, time: number) {
  const p = s.board.specialPoint;
  if (!p) return;
  const active = s.barricadeTicks > 0;
  const ready = s.phase === 'setup' || !s.barricadeUsed;
  ctx.save();
  ctx.translate(p.x, p.y);
  if (s.refundId !== 3) ctx.rotate(projectOntoTrail(s.map, p).angle - upright);
  for (const side of [-1, 1]) {
    const x = side * 33;
    ctx.fillStyle = '#462037';
    ctx.fillRect(x - 7, -13, 14, 29);
    ctx.fillStyle = '#b4692c';
    ctx.fillRect(x - 5, -11, 10, 23);
    ctx.fillStyle = active ? '#ffe49a' : ready ? '#7effe0' : '#734741';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = ready ? 8 + 4 * Math.sin(5 * time) : 0;
    ctx.fillRect(x - 4, -10, 8, 18);
    ctx.shadowBlur = 0;
  }
  if (active || ready) {
    ctx.fillStyle = active ? '#54202b' : '#155454';
    const h = active ? 12 : 5;
    ctx.fillRect(-36, -h, 72, h * 2);
    ctx.fillStyle = active ? '#c63b22' : '#80ffe2';
    ctx.fillRect(-34, 2 - h, 68, 2 * h - 4);
    ctx.fillStyle = '#fff7c9';
    for (let x = -34; x < 24; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, h - 2);
      ctx.lineTo(x + 7, 2 - h);
      ctx.lineTo(x + 14, 2 - h);
      ctx.lineTo(x + 7, h - 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// The feathered circle and the shield mark the actual sites used by the two specials.
function special(ctx: Context, s: RefundState, time: number, turn: number, age: number) {
  const { special, specialPoint: p } = s.board;
  if (special === 'barricade') return gate(ctx, s, time);
  if (!p || !special) return;
  const used = s.barricadeUsed && s.phase !== 'setup';
  const feathers = special === 'tarBarrel';
  if (used && age > .9 && !s.barricadeTicks) return;
  const r = feathers ? SPECIAL_DEFS.tarBarrel.radius : 31;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(turn);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = feathers ? used ? '#381d4690' : '#81427542' : '#3bacad42';
  ctx.fill();
  ctx.setLineDash([8, 5]);
  ctx.lineDashOffset = -time * 16;
  ctx.strokeStyle = feathers ? '#582044' : '#173641';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.strokeStyle = feathers ? '#ffe4fe' : '#93fff0';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.setLineDash([]);
  if (!used) {
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (feathers) {
      ctx.moveTo(-15, 17);
      ctx.quadraticCurveTo(-10, -22, 23, -18);
      ctx.quadraticCurveTo(18, 11, -15, 17);
      ctx.fillStyle = '#fff4da';
      ctx.strokeStyle = '#6e335f';
    } else {
      ctx.moveTo(0, 20);
      ctx.quadraticCurveTo(-18, 13, -18, -12);
      ctx.lineTo(0, -19);
      ctx.lineTo(18, -12);
      ctx.quadraticCurveTo(18, 13, 0, 20);
      ctx.fillStyle = '#226075';
      ctx.strokeStyle = '#ffe7a6';
    }
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(feathers ? -21 : 0, feathers ? 22 : 18);
    ctx.lineTo(feathers ? 12 : 0, -11);
    ctx.stroke();
  } else if (age <= .9 && !reduced.matches) {
    ctx.globalAlpha = 1 - age / .9;
    ctx.strokeStyle = '#ffffc3';
    ctx.beginPath();
    ctx.arc(0, 0, 5 + age * r * 1.4, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function fire(ctx: Context, shot: Shot, age: number) {
  const splash = shot.splashRadius;
  if (age >= (splash ? .32 : .16)) return;
  ctx.save();
  const { from, to } = shot;
  if (splash) {
    const progress = age / .32;
    ctx.globalAlpha = 1 - progress;
    ctx.fillStyle = '#ff872e9a';
    ctx.strokeStyle = '#fff8bc';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(to.x, to.y, splash * (.2 + progress * .8), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  if (age < .16) {
    ctx.globalAlpha = 1 - age / .16;
    ctx.strokeStyle = '#fff4af';
    ctx.lineWidth = splash ? 5 : 2;
    ctx.shadowColor = '#ff7c29';
    ctx.shadowBlur = 9;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  }
  ctx.restore();
}

export async function prepareMint(canvas: HTMLCanvasElement) {
  const [entrance, exit, musket, gun, archer, cast] = await Promise.all([
    atlas(cave, caveFrames), atlas(town, townFrames), atlas(rifle, rifleFrames),
    atlas(cannon, cannonFrames), atlas(bow, bowFrames), loadRefundCast(),
  ]);
  const ctx = canvas.getContext('2d')!;
  const terrain = document.createElement('canvas');
  let geometry: MintGeometry;
  let current: RefundState['board'] | undefined;
  let portrait: boolean;
  let turn: number;

  function layout(s: RefundState) {
    current = s.board;
    geometry = mintGeometry(s);
    const { width, height, path } = s.map;
    portrait = orientation.matches;
    turn = portrait ? upright : 0;
    canvas.width = (portrait ? height : width) * 2;
    canvas.height = (portrait ? width : height) * 2;
    ctx.scale(2, 2);
    if (portrait) {
      ctx.translate(0, width);
      ctx.rotate(-upright);
    }
    terrain.width = width * 2;
    terrain.height = height * 2;
    const c = terrain.getContext('2d')!;
    c.scale(2, 2);
    drawMint(c, path, portrait, s.refundId, geometry);
    entrance(c, { x: 39, y: path[0].y - (portrait ? 15 : 0) }, 0, 1.43, turn);
    exit(c, { x: width - 40, y: path[path.length - 1].y - (portrait ? 0 : 23) }, portrait ? 7 : 0, 1.45, turn);
  }

  return (s: RefundState, seconds: number, tail: number, fx: DeliveryEffects) => {
    if (portrait !== orientation.matches || current !== s.board) layout(s);
    const { width, height, path } = s.map;
    const { legs, stops, specialPoint } = s.board;
    const time = reduced.matches ? 0 : seconds;
    const { cart } = s;
    const setup = s.phase === 'setup';
    const route = legs[setup ? s.wave : cart.leg - 1];
    const distance = setup ? 0 : cart.travelled;
    const age = (tick: number) => (s.tick - tick) / TICKS_PER_SECOND + tail;
    const j: Journey = {
      stops, portrait, reduced: reduced.matches, time, at: cartPosition(s),
      angle: trailPointAt({ ...s.map, path: route }, distance).angle,
      route, distance, sacks: cart.sacks, moving: cart.status === 'moving' && s.phase === 'wave',
      launchAge: setup ? Infinity : age(fx.launch), theftAge: age(fx.theft),
      theftAt: cart.theftPoint ?? undefined, arrivalAge: age(fx.arrival),
      delivered: cart.status === 'safe' && cart.leg === legs.length,
    };
    ctx.drawImage(terrain, 0, 0, width, height);
    drawMintLights(ctx, time, portrait, s.refundId, geometry);
    drawRoute(ctx, j);
    special(ctx, s, time, turn, age(fx.special));
    for (const post of s.towers) {
      const p = cellCenter(post.cell);
      const shot = fx.shots.get(cellKey(post.cell));
      const isCannon = post.type === 'cannon';
      const target = shot?.data.to ?? (isCannon && specialPoint ? specialPoint : path[path.length - 2]);
      const angle = Math.atan2(target.y - p.y, target.x - p.x);
      const frame = (Math.round((angle - turn + upright) * 8 / Math.PI) + 16) % 16;
      if (shot) fire(ctx, shot.data, age(shot.at));
      (isCannon ? gun : post.type === 'longbow' ? archer : musket)(ctx, p, frame, 1.42, turn);
    }
    cast.draw(ctx, s, portrait, reduced.matches, time, () => drawCart(ctx, j));
    if (s.refundId === 10) drawRefundFinale(ctx, j, s.phase === 'won' ? tail : -1, REFUND_TEXT);
  };
}
