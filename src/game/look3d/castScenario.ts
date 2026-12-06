// Milestone 61b: the cast track's review scenario (the boards track owns scenario.ts).
import type { GroupDef, LevelDef, MapId } from '../../sim';
import { SPIKE_LEVEL } from './scenario.ts';

const goblins = (count: number, interval: number, delay = 0): GroupDef => ({ type: 'goblin', count, interval, delay });

/**
 * Milestone 61b: the same board and Goblins with all six towers, every
 * upgrade and the three specials the 3D look draws (the Barricade and the
 * Guards need models of their own). Reached with ?look=3d&towers=all while
 * the towers are being built; it is not a campaign level either.
 */
export const CAST_LEVEL: LevelDef & { map: 'meadow' } = {
  ...SPIKE_LEVEL,
  id: 61,
  // Enough to build one of each tower and take every upgrade.
  startGold: 1500,
  allowedTowers: ['musketeer', 'cannon', 'tarpit', 'longbow', 'mortar', 'firepot'],
  maxTowerLevel: 3,
  allowedSpecials: ['keg', 'tarBarrel', 'fireArrows'],
  // Two files of Goblins from the first wave, so some live to reach every tower.
  waves: Array.from({ length: 8 }, () => ({ groups: [goblins(30, 0.5), goblins(30, 0.5, 0.25)] })),
};

/** The six-tower scenario on a board the look can draw (milestone 62's ?board=). */
export function castLevel<M extends MapId>(map: M): LevelDef & { map: M } {
  return { ...CAST_LEVEL, map };
}
