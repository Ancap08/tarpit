// Harvest Fires, step 1 (docs/SCOPE-v5.md): a development-only link that
// opens one of levels 116 to 125 directly, for stills and play, while the
// chapter is not on the campaign road. `?harvest=116` opens level 116 in the
// Classic drawing, `?harvest=116&view=3d` in the 3D look. A production build
// ignores it (import.meta.env.DEV is false there, so the bundler drops it).
// The game is started as a private link, so it records no stars.
import { HARVEST_LEVELS, type HarvestLevel } from '../sim';

export interface HarvestLink {
  level: HarvestLevel;
  view: '3d' | 'classic';
}

/** The level and look a development link asks for, or undefined. */
export function harvestLink(search: string, dev: boolean): HarvestLink | undefined {
  if (!dev) return undefined;
  const query = new URLSearchParams(search);
  const id = Number(query.get('harvest'));
  const level = HARVEST_LEVELS.find(entry => entry.id === id);
  return level ? { level, view: query.get('view') === '3d' ? '3d' : 'classic' } : undefined;
}
