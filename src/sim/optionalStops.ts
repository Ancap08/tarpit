// Optional stops (docs/SCOPE-v5.md, "The King's Wood", step S): a rule so a
// side adventure can never block the main road. An optional stop has an ID
// in the reserved range 1001 to 1999 and names the main level that opens
// it. It is never part of the main road's lock chain, Next never leads into
// one and "first unpassed stop" ignores it (src/game/ui/campaignMap.ts). Its
// stars live in the same version 2 save under its own ID, with the same
// best-star and owner rules (campaignProgress.ts keeps every ID it does not
// know, so an older build's rewrite keeps them too). No side level is built
// yet, so the production list is empty; tests pass sample stops.
import type { CampaignProgress } from './campaignProgress';

export const OPTIONAL_STOP_FIRST = 1001;
export const OPTIONAL_STOP_LAST = 1999;

export interface OptionalStop {
  /** Permanent, in OPTIONAL_STOP_FIRST to OPTIONAL_STOP_LAST. */
  readonly id: number;
  /** The main-road level whose pass opens this stop. */
  readonly openedBy: number;
}

/** The optional stops this build knows. None is built yet (step S is the rule alone). */
export const OPTIONAL_STOPS: readonly OptionalStop[] = [];

/** True for an ID in the reserved optional range, whether or not this build knows the stop. */
export function isOptionalStopId(id: number): boolean {
  return Number.isSafeInteger(id) && id >= OPTIONAL_STOP_FIRST && id <= OPTIONAL_STOP_LAST;
}

/** The stop with `id` in `stops`, if this build knows it. */
export function optionalStop(id: number, stops: readonly OptionalStop[] = OPTIONAL_STOPS): OptionalStop | undefined {
  return isOptionalStopId(id) ? stops.find(stop => stop.id === id) : undefined;
}

/**
 * An optional stop is open once the level that opens it has a pass (any
 * stars, a zero-star win included), or always for the owner. Its own result
 * never opens anything.
 */
export function optionalStopOpen(progress: CampaignProgress, stop: OptionalStop, owner = false): boolean {
  return owner || progress[stop.openedBy] !== undefined;
}

/**
 * What is wrong with a list of optional stops, given the main road's level
 * IDs: an ID outside the range or repeated, or an opener that is not a main
 * level. Empty when the list is sound.
 */
export function optionalStopErrors(stops: readonly OptionalStop[], mainIds: readonly number[]): string[] {
  const errors: string[] = [];
  const seen = new Set<number>();
  for (const stop of stops) {
    if (!isOptionalStopId(stop.id)) errors.push(`${stop.id}: outside ${OPTIONAL_STOP_FIRST} to ${OPTIONAL_STOP_LAST}`);
    if (seen.has(stop.id)) errors.push(`${stop.id}: repeated`);
    seen.add(stop.id);
    if (isOptionalStopId(stop.openedBy) || !mainIds.includes(stop.openedBy)) errors.push(`${stop.id}: opened by ${stop.openedBy}, not a main level`);
  }
  return errors;
}
