import houndUrl from '../../../assets/art-painted/wolf-2x.png?url';
import houndFrames from '../../../assets/art-painted/wolf-2x.json';
import redcoatUrl from '../../../assets/art-painted/shieldbearer-2x.png?url';
import redcoatFrames from '../../../assets/art-painted/shieldbearer-2x.json';
import goblinUrl from '../../../assets/art-painted/goblin-2x.png?url';
import goblinFrames from '../../../assets/art-painted/goblin-2x.json';
import harpyUrl from '../../../assets/art-painted/harpy-2x.png?url';
import harpyFrames from '../../../assets/art-painted/harpy-2x.json';
import shadowUrl from '../../../assets/art-painted/harpy-shadow-2x.png?url';
import shadowFrames from '../../../assets/art-painted/harpy-shadow-2x.json';
import trollUrl from '../../../assets/art-painted/troll-2x.png?url';
import trollFrames from '../../../assets/art-painted/troll-2x.json';
import kingUrl from '../../../assets/art-painted/grumblemaw-2x.png?url';
import kingFrames from '../../../assets/art-painted/grumblemaw-2x.json';
import guardUrl from '../../../assets/art-painted/guard-2x.png?url';
import guardFrames from '../../../assets/art-painted/guard-2x.json';
import {
  enemyMaxHp, GUARD_COUNT, isFlying, roadPath, trailPointAt, type EnemyType, type Guard, type Point,
} from '../../sim';
import type { RefundState } from '../../sim/refund';
import { guardFoot } from '../draw/guards';
import { oval } from '../market/paint';
import { walkFrame } from '../skin/frames';

export { drawRefundFinale, REFUND_RECEIPT_SECONDS } from './celebration';

type Context = CanvasRenderingContext2D;
const facing = ['right', 'down', 'left', 'up'] as const;
const upright = Math.PI / 2;
const GUARD_SCALE = 0.98;
const FLYER_LIFT = 40;

interface Frames {
  frameSize: number[];
  anchor: number[];
  columns: number;
  bodyBounds?: number[][];
}

export interface RefundCast {
  draw(ctx: Context, s: RefundState, portrait: boolean, reduced: boolean, seconds: number, cart: () => void): void;
}

async function loadAtlas(src: string, frames: Frames) {
  const image = new Image();
  image.src = src;
  await image.decode();
  const [w, h] = frames.frameSize;
  const [x, y] = frames.anchor;
  return {
    frames,
    draw(ctx: Context, p: Point, frame: number, scale: number, turn: number) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(turn);
      ctx.scale(scale / 2, scale / 2);
      ctx.drawImage(image, frame % frames.columns * w, Math.floor(frame / frames.columns) * h, w, h, -x, -y, w, h);
      ctx.restore();
    },
  };
}

function health(ctx: Context, at: Point, turn: number, hp: number, y: number, width = 30, color = '#a9eba8') {
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(turn);
  ctx.fillStyle = '#26172a';
  ctx.fillRect(-width / 2, y, width, 6);
  ctx.fillStyle = color;
  ctx.fillRect(1 - width / 2, y + 1, (width - 2) * hp, 4);
  ctx.restore();
}

function feathers(ctx: Context, at: Point, turn: number, seconds: number, reduced: boolean): void {
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(turn);
  for (let i = 0; i < 3; i++) {
    const drift = reduced ? 0 : Math.sin(15 * seconds + i * 5);
    const x = (i - 1) * 10 + drift * 5;
    const y = -37 - 6 * i + drift * 2;
    oval(ctx, x, y, 2.3, 5.2, '#fff0c9', 0.45 - i * 0.3);
    ctx.beginPath();
    ctx.moveTo(x + 1, y - 1);
    ctx.lineTo(x - 1, y + 6);
    ctx.strokeStyle = '#ac786a';
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }
  ctx.restore();
}

