import { expect, it } from 'vitest';
import { botGood, runBot } from './bots';
import { levelStars } from './campaignProgress';
import { createGame, startWave, tick } from './game';
import { SALT_LEVELS } from './saltLevels';
import { SURGE_TICKS, tideGate, tidePace } from './tide';

it('changes sluices between waves, respects flight and never floods the following wave', () => {
  const state = createGame({ level: SALT_LEVELS[2] });
  const first = tideGate(state)!;
  expect(startWave(state).ok).toBe(true);
  tick(state);
  const walker = { ...state.enemies[0], distance: first.from };
  expect(tidePace(state)).toBeUndefined();
  state.lastSpecialTick = state.tick;
  const pace = tidePace(state)!;
  expect(pace(walker)).toBe(0.35);
  expect(pace({ ...walker, type: 'harpy' })).toBe(1);
  expect(pace({ ...walker, distance: first.to + 1 })).toBe(1);
  expect(tidePace({ ...state, wave: 2, waveTick: 0, tick: state.tick + 1 })).toBeUndefined();
  expect(tideGate({ ...state, phase: 'setup' })!.index).toBe(1);
  expect(tideGate({ ...state, waveTick: SURGE_TICKS, tick: state.tick + SURGE_TICKS })!.remaining).toBe(0);
});

it.each(SALT_LEVELS)('has an unassisted path through crossing $id', level => {
  const { state, refused } = runBot(createGame({ level }), botGood);
  expect(refused).toBe(0);
  expect(state.cheated).toBeFalsy();
  expect(state.phase).toBe('won');
  expect(levelStars(state)).toBe(3);
});
