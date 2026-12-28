import cave from '../../../assets/art-painted/cave-2x.png?url';
import caveFrames from '../../../assets/art-painted/cave-2x.json';
import town from '../../../assets/art-painted/town-2x.png?url';
import townFrames from '../../../assets/art-painted/town-2x.json';
import rifle from '../../../assets/art-painted/musketeer-2x.png?url';
import rifleFrames from '../../../assets/art-painted/musketeer-2x.json';
import hound from '../../../assets/art-painted/wolf-2x.png?url';
import houndFrames from '../../../assets/art-painted/wolf-2x.json';
import redcoat from '../../../assets/art-painted/shieldbearer-2x.png?url';
import redcoatFrames from '../../../assets/art-painted/shieldbearer-2x.json';
import king from '../../../assets/art-painted/grumblemaw-2x.png?url';
import kingFrames from '../../../assets/art-painted/grumblemaw-2x.json';
import collector from '../../../assets/art-painted/goblin-2x.png?url';
import collectorFrames from '../../../assets/art-painted/goblin-2x.json';
import troll from '../../../assets/art-painted/troll-2x.png?url';
import trollFrames from '../../../assets/art-painted/troll-2x.json';
import tar from '../../../assets/art-painted/tar-pit-2x.png?url';
import tarFrames from '../../../assets/art-painted/tar-pit-2x.json';
import {
  areaSpecialTargets, cellCenter, cellKey, enemyMaxHp, isTarred, roadPath, towerStats, trailPointAt, TICKS_PER_SECOND,
  type Point, type Shot, type MapDef, type Tower,
} from '../../sim';
import { BEAT_TICKS, BURST_RADIUS, gaps, spareWheel, wheels, type BonfireState } from '../../sim/bonfire';
import { walkFrame } from '../skin/frames';
import { drawFair, drawFairLights } from './fair';
import { drawFireworks, drawFuse, type Show } from './fireworks';

type Context = CanvasRenderingContext2D;
const facing = ['right', 'down', 'left', 'up'] as const;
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

// Retreat turns the painted walker around. The pale plume stays above the pack.
function plume(ctx: Context, at: Point, turn: number, time: number) {
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(turn);
  ctx.translate(0, -35);
  ctx.rotate(.26 * Math.sin(time * 12));
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.rotate(.7 * side);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-10, -8, -3, -15, 3, -21);
    ctx.bezierCurveTo(6, -14, 7, -5, 0, 0);
    ctx.fillStyle = '#fff9dc';
    ctx.fill();
    ctx.strokeStyle = '#663658';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.lineTo(1, -12);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

