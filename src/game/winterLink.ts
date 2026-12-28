// Hard Winter, step 1 (docs/SCOPE-v5.md): a development-only link that opens
// one of levels 76 to 85 directly, for pictures and play, while the chapter
// is not on the campaign road. `?winter=76` on Vite's development server
// opens level 76 in the look chosen (3D by default; add `&look=classic` for
// Classic). The release and chapters builds ignore it: outside development
// this returns nothing, so no level is reachable through it.
import { WINTER_LEVELS, type LevelDef } from '../sim';

/** The winter level `?winter=<id>` names, on the development server only. */
export function winterLinkLevel(search: string): LevelDef | undefined {
  if (!import.meta.env.DEV) return undefined;
  const id = new URLSearchParams(search).get('winter');
  return id === null ? undefined : WINTER_LEVELS.find(level => String(level.id) === id);
}
