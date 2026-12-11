// Milestone 60: the 3D look began as a spike reached by URL only (?look=3d),
// which still opens its review scenario. Milestone 65: 3D is also the
// title's third look and the default (skin/look.ts); a visit that plays in
// 3D by the stored choice or the default gets the campaign, the new
// interface and layout A. This file is the only part of the look in the
// main bundle; everything else loads in its own chunk.
import type { StorageLike } from '../highScore';
import { tierSelection } from '../keep/switch';
import { LookStore } from '../skin/look';

/** True when the page was opened with ?look=3d (the review scenario, as before). */
export function look3dRequested(search: string): boolean {
  return new URLSearchParams(search).get('look') === '3d';
}

/**
 * Milestone 65: true when this visit plays in 3D by the stored choice or by
 * the default, not by the address. A direct Old Keep link (?keep=) is not; a ?keep= link to a level on an upper
 * tier of the citadel (steps T1 and T2) plays in the look chosen, as the campaign does.
 */
export function look3dChosen(search: string, storage: () => StorageLike | undefined | null): boolean {
  if (new URLSearchParams(search).has('keep') && !tierSelection(search)) return false;
  const store = new LookStore(storage, search);
  return !store.fromAddress && store.get() === '3d';
}

let chosen: boolean | undefined;

/** look3dChosen for this page, read once: the interface and the canvas are chosen at load, and a change of look on the title reloads the page. */
export function playsIn3d(): boolean {
  if (chosen === undefined) {
    chosen = typeof location !== 'undefined' && look3dChosen(location.search, () => {
      try {
        return window.localStorage;
      } catch {
        return undefined;
      }
    });
  }
  return chosen;
}

/**
 * Milestone 63: ?layout=a asks for the floating layout on a phone on its
 * side (layout.ts floatingLandscape). Milestone 65: a visit in 3D by choice
 * gets it without asking; any ?layout= value still decides.
 */
export function floatingRequested(search: string): boolean {
  const layout = new URLSearchParams(search).get('layout');
  return layout === null ? playsIn3d() : layout === 'a';
}

export type Look3dModule = typeof import('./index');
