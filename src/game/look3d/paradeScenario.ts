// Milestone 63: the cast track's every-enemy review scenario.
import type { EnemyType, GroupDef, LevelDef, MapId } from '../../sim';
import { CAST_LEVEL } from './castScenario';
import { ENEMY_KINDS } from './tables';

/** How many of each enemy a wave of the every-enemy scenario sends, and seconds between them: the small ones in files, the great ones alone. */
const PARADE: readonly [EnemyType, number, number][] = [
  ['goblin', 10, 0.6], ['wolf', 8, 0.5], ['shieldbearer', 6, 0.9], ['harpy', 6, 0.8], ['troll', 2, 4], ['boss', 1, 1], ['grumblemaw', 1, 1],
];

/**
 * Milestone 63: the six-tower scenario with every enemy the look can draw
 * (tables.ts) in every wave, one kind after another. Reached with
 * ?look=3d&enemies=all; a review scenario, not a campaign level.
 */
export function paradeLevel<M extends MapId>(map: M): LevelDef & { map: M } {
  const groups: GroupDef[] = [];
  let delay = 0;
  for (const [type, count, interval] of PARADE) {
    if (!ENEMY_KINDS[type]) continue;
    groups.push({ type, count, interval, delay });
    delay += count * interval + 1.5;
  }
  return { ...CAST_LEVEL, id: 63, map, startGold: 3000, waves: Array.from({ length: 4 }, () => ({ groups })) };
}
