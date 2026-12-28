import { expect, it } from 'vitest';
import { BEACON_LEVELS } from './beaconLevels';
import { burning, focus, GLOW, hiddenInFog, lights, readyIn, SHIFT, signal } from './beacons';
import { botGood, runBot } from './bots';
import { levelStars } from './campaignProgress';
import { createGame, startWave } from './game';
import { isBuildableTerrain } from './grid';

it('shifts every two seconds, remembers each lit bank for four and resets between waves', () => {
  const state = createGame({ level: BEACON_LEVELS[0] });
  expect(signal(state, 0)).toBe(false);
  expect(startWave(state).ok).toBe(true);
  expect(signal(state, 3)).toBe(false);
  expect(hiddenInFog(state, 144)).toBe(true);
  expect(hiddenInFog(state, 464)).toBe(false);
  expect(signal(state, 0)).toBe(true);
  expect(hiddenInFog(state, 144)).toBe(false);
  expect(readyIn(state)).toBe(120);
  state.tick += SHIFT - 1;
  expect(signal(state, 2)).toBe(false);
  state.tick++;
  expect(signal(state, 2)).toBe(true);
  expect(lights.map((_, i) => burning(state, i))).toEqual([true, true, true]);
  state.tick += GLOW - SHIFT;
  expect(hiddenInFog(state, 464)).toBe(true);
  expect(hiddenInFog(state, 144)).toBe(false);
  expect(hiddenInFog(state, 784)).toBe(false);
  state.wave++;
  expect(focus(state)).toBe(1);
  expect(hiddenInFog(state, 144)).toBe(true);
});

it.each(BEACON_LEVELS)('keeps the lamps on water and allows a three-star defence on $id', level => {
  const game = createGame({ level });
  for (const cell of lights) expect(isBuildableTerrain(cell, game.map)).toBe(false);
  const { state, refused } = runBot(game, botGood);
  expect(state.phase).toBe('won');
  expect(levelStars(state)).toBe(3);
  expect(refused).toBe(0);
  expect(state.cheated).toBeFalsy();
});
