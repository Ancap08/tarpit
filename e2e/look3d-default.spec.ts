// Milestone 65: the 3D look as the default (docs/SCOPE-v5.md). A player with
// no stored look gets 3D, the new interface and layout A; a stored Classic
// or Painted choice is kept; the title's choice switches and is stored;
// where 3D cannot be drawn the game plays in Painted; the Old Keep plays;
// the Home Screen start address opens 3D. These pages are live (no
// ?test=1, which stays Classic), so the 3D look draws in software here.
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import { serializeProgress } from '../src/sim';
import { api, press } from './campaign';
import { countThrough, KEEP_IDS, LAST_BEFORE_KEEP, wonThrough } from './campaignOrder';
import { onScreen } from './campaignScreens';
import { waitForFirstScreen } from './title';

/** A phone on its side: the page layout A is for. */
const PHONE = { width: 844, height: 390 };

/** Open `path` with `stored` as the stored look, written once (a reload keeps what the page itself stores). */
async function open(page: Page, path = '/', stored?: string): Promise<void> {
  await page.setViewportSize(PHONE);
  if (stored) {
    await page.addInitScript((look) => {
      if (sessionStorage.getItem('m65-seeded')) return;
      localStorage.setItem('tarpit.look', look);
      sessionStorage.setItem('m65-seeded', '1');
    }, stored);
  }
  await page.goto(path);
  await waitForFirstScreen(page);
}

// A live page (no ?test=1) has the small test API only: the scenes are read directly.
type Title = { uiState(): { look: string; screen: string }; play(): void };
type Game = { modernInterface: boolean; boardLayout: { frame?: unknown }; paintedState(): { active: boolean }; state: { level?: { id: number } } };
const titleLook = (page: Page) => page.evaluate(() => (window.__tarpit!.game.scene.getScene('title') as unknown as Title).uiState().look);
const storedLook = (page: Page) => page.evaluate(() => localStorage.getItem('tarpit.look'));

/** Free play from the title, as [Play] starts it; resolves once the game is drawing in whatever look it started in. */
async function startFreePlay(page: Page): Promise<void> {
  await page.evaluate(() => (window.__tarpit!.game.scene.getScene('title') as unknown as Title).play());
  await page.waitForFunction(() => window.__tarpit!.game.scene.isActive('game'), undefined, { timeout: 90_000 });
}

/** What the game is drawn with. */
function playing(page: Page) {
  return page.evaluate(() => {
    const api = window.__tarpit!;
    const scene = api.game.scene.getScene('game') as unknown as Game;
    return {
      look3d: !!api.look3d?.(),
      painted: scene.paintedState().active,
      newInterface: scene.modernInterface,
      floating: !!scene.boardLayout.frame,
      canvas3d: !!document.querySelector('canvas[data-look="3d"]'),
    };
  });
}

test('a fresh player gets 3D, the new interface and layout A, and nothing is stored for them', { tag: '@smoke3d' }, async ({ page }) => {
  await open(page);
  expect(await titleLook(page)).toBe('3d');
  expect(await storedLook(page)).toBeNull();
  await startFreePlay(page);
  await page.waitForFunction(() => (window.__tarpit!.look3d?.()?.frames ?? 0) > 2, undefined, { timeout: 90_000 });
  expect(await playing(page)).toEqual({ look3d: true, painted: false, newInterface: true, floating: true, canvas3d: true });
  expect(await storedLook(page)).toBeNull();
});

