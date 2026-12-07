// Milestone 63: the cast track's every-enemy review scenario.
import type { EnemyType, FieldMapId, GroupDef, LevelDef } from '../../sim';
import { CAST_LEVEL } from './castScenario';
import { ENEMY_KINDS } from './tables';

/**
 * How many of each enemy a wave of the every-enemy scenario sends, seconds
 * between them, and the first wave that sends it: the small ones in files,
 * the great ones alone, and a boss only in its own late wave (one that gets
 * through costs 5 or 10 of the 20 lives).
 */
const PARADE: readonly [EnemyType, number, number, number?][] = [
  ['goblin', 10, 0.6], ['wolf', 8, 0.5], ['shieldbearer', 6, 0.9], ['harpy', 6, 0.8], ['troll', 2, 4], ['boss', 1, 1, 3], ['grumblemaw', 1, 1, 4],
];
const WAVES = 4;

/**
 * Milestone 63: the six-tower scenario with every enemy the look can draw
 * (tables.ts), one kind after another: the small ones and the Troll in every
 * wave, Grumblefoot in the third, Grumblemaw in the fourth. Reached with
 * ?look=3d&enemies=all; a review scenario, not a campaign level.
 */
export function paradeLevel<M extends FieldMapId>(map: M): LevelDef & { map: M } {
  const waves = Array.from({ length: WAVES }, (_, wave) => {
    const groups: GroupDef[] = [];
    let delay = 0;
    for (const [type, count, interval, only] of PARADE) {
      if (!ENEMY_KINDS[type] || (only !== undefined && only !== wave + 1)) continue;
      groups.push({ type, count, interval, delay });
      delay += count * interval + 1.5;
    }
    return { groups };
  });
  return { ...CAST_LEVEL, id: 63, map, startGold: 6000, waves };
}
