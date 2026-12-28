// Private exhibition. Deliberately absent from the map and level registries.
import { useSpecial } from './actions';
import { createGame, startWave, tick } from './game';
import { cellCenter, cellKey, sameCell, type Cell } from './grid';
import { LAND_SITES, MARKET_BOARDS, type MarketChoice, type SupportType } from './marketBoards';
import { secondsToTicks } from './time';
import { TOWER_DEFS } from './towers';
import type { GameState, Point, Tower, TowerType, WaveDef } from './types';

export { LAND_SITES, type MarketChoice, type SupportType };
export type Berth = 'near' | 'far' | 'long';
export const MARKET_LIVES = 5;
export const CROSSING_TICKS = 90;
export const CANNON_RANGE = TOWER_DEFS.cannon.upgraded.range;
export const MARKET_MAP = MARKET_BOARDS[3].map;
export const MARKET_WAVES = MARKET_BOARDS[3].waves;

export interface MarketState extends GameState {
  marketId: number;
  deckKills: number;
  fixedWaves: readonly WaveDef[];
  choice: MarketChoice | null;
  cleanLanding: boolean;
  ferry: {
    start: Berth;
    destination: Berth;
    berth: Berth;
    remainingTicks: number;
    totalTicks: number;
    used: boolean;
    // The primary gun, or the preview on A2 before its first purchase.
    cannon: Tower;
    decks: Tower[];
  };
}

type BoardRef = Pick<MarketState, 'marketId'>;

export function berths(s: BoardRef): Berth[] {
  return MARKET_BOARDS[s.marketId].rows.length === 3 ? ['near', 'far', 'long'] : ['near', 'far'];
}

function dockCell(s: BoardRef, berth: Berth, index: number): Cell {
  const [near, far, long] = MARKET_BOARDS[s.marketId].rows;
  const row = berth === 'near' ? near : berth === 'far' ? far : long;
  if (row === undefined) throw new RangeError('No long pier');
  return { col: berth === 'near' ? 11 : 18, row: row + 2 * index };
}

export function berthPosition(s: BoardRef, berth: Berth, index = 0): Point {
  return cellCenter(dockCell(s, berth, index));
}

export const BERTHS = {
  near: berthPosition({ marketId: 3 }, 'near'),
  far: berthPosition({ marketId: 3 }, 'far'),
};

export function marketChoices(s: BoardRef): readonly MarketChoice[] {
  return MARKET_BOARDS[s.marketId].choices;
}

export function shoreTowers(s: MarketState): Tower[] {
  return s.towers.filter(t => !s.ferry.decks.includes(t));
}

function loaner(type: TowerType, cell: Cell, upgraded = false): Tower {
  return {
    type, cell: { ...cell }, upgraded, targeting: 'first', cooldownTicks: 0, kills: 0,
    locked: true, spent: 0, unlockedSpend: 0, upgradedThisPhase: false,
  };
}

function dock(s: MarketState, berth: Berth): void {
  const { ferry } = s;
  ferry.remainingTicks = 0;
  ferry.berth = berth;
  s.towers = shoreTowers(s);
  ferry.decks.forEach((tower, i) => {
    tower.cell = dockCell(s, berth, i);
    s.towers.push(tower);
  });
  s.towers.sort((a, b) => cellKey(a.cell) - cellKey(b.cell));
}

export function createMarket(marketId = 3): MarketState {
  const board = MARKET_BOARDS[marketId];
  if (!board) throw new RangeError('Unknown market board');
  const { map, waves, choices } = board;
  const cannon = loaner('cannon', dockCell({ marketId }, 'near', 0), marketId !== 2);
  const state: MarketState = {
    ...createGame({ map }), marketId, deckKills: 0, fixedWaves: waves, choice: null, cleanLanding: false,
    lives: MARKET_LIVES, gold: marketId === 2 ? 80 : 0,
    ferry: {
      start: 'near', berth: 'near', destination: 'far', remainingTicks: 0, totalTicks: 0, used: false,
      cannon, decks: marketId === 2 ? [] : [cannon],
    },
  };
  if (marketId === 2) return state;
  const site = map.buildSites?.at(-1);
  if (site) state.towers.push(loaner(marketId === 10 ? 'tarpit' : 'musketeer', site, marketId === 7));
  if (marketId === 6) state.fixedSpecialUnlocks = { guards: 1 };
  if (marketId === 10) {
    state.ferry.decks.push(loaner('musketeer', dockCell(state, 'near', 1), true));
  }
  dock(state, 'near');
  if (choices.length) chooseMarket(state, choices[0]);
  return state;
}

export function setSupport(state: MarketState, cell: Cell, type: SupportType): boolean {
  if (state.marketId !== 3 || state.phase !== 'setup' || !LAND_SITES.some(site => sameCell(cell, site))) return false;
  // One shore loan. Moving it or toggling the choice cannot buy a free reload.
  const [support] = shoreTowers(state);
  support.type = type;
  support.cell = { ...cell };
  state.choice = type;
  dock(state, 'near');
  return true;
}

