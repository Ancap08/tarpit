import cannonFrames from '../../../assets/art-painted/cannon-2x.json';
import cannonUrl from '../../../assets/art-painted/cannon-2x.png?url';
import caveFrames from '../../../assets/art-painted/cave-2x.json';
import caveUrl from '../../../assets/art-painted/cave-2x.png?url';
import musketeerFrames from '../../../assets/art-painted/musketeer-2x.json';
import musketeerUrl from '../../../assets/art-painted/musketeer-2x.png?url';
import redcoatFrames from '../../../assets/art-painted/shieldbearer-2x.json';
import redcoatUrl from '../../../assets/art-painted/shieldbearer-2x.png?url';
import tarPitFrames from '../../../assets/art-painted/tar-pit-2x.json';
import tarPitUrl from '../../../assets/art-painted/tar-pit-2x.png?url';
import townFrames from '../../../assets/art-painted/town-2x.json';
import townUrl from '../../../assets/art-painted/town-2x.png?url';
import houndFrames from '../../../assets/art-painted/wolf-2x.json';
import houndUrl from '../../../assets/art-painted/wolf-2x.png?url';
import longbowFrames from '../../../assets/art-painted/longbow-2x.json';
import longbowUrl from '../../../assets/art-painted/longbow-2x.png?url';
import firePotFrames from '../../../assets/art-painted/fire-pot-2x.json';
import firePotUrl from '../../../assets/art-painted/fire-pot-2x.png?url';
import goblinFrames from '../../../assets/art-painted/goblin-2x.json';
import goblinUrl from '../../../assets/art-painted/goblin-2x.png?url';
import harpyFrames from '../../../assets/art-painted/harpy-2x.json';
import harpyUrl from '../../../assets/art-painted/harpy-2x.png?url';
import harpyShadowFrames from '../../../assets/art-painted/harpy-shadow-2x.json';
import harpyShadowUrl from '../../../assets/art-painted/harpy-shadow-2x.png?url';
import guardFrames from '../../../assets/art-painted/guard-2x.json';
import guardUrl from '../../../assets/art-painted/guard-2x.png?url';
import arrowFrames from '../../../assets/art-painted/arrow-2x.json';
import arrowUrl from '../../../assets/art-painted/arrow-2x.png?url';
import flameFrames from '../../../assets/art-painted/flame-2x.json';
import flameUrl from '../../../assets/art-painted/flame-2x.png?url';
import {
  cellCenter, cellKey, enemyMaxHp, enemyPosition, GUARD_COUNT, isFlying, isTarred,
  MAP_WIDTH, roadPath, sameCell, TICKS_PER_SECOND, trailPointAt,
  type EnemyType, type Guard, type MapDef, type Point, type Shot, type Tower, type TowerType, type TrailPoint,
} from '../../sim';
import type { MarketState } from '../../sim/floatingMarket';
import { guardFoot } from '../draw/guards';
import { awayFrom, recoilOffset, RECOIL_PX } from '../fx/fxMath';
import { walkFrame } from '../skin/frames';
import { drawGull, drawPuff, PUFF_SECONDS } from './castEffects';

interface Frames {
  frameSize: number[];
  anchor: number[];
  columns: number;
  bodyBounds?: number[][];
}

interface Sheet {
  image: HTMLImageElement;
  frames: Frames;
}

export interface MarketCast {
  drawEnds(ctx: CanvasRenderingContext2D, map: MapDef, portrait: boolean): void;
  drawActors(
    ctx: CanvasRenderingContext2D, state: MarketState, deckPositions: readonly Point[], portrait: boolean, seconds: number,
  ): void;
  tick(state: MarketState): void;
  reset(): void;
}

const QUARTER_TURN = Math.PI / 2;
const TOWER_SCALE = 1.3;
const CANNON_SCALE = 1.55;
const ENEMY_SCALE = 1.12;
const GUARD_SCALE = 0.96;
const FLYER_LIFT = 16;
const GUARD_STRIKE_BEAT = 0.41;
const GUARD_STRIKE_POSE = 0.145;
const SHOT_SECONDS = 0.36;
const WALK_DIRECTIONS = ['right', 'down', 'left', 'up'] as const;

