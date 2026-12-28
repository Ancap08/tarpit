// Private night fair. Tower fire, movement and exits use the regular combat tick.
import { areaSpecialTargets } from './actions';
import { BONFIRE_BOARDS, type BonfireChoice } from './bonfireBoards';
import { applySlow, removeDead } from './combat';
import { createGame, startWave, tick } from './game';
import { featherEnemy } from './feathers';
import { cellKey, type Cell } from './grid';
import type { GameState, Point, Tower, WaveDef } from './types';

export const BEAT_TICKS = 75;
export const BURST_RADIUS = 74;
export const BURST_DAMAGE = 70;
export const BONFIRE_LIVES = 5;
export type { BonfireChoice };
export const WHEELS = BONFIRE_BOARDS[3].wheels;
export const BONFIRE_MAP = BONFIRE_BOARDS[3].map;
export const BONFIRE_WAVES = BONFIRE_BOARDS[3].waves;

function freshFuse() {
  return { used: false, remainingTicks: 0, hits: [] as number[], crown: false };
}

export interface BonfireState extends GameState {
  bonfireId: number;
  choice: BonfireChoice | null;
  fixedWaves: readonly WaveDef[];
  fuse: ReturnType<typeof freshFuse>;
  crowns: number;
  // A very late tap can leave a lit chain running after the last enemy exits.
  pendingClear?: { phase: 'setup' | 'won'; events: GameState['events'] };
}

function support(cell: Cell, type: Tower['type']): Tower {
  return {
    type, cell: { ...cell }, upgraded: true, targeting: 'first', cooldownTicks: 0,
    kills: 0, locked: true, spent: 0, unlockedSpend: 0, upgradedThisPhase: false,
  };
}

export function createBonfire(bonfireId = 3): BonfireState {
  const board = BONFIRE_BOARDS[bonfireId];
  if (!board) throw new RangeError('Unknown night fair');
  const sites = board.map.buildSites!;
  const towers = [support(sites[0], 'musketeer')];
  if (sites.length > 1) towers.push(support(sites[1], bonfireId === 6 ? 'tarpit' : 'musketeer'));
  const state: BonfireState = {
    ...createGame({ map: board.map }),
    bonfireId, choice: null, fixedWaves: board.waves,
    lives: BONFIRE_LIVES, gold: 0, crowns: 0, fuse: freshFuse(), towers,
  };
  if (board.choices.length) chooseBonfire(state, board.choices[0]);
  return state;
}

export function bonfireChoices(state: BonfireState): readonly BonfireChoice[] {
  return BONFIRE_BOARDS[state.bonfireId].choices;
}

export function chooseBonfire(state: BonfireState, choice: BonfireChoice): boolean {
  if (state.phase !== 'setup' || !bonfireChoices(state).includes(choice)) return false;
  const sites = state.map.buildSites!;
  if (sites.length > 1) {
    // Move the same support tower, preserving its clock. At a fork it
    // always covers the stand left out of the circuit.
    const mobile = state.towers.find(t => cellKey(t.cell) !== cellKey(sites[0]))!;
    mobile.cell = { ...sites[choice === 'early' || choice === 'lower' ? 1 : 2] };
    state.towers.sort((a, b) => cellKey(a.cell) - cellKey(b.cell));
  }
  state.choice = choice;
  return true;
}

export function wheels(state: BonfireState): readonly Point[] {
  const board = BONFIRE_BOARDS[state.bonfireId];
  if (state.choice === 'reverse') return [...board.wheels].reverse();
  if (state.choice === 'lower') return [board.wheels[0], board.lower!, board.wheels[2]];
  return board.wheels;
}

export function spareWheel(state: BonfireState): Point | undefined {
  const board = BONFIRE_BOARDS[state.bonfireId];
  return state.choice === 'lower' ? board.wheels[1] : board.lower;
}

export function gaps(state: BonfireState): readonly number[] {
  return wheels(state).slice(1).map((_, i) => state.bonfireId === 5 && i === 1 ? 2 * BEAT_TICKS : BEAT_TICKS);
}

export function startBonfireWave(state: BonfireState): boolean {
  if (!startWave(state).ok) return false;
  state.fuse = freshFuse();
  return true;
}

export function canLightFuse(state: BonfireState): boolean {
  return state.phase === 'wave' && !state.fuse.used;
}

function burst(state: BonfireState): void {
  const { fuse } = state;
  const circuit = wheels(state);
  const centre = circuit[fuse.hits.length];
  const targets = areaSpecialTargets(state, centre, BURST_RADIUS);
  const feathers = state.bonfireId === 7 && centre === BONFIRE_BOARDS[7].wheels[2];
  for (const enemy of targets) {
    if (feathers) {
      enemy.hp -= 10;
      applySlow(enemy, 0.4, BEAT_TICKS);
      featherEnemy(state, enemy);
    } else {
      enemy.hp -= BURST_DAMAGE;
    }
  }
  removeDead(state, 'special');
  fuse.hits.push(targets.length);
  if (fuse.hits.length < circuit.length) {
    fuse.remainingTicks = gaps(state)[fuse.hits.length - 1];
  } else if (fuse.hits.every(count => count > 0)) {
    fuse.crown = true;
    state.crowns++;
  }
}

export function lightFuse(state: BonfireState): boolean {
  if (!canLightFuse(state)) return false;
  state.fuse.used = true;
  burst(state);
  return true;
}

export function tickBonfire(state: BonfireState): void {
  const { fuse } = state;
  if (state.pendingClear) {
    // Combat has already paid the wave bonus. Finish the empty beats only.
    state.tick++;
    state.waveTick++;
    state.shots = [];
    state.events = [];
  } else {
    const nextId = state.nextEnemyId;
    tick(state);
    // Exhibition-only health. A spawn cannot move or take damage until the next tick.
    if (state.nextEnemyId !== nextId) {
      for (const enemy of state.enemies) {
        if (enemy.id < nextId) continue;
        if (enemy.type === 'troll') enemy.hp = enemy.maxHp = 100;
        if (enemy.type === 'grumblemaw') {
          enemy.hp = enemy.maxHp = 110;
          enemy.packCalls = 2; // Both Hound packs are already scheduled in the parade.
        }
      }
    }
    if (state.phase === 'lost') {
      fuse.remainingTicks = 0;
      return;
    }
    if (fuse.remainingTicks && state.phase !== 'wave') {
      const events = state.events.splice(state.events.findIndex(e => e.kind === 'waveClear'));
      state.pendingClear = { phase: state.phase, events };
      state.phase = 'wave';
    }
  }
  if (fuse.remainingTicks > 0 && --fuse.remainingTicks === 0) burst(state);
  if (state.pendingClear && fuse.remainingTicks === 0) {
    state.phase = state.pendingClear.phase;
    state.events.push(...state.pendingClear.events);
    delete state.pendingClear;
  }
}
