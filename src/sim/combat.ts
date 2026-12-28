import { shellFactor } from './works';
import { hiddenInFog } from './beacons';
// Tower fire: targeting (with the Mortar's minimum range), damage, splash,
// slow, burn, kills and bounty. Milestone 22: flying enemies (Harpy) are
// never targeted by Tar Pit, Cannon or Mortar, splash skips them and burns do
// not stick to them; shielded enemies (Shieldbearer) take half damage from
// shots of SHIELD_THRESHOLD base damage or less (enemies.ts). Each shot is also recorded in state.shots for
// the renderer, and hit, slowed, burn and kill events go to state.events
// (events.ts). Milestone 23: the boss's slowCap caps slows (applySlow) and
// his kill also emits bossDown. Milestone 24: findTarget honours the tower's
// targeting mode; splash, slow and burn follow the chosen target. Also the burn status step. game.ts calls burnEnemies then
// fireTowers once per wave tick, after movement and exit removal, before
// spawns.

import { enemyMaxHp } from './difficulty';
import { cappedSlow, ENEMY_STATS, isBoss, isFlying, isTarred, shotDamage } from './enemies';
import { featherEnemy } from './feathers';
import { LAST_STAND_FIRE_RATE } from './gate';
import { cellCenter, sameCell, type Cell } from './grid';
import { pathLength, positionAlongPath } from './map';
import { isFlooded } from './marsh';
import { roadPath, roadProgress } from './roads';
import { secondsToTicks, TICKS_PER_SECOND } from './time';
import { shotCooldown, towerStatsAt } from './towers';
import type { KillCause } from './events';
import type { Enemy, GameState, MapDef, Point, Shot, TargetingMode, Tower, TowerType } from './types';

/**
 * An enemy is dead at hp <= KILL_EPSILON rather than hp <= 0. Burn ticks
 * subtract dps / 60, which floating point cannot hold exactly (5 / 60), so
 * 216 ticks of a 5/s burn leave about 1e-14 hp on an enemy that has exactly
 * 18. The epsilon makes burn kills land on the tick plain arithmetic says.
 * Integer hp (every v1 rule) is unaffected.
 */
export const KILL_EPSILON = 1e-9;

export function isDead(enemy: Enemy): boolean {
  return enemy.hp <= KILL_EPSILON;
}