test('a fresh player\'s campaign level is a real level in 3D, not the review scenario', async ({ page }) => {
  await open(page);
  await page.evaluate(() => localStorage.setItem('tarpit.seenBroadsides', JSON.stringify(['opening', 'secondAct', 'ending'])));
  await press(page, 'title:campaign');
  const screen = () => (window.__tarpit!.game.scene.getScene('title') as unknown as Title).uiState().screen;
  await page.waitForFunction(`(${screen})() === 'levelMap' && !!window.__tarpit.uiRects()['title:stop:1']`);
  await press(page, 'title:stop:1');
  await page.waitForFunction(`(${screen})() === 'levelCard' && !!window.__tarpit.uiRects()['title:play']`);
  await press(page, 'title:play');
  // A live page shows level 1's tips first: Got it starts the level.
  await page.waitForFunction(`window.__tarpit.game.scene.isActive('game') || !!window.__tarpit.uiRects()['title:gotIt']`);
  if (await page.evaluate(`(${screen})() === 'levelTips'`)) await press(page, 'title:gotIt');
  await page.waitForFunction(() => (window.__tarpit!.look3d?.()?.frames ?? 0) > 2, undefined, { timeout: 90_000 });
  expect(await page.evaluate(() => (window.__tarpit!.game.scene.getScene('game') as unknown as Game).state.level?.id)).toBe(1);
  expect(await playing(page)).toMatchObject({ look3d: true, newInterface: true, floating: true });
});

for (const look of ['painted', 'classic'] as const) {
  test(`a stored ${look} choice is kept, with today's interface`, async ({ page }) => {
    await open(page, '/', look);
    expect(await titleLook(page)).toBe(look);
    await startFreePlay(page);
    expect(await playing(page)).toMatchObject({ look3d: false, painted: look === 'painted', newInterface: false, canvas3d: false });
    expect(await storedLook(page)).toBe(look);
  });
}

test('?test=1 stays Classic, and ?look= sets the look for one visit only', async ({ page }) => {
  await open(page, '/?test=1');
  expect(await titleLook(page)).toBe('classic');
  await open(page, '/?look=painted');
  expect(await titleLook(page)).toBe('painted');
  expect(await storedLook(page)).toBeNull();
});

test('the title\'s choice switches the look and is stored', async ({ page }) => {
  await open(page);
  // Leaving 3D loads the page again in the chosen look, the old interface with it.
  await Promise.all([page.waitForNavigation(), press(page, 'title:look:painted')]);
  await waitForFirstScreen(page);
  expect(await titleLook(page)).toBe('painted');
  expect(await storedLook(page)).toBe('painted');
  // Between Painted and Classic nothing reloads, as before.
  await press(page, 'title:look:classic');
  expect(await titleLook(page)).toBe('classic');
  expect(await storedLook(page)).toBe('classic');
  // Back to 3D.
  await Promise.all([page.waitForNavigation(), press(page, 'title:look:3d')]);
  await waitForFirstScreen(page);
  expect(await titleLook(page)).toBe('3d');
  expect(await storedLook(page)).toBe('3d');
  await startFreePlay(page);
  await page.waitForFunction(() => (window.__tarpit!.look3d?.()?.frames ?? 0) > 2, undefined, { timeout: 90_000 });
  expect(await playing(page)).toMatchObject({ look3d: true, newInterface: true });
});

test('without WebGL 2 the game plays in Painted, and the choice stays 3D', async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return kind === 'webgl2' ? null : (getContext as (...args: unknown[]) => unknown).call(this, kind, ...rest);
    } as typeof getContext;
  });
  await open(page);
  expect(await titleLook(page)).toBe('3d');
  await startFreePlay(page);
  await page.waitForFunction(() => (window.__tarpit!.game.scene.getScene('game') as unknown as Game).paintedState().active, undefined, { timeout: 60_000 });
  expect(await playing(page)).toMatchObject({ look3d: false, painted: true, canvas3d: false });
  expect(await storedLook(page)).toBeNull();
});

test('a 3D file that fails to load gives Painted', async ({ page }) => {
  // The service worker fetches the 3D files (on-demand cache): the context's route sees its requests too.
  await page.context().route('**/*.glb', (route) => route.abort());
  await open(page);
  await startFreePlay(page);
  await page.waitForFunction(() => (window.__tarpit!.game.scene.getScene('game') as unknown as Game).paintedState().active, undefined, { timeout: 60_000 });
  expect(await playing(page)).toMatchObject({ look3d: false, painted: true, canvas3d: false });
});

