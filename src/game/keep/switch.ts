import { isTierBoard, type TierMapId } from '../../sim/map';
import { KEEP_LEVELS, type KeepLevel } from '../../sim/keepLevels';

/**
 * The original exhibition is still used by the Keep art and rule checks. Only
 * levels on the Old Keep open here: level 31 is played on the citadel, which
 * has no Keep art (docs/SCOPE-v5.md, "The citadel, tier one").
 */
export function keepSelection(search: string) {
  const id = new URLSearchParams(search).get('keep');
  const level = KEEP_LEVELS.find(level => level.map === 'keep' && String(level.id) === id);
  return id === '1' || level ? { level } : undefined;
}

/**
 * Steps T1 and T2 of the citadel's tiers: ?keep= with the number of a level on an upper tier (32 to 34) opens that
 * level on its own board, in the look the visit plays in (3D, or Classic), as the campaign's card does. It is not the
 * Old Keep's exhibition (keepSelection gives nothing for it).
 */
export function tierSelection(search: string) {
  const id = new URLSearchParams(search).get('keep');
  return KEEP_LEVELS.find((level): level is KeepLevel & { map: TierMapId } => isTierBoard(level.map) && String(level.id) === id);
}

/** The Citadel is part of the normal campaign. It still requires passes through 30.
 * Review links and owner privileges do not control the released level list. */
export const PUBLIC_ACT_FOUR = true;

/** Preserve the original exhibition's renderer and sound switches. */
export function actThreeEnabled(search: string, owner: boolean): boolean {
  return owner || new URLSearchParams(search).get('act3') === '1';
}

/** The build includes only the released chapter pages. Exhibition links stay separate. */
export function campaignAccess(gated: boolean) {
  return gated ? 'preview' as const : false;
}
