// Milestone 65, "Offline" (Kyle, 2026-12-08): once the title is shown, a 3D
// player's page asks the service worker to fetch the 3D chunk, every board's
// 3D files and the tower bar's pictures (from Painted) into its on-demand
// cache (src/sw/sw.ts), so a Home Screen app installed before any game plays
// offline in 3D on every board. The page
// only asks; the worker fetches. Nothing runs for a Classic or Painted
// player, without WebGL 2, without a controlling worker, or with save-data;
// nothing waits for it, and a failure is silent.
import { waitForWorkerControl } from './register';
import { PREFETCH_3D, shouldPrefetch3d } from './rules';

let asked = false;

/** WebGL 2 works here: the same check as the 3D look's supported(), with the context given back at once. */
function webgl2Works(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

/** Run `fn` when the page is idle, after the title's first frames (Safari has no requestIdleCallback). */
function whenIdle(fn: () => void): void {
  if (typeof requestIdleCallback === 'function') requestIdleCallback(fn, { timeout: 5000 });
  else setTimeout(fn, 1000);
}

/** Ask once per page, after the title is drawn; `plays3d` is this visit's look (switch.ts playsIn3d). */
export function prefetch3dAfterTitle(plays3d: boolean): void {
  if (asked || !plays3d || !('serviceWorker' in navigator)) return;
  asked = true;
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
  if (saveData) return;
  void waitForWorkerControl().then(() => whenIdle(() => {
    const worker = navigator.serviceWorker.controller;
    if (!shouldPrefetch3d({ plays3d, webgl2: webgl2Works(), controlled: !!worker, saveData })) return;
    worker!.postMessage({ type: PREFETCH_3D });
  })).catch(() => undefined);
}
