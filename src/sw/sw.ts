// The offline service worker (milestone 32a), built to <base>sw.js by
// scripts/sw-build.ts with this build's version and file list.
//
// - Install: cache the core files in this build’s cache, then skipWaiting.
//   First install reuses content-hashed files already fetched by the page. Painted
//   files use the on-demand cache-first route for hashed assets.
// - Activate: delete this copy's caches from other builds (never another
//   site's or another copy's: rules.ts cachePrefix), then clients.claim.
// - Fetch: the page is network first (a new deploy that answers 200 shows
//   on the next open) with this build's cached page as the fallback when
//   the network fails, answers not ok, or takes over PAGE_TIMEOUT_MS;
//   files under assets/ have content-hashed names and are cache first; other
//   files in scope (manifest, icons) are network first. Anything else
//   passes through (rules.ts).
//
// Why old and new files never mix: each cache holds exactly one build, put
// there at install and never overwritten by a network page, so the fallback
// page and the assets it names come from the same build. Online, the page
// comes from the network and names only its own hashed files; a hashed name
// always means the same bytes, so a cache hit is never a wrong file. A
// hashed file in no cache (an old tab after an update) goes to the network,
// and whatever it answers is returned.
import { cacheName, isOldCache, PAGE_TIMEOUT_MS, PREFETCH_3D, requestKind } from './rules';

declare const __SW_VERSION__: string;
declare const __SW_PRECACHE__: string[];
/** Milestone 65, "Offline": this build's 3D files and the tower bar's pictures from Painted (scripts/sw-build.ts), fetched in the background when a 3D player's page asks. */
declare const __SW_LOOK3D__: string[];

// Minimal worker types: the project's lib is DOM, which lacks them, and the
// WebWorker lib cannot be mixed into the same program.
interface ExtendableEvent extends Event {
  waitUntil(p: Promise<unknown>): void;
}
interface FetchEvent extends ExtendableEvent {
  readonly request: Request;
  respondWith(r: Response | Promise<Response>): void;
}
interface ExtendableMessageEvent extends ExtendableEvent {
  readonly data: unknown;
}
interface WorkerScope {
  registration: { scope: string; active: ServiceWorker | null };
  skipWaiting(): Promise<void>;
  clients: { claim(): Promise<void> };
  addEventListener(type: 'install' | 'activate', fn: (e: ExtendableEvent) => void): void;
  addEventListener(type: 'fetch', fn: (e: FetchEvent) => void): void;
  addEventListener(type: 'message', fn: (e: ExtendableMessageEvent) => void): void;
}

const sw = self as unknown as WorkerScope;
const scope = sw.registration.scope;
const CACHE = cacheName(scope, __SW_VERSION__);

sw.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(__SW_PRECACHE__.map((path) => {
        const reuse = !sw.registration.active && path.startsWith('assets/');
        return new Request(new URL(path, scope).href, { cache: reuse ? 'force-cache' : 'reload' });
      })))
      .then(() => sw.skipWaiting()),
  );
});

sw.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((n) => isOldCache(n, scope, CACHE)).map((n) => caches.delete(n))))
      .then(() => sw.clients.claim()),
  );
});

/**
 * Network first, with this build's cached copy of `fallbackUrl` when the
 * network fails, answers not ok (an outage's 404 or 5xx), or takes longer
 * than PAGE_TIMEOUT_MS (a hanging connection). With no cached copy it waits
 * for the network whatever it does. The network answer is never cached.
 */
async function networkFirst(req: Request, fallbackUrl: string): Promise<Response> {
  // no-cache revalidates with the server, so a new deploy is never hidden
  // behind the HTTP cache's max-age.
  const network = fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' });
  const cached = await (await caches.open(CACHE)).match(fallbackUrl);
  if (!cached) return network;
  network.catch(() => undefined); // a late failure after the fallback is not an error
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((r) => {
    timer = setTimeout(() => r(null), PAGE_TIMEOUT_MS);
  });
  try {
    const res = await Promise.race([network, timeout]);
    return res && res.ok ? res : cached;
  } catch {
    return cached;
  } finally {
    clearTimeout(timer);
  }
}

/** 3D files the background fetch is downloading now, by URL: a page request for one waits for it instead of downloading it again. */
const prefetching = new Map<string, Promise<boolean>>();

async function cacheFirst(req: Request): Promise<Response> {
  const cache = await caches.open(CACHE);
  // A module request can carry a different Origin header than install's
  // precache request (Vite serves Vary: Origin). These same-origin static
  // files are identified by their full, content-hashed URL.
  const hit = await cache.match(req, { ignoreVary: true });
  if (hit) return hit;
  if (await prefetching.get(req.url)) {
    const fetched = await cache.match(req, { ignoreVary: true });
    if (fetched) return fetched;
  }
  const res = await fetch(req);
  if (res.ok) await cache.put(req, res.clone());
  return res;
}

let prefetch3d: Promise<void> | undefined;

/**
 * Milestone 65, "Offline" (Kyle, 2026-12-08): fetch this build's 3D files (and the tower pictures)
 * into the cache one at a time, skipping those already there, so a 3D
 * player's Home Screen app plays every board offline. Once per worker; a
 * failed file is skipped without a word (the game's fallback still holds).
 */
function prefetchLook3d(): Promise<void> {
  prefetch3d ??= (async () => {
    const cache = await caches.open(CACHE);
    for (const path of __SW_LOOK3D__) {
      const url = new URL(path, scope).href;
      if (await cache.match(url, { ignoreVary: true })) continue;
      const done = fetch(url, { credentials: 'same-origin' })
        .then(async (res) => {
          if (!res.ok) return false;
          await cache.put(url, res);
          return true;
        })
        .catch(() => false);
      prefetching.set(url, done);
      await done;
      prefetching.delete(url);
    }
  })().catch(() => undefined);
  return prefetch3d;
}

sw.addEventListener('message', (event) => {
  const data = event.data as { type?: unknown } | null;
  if (data?.type === PREFETCH_3D) event.waitUntil(prefetchLook3d());
});

sw.addEventListener('fetch', (event) => {
  const req = event.request;
  const kind = requestKind(req, scope);
  if (kind === 'pass') return;
  if (kind === 'page') event.respondWith(networkFirst(req, scope));
  else if (kind === 'hashed') event.respondWith(cacheFirst(req));
  else event.respondWith(networkFirst(req, req.url));
});