async function loadSheet(url: string, frames: Frames): Promise<Sheet> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return { image, frames };
}

function sprite(ctx: CanvasRenderingContext2D, { image, frames }: Sheet, frame: number, scale: number): void {
  const [width, height] = frames.frameSize;
  const [anchorX, anchorY] = frames.anchor;
  const x = frame % frames.columns * width;
  const y = Math.floor(frame / frames.columns) * height;
  const size = scale / 2;
  ctx.drawImage(image, x, y, width, height, -anchorX * size, -anchorY * size, width * size, height * size);
}

function stand(ctx: CanvasRenderingContext2D, at: Point, portrait: boolean): void {
  ctx.save();
  ctx.translate(at.x, at.y);
  if (portrait) ctx.rotate(QUARTER_TURN);
}

function heading(angle: number, sectors: number): number {
  const sector = Math.round(angle * sectors / (2 * Math.PI));
  return (sector % sectors + sectors) % sectors;
}

interface ShotEffect {
  shot: Shot;
  time: number;
  direction: Point;
  angle: number;
  targetLift: number;
}

interface HealthBar {
  at: Point;
  y: number;
  hp: number;
  guard?: boolean;
}

interface Puff {
  at: Point;
  time: number;
  guard: boolean;
  lift?: number;
}

function barTop(art: Sheet, frame: number, scale: number): number {
  const top = art.frames.bodyBounds?.[frame][1] ?? 0;
  return (top - art.frames.anchor[1]) * scale / 2 - 8;
}

function drawBar(ctx: CanvasRenderingContext2D, bar: HealthBar, portrait: boolean): void {
  const { at, y, hp, guard } = bar;
  const half = guard ? 9 : 15;
  stand(ctx, at, portrait);
  ctx.fillStyle = '#2a2924';
  ctx.fillRect(-half, y, half * 2, 6);
  ctx.fillStyle = hp > 0.35 ? (guard ? '#8eeddf' : '#94dc70') : '#ff8e63';
  ctx.fillRect(1 - half, y + 1, (half * 2 - 2) * hp, 4);
  ctx.restore();
}

function drawShot(
  ctx: CanvasRenderingContext2D, effect: ShotEffect, age: number, portrait: boolean, missile?: Sheet,
): void {
  const { shot, direction, targetLift } = effect;
  const cannon = shot.tower === 'cannon';
  const tar = shot.tower === 'tarpit';
  const fire = shot.tower === 'firepot';
  const arrow = shot.tower === 'longbow';
  const ink = tar ? '#26253d' : cannon ? '#ffae5a' : fire ? '#f77535' : arrow ? '#c8e4ba' : '#ffe6a0';
  const progress = age / SHOT_SECONDS;
  const up = portrait ? { x: 1, y: 0 } : { x: 0, y: -1 };
  const length = Math.hypot(shot.to.x - shot.from.x, shot.to.y - shot.from.y);
  const muzzle = Math.min(length / 2, cannon ? 18 : 12);
  const rise = cannon ? 30 : 22;
  const from = {
    x: shot.from.x + muzzle * direction.x + up.x * rise,
    y: shot.from.y + muzzle * direction.y + up.y * rise,
  };
  const strikeLift = 15 + targetLift;
  const impact = { x: shot.to.x + up.x * strikeLift, y: shot.to.y + up.y * strikeLift };

  ctx.save();
  ctx.lineCap = 'round';
  if (progress < 0.45) {
    ctx.globalAlpha = 1 - progress / 0.45;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(impact.x, impact.y);
    ctx.strokeStyle = ink;
    ctx.lineWidth = cannon ? 7 : fire ? 8 : arrow ? 2.5 : 4;
    ctx.stroke();
    ctx.strokeStyle = tar ? '#837993' : '#fff5ca';
    ctx.lineWidth = cannon ? 3 : 1.5;
    ctx.stroke();
    if (missile) {
      const flight = progress / 0.45;
      const dx = impact.x - from.x;
      const dy = impact.y - from.y;
      ctx.save();
      ctx.globalAlpha = 1;
      ctx.translate(from.x + dx * flight, from.y + dy * flight);
      ctx.rotate(Math.atan2(dy, dx) + QUARTER_TURN);
      sprite(ctx, missile, 0, fire ? 1.35 : 1.15);
      ctx.restore();
    }
  }
  if (shot.splashRadius !== undefined) {
    const radius = shot.splashRadius * (0.25 + 0.75 * progress);
    ctx.globalAlpha = 0.72 * (1 - progress);
    ctx.strokeStyle = '#ffce7c';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(shot.to.x, shot.to.y, radius, 0, 2 * Math.PI);
    ctx.stroke();
  }

  const rays = cannon ? 10 : 5;
  ctx.globalAlpha = 1 - progress;
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(impact.x, impact.y, (cannon ? 10 : 6) * (1 - progress), 0, 2 * Math.PI);
  ctx.fill();
  ctx.strokeStyle = tar ? ink : '#fff1b6';
  ctx.lineWidth = cannon ? 2.6 : 2;
  ctx.beginPath();
  for (let i = 0; i < rays; i++) {
    const angle = i * 2 * Math.PI / rays;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const outer = (cannon ? 14 : 8) + progress * (cannon ? 15 : 8) + (i % 3) * 3;
    const inner = outer * 0.48;
    ctx.moveTo(impact.x + dx * inner, impact.y + dy * inner);
    ctx.lineTo(impact.x + dx * outer, impact.y + dy * outer);
  }
  ctx.stroke();
  ctx.restore();
}

