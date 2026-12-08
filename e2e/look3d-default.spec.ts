// Milestone 65: the 3D look as the default (docs/SCOPE-v5.md). A player with
// no stored look gets 3D, the new interface and layout A; a stored Classic
// or Painted choice is kept; the title's choice switches and is stored;
// where 3D cannot be drawn the game plays in Painted; the Old Keep plays;
// the Home Screen start address opens 3D. These pages are live (no
// ?test=1, which stays Classic), so the 3D look draws in software here.
import { expect, test, type Page } from '@playwright/test';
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

test('a fresh player gets 3D, the new interface and layout A, and nothing is stored for them', async ({ page }) => {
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

// The 3D files are not precached (scripts/sw-build.ts, on demand), but the service worker keeps each hashed file
// it fetches (cache first). So a 3D game played once online is in the cache, and an offline Home Screen launch
// plays in 3D, not the Classic fallback ("Painted art could not load. Playing Classic.") of a player who never played 3D.
test('after one 3D game online, an offline Home Screen launch plays in 3D from the cache', async ({ page, context, baseURL }) => {
  test.setTimeout(240_000);
  const start = new URL('./', `${baseURL}/manifest.webmanifest`).pathname;
  await open(page, start);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, { timeout: 30_000 });
  await startFreePlay(page);
  await page.waitForFunction(() => (window.__tarpit!.look3d?.()?.frames ?? 0) > 2, undefined, { timeout: 90_000 });
  const cached = await page.evaluate(async () => {
    const files: string[] = [];
    for (const name of await caches.keys()) {
      for (const request of await (await caches.open(name)).keys()) files.push(new URL(request.url).pathname);
    }
    return files.filter((path) => path.includes('/assets/look3d/')).sort();
  });
  expect(cached.some((path) => /\/look3d-[^/]+\.js$/.test(path))).toBe(true);
  expect(cached.some((path) => path.endsWith('.glb'))).toBe(true);
  test.info().annotations.push({ type: '3D files cached after one game', description: cached.map((path) => path.split('/').pop()).join(' ') });
  await page.close();

  await context.setOffline(true);
  try {
    const offline = await context.newPage();
    const warnings: string[] = [];
    offline.on('console', (message) => {
      if (message.type() === 'warning') warnings.push(message.text());
    });
    await open(offline, start);
    expect(await titleLook(offline)).toBe('3d');
    await startFreePlay(offline);
    await offline.waitForFunction(() => (window.__tarpit!.look3d?.()?.frames ?? 0) > 2, undefined, { timeout: 90_000 });
    expect(await playing(offline)).toMatchObject({ look3d: true, painted: false, newInterface: true, floating: true, canvas3d: true });
    expect(warnings.filter((text) => text.includes('could not start'))).toEqual([]);
  } finally {
    await context.setOffline(false);
  }
});

test('a 3D player\'s campaign Keep level plays in Painted under the new interface and records its stars', async ({ page }) => {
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
  expect(await api(page, (t) => [t.state().level!.id, t.state().map.id])).toEqual([first, 'keep']);
  expect(await playing(page)).toMatchObject({ look3d: false, newInterface: true, canvas3d: false });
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
