import type { Enemy, GameState, Realm } from './types';
import { ENEMY_STATS } from './enemies';

export const worksCells = [5, 14, 23].map(col => ({ col, row: 7 }));
export const mechanisms = (kind: Realm, rank: number): readonly number[] => {
  if (kind === 'palace') return [0, 1, 2];
  if (kind === 'kite') return rank < 4 ? [1] : [0, 2];
  if (kind === 'powder' && rank === 1) return [1];
  return [0, 2];
};

export const engine = (s: GameState) => s.engine?.wave === s.wave ? s.engine : undefined;
export const king = (e: Enemy) => e.type === 'boss' || e.type === 'grumblemaw';
export const cutRange = 155;
export const cuttable = (s: GameState, i: number) =>
  s.enemies.some(e => king(e) && Math.abs(e.distance - s.map.works!.marks[i]) <= cutRange);
export const hot = (s: GameState, index: number, duration: number) =>
  engine(s)?.jobs.some(job => job.index === index && s.tick >= job.tick && s.tick < job.tick + duration) ?? false;

export function available(s: GameState, index: number): boolean {
  const w = s.map.works;
  if (!w || s.phase !== 'wave' || s.pendingBoon || !mechanisms(w.kind, w.rank).includes(index)) return false;
  const action = engine(s);
  if (w.kind === 'foundry') return !action || s.tick - action.fired >= 360;
  if (action && ((action.used & (1 << index)) || w.kind === 'cart')) return false;
  if (w.kind === 'palace') return cuttable(s, index);
  return true;
}

export function operate(s: GameState, index: number): boolean {
  if (!available(s, index)) return false;
  const w = s.map.works!;
  const action: NonNullable<GameState['engine']> = engine(s) ?? { wave: s.wave, used: 0, fired: 0, latest: 0, jobs: [] };
  s.engine = action;
  action.latest = index;
  action.fired = s.tick;
  action.used |= 1 << index;
  if (w.kind === 'foundry') action.jobs = [];
  action.jobs.push({ index, tick: s.tick });
  if (w.kind === 'cart') s.engine.cart = { position: w.marks[index] + 90, struck: [] };
  if (w.kind === 'powder' && w.rank >= 5) action.jobs.push({ index: 1, tick: s.tick + 36 });
  return true;
}

export function shellFactor(s: GameState, e: Enemy) {
  if (s.map.works?.kind === 'foundry') return 1 / (1 + (e.plates ?? 0) * 0.32);
  if (s.map.works?.kind !== 'palace' || !king(e)) return 1;
  const used = engine(s)?.used ?? 0;
  return 1 - [0, 1, 2].filter(i => !(used & (1 << i))).length * 0.16;
}

// Activation happens at the next fixed step, never on a render frame.
// Kills go through the ordinary bounty and boss events in game.tick.
export function runWorks(s: GameState): boolean {
  const { kind, marks, rank } = s.map.works!;
  const action = engine(s);
  const cart = action?.cart;
  const nets = kind === 'kite' && (hot(s, 0, 300) || hot(s, 1, 300) || hot(s, 2, 300));
  let struck = false;
  for (const e of s.enemies) {
    if (kind === 'foundry') {
      for (const i of [0, 2]) {
        if (e.distance < marks[i] || ((e.passed ?? 0) & (1 << i))) continue;
        e.passed = (e.passed ?? 0) | (1 << i);
        if (!hot(s, i, 360)) e.plates = (e.plates ?? 0) + 1;
      }
    }
    if (kind === 'kite' && e.type === 'harpy') e.pinned = nets;
    if (!action) continue;
    if (cart && Math.abs(cart.position - e.distance) <= 20 &&
        !ENEMY_STATS[e.type].flying && !cart.struck.includes(e.id)) {
      cart.struck.push(e.id);
      e.hp -= 200 + rank * 18;
      struck = true;
    }
    for (const job of action.jobs) {
      if (s.tick !== job.tick) continue;
      const gap = Math.abs(e.distance - marks[job.index]);
      if (kind === 'powder' && gap <= 140) {
        e.hp -= king(e) ? 850 : 450;
        struck = true;
      }
      if (kind === 'bell' && gap < 190) {
        e.distance = Math.max(0, e.distance - (king(e) ? 70 : 185));
        e.hp -= 25;
        struck = true;
      }
      if (kind === 'palace' && king(e) && gap <= cutRange + 2) {
        e.hp -= 0.16 * (e.maxHp ?? ENEMY_STATS[e.type].hp);
        struck = true;
      }
    }
  }
  if (cart && action) {
    cart.position -= 5;
    if (cart.position < 0) action.cart = undefined;
  }
  return struck;
}
