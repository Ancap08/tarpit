// Milestone 63, the world half: review switches in the URL, stored nowhere.
// Each step of the milestone can be turned back to the look before it, so a
// before and an after come from one build: ?look=3d&was=lighting,ground
// shows the old light and the old ground. Bloom and the colour grade are
// the other way round: off unless asked for with &grade=1, until Kyle's
// iPhone says they stay.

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
}

export const WORLD: World = { lighting: true, ground: true, motion: true, grade: false };

/** The world a page's query asks for. Names not on the list are ignored. */
export function parseWorld(search: string): World {
  const params = new URLSearchParams(search);
  const was = new Set((params.get('was') ?? '').split(','));
  const world = { ...WORLD, grade: params.get('grade') === '1' };
  for (const step of WORLD_STEPS) if (was.has(step)) world[step] = false;
  return world;
}
