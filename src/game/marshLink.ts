// A development-only link to a marsh level (docs/SCOPE-v5.md, "The Marsh
// Causeway", step 1): `?marsh=86` to `?marsh=95` opens that level directly in
// the look the visit plays in (add `&look=3d` or `&look=classic`), for
// pictures and play while the chapter is not on the campaign road. Only in
// Vite development (`npm run dev`): a built game ignores it. Nothing is saved
// (GameStartData.privateLink).
import { MARSH_LEVELS, type MarshLevel } from '../sim';

export function marshSelection(search: string, dev = import.meta.env.DEV): MarshLevel | undefined {
  if (!dev) return undefined;
  const id = new URLSearchParams(search).get('marsh');
  return MARSH_LEVELS.find(level => String(level.id) === id);
}
