import { cellCenter, type Cell } from './grid';
import { TICKS_PER_SECOND } from './time';
import type { GameState, Point } from './types';

export const DECK_TICKS = 9 * TICKS_PER_SECOND;

/** Called only after a Special is accepted. Resolve a tie towards the red sail. */
export function salvage(state: GameState, point: Point) {
  const wrecks = state.level?.wrecks;
  if (!wrecks || state.phase !== 'wave' || state.salvage?.wave === state.wave) return;
  const distance = (cell: Cell) => {
    const p = cellCenter(cell);
    return Math.hypot(point.x - p.x, point.y - p.y);
  };
  const [red, blue] = wrecks;
  const cell = distance(red) <= distance(blue) ? red : blue;
  state.salvage = {
    wave: state.wave, until: state.tick + DECK_TICKS,
    gun: { cell: { ...cell }, type: 'cannon', upgraded: true, targeting: 'first', cooldownTicks: 0,
      spent: 0, locked: true, unlockedSpend: 0, upgradedThisPhase: false, kills: 0 },
  };
}

export function gunClock(state: GameState) {
  const active = state.salvage;
  return active && state.phase === 'wave' && active.wave === state.wave ? Math.max(0, active.until - state.tick) : 0;
}