test('the Old Keep, which has no 3D yet, plays in Painted with the old interface', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto('/?keep=1');
  await page.waitForFunction(() => !!window.__tarpit?.game.scene.isActive('game') && !!window.__tarpit.keep?.(), undefined, { timeout: 90_000 });
  const keep = await page.evaluate(() => {
    const scene = window.__tarpit!.game.scene.getScene('game') as unknown as Game;
    return { look3d: !!window.__tarpit!.look3d?.(), newInterface: scene.modernInterface };
  });
  expect(keep).toEqual({ look3d: false, newInterface: false });
  expect(await storedLook(page)).toBeNull();
});

test('the Home Screen start address opens the 3D look', async ({ page, baseURL }) => {
  const manifest = await (await page.request.get('/manifest.webmanifest')).json() as { start_url: string; scope?: string };
  expect(manifest.start_url).toBe('./');
  await open(page, new URL(manifest.start_url, `${baseURL}/manifest.webmanifest`).pathname);
  expect(await titleLook(page)).toBe('3d');
  await startFreePlay(page);
  await page.waitForFunction(() => (window.__tarpit!.look3d?.()?.frames ?? 0) > 2, undefined, { timeout: 90_000 });
  expect(await playing(page)).toMatchObject({ look3d: true, newInterface: true, floating: true });
});

// Milestone 65, "Offline" (Kyle, 2026-12-08): once the title shows, a 3D player's service worker fetches the 3D
// chunk and every board's 3D files into its on-demand cache (src/sw/prefetch3d.ts, sw.ts). The files are not precached.
const LOOK3D_FILES = readdirSync(fileURLToPath(new URL('../dist/assets/look3d/', import.meta.url))).filter((name) => !name.startsWith('.')).sort();

/** The 3D files in this page's caches, by file name. */
function cached3d(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const files: string[] = [];
    for (const name of await caches.keys()) {
      for (const request of await (await caches.open(name)).keys()) {
        const path = new URL(request.url).pathname;
        if (path.includes('/assets/look3d/')) files.push(path.split('/').pop()!);
      }
    }
    return files.sort();
  });
}

const PAINTED_FILES = readdirSync(fileURLToPath(new URL('../dist/assets/painted/', import.meta.url)));
const TOWER_PICTURES = PAINTED_FILES.filter((name) => /^(layout|tower-icons)-[\w-]{8}\.(json|webp)$/.test(name)).sort();

/** The Painted files in this page's caches, by file name. */
function cachedPainted(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const files: string[] = [];
    for (const name of await caches.keys()) {
      for (const request of await (await caches.open(name)).keys()) {
        const path = new URL(request.url).pathname;
        if (path.includes('/assets/painted/')) files.push(path.split('/').pop()!);
      }
    }
    return files.sort();
  });
}

/** Every 3D request the context makes (the page's and the service worker's). */
function watch3dRequests(page: Page): string[] {
  const seen: string[] = [];
  page.context().on('request', (request) => {
    if (request.url().includes('/assets/look3d/')) seen.push(request.url());
  });
  return seen;
}

/**
 * The tower bar's pictures (the sharp Painted icons, assets/painted/), not the fallback glyphs: the game holds the
 * icon sheets, and the display list shows one icon image for each tower in the bar.
 */
function towerPictures(page: Page) {
  return page.evaluate(() => {
    type Node = { list?: Node[]; texture?: { key: string }; visible?: boolean };
    const scene = window.__tarpit!.game.scene.getScene('game') as unknown as { classicTowerIcons?: unknown; children: { list: Node[] } };
    let drawn = 0;
    const walk = (nodes: Node[]) => {
      for (const node of nodes) {
        if (node.visible !== false && /^painted:sharp:.+-icon$/.test(node.texture?.key ?? '')) drawn++;
        if (node.list) walk(node.list);
      }
    };
    walk(scene.children.list);
    const bar = Object.keys(window.__tarpit!.uiRects()).filter((key) => key.startsWith('bar:')).length;
    return { sheets: scene.classicTowerIcons !== undefined, drawn, bar };
  });
}

