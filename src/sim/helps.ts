// The two hidden helps (milestone 71, docs/SCOPE-v5.md "two hidden helps").
// Both are actions between ticks, like a build, so a game stays
// deterministic. They work only in a campaign level (a game with
// `state.level`; Free play and the Keep exhibition have none), once each per
// level, and never set `state.cheated`: stars are earned as usual and each
// feat is judged on what happened (campaignProgress.ts earnedFeat). Each
// records the tick it was used on, which is the level result's record of it.
// No bot or test player calls them.

import type { GameState } from './types';

/** Gold the coin purse adds. */
export const PURSE_GOLD = 50;

export type PurseResult =
  | { ok: true; gold: number }
  | { ok: false; reason: 'game-over' | 'not-campaign' | 'already-found' };

export type QuickHandsResult =
  | { ok: true }
  | { ok: false; reason: 'game-over' | 'not-campaign' | 'no-purse' | 'already-used' | 'not-in-wave' | 'not-recharging' };

function isOver(state: GameState): boolean {
  return state.phase === 'won' || state.phase === 'lost';
}

/**
 * Find the coin purse: +PURSE_GOLD gold, records `purseTick` and emits
 * `purse`. Refused, in this order, once the game is over, outside a campaign
 * level, or when the purse was already found in this level.
 */
export function findPurse(state: GameState): PurseResult {
  if (isOver(state)) return { ok: false, reason: 'game-over' };
  if (!state.level) return { ok: false, reason: 'not-campaign' };
  if (state.purseTick !== undefined) return { ok: false, reason: 'already-found' };
  state.gold += PURSE_GOLD;
  state.purseTick = state.tick;
  state.events.push({ kind: 'purse', gold: PURSE_GOLD });
  return { ok: true, gold: state.gold };
}

/**
 * Why quick hands would be refused now, or null when it can be used. Checked
 * in this order: game over, not a campaign level, purse not yet found, quick
 * hands already used, outside a wave, the special not recharging.
 */
export function quickHandsRefusal(state: GameState): Extract<QuickHandsResult, { ok: false }>['reason'] | null {
  if (isOver(state)) return 'game-over';
  if (!state.level) return 'not-campaign';
  if (state.purseTick === undefined) return 'no-purse';
  if (state.quickHandsTick !== undefined) return 'already-used';
  if (state.phase !== 'wave') return 'not-in-wave';
  if (state.specialCharges > 0 || state.specialRechargeTicks <= 0) return 'not-recharging';
  return null;
}

/**
 * Quick hands: the recharging special is ready at once, exactly as if its
 * recharge had just run out on this tick (game.ts step 6). Records
 * `quickHandsTick` and emits `quickHandsHelp`. A special already cast on
 * this tick still blocks a second cast until the next tick (useSpecial).
 */
export function useQuickHandsHelp(state: GameState): QuickHandsResult {
  const refusal = quickHandsRefusal(state);
  if (refusal !== null) return { ok: false, reason: refusal };
  state.specialRechargeTicks = 0;
  state.specialCharges = 1;
  if (state.barrelRecharge) state.barrelRecharge.readyTick = state.tick;
  state.quickHandsTick = state.tick;
  state.events.push({ kind: 'quickHandsHelp' });
  return { ok: true };
}

/** What the level result records of the helps. */
export function helpsUsed(state: Pick<GameState, 'purseTick' | 'quickHandsTick'>): { purse: boolean; quickHands: boolean } {
  return { purse: state.purseTick !== undefined, quickHands: state.quickHandsTick !== undefined };
}
