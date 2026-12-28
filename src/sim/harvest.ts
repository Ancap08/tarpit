// Leaf piles (docs/SCOPE-v5.md, "Harvest Fires, levels 116 to 125"): the one
// new thing of the chapter. A level lays some of its autumn board's marked
// piles (MapDef.leafPiles). In a wave, tapping a pile lights it, once per
// level: for LEAF.burnTicks wave ticks the main road's stretches beside it
// burn. Each burning tick, every walker on a burning stretch catches fire as
// in a Fire Arrows zone (applyBurn, LEAF.dps for LEAF.lingerTicks, a special
// burn): it burns in step 3 of the same tick, doubled while tarred, and for a
// second after it leaves the stretch. Flyers are not hurt. The fire goes out
// at the wave's clear, as the zones do. A pile's cell takes no tower
// (grid.ts isWallSiteClosed), burnt or not.
//
// A pile's stretches are the main road's points within LEAF.reach px of the
// pile's cell centre, as inclusive distances along the road, in path order
// (a pile between two lanes burns both).
import { applyBurn, isDead } from './combat';
import { isFlying } from './enemies';
import { cellCenter, sameCell, type Cell } from './grid';
import { ZONE_LINGER_TICKS } from './specials';
import type { Enemy, GameState, LeafPile, MapDef, RoadStretch } from './types';
import type { LevelDef } from './levelTypes';

/** Reach in sim px, burn length in wave ticks (6 s), burn per second and its linger in ticks. */
export const LEAF = { reach: 80, burnTicks: 360, dps: 40, lingerTicks: ZONE_LINGER_TICKS } as const;

/** Merge two stretches that touch (a road corner inside the reach), else keep both. */
function pushStretch(list: RoadStretch[], next: RoadStretch): void {
  const last = list[list.length - 1];
  if (last && next.from <= last.to + 1e-9) last.to = Math.max(last.to, next.to);
  else list.push(next);
}

/** The main road's stretches within LEAF.reach px of the cell's centre, in path order. */
export function leafStretches(map: Pick<MapDef, 'path'>, cell: Cell): RoadStretch[] {
  const c = cellCenter(cell);
  const r2 = LEAF.reach * LEAF.reach;
  const found: RoadStretch[] = [];
  let start = 0;
  for (let i = 1; i < map.path.length; i++) {
    const a = map.path[i - 1], b = map.path[i];
    const dx = b.x - a.x, dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    if (length === 0) continue;
    // |a + t (b - a) - c|^2 <= r^2, with t in [0, length] measured in px.
    const ux = dx / length, uy = dy / length;
    const fx = a.x - c.x, fy = a.y - c.y;
    const along = -(fx * ux + fy * uy);
    const gap2 = fx * fx + fy * fy - along * along;
    if (gap2 <= r2) {
      const half = Math.sqrt(r2 - gap2);
      const from = Math.max(0, along - half), to = Math.min(length, along + half);
      if (from <= to) pushStretch(found, { from: start + from, to: start + to });
    }
    start += length;
  }
  return found;
}

/** The piles a level lays on its board, in the board's order, or undefined when it lays none. */
export function layLeafPiles(map: MapDef, level?: Pick<LevelDef, 'leafPiles'>): LeafPile[] | undefined {
  const cells = map.leafPiles ?? [];
  const chosen = level?.leafPiles ? level.leafPiles.map(index => {
    const cell = cells[index];
    if (!cell) throw new RangeError(`No leaf pile ${index} on ${map.id}`);
    return cell;
  }) : cells;
  if (!chosen.length) return undefined;
  return chosen.map(cell => ({ cell: { col: cell.col, row: cell.row }, stretches: leafStretches(map, cell), used: false, burnTicksLeft: 0 }));
}

/** True when a laid pile stands on this cell (burnt or not): no tower goes there. */
export function leafPileAt(state: Pick<GameState, 'leafPiles'>, cell: Cell): boolean {
  return state.leafPiles?.some(pile => sameCell(pile.cell, cell)) ?? false;
}

/** True when this enemy walks on one of the pile's stretches now (main road; flyers never). */
export function onLeafStretch(pile: Pick<LeafPile, 'stretches'>, enemy: Enemy): boolean {
  if (enemy.road !== undefined || isFlying(enemy) || isDead(enemy)) return false;
  return pile.stretches.some(s => enemy.distance >= s.from - 1e-10 && enemy.distance <= s.to + 1e-10);
}

/** The live walkers on pile `index`'s stretches now. */
export function leafWalkers(state: Pick<GameState, 'leafPiles' | 'enemies'>, index: number): Enemy[] {
  const pile = state.leafPiles?.[index];
  return pile ? state.enemies.filter(enemy => onLeafStretch(pile, enemy)) : [];
}

export type LightLeafResult =
  | { ok: true; walkers: number }
  | { ok: false; reason: 'not-in-wave' | 'no-pile' | 'spent-pile' };

/** Light pile `index`, between ticks, in a wave only; once per level. Its first burning tick is the next tick. */
export function lightLeafPile(state: GameState, index: number): LightLeafResult {
  if (state.phase !== 'wave') return { ok: false, reason: 'not-in-wave' };
  const pile = state.leafPiles?.[index];
  if (!pile) return { ok: false, reason: 'no-pile' };
  if (pile.used) return { ok: false, reason: 'spent-pile' };
  pile.used = true;
  pile.burnTicksLeft = LEAF.burnTicks;
  return { ok: true, walkers: leafWalkers(state, index).length };
}

/** True while pile `index` burns. */
export function leafBurning(state: Pick<GameState, 'leafPiles'>, index: number): boolean {
  return (state.leafPiles?.[index]?.burnTicksLeft ?? 0) > 0;
}

/**
 * Step 2c of a wave tick (game.ts, after the zones): each burning pile, in
 * the board's order, sets every walker on its stretches alight, then counts
 * down.
 */
export function leafFiresStep(state: GameState): void {
  for (const pile of state.leafPiles ?? []) {
    if (pile.burnTicksLeft <= 0) continue;
    for (const enemy of state.enemies) {
      if (onLeafStretch(pile, enemy)) applyBurn(enemy, LEAF.dps, LEAF.lingerTicks, 'special');
    }
    pile.burnTicksLeft -= 1;
  }
}

/** The wave cleared: every fire goes out (game.ts checkWaveClear). */
export function putOutLeafFires(state: GameState): void {
  for (const pile of state.leafPiles ?? []) pile.burnTicksLeft = 0;
}

/**
 * The bots' rule: the unlit pile with the most walkers on its stretches, when
 * that is at least `minimum` (the first in the board's order on a tie), else
 * undefined. A boss counts as `bossWeight` walkers.
 */
export function chooseLeafPile(state: GameState, minimum: number, bossWeight = 1): number | undefined {
  if (state.phase !== 'wave') return undefined;
  let best: number | undefined;
  let score = minimum - 1;
  for (const [index, pile] of state.leafPiles?.entries() ?? []) {
    if (pile.used) continue;
    const value = leafWalkers(state, index).reduce((n, enemy) => n + (enemy.type === 'boss' || enemy.type === 'grumblemaw' ? bossWeight : 1), 0);
    if (value > score) {
      score = value;
      best = index;
    }
  }
  return best;
}
