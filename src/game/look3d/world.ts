// Milestone 63, the world half: review switches in the URL, stored nowhere.
// Each step of the milestone can be turned back to the look before it, so a
// before and an after come from one build: ?look=3d&was=lighting,ground
// shows the old light and the old ground; &grade=0 shows the picture
// without bloom and the colour grade (which Kyle kept after reading his
// iPhone's frame times with and without them).
import type { Quality } from './gauge';

export const WORLD_STEPS = ['lighting', 'ground', 'motion'] as const;
export type WorldStep = (typeof WORLD_STEPS)[number];

export interface World {
  /** The lower, warmer sun, the light from behind and the brighter night. */
  lighting: boolean;
  /** Worn road edges, grass tufts and colour variation. */
  ground: boolean;
  /** Swaying trees and grass, smoke from the town. */
  motion: boolean;
  /** Bloom and the colour grade (full setting only). */
  grade: boolean;
  /** The full-bleed study: 1, the picture runs to the page's left and right edges (?bleed=1); 2, it fills the whole page behind the interface (?bleed=2). */
  bleed: 0 | 1 | 2;
  /** This visit's device was measured too slow with the grade on: it is left off until the setting is put back to auto. */
  tooSlowForGrade: boolean;
}

export const WORLD: World = { lighting: true, ground: true, motion: true, grade: true, bleed: 0, tooSlowForGrade: false };

/** The world a page's query asks for. Names not on the list are ignored. */
export function parseWorld(search: string): World {
  const params = new URLSearchParams(search);
  const bleed = params.get('bleed');
  const was = new Set((params.get('was') ?? '').split(','));
  const world: World = { ...WORLD, grade: params.get('grade') !== '0', bleed: bleed === '2' ? 2 : bleed === '1' ? 1 : 0 };
  for (const step of WORLD_STEPS) if (was.has(step)) world[step] = false;
  return world;
}

/** What a view is drawing, as far as the speed gauge can change it. */
export interface Load {
  quality: Quality;
  graded: boolean;
}

/**
 * One step down for a device measured too slow (gauge.ts gives the
 * verdict). Bloom and the grade go first: they cost the most for the least
 * a player would miss, and the board keeps its shadows, its trees and its
 * sharpness. Only a device still too slow without them is given the light
 * setting.
 */
export function stepDown(now: Load): Load {
  return now.graded ? { quality: now.quality, graded: false } : { quality: 'light', graded: false };
}
