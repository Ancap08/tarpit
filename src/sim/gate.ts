import type { GateDef } from './levelTypes';
import { pathLength, trailPointAt } from './map';
import { commonRoadStart, roadIds } from './roads';
import { TICKS_PER_SECOND } from './time';
import type { GameState, Gate, MapDef } from './types';

export const LAST_STAND_TICKS = 6 * TICKS_PER_SECOND;
export const LAST_STAND_FIRE_RATE = 2;
/** Setup ticks a whole break's share takes to mend: the share comes back evenly over 4 s. */
export const GATE_MEND_TICKS = 4 * TICKS_PER_SECOND;

export function createGate(map: MapDef, def: GateDef): Gate {
  const distance = pathLength(map) - def.yardLength;
  if (map.otherRoads?.length && roadIds(map).some(id => commonRoadStart(map, undefined, id) > distance)) {
    throw new RangeError('Gate must stand on the shared road');
  }
  return {
    ...trailPointAt(map, distance),
    ...def,
    kind: 'gate',
    hp: def.maxHp,
    fallen: false,
    lastStandTicksLeft: 0,
    mendLeft: 0,
    mendTicksLeft: 0,
  };
}

/** HP one break mends at most: the level's share of the gate's full health. */
export function mendShareHp(gate: Pick<Gate, 'maxHp' | 'mendShare'>): number {
  return (gate.mendShare ?? 0) * gate.maxHp;
}

/**
 * A wave has cleared into setup (game.ts checkWaveClear): a damaged standing
 * gate gets this break's share to mend. A full or fallen gate, or a level
 * with a share of 0, mends nothing.
 */
export function startMending(gate: Gate): void {
  const share = !gate.fallen && gate.hp > 0 && gate.hp < gate.maxHp ? mendShareHp(gate) : 0;
  gate.mendLeft = share;
  gate.mendTicksLeft = share > 0 ? GATE_MEND_TICKS : 0;
}

/** The break's mending is over (full, damaged, the next wave, a fallen gate): nothing more mends until the next break. */
export function stopMending(gate: Gate): void {
  gate.mendLeft = 0;
  gate.mendTicksLeft = 0;
}

/**
 * One setup tick of mending: the gate gains share / GATE_MEND_TICKS, capped
 * by what is left of the break's share and by full health; the last of the
 * GATE_MEND_TICKS ticks gains all that is left, so a break's mending ends on
 * exactly that tick for any share (no float remainder carries on). It stops
 * for the break once the gate is full. Waiting longer mends no more.
 */
export function mendGate(gate: Gate): void {
  if (gate.mendTicksLeft <= 0 || gate.mendLeft <= 0) {
    stopMending(gate);
    return;
  }
  if (gate.fallen || gate.hp <= 0) {
    stopMending(gate);
    return;
  }
  const perTick = gate.mendTicksLeft === 1 ? gate.mendLeft : mendShareHp(gate) / GATE_MEND_TICKS;
  const step = Math.min(perTick, gate.mendLeft, gate.maxHp - gate.hp);
  gate.hp += step;
  gate.mendLeft -= step;
  gate.mendTicksLeft -= 1;
  if (gate.hp >= gate.maxHp) gate.hp = gate.maxHp;
  if (gate.hp >= gate.maxHp || gate.mendTicksLeft === 0 || gate.mendLeft <= 0) stopMending(gate);
}

/** The gate is mending now: in a break, standing, not full, with share left (the plate's sign). */
export function isMending(state: Pick<GameState, 'gate' | 'phase'>): boolean {
  const gate = state.gate;
  return state.phase === 'setup' && !!gate && gate.mendTicksLeft > 0 && gate.mendLeft > 0 && !gate.fallen && gate.hp > 0 && gate.hp < gate.maxHp;
}

export type RepairRefusal = 'not-in-setup' | 'no-gate' | 'gate-fallen' | 'gate-full' | 'not-enough-gold';

export function repairStatus(state: GameState):
  { ok: true; cost: number } | { ok: false; reason: 'not-enough-gold'; cost: number }
  | { ok: false; reason: Exclude<RepairRefusal, 'not-enough-gold'>; cost?: undefined } {
  const { gate } = state;
  if (state.phase !== 'setup') return { ok: false, reason: 'not-in-setup' };
  if (!gate) return { ok: false, reason: 'no-gate' };
  if (gate.fallen || gate.hp <= 0) return { ok: false, reason: 'gate-fallen' };
  if (gate.hp >= gate.maxHp) return { ok: false, reason: 'gate-full' };
  const restored = Math.min(gate.repairHp, gate.maxHp - gate.hp);
  const cost = Math.max(1, Math.ceil(gate.repairCost * restored / gate.repairHp));
  if (state.gold < cost) return { ok: false, reason: 'not-enough-gold', cost };
  return { ok: true, cost };
}

export function repairGate(state: GameState):
  { ok: true; cost: number; hp: number; gold: number } | { ok: false; reason: RepairRefusal } {
  const status = repairStatus(state);
  if (!status.ok) return { ok: false, reason: status.reason };
  const gate = state.gate!;
  state.gold -= status.cost;
  state.boughtRepair = true;
  gate.hp = Math.min(gate.maxHp, gate.hp + gate.repairHp);
  // A Repair that fills the gate ends this break's mending; a partial one leaves it running.
  if (gate.hp >= gate.maxHp) stopMending(gate);
  return { ok: true, cost: status.cost, hp: gate.hp, gold: state.gold };
}
