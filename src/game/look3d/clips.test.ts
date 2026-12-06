import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TICKS_PER_SECOND, TOWER_DEFS } from '../../sim';
import { clipSeconds } from './glb';
import { TOWER_KINDS } from './tables';

const kind = TOWER_KINDS.longbow!;
// Both archers of the figure study (milestone 61b) are held to the same clips and timing.
describe.each(['longbow-archer.glb', 'longbow-archer-realistic.glb'])('the clips of %s as built', (file) => {
  const archer = clipSeconds(readFileSync(new URL(`../../../assets/art-3d/${file}`, import.meta.url)));

  // Verifier finding 3 (milestone 60): the clips were played 3 to 4 times faster than made.
  it.each([[kind.clips.draw, kind.drawTicks], [kind.clips.loose, kind.looseTicks], [kind.clips.reload, kind.reloadTicks]] as const)(
    '%s is played at the speed it was made (within 10%%)', (name, ticks) => {
      const made = archer.get(name)! * TICKS_PER_SECOND;
      expect(ticks / made).toBeGreaterThan(0.9);
      expect(ticks / made).toBeLessThan(1.1);
    });

  it('one draw, loose and reload fills the Longbow\'s firing interval', () => {
    const interval = TICKS_PER_SECOND / TOWER_DEFS.longbow.base.fireRate;
    expect(kind.drawTicks + kind.looseTicks + kind.reloadTicks).toBe(interval);
    expect(TOWER_DEFS.longbow.upgraded.fireRate).toBe(TOWER_DEFS.longbow.base.fireRate);
  });

  it('has every clip the view plays', () => {
    expect([...archer.keys()].sort()).toEqual(Object.values(kind.clips).sort());
  });
});
