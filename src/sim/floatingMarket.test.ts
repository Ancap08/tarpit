import { describe, expect, it } from 'vitest';
import {
  BERTHS, CROSSING_TICKS, LAND_SITES, MARKET_LIVES,
  canSail, createMarket, ferryPosition, sail, setSupport, startMarketWave, tickMarket,
  type MarketState,
} from './floatingMarket';
import { secondsToTicks } from './time';
import type { Shot } from './types';

function advance(state: MarketState, ticks: number): void {
  for (let i = 0; i < ticks; i++) tickMarket(state);
}

function play(departures: readonly (number | null)[]) {
  const state = createMarket();
  const lives: number[] = [];
  const shots: { tick: number; shot: Shot }[] = [];
  for (const seconds of departures) {
    if (!startMarketWave(state)) break;
    while (state.phase === 'wave' && state.waveTick < secondsToTicks(60)) {
      if (seconds !== null && state.waveTick === secondsToTicks(seconds)) expect(sail(state)).toBe(true);
      tickMarket(state);
      for (const shot of state.shots) shots.push({ tick: state.tick, shot });
    }
    expect(state.phase).not.toBe('wave');
    lives.push(state.lives);
  }
  return { state, lives, shots };
}

describe('Floating Market ferry', () => {
  it('allows one crossing in a wave, then brings the same loaner back for the next setup', () => {
    const state = createMarket();
    const cannon = state.ferry.cannon;
    expect(sail(state)).toBe(false);
    expect(startMarketWave(state)).toBe(true);
    expect(sail(state)).toBe(true);
    expect(sail(state)).toBe(false);
    advance(state, CROSSING_TICKS / 2);
    expect(ferryPosition(state)).toEqual({ x: 480, y: 272 });
    advance(state, CROSSING_TICKS / 2);
    expect(ferryPosition(state)).toEqual(BERTHS.far);
    expect(canSail(state)).toBe(false);
    expect(sail(state)).toBe(false);
    advance(state, secondsToTicks(15));
    expect(state.phase).toBe('setup');
    expect(state.ferry.cannon).toBe(cannon);
    expect(ferryPosition(state)).toEqual(BERTHS.near);
    expect(canSail(state)).toBe(false);
    expect(startMarketWave(state)).toBe(true);
    expect(sail(state)).toBe(true);
  });

  it('stays silent for the whole crossing even as a ready gun would have fired', () => {
    const state = createMarket();
    startMarketWave(state);
    advance(state, 150);
    const docked = structuredClone(state);
    sail(state);
    for (let i = 0; i < CROSSING_TICKS; i++) {
      tickMarket(state);
      expect(state.shots.some(shot => shot.tower === 'cannon')).toBe(false);
    }
    advance(docked, CROSSING_TICKS);
    expect(docked.ferry.cannon.kills).toBeGreaterThan(0);
    expect(state.ferry.cannon.kills).toBe(0);
    expect(state.ferry.berth).toBe('far');
  });

  it('keeps the firing clock running across departure and arrival, without a free shot', () => {
    const state = createMarket();
    startMarketWave(state);
    advance(state, 168);
    expect(state.shots[0].from).toEqual(BERTHS.near);
    expect(sail(state)).toBe(true);
    expect(state.ferry.cannon.cooldownTicks).toBe(120);
    advance(state, 90);
    expect(state.ferry.berth).toBe('far');
    expect(state.ferry.cannon.cooldownTicks).toBe(30);
    // Put a surviving Hound in far range before the reload is over.
    state.enemies[0].distance = 1070;
    advance(state, 29);
    expect(state.ferry.cannon.cooldownTicks).toBe(1);
    tickMarket(state);
    expect(state.shots[0].from).toEqual(BERTHS.far);
  });

  it('allows a single land support on a marked pad during setup, with real tar slows', () => {
    const state = createMarket();
    expect(setSupport(state, state.ferry.cannon.cell, 'musketeer')).toBe(false);
    for (const site of LAND_SITES) expect(setSupport(state, site, 'musketeer')).toBe(true);
    expect(setSupport(state, LAND_SITES[0], 'tarpit')).toBe(true);
    expect(state.towers.map(t => t.type)).toEqual(['cannon', 'tarpit']);
    startMarketWave(state);
    expect(setSupport(state, LAND_SITES[3], 'musketeer')).toBe(false);
    advance(state, secondsToTicks(2));
    expect(state.enemies.some(e => e.slow > 0)).toBe(true);
  });

  it('keeps the shore reload through repeated taps, moves and a change of mind', () => {
    const state = createMarket();
    const support = state.towers[1];
    support.cooldownTicks = 17;
    const before = structuredClone(state);
    setSupport(state, LAND_SITES[3], 'musketeer');
    expect(state).toEqual(before);
    setSupport(state, LAND_SITES[0], 'tarpit');
    expect(state.towers.find(t => t.type === 'tarpit')?.cooldownTicks).toBe(17);
    setSupport(state, LAND_SITES[3], 'musketeer');
    expect(state).toEqual(before);
  });

  it('replays the entire fight, including every shot, with no leaks for well-timed departures', () => {
    const run = play([6, 8, 12]);
    expect(run.state.phase).toBe('won');
    expect(run.lives).toEqual([MARKET_LIVES, MARKET_LIVES, MARKET_LIVES]);
    expect(play([6, 8, 12])).toEqual(run);
    expect(sail(run.state)).toBe(false);
  });

  it('punishes ignoring the boat, rushing off, or reversing the second and third departures', () => {
    for (const plan of [[null, null, null], [0, 0, 0], [6, 12, 8]]) {
      const { state } = play(plan);
      expect(state.phase).toBe('lost');
      expect(sail(state)).toBe(false);
    }
    expect(play([6, 12, 12]).lives).toEqual([5, 2, 2]);
    expect(play([6, 8, 8]).lives).toEqual([5, 5, 3]);
  });
});
