// Pure rules for the offline service worker (milestone 32a): cache names and
// which requests it handles. sw.ts uses them in the worker; register.ts uses
// shouldRegister on the page. No DOM or worker globals here, so they are unit
// tested in rules.test.ts.

/** How long the page (and manifest, icons) may take before the cached copy is served. */
export const PAGE_TIMEOUT_MS = 3000;
export const KEEP_ASSET_DIR = 'assets/keep/';
export const ACT_THREE_ASSET_DIR = 'assets/act3/';
export const SHOWPIECE_ASSET_DIR = 'assets/showpiece/';
/** Milestone 60: the 3D look's chunk and models, fetched only with ?look=3d. */
export const LOOK3D_ASSET_DIR = 'assets/look3d/';
export const PAINTED_ASSET_DIR = 'assets/painted/';
export const INTER_ASSET_PREFIX = 'assets/fonts/Inter-Latin-Variable-';
export const INTER_LICENSE_PATH = 'assets/fonts/OFL-Inter.txt';

/**
 * Cache Storage is shared by the whole origin (on GitHub Pages, every
 * project site of the account). Each copy of the game owns only the caches
 * named with its own scope path: `tarpit|<scope path>|<version>`, for
 * example `tarpit|/tarpit/|4a6c930af73c`. The closing `|` keeps `/tarpit/`
 * from matching `/tarpit/x/` or `/tarpit-preview/`, and the name of any
 * other site's cache does not start with this.
 */
export function cachePrefix(scope: string): string {
  return `tarpit|${new URL(scope).pathname}|`;
}

/** The cache for one build of the copy at `scope`. `version` is a hash of the built files (scripts/sw-build.ts). */
export function cacheName(scope: string, version: string): string {
  return `${cachePrefix(scope)}${version}`;
}

/** True for a cache that belongs to the copy at `scope` (any build). */
export function isOwnCache(name: string, scope: string): boolean {
  return name.startsWith(cachePrefix(scope));
}

/** True for a cache from another build of the copy at `scope`, which activate deletes. */
export function isOldCache(name: string, scope: string, current: string): boolean {
  return isOwnCache(name, scope) && name !== current;
}

/**
 * How the worker treats a request:
 * - 'page': the page itself (a navigation, the scope root or index.html):
 *   network first, the cached page when offline.
 * - 'hashed': a built file under `<scope>assets/` (content-hashed names):
 *   cache first.
 * - 'other': any other file in scope (manifest, icons): network first.
 * - 'pass': not handled (not GET, another origin, outside the scope, or
 *   sw.js itself); the browser fetches it as if there were no worker.
 */
export type RequestKind = 'page' | 'hashed' | 'other' | 'pass';

export function requestKind(req: { method: string; url: string; mode?: string }, scope: string): RequestKind {
  if (req.method !== 'GET') return 'pass';
  const u = new URL(req.url);
  const s = new URL(scope);
  if (u.origin !== s.origin || !u.pathname.startsWith(s.pathname)) return 'pass';
  const rest = u.pathname.slice(s.pathname.length);
  if (rest === 'sw.js') return 'pass';
  // Chapter frames are documents with their own precached HTML.
  // Falling back to the title here would recursively open the game in a board.
  if (rest !== 'index.html' && rest.endsWith('.html')) return 'other';
  if (req.mode === 'navigate' || rest === '' || rest === 'index.html') return 'page';
  if (rest.startsWith('assets/')) return 'hashed';
  return 'other';
}

/**
 * Register the worker only in a production build and never in the test-only
 * modes (?test=1 freezes time for e2e; ?perf=1 measures frame times).
 */
export function shouldRegister(prod: boolean, search: string): boolean {
  if (!prod) return false;
  const q = new URLSearchParams(search);
  return q.get('test') !== '1' && q.get('perf') !== '1';
}

/** The page's message asking the worker to fetch the 3D files into the on-demand cache (milestone 65, "Offline"). */
export const PREFETCH_3D = 'tarpit:prefetch-3d';

/**
 * Milestone 65 (Kyle, 2026-12-08): the 3D files the worker fetches in the
 * background for a 3D player, from the build's own file list (`files`,
 * relative to the site root): everything under LOOK3D_ASSET_DIR, the chunk
 * first (a game start needs it before any model), then the models by name.
 */
export function look3dPrefetchList(files: readonly string[]): string[] {
  const look3d = files.filter((f) => f.startsWith(LOOK3D_ASSET_DIR) && !f.endsWith('.DS_Store'));
  const chunk = (f: string) => (f.endsWith('.js') ? 0 : 1);
  return [...look3d].sort((a, b) => chunk(a) - chunk(b) || (a < b ? -1 : a > b ? 1 : 0));
}

/**
 * Whether the page asks for the 3D prefetch: only for a visit that plays in
 * 3D, with WebGL 2, a worker controlling the page, and no request to save data.
 */
export function shouldPrefetch3d(page: { plays3d: boolean; webgl2: boolean; controlled: boolean; saveData: boolean }): boolean {
  return page.plays3d && page.webgl2 && page.controlled && !page.saveData;
}

/** The built sharp Painted layout (`assets/painted/layout-<hash>.json`), if the build has one. */
export function sharpLayoutFile(files: readonly string[]): string | undefined {
  return files.find((f) => new RegExp(`^${PAINTED_ASSET_DIR}layout-[\\w-]{8}\\.json$`).test(f));
}

/**
 * Milestone 65, "Offline" (coordinator's ruling, 2026-12-08): the Painted
 * files a 3D game with the new interface draws, the tower pictures of the
 * tower bar (skin/sharp.ts loadSharpIcons): the sharp layout
 * (`assets/painted/layout-<hash>.json`) and each atlas its `-icon` entries
 * name. `layout` is that file's parsed contents, from the build output.
 */
export function look3dPaintedList(files: readonly string[], layout: Record<string, { atlas: string }>): string[] {
  const layoutFile = sharpLayoutFile(files);
  if (!layoutFile) return [];
  const atlases = new Set(Object.entries(layout).filter(([id]) => id.endsWith('-icon')).map(([, entry]) => entry.atlas));
  const sheets = files.filter((f) => [...atlases].some((atlas) => new RegExp(`^${PAINTED_ASSET_DIR}${atlas}-[\\w-]{8}\\.webp$`).test(f)));
  return [layoutFile, ...sheets.sort()];
}

