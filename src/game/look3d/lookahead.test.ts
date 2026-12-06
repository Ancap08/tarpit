import { describe, expect, it } from 'vitest';
import { buildTower, cellKey, createGame, startWave, tick, type GameEvent, type GameState } from '../../sim';
import { Lookahead, type ComingShot } from './lookahead';
import { SPIKE_LEVEL } from './scenario';

const AHEAD = 19;
const CELLS = [{ col: 3, row: 5 }, { col: 6, row: 4 }, { col: 11, row: 5 }, { col: 14, row: 9 }, { col: 19, row: 10 }, { col: 22, row: 8 }];

function begin(): GameState {
  const state = createGame({ level: SPIKE_LEVEL });
  for (const cell of CELLS) expect(buildTower(state, cell, 'longbow').ok).toBe(true);
  expect(startWave(state).ok).toBe(true);
  return state;
}

describe('the spike scenario (milestone 60)', () => {
  it('is Meadow with Goblins only and the Longbow only', () => {
    expect(SPIKE_LEVEL.map).toBe('meadow');
    expect(SPIKE_LEVEL.allowedTowers).toEqual(['longbow']);
    expect(SPIKE_LEVEL.allowedSpecials).toEqual([]);
    expect(new Set(SPIKE_LEVEL.waves.flatMap((wave) => wave.groups.map((group) => group.type)))).toEqual(new Set(['goblin']));
    const state = createGame({ level: SPIKE_LEVEL });
    expect([state.map.id, state.gold, state.phase]).toEqual(['meadow', 240, 'setup']);
  });
});

describe('the shot lookahead (milestone 60)', () => {
  it('announces every shot once, 19 ticks before the sim fires it, with the same target and point', () => {
    const state = begin();
    const lookahead = new Lookahead(AHEAD);
    const coming = new Map<string, ComingShot>();
    let fired = 0, foreseen = 0;
    for (let i = 0; i < 2400 && state.phase === 'wave'; i++) {
      tick(state);
      for (const shot of state.shots) {
        fired++;
        const said = coming.get(`${state.tick}:${cellKey(shot.cell)}`);
        if (!said) continue;
        foreseen++;
        expect(said.to).toEqual(shot.to);
        expect(said.targetId).toBe(shot.targetId);
      }
      for (const shot of lookahead.afterTick(state)) {
        const key = `${shot.tick}:${cellKey(shot.cell)}`;
        expect(coming.has(key)).toBe(false);
        // The first look sees the whole window at once; after it, exactly one tick is added a tick.
        if (i >= AHEAD) expect(shot.tick).toBe(state.tick + AHEAD);
        else expect(shot.tick).toBeGreaterThan(state.tick);
        coming.set(key, shot);
      }
    }
    expect(fired).toBeGreaterThan(90);
    // Only shots in the first 19 ticks after the lookahead starts can be missed.
    expect(fired - foreseen).toBeLessThanOrEqual(CELLS.length);
  });

  it('leaves the game alone: the event record is the same with and without it', () => {
    const record = (watch: boolean): string => {
      const state = begin();
      const lookahead = new Lookahead(AHEAD);
      const events: GameEvent[][] = [];
      for (let i = 0; i < 1500; i++) {
        tick(state);
        if (watch) lookahead.afterTick(state);
        events.push(state.events);
      }
      return JSON.stringify([events, state]);
    };
    expect(record(true)).toBe(record(false));
  });

  it('recomputes the future when the player acts', () => {
    const state = createGame({ level: SPIKE_LEVEL });
    expect(buildTower(state, CELLS[0], 'longbow').ok).toBe(true);
    startWave(state);
    const lookahead = new Lookahead(AHEAD);
    const said = new Set<string>();
    let late = 0;
    for (let i = 0; i < 900; i++) {
      tick(state);
      for (const shot of state.shots) if (!said.has(`${state.tick}:${cellKey(shot.cell)}`)) late++;
      if (i === 400) {
        expect(buildTower(state, CELLS[1], 'longbow').ok).toBe(true);
        lookahead.onEvents(state.events);
      }
      for (const shot of lookahead.afterTick(state)) said.add(`${shot.tick}:${cellKey(shot.cell)}`);
    }
    expect(late).toBeLessThanOrEqual(2);
  });
});
