// Milestone 71 verifier: edge cases the implementer's tests do not name.
import { describe, expect, it } from 'vitest';
import { useSpecial } from './actions';
import { createGame, startWave, tick } from './game';
import { findPurse, useQuickHandsHelp } from './helps';
import { LEVELS } from './levels';
import { levelStars } from './campaignProgress';

const l1 = LEVELS.find((l) => l.id === 1)!;

function casting() {
  const s = createGame({ level: l1 });
  startWave(s);
  tick(s);
  const type = s.level!.allowedSpecials[0];
  const point = type === 'keg' ? { x: 100, y: 100 } : s.map.path[1];
  expect(useSpecial(s, type, point)).toMatchObject({ ok: true });
  return { s, type, point };
}

describe('helps edge cases (verifier)', () => {
  it('a restarted level is a new game: the purse and quick hands are available again', () => {
    const a = createGame({ level: l1 });
    expect(findPurse(a).ok).toBe(true);
    const b = createGame({ level: l1 });
    expect(b.purseTick).toBeUndefined();
    expect(findPurse(b)).toMatchObject({ ok: true });
  });

  it('quick hands on the very tick of the cast readies the special, but a second cast waits for the next tick', () => {
    const { s, type, point } = casting();
    expect(findPurse(s).ok).toBe(true);
    expect(useQuickHandsHelp(s)).toMatchObject({ ok: true });
    expect(s.specialCharges).toBe(1);
    expect(useSpecial(s, type, point).ok).toBe(false);
    tick(s);
    expect(useSpecial(s, type, point).ok).toBe(true);
  });

  it('purse and quick hands in one level never mark the game cheated and keep the stars rule', () => {
    const { s } = casting();
    findPurse(s);
    useQuickHandsHelp(s);
    expect(s.cheated).toBe(false);
    expect(levelStars(s)).toBe(0); // not won yet: no stars either way
  });

  it('quick hands refused in setup even while the recharge countdown is still showing', () => {
    const { s } = casting();
    findPurse(s);
    s.phase = 'setup';
    expect(useQuickHandsHelp(s)).toEqual({ ok: false, reason: 'not-in-wave' });
  });
});