export async function loadCast(): Promise<MarketCast> {
  const [cannonArt, cave, musketeer, redcoat, tarPit, town, hound,
    longbow, firePot, goblin, harpy, harpyShadow, guardArt, arrow, flame] = await Promise.all([
    loadSheet(cannonUrl, cannonFrames), loadSheet(caveUrl, caveFrames),
    loadSheet(musketeerUrl, musketeerFrames), loadSheet(redcoatUrl, redcoatFrames),
    loadSheet(tarPitUrl, tarPitFrames), loadSheet(townUrl, townFrames), loadSheet(houndUrl, houndFrames),
    loadSheet(longbowUrl, longbowFrames), loadSheet(firePotUrl, firePotFrames), loadSheet(goblinUrl, goblinFrames),
    loadSheet(harpyUrl, harpyFrames), loadSheet(harpyShadowUrl, harpyShadowFrames), loadSheet(guardUrl, guardFrames),
    loadSheet(arrowUrl, arrowFrames), loadSheet(flameUrl, flameFrames),
  ]);
  const towers: Partial<Record<TowerType, Sheet>> = { cannon: cannonArt, musketeer, tarpit: tarPit, longbow, firepot: firePot };
  const enemies: Partial<Record<EnemyType, Sheet>> = { wolf: hound, shieldbearer: redcoat, goblin, harpy };
  const missiles: Partial<Record<TowerType, Sheet>> = { longbow: arrow, firepot: flame };
  const lastEnemy = new Map<number, { type: EnemyType; at: Point }>();
  const guardAttacks = new Map<number, { started: number; last: number }>();
  let puffs: Puff[] = [];
  let gullTakeoff: number | null = null;
  const latestShot = new Map<number, ShotEffect>();
  let effects: ShotEffect[] = [];

  function drawTower(
    ctx: CanvasRenderingContext2D, tower: Tower, at: Point, portrait: boolean, seconds: number, borrowed: boolean,
  ): void {
    const art = towers[tower.type];
    if (!art) return;
    const report = latestShot.get(cellKey(tower.cell));
    const shot = report?.shot.tower === tower.type ? report : undefined;
    const recoil = shot ? recoilOffset((seconds - shot.time) * 1000, RECOIL_PX[tower.type]) : 0;
    const defaultAngle = borrowed ? (at.x < MAP_WIDTH / 2 ? Math.PI : 0) : Math.PI / 4;
    const angle = (shot?.angle ?? defaultAngle) - (portrait ? QUARTER_TURN : 0);
    stand(ctx, at, portrait);
    ctx.translate(-Math.cos(angle) * recoil, -Math.sin(angle) * recoil);
    const scale = borrowed && tower.type === 'cannon' ? CANNON_SCALE : TOWER_SCALE;
    sprite(ctx, art, heading(angle + QUARTER_TURN, 16), scale);
    ctx.restore();
  }

  function drawGuard(
    ctx: CanvasRenderingContext2D, guard: Guard, portrait: boolean, seconds: number, bars: HealthBar[],
  ): void {
    const at = guardFoot(guard, guard.id);
    const angle = guard.angle + Math.PI - (portrait ? QUARTER_TURN : 0);
    const attack = guardAttacks.get(guard.id);
    const striking = attack && seconds - attack.last < GUARD_STRIKE_POSE &&
      (seconds - attack.started) % GUARD_STRIKE_BEAT < GUARD_STRIKE_POSE;
    const frame = guard.id % GUARD_COUNT * 8 + heading(angle + QUARTER_TURN, 4) * 2 + Number(!!striking);
    stand(ctx, at, portrait);
    sprite(ctx, guardArt, frame, GUARD_SCALE);
    ctx.restore();
    bars.push({ at, y: barTop(guardArt, frame, GUARD_SCALE), hp: guard.hp / guard.maxHp, guard: true });
  }

  return {
    drawEnds(ctx, map, portrait) {
      function entrance(at: TrailPoint, scale: number): void {
        const facing = heading(at.angle - (portrait ? QUARTER_TURN : 0), 4);
        // The northbound road uses the side-facing mouth, offset to sit on the trail.
        const onRoad = facing === 3 ? { x: at.x, y: at.y - 15 * scale / 1.45 } : at;
        stand(ctx, onRoad, portrait);
        if (facing === 2) ctx.scale(-1, 1);
        sprite(ctx, cave, facing === 1 ? 1 : 0, scale);
        ctx.restore();
      }

      entrance(trailPointAt(map, 40), 1.45);
      for (const { id } of map.otherRoads ?? []) {
        const air = id === 'air';
        entrance(trailPointAt(roadPath(map, id), air ? 29 : 34), air ? 0.9 : 1.3);
      }
      const exit = map.path[map.path.length - 1];
      stand(ctx, { x: exit.x - 42, y: exit.y - (portrait ? 0 : 10) }, portrait);
      sprite(ctx, town, portrait ? 7 : 0, 1.45);
      ctx.restore();
    },

    drawActors(ctx, state, deckPositions, portrait, seconds) {
      const decks = state.ferry.decks;
      for (const tower of state.towers) {
        if (!decks.includes(tower)) drawTower(ctx, tower, cellCenter(tower.cell), portrait, seconds, false);
      }
      decks.forEach((tower, i) => drawTower(ctx, tower, deckPositions[i], portrait, seconds, true));
      if (state.marketId !== 3 && deckPositions[0]) {
        const age = gullTakeoff === null ? null : seconds - gullTakeoff;
        drawGull(ctx, deckPositions[0], portrait, age);
      }

      const walkers = state.enemies.map(enemy => ({
        enemy, at: trailPointAt(roadPath(state.map, enemy.road), enemy.distance), flying: isFlying(enemy),
      }));
      walkers.sort((a, b) => Number(a.flying) - Number(b.flying) || (portrait ? b.at.x - a.at.x : a.at.y - b.at.y));
      const bars: HealthBar[] = [];
      for (const blocker of state.blockers) {
        if (blocker.kind === 'guard') drawGuard(ctx, blocker, portrait, seconds, bars);
      }
      for (const { enemy, at, flying } of walkers) {
        const art = enemies[enemy.type];
        if (!art) continue;
        const angle = at.angle - (portrait ? QUARTER_TURN : 0);
        const frame = walkFrame(WALK_DIRECTIONS[heading(angle, 4)], enemy.distance, false);
        const lift = flying ? FLYER_LIFT : 0;
        stand(ctx, at, portrait);
        if (flying) sprite(ctx, harpyShadow, 0, ENEMY_SCALE);
        if (isTarred(enemy)) {
          ctx.fillStyle = '#2e263bc7';
          ctx.beginPath();
          ctx.ellipse(0, 0, 18, 7, 0, 0, 2 * Math.PI);
          ctx.fill();
        }
        ctx.translate(0, -lift);
        sprite(ctx, art, frame, ENEMY_SCALE);
        if ((enemy.burnTicksLeft ?? 0) > 0) {
          const radius = 4 + Math.sin(seconds * 24);
          ctx.fillStyle = '#ff773d';
          ctx.beginPath();
          ctx.ellipse(11, -9, radius, radius * 1.7, 0.28, 0, 2 * Math.PI);
          ctx.fill();
        }
        ctx.restore();

        const maxHp = enemy.maxHp ?? enemyMaxHp(enemy.type, state.difficulty);
        if (enemy.hp < maxHp) bars.push({ at, y: barTop(art, frame, ENEMY_SCALE) - lift, hp: enemy.hp / maxHp });
      }

      if (state.phase === 'wave') {
        for (const effect of effects) {
          const age = seconds - effect.time;
          if (age >= 0 && age < SHOT_SECONDS) drawShot(ctx, effect, age, portrait, missiles[effect.shot.tower]);
        }
        for (const puff of puffs) {
          const age = seconds - puff.time;
          if (age >= 0 && age < PUFF_SECONDS) {
            const lift = puff.lift ?? 0;
            const at = portrait ? { x: puff.at.x + lift, y: puff.at.y } : { x: puff.at.x, y: puff.at.y - lift };
            drawPuff(ctx, at, age, puff.guard);
          }
        }
      }
      for (const bar of bars) drawBar(ctx, bar, portrait);
    },

    tick(state) {
      const time = state.tick / TICKS_PER_SECOND;
      effects = effects.filter(effect => time - effect.time < SHOT_SECONDS);
      const extra = state.marketId !== 3;
      const flyersHit = new Set<number>();
      if (extra) {
        puffs = puffs.filter(puff => time - puff.time < PUFF_SECONDS);
        for (const event of state.events) {
          if (event.kind === 'guardStrike') {
            const prior = guardAttacks.get(event.guardId);
            const started = prior && time - prior.last < GUARD_STRIKE_POSE ? prior.started : time;
            guardAttacks.set(event.guardId, { started, last: time });
          } else if (event.kind === 'guardDown') {
            guardAttacks.delete(event.guardId);
            puffs.push({ at: guardFoot(event, event.guardId), time, guard: true });
          } else if (event.kind === 'kill') {
            const previous = lastEnemy.get(event.enemyId);
            const at = state.shots.find(shot => shot.targetId === event.enemyId)?.to ?? previous?.at;
            const flying = isFlying({ type: event.enemyType });
            if (at) puffs.push({ at, time, guard: false, lift: flying ? FLYER_LIFT : 0 });
            if (flying) flyersHit.add(event.enemyId);
          }
        }
        lastEnemy.clear();
        for (const enemy of state.enemies) {
          lastEnemy.set(enemy.id, { type: enemy.type, at: enemyPosition(enemy, state.map) });
        }
      }
      for (const shot of state.shots) {
        const direction = awayFrom(shot.from, shot.to);
        const angle = Math.atan2(direction.y, direction.x);
        const type = lastEnemy.get(shot.targetId)?.type;
        const targetLift = (type && isFlying({ type })) || flyersHit.has(shot.targetId) ? FLYER_LIFT : 0;
        const effect = { shot, time, direction, angle, targetLift };
        effects.push(effect);
        latestShot.set(cellKey(shot.cell), effect);

        if (extra && gullTakeoff === null && state.ferry.used && !state.ferry.remainingTicks &&
          state.ferry.decks.some(tower => tower.type === shot.tower && sameCell(tower.cell, shot.cell))) {
          gullTakeoff = time;
        }
      }
    },

    reset() {
      effects = [];
      puffs = [];
      gullTakeoff = null;
      latestShot.clear();
      lastEnemy.clear();
      guardAttacks.clear();
    },
  };
}