const titleScreen = (page: Page) => page.evaluate(() => (window.__tarpit!.game.scene.getScene('title') as unknown as Title).uiState().screen);

test('installed from the title with no game played, an offline launch plays in 3D on the Meadow, Riverbend and the Pass', async ({ page, context, baseURL }) => {
  test.setTimeout(300_000);
  expect(LOOK3D_FILES.filter((name) => name.endsWith('.js'))).toHaveLength(1);
  expect(LOOK3D_FILES).toEqual(expect.arrayContaining([expect.stringMatching(/^pass-kit-/), expect.stringMatching(/^riverbend-kit-/)]));
  // The Home Screen start address; the title only, no game.
  const start = new URL('./', `${baseURL}/manifest.webmanifest`).pathname;
  await open(page, start);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, { timeout: 30_000 });
  await expect.poll(() => cached3d(page), { timeout: 120_000 }).toEqual(LOOK3D_FILES);
  // And the tower bar's pictures from Painted (the sharp layout and its icon atlas), not the rest of Painted.
  expect(await cachedPainted(page)).toEqual(TOWER_PICTURES);
  expect(await page.evaluate(() => window.__tarpit!.game.scene.isActive('game'))).toBe(false);
  // For the Pass: Kyle's owner mode (Act Three) and the campaign won up to it, as the game stores them.
  await page.evaluate((save) => {
    localStorage.setItem('tarpit.ownerMode', '1');
    localStorage.setItem('tarpit.campaign', save);
    localStorage.setItem('tarpit.seenBroadsides', '["opening","secondAct","ending"]');
    localStorage.setItem('tarpit.seenSiegeBroadsides', '["thirdAct"]');
  }, serializeProgress(wonThrough(countThrough(25), () => 3 as const)));
  await page.close();

  await context.setOffline(true);
  try {
    const warnings: string[] = [];
    const offlinePage = async () => {
      const offline = await context.newPage();
      offline.on('console', (message) => {
        if (message.type() === 'warning' || message.type() === 'error') warnings.push(message.text());
      });
      await open(offline, start);
      expect(await titleLook(offline)).toBe('3d');
      return offline;
    };
    const in3d = async (offline: Page) => {
      await offline.waitForFunction(() => (window.__tarpit!.look3d?.()?.frames ?? 0) > 2, undefined, { timeout: 90_000 });
      expect(await playing(offline)).toMatchObject({ look3d: true, painted: false, newInterface: true, canvas3d: true });
      // The tower bar shows the real tower pictures (fetched in the background too), not the fallback glyphs.
      const pictures = await towerPictures(offline);
      expect(pictures.bar).toBeGreaterThan(0);
      expect(pictures).toMatchObject({ sheets: true });
      expect(pictures.drawn).toBeGreaterThanOrEqual(pictures.bar);
      return offline.evaluate(() => {
        const state = (window.__tarpit!.game.scene.getScene('game') as unknown as { state: { map: { id: string }; level?: { id: number } } }).state;
        return { map: state.map.id, level: state.level?.id ?? null };
      });
    };
    for (const map of ['meadow', 'riverbend'] as const) {
      const offline = await offlinePage();
      await offline.evaluate((m) => (window.__tarpit!.game.scene.getScene('title') as unknown as { play(d: string, m: string): void }).play('normal', m), map);
      expect((await in3d(offline)).map).toBe(map);
      await offline.close();
    }
    // The Pass: level 26 from the campaign map.
    const offline = await offlinePage();
    await press(offline, 'title:campaign');
    await offline.waitForFunction(() => !!window.__tarpit!.uiRects()['title:stop:26'], undefined, { timeout: 30_000 });
    await press(offline, 'title:stop:26');
    await offline.waitForFunction(() => !!window.__tarpit!.uiRects()['title:play'], undefined, { timeout: 30_000 });
    expect(await titleScreen(offline)).toBe('levelCard');
    await press(offline, 'title:play');
    await offline.waitForFunction(() => window.__tarpit!.game.scene.isActive('game') || !!window.__tarpit!.uiRects()['title:gotIt'], undefined, { timeout: 90_000 });
    if (await titleScreen(offline) === 'levelTips') await press(offline, 'title:gotIt');
    expect(await in3d(offline)).toEqual({ map: 'pass', level: 26 });
    await offline.close();
    expect(warnings.filter((text) => /could not (start|load)/.test(text))).toEqual([]);
  } finally {
    await context.setOffline(false);
  }
});

