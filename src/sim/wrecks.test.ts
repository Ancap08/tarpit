import { expect, it } from 'vitest';
import { useSpecial } from './actions';
import { botGood, runBot } from './bots';
import { levelStars } from './campaignProgress';
import { createGame, startWave, tick } from './game';
import { cellCenter, isBuildableTerrain } from './grid';
import { WRECK_LEVELS } from './wreckLevels';
import { DECK_TICKS, gunClock, salvage } from './wrecks';

it('requires a valid cast and grants one nine-second gun per wave without changing the build inventory', () => {
  const level = WRECK_LEVELS[0], state = createGame({ level });
  const [red, blue] = level.wrecks!;
  expect(startWave(state).ok).toBe(true);
  expect(useSpecial(state, 'keg', { x: -1, y: 0 }).ok).toBe(false);
  expect(state.salvage).toBeUndefined();
  const gold = state.gold;
  expect(useSpecial(state, 'keg', cellCenter(red)).ok).toBe(true);
  expect(state.gold).toBe(gold);
  expect(state.towers).toEqual([]);
  expect(gunClock(state)).toBe(DECK_TICKS);
  salvage(state, cellCenter(blue));
  expect(state.salvage?.gun.cell).toEqual(red);
  let shots = 0;
  for (let i = 0; i < DECK_TICKS; i++) {
    tick(state);
    shots += state.shots.length;
  }
  expect(shots).toBeGreaterThan(0);
  expect(gunClock(state)).toBe(0);
  for (let i = 0; i < 90; i++) {
    tick(state);
    expect(state.shots).toEqual([]);
  }
  state.wave++;
  salvage(state, cellCenter(blue));
  expect(state.salvage?.gun.cell).toEqual(blue);
  expect(gunClock(state)).toBe(DECK_TICKS);
});

it.each(WRECK_LEVELS)('keeps every free cell on $id and can be won without cheats', level => {
  const game = createGame({ level });
  for (const cell of level.wrecks!) expect(isBuildableTerrain(cell, game.map)).toBe(false);
  const { state, refused } = runBot(game, botGood);
  expect(state.phase).toBe('won');
  expect(levelStars(state)).toBe(3);
  expect(refused).toBe(0);
  expect(state.cheated).toBeFalsy();
});
