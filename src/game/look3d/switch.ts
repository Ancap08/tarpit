// Milestone 60: the 3D look is a spike reached by URL only (?look=3d). It is
// never stored and never offered on the title. This file is the only part of
// the look in the main bundle; everything else loads in its own chunk.

/** True when the page was opened with ?look=3d. */
export function look3dRequested(search: string): boolean {
  return new URLSearchParams(search).get('look') === '3d';
}

export type Look3dModule = typeof import('./index');