for (const [name, setUp] of [
  ['a stored Painted choice', (page: Page) => page.addInitScript(() => localStorage.setItem('tarpit.look', 'painted'))],
  ['a stored Classic choice', (page: Page) => page.addInitScript(() => localStorage.setItem('tarpit.look', 'classic'))],
  ['save-data set', (page: Page) => page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }))],
] as const) {
  test(`no 3D prefetch with ${name}`, async ({ page }) => {
    const requests = watch3dRequests(page);
    await setUp(page);
    await open(page, '/');
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, { timeout: 30_000 });
    // Past the idle wait (at most 5 s) after the title, when a 3D player's page asks.
    await page.waitForTimeout(7_000);
    expect(await titleLook(page)).toBe(name === 'save-data set' ? '3d' : name.includes('Painted') ? 'painted' : 'classic');
    expect(requests).toEqual([]);
    expect(await cached3d(page)).toEqual([]);
    // A Painted player's own game would fetch Painted files; none here plays, and the title fetches none.
    expect(await cachedPainted(page)).toEqual([]);
  });
}

test('a 3D player\'s first Act Four level (31, on the citadel) plays in 3D under the new interface and records its stars', async ({ page }) => {
  // The coordinator's ruling (milestone 65): the Old Keep in the campaign takes the new interface's Keep path, no reload.
  // ?test=1 for the full test API; the stored 3D choice makes this a 3D visit all the same.
  await page.setViewportSize(PHONE);
  await page.addInitScript(() => localStorage.setItem('tarpit.look', '3d'));
  await page.goto('/?test=1&act3=1');
  await waitForFirstScreen(page, { showStory: true });
  const progress = wonThrough(countThrough(LAST_BEFORE_KEEP), () => 3 as const);
  await page.evaluate((stars) => {
    localStorage.setItem('tarpit.seenBroadsides', '["opening","secondAct","ending"]');
    localStorage.setItem('tarpit.seenSiegeBroadsides', '["thirdAct","fourthAct"]');
    window.__tarpit!.setCampaignProgress!(stars);
  }, progress);
  expect(await titleLook(page)).toBe('3d');
  await press(page, 'title:campaign');
  await onScreen(page, 'levelMap');
  const first = KEEP_IDS[0];
  await press(page, `title:stop:${first}`);
  await onScreen(page, 'levelCard');
  await press(page, 'title:play');
  await onScreen(page, 'game');
  // Level 31 is played on the citadel, drawn in grey in the 3D look (citadel step C3).
  expect(await api(page, (t) => [t.state().level!.id, t.state().map.id])).toEqual([first, 'citadel']);
  await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 90_000 });
  expect(await playing(page)).toMatchObject({ look3d: true, newInterface: true, canvas3d: true });
  await page.evaluate(() => {
    const t = window.__tarpit!, s = t.state!();
    s.wave = s.level!.waves.length;
    s.lives = 15;
    s.phase = 'won';
    t.step!(0);
  });
  await onScreen(page, 'result');
  expect(await page.evaluate((id) => window.__tarpit!.progress!()[id], first)).toBe(3);
});