export function chooseMarket(s: MarketState, choice: MarketChoice): boolean {
  if (s.phase !== 'setup' || !marketChoices(s).includes(choice)) return false;
  const { ferry } = s;
  const [shore] = shoreTowers(s);
  switch (choice) {
    case 'longbow':
    case 'cannon': {
      if (s.wave !== 0) return false;
      // Planning can undo the entire loadout until the first wave locks it.
      const budget = s.gold + s.towers.reduce((sum, t) => sum + t.spent, 0);
      const cost = TOWER_DEFS[choice].cost;
      const extra = choice === 'longbow' ? cost : 0;
      if (cost + extra > budget) return false;
      s.gold = budget - cost - extra;
      ferry.cannon.type = choice;
      ferry.cannon.spent = cost;
      ferry.decks = [ferry.cannon];
      s.towers = extra ? [{ ...loaner('longbow', s.map.buildSites![0]), spent: extra }] : [];
      break;
    }
    case 'musketeer':
    case 'tarpit':
      return setSupport(s, shore.cell, choice);
    case 'near':
    case 'far':
      ferry.start = choice;
      ferry.destination = choice === 'near' ? 'far' : 'near';
      break;
    case 'airDeck':
    case 'airShore':
      // Swap the actual towers, so each takes its reload and kill count along.
      if ((choice === 'airDeck') !== (ferry.cannon.type === 'musketeer')) {
        ferry.cannon.cell = { ...shore.cell };
        ferry.cannon = shore;
        ferry.decks = [shore];
      }
      break;
    case 'coupled':
    case 'ashore': {
      ferry.cannon.type = 'firepot';
      const tar = ferry.decks[1] ?? shore;
      tar.type = 'tarpit';
      tar.upgraded = true;
      tar.cell = { ...s.map.buildSites![0] };
      ferry.decks = choice === 'coupled' ? [ferry.cannon, tar] : [ferry.cannon];
      s.towers = choice === 'coupled' ? [] : [tar];
      break;
    }
    case 'short':
    case 'long':
      ferry.destination = choice === 'short' ? 'far' : 'long';
      break;
  }
  s.choice = choice;
  dock(s, ferry.start);
  return true;
}

export function canStartMarketWave(s: MarketState): boolean {
  return s.phase === 'setup' && s.ferry.decks.length > 0 && s.wave < s.fixedWaves.length;
}

export function startMarketWave(s: MarketState): boolean {
  return canStartMarketWave(s) && startWave(s).ok;
}

export function canSail(state: MarketState): boolean {
  return state.phase === 'wave' && !state.ferry.used;
}

export function tide(s: MarketState): { fast: boolean; remainingTicks: number } | null {
  if (s.marketId < 5) return null;
  const period = secondsToTicks(7);
  const slow = secondsToTicks(4);
  const elapsed = s.phase === 'setup' ? 0 : s.waveTick % period;
  const fast = elapsed >= slow;
  return { fast, remainingTicks: (fast ? period : slow) - elapsed };
}

export function crossingTicks(s: MarketState): number {
  if (s.ferry.used) return s.ferry.totalTicks;
  const base = tide(s)?.fast === false ? 2 * CROSSING_TICKS : CROSSING_TICKS;
  const extraSeconds = Number(s.ferry.decks.length === 2) + Number(s.ferry.destination === 'long');
  return base + secondsToTicks(extraSeconds);
}

export function paradeWindow(s: MarketState): { from: number; to: number } | null {
  if (s.marketId !== 10) return null;
  const seconds = [7, 11, 14][s.phase === 'setup' ? s.wave : s.wave - 1];
  return { from: secondsToTicks(seconds), to: secondsToTicks(seconds + 4) };
}

export function sail(s: MarketState): boolean {
  if (!canSail(s)) return false;
  if (s.marketId === 6 && !useSpecial(s, 'guards', { x: 656, y: 272 }).ok) return false;
  s.ferry.totalTicks = crossingTicks(s);
  s.ferry.remainingTicks = s.ferry.totalTicks;
  s.ferry.used = true;
  s.towers = shoreTowers(s);
  return true;
}

export function ferryPosition(s: MarketState, index = 0): Point {
  const { ferry } = s;
  const start = berthPosition(s, ferry.berth, index);
  if (!ferry.remainingTicks) return start;
  const end = berthPosition(s, ferry.destination, index);
  const progress = 1 - ferry.remainingTicks / ferry.totalTicks;
  return { x: start.x + (end.x - start.x) * progress, y: start.y + (end.y - start.y) * progress };
}

function shoreKills(s: MarketState): number {
  return s.towers.find(tower => !s.ferry.decks.includes(tower))?.kills ?? 0;
}

export function tickMarket(state: MarketState): void {
  const { ferry } = state;
  const inWave = state.phase === 'wave';
  const before = shoreKills(state);
  tick(state);
  if (!inWave || state.phase === 'lost') return;
  // Count deck kills at the time they happen, including lingering Fire Pot
  // burns from a now-empty berth. A guard kill is a special, never a deck kill.
  const kills = state.events.filter(e => e.kind === 'kill' && e.cause !== 'special').length;
  state.deckKills += kills - (shoreKills(state) - before);
  // At sea the same clocks run, including the last silent tick of the trip.
  if (ferry.remainingTicks > 0) {
    for (const tower of ferry.decks) if (tower.cooldownTicks > 0) tower.cooldownTicks--;
    if (--ferry.remainingTicks === 0) {
      dock(state, ferry.destination);
      const parade = paradeWindow(state);
      if (parade) state.cleanLanding = state.waveTick >= parade.from && state.waveTick <= parade.to;
    }
  }
  if (state.phase === 'setup') {
    dock(state, ferry.start);
    ferry.used = false;
    ferry.totalTicks = 0;
    state.cleanLanding = false;
  }
}
