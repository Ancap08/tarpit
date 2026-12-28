// Private delivery boards. Only the cart can take the village spur.
import { areaSpecialTargets, useSpecial } from './actions';
import { isFlying } from './enemies';
import { FEATHERS, featherEnemy } from './feathers';
import { createGame, startWave, tick } from './game';
import { positionAlongPath } from './map';
import { refundBoard, type RefundBoard, type RefundChoice } from './refundBoards';
import { SPECIAL_DEFS } from './specials';
import { TICKS_PER_SECOND } from './time';
import type { GameState, Point, Tower, WaveDef } from './types';

export { BARRICADE_TICKS, type RefundBoard, type RefundChoice } from './refundBoards';

// The original Exact Change preview and tests use these names.
const mint = refundBoard(3);
export const REFUND_MAP = mint.map;
export const STOPS = mint.stops;
export const LEGS = mint.legs;
export const LEG_LENGTHS = mint.legLengths;
export const BARRICADE_POINT = mint.specialPoint!;
export const BELL_TICKS = mint.bellTicks;
export const CART_SPEED = mint.cartSpeed;
export const REFUND_LIVES = 3;
export const REFUND_WAVES = mint.waves;

export interface RefundState extends GameState {
  refundId: number;
  board: RefundBoard;
  choice: RefundChoice | null;
  fixedWaves: readonly WaveDef[];
  cart: {
    leg: number;
    status: 'waiting' | 'moving' | 'safe';
    sacks: number;
    bellTicks: number;
    automatic: boolean;
    travelled: number;
    stolen: boolean;
    thiefId: number | null;
    theftPoint: Point | null;
  };
  barricadeUsed: boolean;
  barricadeTicks: number;
  loss: 'town' | 'theft' | null;
  pendingClear?: { phase: 'setup' | 'won'; events: GameState['events'] };
}

function support(board: RefundBoard): Tower[] {
  return board.towerTypes.map((type, index) => ({
    type, cell: { ...board.map.buildSites![index] }, upgraded: true, targeting: 'first', cooldownTicks: 0,
    kills: 0, locked: true, spent: 0, unlockedSpend: 0, upgradedThisPhase: false,
  }));
}

function cargo(board: RefundBoard, leg: number, sacks: number): RefundState['cart'] {
  return {
    leg, sacks, status: leg ? 'waiting' : 'safe', bellTicks: board.bellTicks[leg - 1] ?? 0,
    travelled: 0, automatic: false, stolen: false, thiefId: null, theftPoint: null,
  };
}

export function createRefund(refundId = 3): RefundState {
  const board = refundBoard(refundId);
  return {
    ...createGame({ map: board.map }),
    refundId, board, choice: board.otherSpur ? 'upper' : null,
    fixedWaves: board.waves, fixedSpecialUnlocks: board.special ? { [board.special]: 1 } : {},
    gold: 0, lives: REFUND_LIVES, towers: support(board),
    cart: cargo(board, 0, board.sacks), barricadeUsed: false, barricadeTicks: 0, loss: null,
  };
}

export function refundChoices(s: RefundState): readonly RefundChoice[] {
  return s.board.otherSpur ? ['upper', 'lower'] : [];
}

export function chooseRefund(s: RefundState, choice: RefundChoice): boolean {
  if (s.phase !== 'setup' || s.wave !== 0 || !refundChoices(s).includes(choice)) return false;
  s.choice = choice;
  s.board = refundBoard(s.refundId, choice);
  s.map = s.board.map;
  s.towers = support(s.board);
  return true;
}

export function startRefundWave(s: RefundState): boolean {
  if (!startWave(s).ok) return false;
  s.cart = cargo(s.board, s.wave, s.cart.sacks);
  s.barricadeUsed = false;
  s.barricadeTicks = 0;
  return true;
}

export function cartPosition({ board, cart }: RefundState): Point {
  return cart.leg ? positionAlongPath(board.tracks[cart.leg - 1], cart.travelled) : board.stops[0];
}

export function canSendCart(s: RefundState): boolean {
  return s.phase === 'wave' && s.cart.status === 'waiting';
}

export function sendCart(s: RefundState): boolean {
  if (!canSendCart(s)) return false;
  s.cart.status = 'moving';
  s.cart.bellTicks = 0;
  return true;
}

export function canBarricade(s: RefundState): boolean {
  return s.phase === 'wave' && s.board.special !== null && !s.barricadeUsed && !s.pendingClear;
}

