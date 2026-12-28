// Mud Season, step 1 (docs/SCOPE-v5.md): the chapter is not on the campaign
// road yet, so a development-only link opens one of its levels directly, for
// pictures and play: `?mud=96` (96 to 105) on Vite's development server. It
// skips the title and starts the level in the look the visit plays in (3D,
// Classic or Painted, as stored or asked for with &look=), and saves nothing.
// The release and private playtest builds never reach it.
import { MUD_LEVELS, type LevelDef } from '../sim';

/** The Mud Season level a development visit's address asks for, or undefined. */
export function mudLevelLink(search: string): LevelDef | undefined {
  if (!import.meta.env.DEV) return undefined;
  const id = new URLSearchParams(search).get('mud');
  return MUD_LEVELS.find(level => String(level.id) === id);
}
