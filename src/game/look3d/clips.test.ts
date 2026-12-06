import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TICKS_PER_SECOND, TOWER_DEFS } from '../../sim';
import { clipSeconds } from './glb';
import { DRAW_TICKS, LOOSE_TICKS, RELOAD_TICKS } from './view';

const archer = clipSeconds(readFileSync(new URL('../../../assets/art-3d/longbow-archer.glb', import.meta.url)));

describe('the archer clips as built', () => {
  // Verifier finding 3 (milestone 60): the clips were played 3 to 4 times faster than made.
  it.each([['Draw', DRAW_TICKS], ['Loose', LOOSE_TICKS], ['Reload', RELOAD_TICKS]] as const)(
    '%s is played at the speed it was made (within 10%%)', (name, ticks) => {
      const made = archer.get(name)! * TICKS_PER_SECOND;
      expect(ticks / made).toBeGreaterThan(0.9);
      expect(ticks / made).toBeLessThan(1.1);
    });

  it('one draw, loose and reload fills the Longbow\'s firing interval', () => {
    const interval = TICKS_PER_SECOND / TOWER_DEFS.longbow.base.fireRate;
    expect(DRAW_TICKS + LOOSE_TICKS + RELOAD_TICKS).toBe(interval);
    expect(TOWER_DEFS.longbow.upgraded.fireRate).toBe(TOWER_DEFS.longbow.base.fireRate);
  });

  it('has every clip the view plays', () => {
    expect([...archer.keys()].sort()).toEqual(['Draw', 'Idle', 'Loose', 'Ready', 'Reload']);
  });
});
