// The campaign with the Act Three switch on: levels 1 to 20, Act Three, then
// the Old Keep (Act Four). The Keep's numbers do not follow on from Act
// Three's, so specs count along this list, not along the integers.
import { ACT_THREE_LEVELS, LEVELS } from '../src/sim';
import { KEEP_LEVELS } from '../src/sim/keepLevels';

/** Every level id in the order it is played. */
export const CAMPAIGN_IDS: readonly number[] = [...LEVELS, ...ACT_THREE_LEVELS, ...KEEP_LEVELS].map(level => level.id);
export const ACT_THREE_IDS: readonly number[] = ACT_THREE_LEVELS.map(level => level.id);
export const KEEP_IDS: readonly number[] = KEEP_LEVELS.map(level => level.id);
/** The Keep's nth level, counted from 1. */
export const keepId = (n: number): number => KEEP_LEVELS[n - 1].id;
/** The finale, level 35: on the citadel's tier five since step T3 (no level is played on the Old Keep). */
export const FINALE: number = KEEP_LEVELS[4].id;
/**
 * A level played on the Old Keep, if any. Since step T3 there is none, and the Old Keep's Act Four siege
 * presentation (painted siege art, siege screens and camera, road banners, siege sounds) has no route: the
 * exhibition (?keep=1) draws the older look without it. Checks of that presentation skip with NO_OLD_KEEP.
 */
export const OLD_KEEP_LEVEL: number | undefined = KEEP_LEVELS.find(level => level.map === 'keep')?.id;
export const NO_OLD_KEEP = 'no level is on the Old Keep since citadel step T3, so its siege presentation has no route';
/** The last level before the Keep opens. */
export const LAST_BEFORE_KEEP = CAMPAIGN_IDS[CAMPAIGN_IDS.indexOf(KEEP_IDS[0]) - 1];

/** A stars table for the first `count` levels of the campaign, in play order. */
export function wonThrough<S extends number>(count: number, stars: (index: number, id: number) => S): Record<number, S> {
  return Object.fromEntries(CAMPAIGN_IDS.slice(0, count).map((id, index) => [id, stars(index, id)]));
}
/** How many levels are won when everything up to and including `id` is. */
export const countThrough = (id: number): number => CAMPAIGN_IDS.indexOf(id) + 1;
