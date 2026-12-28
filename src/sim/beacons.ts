import type { GameState } from './types';

export const lights = [4, 14, 24].map(col => ({ col, row: 10 }));
export const SHIFT = 120;
export const GLOW = 240;

const current = (s: GameState) => s.beam?.wave === s.wave ? s.beam : undefined;
export const focus = (s: GameState) => current(s)?.lamp ?? 1;
export const readyIn = (s: GameState) => Math.max(0, (current(s)?.next ?? 0) - s.tick);
export const burning = (s: GameState, i: number) =>
  focus(s) === i || (current(s)?.embers[i] ?? 0) > s.tick;

export function signal(s: GameState, i: number): boolean {
  if (!s.level?.fog || s.phase !== 'wave' || s.pendingBoon || !lights[i] || readyIn(s) || focus(s) === i) return false;
  const embers = current(s)?.embers.slice() ?? [0, 0, 0];
  embers[focus(s)] = s.tick + GLOW;
  s.beam = { lamp: i, wave: s.wave, next: s.tick + SHIFT, embers };
  return true;
}

// Fog prevents acquisition. Collateral damage, ongoing burns and manually
// aimed Specials still reach the bank. A player can defend the dry gaps.
export function hiddenInFog(s: GameState, x: number) {
  const i = Math.floor(x / 320);
  return Math.abs(x - (i * 320 + 144)) < (s.level?.fog ?? 0) && !burning(s, i);
}