export async function prepareBoard(canvas: HTMLCanvasElement) {
  const [entrance, exit, tower, wolf, coat, goblin, brute, monarch, pit] = await Promise.all([
    atlas(cave, caveFrames), atlas(town, townFrames), atlas(rifle, rifleFrames),
    atlas(hound, houndFrames), atlas(redcoat, redcoatFrames),
    atlas(collector, collectorFrames), atlas(troll, trollFrames),
    atlas(king, kingFrames), atlas(tar, tarFrames),
  ]);
  const ctx = canvas.getContext('2d')!;
  const terrain = document.createElement('canvas');
  const sprites = { wolf, shieldbearer: coat, goblin, troll: brute, grumblemaw: monarch };
  let ground: MapDef | undefined;
  let portrait = false;
  let turn = 0;

  function layout(map: MapDef, id: number) {
    ground = map;
    const { width, height, path } = map;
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
    drawFair(c, path, portrait, id, map);
    entrance(c, { x: 39, y: path[0].y - (portrait ? 15 : 0) }, 0, 1.43, turn);
    for (const { approach } of map.otherRoads ?? []) {
      const start = approach[0];
      if (start.x === 0 && start.y !== path[0].y) {
        entrance(c, { x: 39, y: start.y - (portrait ? 15 : 0) }, 0, 1.28, turn);
      }
    }
    exit(c, { x: width - 44, y: path[path.length - 1].y - (portrait ? 0 : 10) }, portrait ? 7 : 0, 1.45, turn);
  }

  function drawPost(s: BonfireState, post: Tower, tail: number, shots: ShotHistory, focus: Point) {
    const p = cellCenter(post.cell);
    const shot = shots.get(cellKey(post.cell));
    const target = shot?.data.to ?? focus;
    const angle = Math.atan2(target.y - p.y, target.x - p.x);
    const frame = (Math.round((angle - turn + upright) * 8 / Math.PI) + 16) % 16;
    const isPit = post.type === 'tarpit';
    if (s.phase === 'setup' && (isPit || s.bonfireId >= 8 && cellKey(post.cell) !== cellKey(s.map.buildSites![0]))) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(p.x, p.y, towerStats(post).range, 0, 2 * Math.PI);
      ctx.fillStyle = '#78fbd819';
      ctx.fill();
      ctx.strokeStyle = '#a3ffe5cd';
      ctx.setLineDash([7, 5]);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
    (isPit ? pit : tower)(ctx, p, frame, 1.35, turn);
    if (!shot) return;
    const age = s.tick - shot.at + tail * TICKS_PER_SECOND;
    if (age > 10) return;
    ctx.save();
    ctx.globalAlpha = 1 - age / 11;
    ctx.strokeStyle = isPit ? '#472638' : '#fff5ac';
    ctx.lineWidth = isPit ? 5 : 2.8;
    ctx.shadowColor = isPit ? '#ffd098' : '#ff8531';
    ctx.shadowBlur = 7;
    ctx.beginPath();
    ctx.moveTo(p.x + 16 * Math.cos(angle), p.y + 16 * Math.sin(angle));
    ctx.lineTo(target.x, target.y);
    ctx.stroke();
    ctx.restore();
  }

  return (s: BonfireState, seconds: number, age: number, tail: number, shots: ShotHistory, planning: boolean) => {
    const { map, bonfireId: id } = s;
    if (ground !== map || portrait !== orientation.matches) layout(map, id);
    const { width, height } = map;
    const points = wheels(s);
    const time = reduced.matches ? 0 : seconds;
    ctx.drawImage(terrain, 0, 0, width, height);
    drawFairLights(ctx, time, portrait, id, s.map);
    const show: Show = {
      id, wheels: points, gaps: gaps(s).map(n => n / TICKS_PER_SECOND), spare: spareWheel(s),
      radius: BURST_RADIUS, beat: BEAT_TICKS / TICKS_PER_SECOND,
      time, age: planning ? -1 : age, hits: planning ? [] : s.fuse.hits, portrait, reduced: reduced.matches,
      occupied: points.map(w => areaSpecialTargets(s, w, BURST_RADIUS).length > 0),
    };
    drawFuse(ctx, show);
    for (const post of s.towers) {
      const focus = cellKey(post.cell) === cellKey(map.buildSites![0]) ? points[points.length - 1] : show.spare ?? points[0];
      drawPost(s, post, tail, shots, focus);
    }
    const walkers = s.enemies.map(enemy => ({ enemy, at: trailPointAt(roadPath(s.map, enemy.road), enemy.distance) }));
    walkers.sort((a, b) => portrait ? b.at.x - a.at.x : a.at.y - b.at.y);
    for (const { at, enemy } of walkers) {
      const running = (enemy.runTicksLeft ?? 0) > 0;
      const direction = facing[(Math.round((at.angle - turn) / upright) + (running ? 6 : 4)) % 4];
      const sprite = sprites[enemy.type as keyof typeof sprites];
      if (isTarred(enemy)) {
        ctx.save();
        ctx.translate(at.x, at.y);
        ctx.rotate(turn);
        ctx.fillStyle = '#281828eb';
        ctx.beginPath();
        ctx.ellipse(0, 0, 21, 8, 0, 0, 2 * Math.PI);
        ctx.fill();
        ctx.restore();
      }
      const big = sprite === brute || sprite === monarch;
      sprite(ctx, at, walkFrame(direction, enemy.distance, reduced.matches), big ? .89 : 1.16, turn);
      if (running) plume(ctx, at, turn, time);
      const hp = enemy.hp / (enemy.maxHp ?? enemyMaxHp(enemy.type, s.difficulty));
      if (hp < 1) {
        ctx.save();
        ctx.translate(at.x, at.y);
        ctx.rotate(turn);
        if (big) ctx.translate(0, sprite === monarch ? -39 : -19);
        ctx.fillStyle = '#26172a';
        ctx.fillRect(-15, -49, 30, 6);
        ctx.fillStyle = '#a9eba8';
        ctx.fillRect(-14, -48, 28 * hp, 4);
        ctx.restore();
      }
    }
    drawFireworks(ctx, show);
  };
}
