import { ENEMY_STATS } from './enemies';
import { pathLength } from './map';
import { TICKS_PER_SECOND } from './time';
import type { Enemy, GameState } from './types';

export const SURGE_TICKS = 5 * TICKS_PER_SECOND;
export const TIDE_REACH = 132;
type Coast = Pick<GameState, 'map' | 'level' | 'wave' | 'phase' | 'tick' | 'waveTick' | 'lastSpecialTick'>;

/** Show the next sluice during setup. A call for the next wave closes the old one. */
export function tideGate(state: Coast) {
  const gates = state.level?.tideGates;
  if (!gates?.length) return;
  const index = Math.max(0, state.wave - (state.phase === 'setup' ? 0 : 1)) % gates.length;
  const centre = gates[index] * pathLength(state.map);
  const elapsed = state.tick - (state.lastSpecialTick ?? -Infinity);
  const remaining = state.phase === 'wave' && elapsed <= state.waveTick ? Math.max(0, SURGE_TICKS - elapsed) : 0;
  return { from: centre - TIDE_REACH, to: centre + TIDE_REACH, remaining, index };
}

export function tidePace(state: Coast) {
  const gate = tideGate(state);
  if (!gate?.remaining) return;
  return (enemy: Enemy) => !ENEMY_STATS[enemy.type].flying && enemy.distance >= gate.from && enemy.distance <= gate.to ? 0.35 : 1;
}
