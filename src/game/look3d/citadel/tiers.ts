// The citadel's upper tiers in the 3D look (step T1: level 32; step T2: 33
// and 34): each tier's relief, made once from its board when first asked for.
import { TIER_BOARDS, type TierMapId } from '../../../sim';
import { tierRelief, type TierRelief } from './tierRelief';
import { TIER_TWO } from './tierTwo';

const made = new Map<TierMapId, TierRelief>([['citadel2', TIER_TWO]]);

/** The tier's relief: its lattice, works, taps and what its picture keeps in sight. */
export function tierView(id: TierMapId): TierRelief {
  let found = made.get(id);
  if (!found) made.set(id, found = tierRelief(TIER_BOARDS[id]));
  return found;
}