export async function loadRefundCast(): Promise<RefundCast> {
  const [dog, coat, goblin, harpy, shadow, troll, king, guardArt] = await Promise.all([
    loadAtlas(houndUrl, houndFrames), loadAtlas(redcoatUrl, redcoatFrames),
    loadAtlas(goblinUrl, goblinFrames), loadAtlas(harpyUrl, harpyFrames), loadAtlas(shadowUrl, shadowFrames),
    loadAtlas(trollUrl, trollFrames), loadAtlas(kingUrl, kingFrames), loadAtlas(guardUrl, guardFrames),
  ]);
  const skins: Partial<Record<EnemyType, typeof dog>> = {
    wolf: dog, shieldbearer: coat, goblin, harpy, troll, grumblemaw: king, boss: king,
  };

  function drawGuard(ctx: Context, guard: Guard, turn: number, striking: boolean): void {
    const at = guardFoot(guard, guard.id);
    const angle = guard.angle + Math.PI - turn;
    const bearing = (Math.round((angle + upright) / upright) + 4) % 4;
    const frame = guard.id % GUARD_COUNT * 8 + bearing * 2 + Number(striking);
    guardArt.draw(ctx, at, frame, GUARD_SCALE, turn);
    const top = guardArt.frames.bodyBounds?.[frame][1] ?? 0;
    const y = (top - guardArt.frames.anchor[1]) * GUARD_SCALE / 2 - 6;
    health(ctx, at, turn, guard.hp / guard.maxHp, y, 20, '#80e9da');
  }

  return {
    draw(ctx, s, portrait, reduced, seconds, cart) {
      const turn = portrait ? upright : 0;
      for (const blocker of s.blockers) {
        if (blocker.kind !== 'guard') continue;
        const beat = (seconds + blocker.id * 0.09) % 0.41;
        const inContact = s.events.some(e => e.kind === 'guardStrike' && e.guardId === blocker.id);
        drawGuard(ctx, blocker, turn, inContact && (reduced || beat < 0.145));
      }

      const walkers = s.enemies.map(enemy => ({
        enemy, at: trailPointAt(roadPath(s.map, enemy.road), enemy.distance), flying: isFlying(enemy),
      }));
      walkers.sort((a, b) => Number(a.flying) - Number(b.flying) || (portrait ? b.at.x - a.at.x : a.at.y - b.at.y));
      // Keep feet and shadows on the road and pass the wings over the sacks.
      for (const { at, flying } of walkers) {
        if (flying) shadow.draw(ctx, at, 0, 1.22, turn);
      }
      let drawn = false;
      for (const { at, enemy, flying } of walkers) {
        if (flying && !drawn) {
          cart();
          drawn = true;
        }
        const art = skins[enemy.type];
        if (!art) continue;
        const retreating = (enemy.runTicksLeft ?? 0) > 0;
        const flinch = (enemy.flinchTicksLeft ?? 0) > 0;
        const angle = at.angle + (retreating ? Math.PI : 0);
        const direction = facing[(Math.round((angle - turn) / upright) + 4) % 4];
        const pose = walkFrame(direction, enemy.distance, reduced || flinch);
        const royal = enemy.type === 'grumblemaw' || enemy.type === 'boss';
        const scale = royal ? 0.94 : enemy.type === 'troll' ? 1.12 : 1.22;
        const position = flying ? portrait ? { x: at.x + FLYER_LIFT, y: at.y } : { x: at.x, y: at.y - FLYER_LIFT } : at;
        art.draw(ctx, position, pose, scale, turn);
        if (retreating || flinch) feathers(ctx, position, turn, seconds, reduced);

        const hp = enemy.hp / (enemy.maxHp ?? enemyMaxHp(enemy.type, s.difficulty));
        if (hp < 1) {
          const top = art.frames.bodyBounds?.[pose][1] ?? 0;
          const y = enemy.type === 'wolf' || enemy.type === 'shieldbearer' ? -49
            : (top - art.frames.anchor[1]) * scale / 2 - 7;
          health(ctx, position, turn, hp, y, royal ? 58 : 30);
        }
      }
      if (!drawn) cart();
    },
  };
}
