import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TICKS_PER_SECOND, TOWER_DEFS, TOWER_PATHS } from '../../sim';
import { clipSeconds } from './glb';
import { MIN_PACE, TOWER_KINDS } from './tables';

describe.each([['longbow', 'longbow-archer.glb'], ['musketeer', 'musketeer.glb']] as const)('the clips of the %s (%s) as built', (type, file) => {
  const kind = TOWER_KINDS[type]!;
  const archer = clipSeconds(readFileSync(new URL(`../../../assets/art-3d/${file}`, import.meta.url)));

  // Verifier finding 3 (milestone 60): the clips were played 3 to 4 times faster than made.
  it.each([[kind.clips.draw, kind.drawTicks], [kind.clips.loose, kind.looseTicks], [kind.clips.reload, kind.reloadTicks]] as const)(
    '%s is played at the speed it was made (within 10%%)', (name, ticks) => {
      const made = archer.get(name)! * TICKS_PER_SECOND;
      expect(ticks / made).toBeGreaterThan(0.9);
      expect(ticks / made).toBeLessThan(1.1);
    });

  it('one draw, loose and reload fits the firing interval, and the fastest choice at the quickest pace', () => {
    const cycle = kind.drawTicks + kind.looseTicks + kind.reloadTicks;
    const def = TOWER_DEFS[type], paths = TOWER_PATHS[type];
    expect(cycle).toBeLessThanOrEqual(TICKS_PER_SECOND / Math.max(def.base.fireRate, def.upgraded.fireRate));
    // The Longbow's cycle fills its interval exactly.
    if (type === 'longbow') expect(cycle).toBe(TICKS_PER_SECOND / def.base.fireRate);
    expect(Math.floor(cycle * MIN_PACE)).toBeLessThanOrEqual(Math.round(TICKS_PER_SECOND / Math.max(paths.A.fireRate, paths.B.fireRate)));
  });

  it('has every clip the view plays', () => {
    expect([...archer.keys()].sort()).toEqual(Object.values(kind.clips).sort());
  });
});