function dist(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Where a tower stands: its cell centre. Range and shots are measured from here. */
export function towerPosition(tower: Tower): Point {
  return cellCenter(tower.cell);
}

/** Enemy position on `map` (milestone 27: the game's map, state.map). */
export function enemyPosition(enemy: Enemy, map: MapDef): Point {
  return positionAlongPath(roadPath(map, enemy.road), enemy.distance);
}

/** Towers that work on the ground and so never target a flying enemy (milestone 22). */
const GROUND_ONLY: ReadonlySet<TowerType> = new Set<TowerType>(['tarpit', 'cannon', 'mortar']);

/** Whether this tower type may select this enemy as its target. */
export function canTarget(tower: TowerType, enemy: Pick<Enemy, 'type'>): boolean {
  return !(isFlying(enemy) && GROUND_ONLY.has(tower));
}

/**
 * Whether `a` beats `b` as a target under `mode` (milestone 24).
 * first: further along the path; last: less far along the path; strongest:
 * more current hp, then further along the path. Remaining ties go to the
 * lower id in every mode.
 */
function preferred(mode: TargetingMode, a: Enemy, b: Enemy, multiRoad?: MapDef): boolean {
  if (mode === 'strongest' && a.hp !== b.hp) return a.hp > b.hp;
  const difference = multiRoad ? roadProgress(multiRoad, a) - roadProgress(multiRoad, b) : a.distance - b.distance;
  if (Math.abs(difference) > (multiRoad ? 1e-10 : 0)) return mode === 'last' ? difference < 0 : difference > 0;
  return a.id < b.id;
}

/**
 * The enemy this tower would shoot now: one it can target (canTarget), at a
 * distance in [minRange, range] (both inclusive; minRange is 0 except for
 * the Mortar), then the best by the tower's targeting mode (preferred):
 * 'first' (furthest along the path), 'last' (closest to the spawn) or
 * 'strongest' (most hp). Undefined if none qualifies.
 */
export function findTarget(state: GameState, tower: Tower): Enemy | undefined {
  return chooseTarget(state, tower, state.enemies);
}

// Broad-phase targeting. Each bit covers 1/32 of the trail. Mark a section
// whenever its midpoint could be in reach after walking half its length.
// Boundary cases are still decided by the exact distance check below.
const trailLengths = new WeakMap<MapDef, number>();
const reach = new WeakMap<Tower, { map: MapDef; x: number; y: number; range: number; mask: number }>();

function reachMask(map: MapDef, tower: Tower, range: number, section: number, from: Point): number {
  const known = reach.get(tower);
  if (known?.map === map && known.range === range && known.x === from.x && known.y === from.y) return known.mask;
  let mask = 0;
  for (let i = 0; i < 32; i++) {
    const point = positionAlongPath(map, section * (i + 0.5));
    if (dist(from, point) <= range + section / 2 + 1e-8) mask |= 1 << i;
  }
  reach.set(tower, { map, range, x: from.x, y: from.y, mask });
  return mask;
}

interface EnemyPositions {
  points: Point[];
  bits: number[];
  occupied: number;
  section: number;
}

function chooseTarget(state: GameState, tower: Tower, enemies: readonly Enemy[], positions?: EnemyPositions): Enemy | undefined {
  const from = towerPosition(tower);
  const { range, minRange } = towerStatsAt(state, tower);
  const mask = positions ? reachMask(state.map, tower, range, positions.section, from) : -1;
  if (positions && !(positions.occupied & mask)) return undefined;
  const multiRoad = state.map.otherRoads?.length ? state.map : undefined;
  const mode = tower.targeting ?? 'first';
  const choosesFeathers = tower.type === 'tarpit' && tower.path === 'B';
  const groundOnly = GROUND_ONLY.has(tower.type);
  let best: Enemy | undefined;
  for (let i = 0; i < enemies.length; i++) {
    if (positions && !(positions.bits[i] & mask)) continue;
    const enemy = enemies[i];
    if (isDead(enemy) || (groundOnly && isFlying(enemy))) continue;
    // A less preferred candidate cannot replace a target already in range.
    if (best) {
      if (choosesFeathers && best.feathered !== enemy.feathered) {
        if (enemy.feathered) continue;
      } else if (!preferred(mode, enemy, best, multiRoad)) continue;
    }
    const position = positions ? positions.points[i] : enemyPosition(enemy, state.map);
    if (state.level?.fog && hiddenInFog(state, position.x)) continue;
    const dx = Math.abs(from.x - position.x);
    const dy = Math.abs(from.y - position.y);
    // A coordinate already outside the outer circle rules out the point.
    // Leave rounding near the boundary to the original Euclidean check.
    if (dx > range + 1e-9 || dy > range + 1e-9) continue;
    const distance = Math.hypot(dx, dy);
    if (distance > range || distance < minRange) continue;
    best = enemy;
  }
  return best;
}

/**
 * Apply a slow. The strength is first capped by the enemy's slowCap (the
 * boss: 30%, milestone 23). Slows do not stack: a slow of equal or greater
 * strength than the active one replaces it and refreshes the duration; a
 * weaker one does nothing. Returns the strength applied, or null if ignored.
 */
export function applySlow(enemy: Enemy, slow: number, ticks: number): number | null {
  const strength = cappedSlow(enemy, slow);
  const active = enemy.slowTicksLeft > 0 ? enemy.slow : 0;
  if (strength < active) return null;
  enemy.slow = strength;
  enemy.slowTicksLeft = ticks;
  return strength;
}

/**
 * Apply a special slow (milestone 25c, the Tar Barrel) on the enemy's
 * special channel, apart from tower slows: capped by slowCap like
 * applySlow; an equal or stronger special slow replaces the active one and
 * refreshes its duration; a weaker one does nothing. A tower slow neither
 * blocks nor shortens it. Returns the strength applied, or null if ignored.
 */
export function applySpecialSlow(enemy: Enemy, slow: number, ticks: number): number | null {
  const strength = cappedSlow(enemy, slow);
  const active = (enemy.specialSlowTicksLeft ?? 0) > 0 ? (enemy.specialSlow ?? 0) : 0;
  if (strength < active) return null;
  enemy.specialSlow = strength;
  enemy.specialSlowTicksLeft = ticks;
  return strength;
}

/**
 * Apply a burn. Burns do not stack: a burn with dps equal to or greater than
 * the active one replaces it (strength and duration); a weaker one does
 * nothing. `owner` (milestone 25c) is the cell of the tower applying it, so
 * its burn kills count for that tower; 'special' (milestone 30) marks a
 * special's burn, whose kills count as special kills. The owner changes only
 * when the burn is applied. Returns whether it was.
 */
export function applyBurn(enemy: Enemy, dps: number, ticks: number, owner?: Cell | 'special'): boolean {
  const active = (enemy.burnTicksLeft ?? 0) > 0 ? (enemy.burnDps ?? 0) : 0;
  if (dps < active) return false;
  enemy.burnDps = dps;
  enemy.burnTicksLeft = ticks;
  delete enemy.burnOwner;
  delete enemy.specialBurn;
  if (owner === 'special') enemy.specialBurn = true;
  else if (owner) enemy.burnOwner = { col: owner.col, row: owner.row };
  return true;
}

/**
 * Burn status step: every burning enemy takes burnDps / 60 damage, doubled
 * while it is tarred (isTarred: a tower or a special slow is active), then its burn timer counts
 * down. Burn deaths pay their bounty and are removed like any kill.
 */
export function burnEnemies(state: GameState): void {
  let burned = false;
  for (const enemy of state.enemies) {
    const left = enemy.burnTicksLeft ?? 0;
    if (left <= 0) continue;
    const dps = enemy.burnDps ?? 0;
    const damage = (dps / TICKS_PER_SECOND) * (isTarred(enemy) ? 2 : 1);
    enemy.hp -= damage;
    state.events.push({ kind: 'burn', enemyId: enemy.id, damage });
    enemy.burnTicksLeft = left - 1;
    if (enemy.burnTicksLeft === 0) enemy.burnDps = 0;
    burned = true;
  }
  if (burned) removeDead(state, 'burn');
}

/**
 * Remove dead enemies (isDead), pay their bounty and record each kill.
 * Exported for specials (milestone 25b, cause 'special').
 * Kill counts (milestone 25c): a 'shot' kill counts for `killer`, the tower
 * that just fired (its splash kills too); a 'burn' kill counts for the tower
 * on the enemy's burnOwner cell, if one still stands there; a 'special'
 * kill counts for no tower.
 */
export function removeDead(state: GameState, cause: KillCause, killer?: Tower): void {
  let alive: Enemy[] | undefined;
  for (let i = 0; i < state.enemies.length; i++) {
    const enemy = state.enemies[i];
    if (isDead(enemy)) {
      alive ??= state.enemies.slice(0, i);
      // Milestone 30: a burn kill from a special's burn is a special kill.
      const why: KillCause = cause === 'burn' && enemy.specialBurn ? 'special' : cause;
      const credited = why === 'shot' ? killer : why === 'burn' ? burnOwnerTower(state, enemy) : undefined;
      if (credited) credited.kills = (credited.kills ?? 0) + 1;
      const bounty = state.level?.taxes?.frozenPurse === undefined ? ENEMY_STATS[enemy.type].bounty : 0;
      state.gold += bounty;
      state.events.push({ kind: 'kill', enemyId: enemy.id, enemyType: enemy.type, bounty, cause: why });
      if (isBoss(enemy)) state.events.push({ kind: 'bossDown', enemyId: enemy.id, enemyType: enemy.type, cause: why });
    } else {
      if (enemy.type === 'grumblemaw') checkPackCalls(state, enemy);
      alive?.push(enemy);
    }
  }
  if (alive) state.enemies = alive;
}

/** The tower standing on the cell whose burn is on this enemy, if any. */
function burnOwnerTower(state: GameState, enemy: Enemy): Tower | undefined {
  const owner = enemy.burnOwner;
  if (!owner) return undefined;
  return state.towers.find((t) => sameCell(t.cell, owner));
}

/** Count down, then fire if ready and a target is in range. */
function towerStep(state: GameState, tower: Tower, enemies: readonly Enemy[], positions: EnemyPositions | undefined, rate: number): void {
  if (tower.cooldownTicks > 0) tower.cooldownTicks -= rate;
  if (tower.cooldownTicks > 0) return;
  const target = chooseTarget(state, tower, enemies, positions);
  if (!target) {
    if (tower.cooldownTicks < 0) tower.cooldownTicks = 0;
    return;
  }
  const stats = towerStatsAt(state, tower);
  const shot: Shot = {
    cell: { col: tower.cell.col, row: tower.cell.row },
    tower: tower.type,
    targetId: target.id,
    from: towerPosition(tower),
    to: enemyPosition(target, state.map),
  };
  if (stats.splashRadius > 0) shot.splashRadius = stats.splashRadius;
  state.shots.push(shot);
  const hit = (enemy: Enemy) => {
    const damage = shotDamage(enemy, stats.damage) * (state.map.works ? shellFactor(state, enemy) : 1);
    enemy.hp -= damage;
    state.events.push({ kind: 'hit', enemyId: enemy.id, cell: { ...shot.cell }, tower: tower.type, damage });
  };
  if (stats.splashRadius > 0) {
    // Splash stays on the ground: flying enemies inside the radius are skipped.
    const center = enemyPosition(target, state.map);
    for (const enemy of state.enemies) {
      if (!isFlying(enemy) && dist(center, enemyPosition(enemy, state.map)) <= stats.splashRadius) hit(enemy);
    }
  } else {
    hit(target);
  }
  const feathered = tower.type === 'tarpit' && tower.path === 'B' && !isDead(target) && featherEnemy(state, target);
  if (stats.slow > 0 && !isDead(target) && !feathered) {
    const ticks = secondsToTicks(stats.slowDuration);
    const applied = applySlow(target, stats.slow, ticks);
    if (applied !== null) state.events.push({ kind: 'slowed', enemyId: target.id, slow: applied, ticks });
  }
  // A burn does not stick to a flying enemy: no surface to burn.
  if (stats.burnDps > 0 && !isDead(target) && !isFlying(target)) {
    applyBurn(target, stats.burnDps, secondsToTicks(stats.burnDuration), tower.cell);
  }
  // Keep any spare cooldown progress so odd cooldowns also average exactly
  // twice the normal rate under Last stand.
  tower.cooldownTicks = shotCooldown(stats) + Math.min(0, tower.cooldownTicks);
  removeDead(state, 'shot', tower);
}

/** Every tower takes its step, in cellKey order; kills resolve between towers. */
export function fireTowers(state: GameState): void {
  // Enemies do not move between tower shots. Keep each position once and
  // let target selection skip enemies killed by an earlier tower this tick.
  const enemies = state.enemies;
  if (state.map.otherRoads?.length) {
    const rate = (state.gate?.lastStandTicksLeft ?? 0) > 0 ? LAST_STAND_FIRE_RATE : 1;
    // The single-road bitmask describes only the main road.
    // The marsh (marsh.ts): on a high-tide wave a tower on a low bank does not fire.
    for (const tower of state.towers) if (!isFlooded(state, tower.cell)) towerStep(state, tower, enemies, undefined, rate);
    return;
  }
  let section = trailLengths.get(state.map);
  if (section === undefined) {
    section = pathLength(state.map) / 32 || 1;
    trailLengths.set(state.map, section);
  }
  const positions: EnemyPositions = { points: [], bits: [], occupied: 0, section };
  for (const enemy of enemies) {
    const bit = 1 << Math.min(31, Math.max(0, Math.floor(enemy.distance / section)));
    positions.occupied |= bit;
    positions.bits.push(bit);
    positions.points.push(enemyPosition(enemy, state.map));
  }
  const rate = (state.gate?.lastStandTicksLeft ?? 0) > 0 ? LAST_STAND_FIRE_RATE : 1;
  for (const tower of state.towers) if (!isFlooded(state, tower.cell)) towerStep(state, tower, enemies, positions, rate);
  // Deck guns on the single-lane coast fire last. They never enter the
  // player's tower inventory and cannot be sold, moved or upgraded.
  const wreck = state.salvage;
  if (wreck && wreck.wave === state.wave && state.tick < wreck.until) {
    towerStep(state, wreck.gun, enemies, positions, rate);
  }
}

export const PACK_SIZE = 8;
export const PACK_INTERVAL_TICKS = 30;

/** A surviving Grumblemaw calls each crossed threshold, including between-tick specials. */
function checkPackCalls(state: GameState, boss: Enemy): void {
  const fullHp = boss.maxHp ?? enemyMaxHp(boss.type, state.difficulty);
  for (const threshold of [2, 1] as const) {
    if ((boss.packCalls ?? 0) >= 3 - threshold || boss.hp * 3 > fullHp * threshold) continue;
    boss.packCalls = 3 - threshold;
    state.packs.push({ nextTick: state.waveTick, remaining: PACK_SIZE, ...(boss.road === undefined ? {} : { road: boss.road }) });
    state.events.push({ kind: 'packCall', enemyId: boss.id, threshold });
  }
}