export function placeBarricade(s: RefundState): boolean {
  const { special, specialPoint, specialTicks } = s.board;
  if (!special || !specialPoint || !canBarricade(s) || !useSpecial(s, special, specialPoint).ok) return false;
  if (special === 'tarBarrel') {
    s.zones[0].ticksLeft = specialTicks;
    for (const enemy of areaSpecialTargets(s, specialPoint, SPECIAL_DEFS.tarBarrel.radius)) {
      featherEnemy(s, enemy, FEATHERS.barrelRunTicks);
    }
  }
  s.barricadeUsed = true;
  s.barricadeTicks = specialTicks;
  return true;
}

function drive(s: RefundState, before: readonly number[]) {
  const { cart } = s;
  if (cart.status === 'waiting') {
    if (--cart.bellTicks === 0) {
      sendCart(s);
      cart.automatic = true;
    }
    return;
  }
  if (cart.status !== 'moving') return;
  const { departureDistances, forkDistance, cartSpeed, legLengths } = s.board;
  const index = cart.leg - 1;
  const old = departureDistances[index] - cart.travelled;
  cart.travelled = Math.min(cart.travelled + cartSpeed / TICKS_PER_SECOND, legLengths[index]);
  const next = departureDistances[index] - cart.travelled;
  if (cart.travelled === legLengths[index]) cart.status = 'safe';
  if (cart.stolen || old < forkDistance) return;

  // Compare swept segments, so a fast walker cannot step over the cart.
  // Only walkers still alive after tower fire can steal. Ties go to lower id.
  let first = Infinity;
  let thief: number | null = null;
  for (const enemy of s.enemies) {
    const start = before[enemy.id];
    if (isFlying(enemy) || start === undefined || enemy.distance <= start ||
      start >= old || enemy.distance < next) continue;
    const time = (old - start) / (enemy.distance - start + old - next);
    if (old - time * (old - next) < forkDistance || (time === 1 && cart.status === 'safe')) continue;
    if (thief === null || time < first || (time === first && enemy.id < thief)) {
      first = time;
      thief = enemy.id;
    }
  }
  if (thief === null) return;
  cart.stolen = true;
  cart.thiefId = thief;
  cart.theftPoint = positionAlongPath(s.map, old - first * (old - next));
  cart.sacks--;
  if (!cart.sacks) {
    s.loss = 'theft';
    s.phase = 'lost';
    s.events.push({ kind: 'lost' });
  }
}

export function tickRefund(s: RefundState): void {
  if (s.phase !== 'wave') return tick(s);
  const before: number[] = [];
  if (s.cart.status === 'moving' && !s.cart.stolen) {
    for (const enemy of s.enemies) before[enemy.id] = enemy.distance;
  }
  if (s.pendingClear) {
    // Combat has already paid out. Keep the delivery clock running until arrival.
    s.tick++;
    s.waveTick++;
    s.shots = [];
    s.events = [];
  } else {
    const nextId = s.nextEnemyId;
    tick(s);
    // Private exhibition health, before the newly spawned enemies can move.
    if (s.nextEnemyId !== nextId) {
      for (const enemy of s.enemies) {
        if (enemy.id < nextId) continue;
        if (enemy.type === 'troll') enemy.hp = enemy.maxHp = 120;
        if (enemy.type === 'grumblemaw') {
          enemy.hp = enemy.maxHp = 120;
          enemy.packCalls = 2; // The escort replaces both campaign pack calls.
        }
      }
    }
    if (s.lives <= 0) {
      s.loss = 'town';
      return;
    }
    if (s.phase !== 'wave') {
      const events = s.events.splice(s.events.findIndex(e => e.kind === 'waveClear'));
      s.pendingClear = { phase: s.phase, events };
      s.phase = 'wave';
    }
  }
  drive(s, before);
  const active = s.board.special === 'tarBarrel' ? s.zones.length : s.blockers.length;
  if (s.barricadeTicks && (!active || --s.barricadeTicks === 0)) {
    s.blockers = [];
    s.barricadeTicks = 0;
  }
  if (s.pendingClear && s.cart.status === 'safe') {
    s.phase = s.pendingClear.phase;
    s.events.push(...s.pendingClear.events);
    delete s.pendingClear;
    s.blockers = [];
    s.barricadeTicks = 0;
  }
}
