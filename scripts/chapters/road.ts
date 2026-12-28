import { expect, type Locator, type Page } from '@playwright/test';
import type { GameScene } from '../../src/game/GameScene';
import { CHAPTER_TEXT } from '../../src/game/names';
import { serializeProgress } from '../../src/sim';
import { api, press } from '../../e2e/campaign';
import { countThrough, wonThrough } from '../../e2e/campaignOrder';
import { onScreen } from '../../e2e/campaignScreens';
import { playChapter, prepareChapters, renderChapter } from '../../e2e/chapterRoutes';
import { audio } from '../../e2e/sound';
import { waitForFirstScreen } from '../../e2e/title';

const save = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('tarpit.campaign')!));
const shot = async (page: Page, name: string) => {
  if (process.env.CHAPTER_STILLS) await page.screenshot({ path: `${process.env.CHAPTER_STILLS}/${name}-${page.viewportSize()!.width}.png` });
};

const titles = { 36: CHAPTER_TEXT.market.name, 46: CHAPTER_TEXT.bonfire.name, 56: CHAPTER_TEXT.refund.name } as const;
const chapterFrame = (page: Page) => page.frameLocator('iframe#chapter');
const pressChapter = (button: Locator, touch: boolean) => touch ? button.tap() : button.click();

async function chapterSetup(page: Page, id: number) {
  const frame = chapterFrame(page);
  await expect(frame.locator('#act')).toHaveText('Level ' + id);
  await expect(frame.locator('#action')).toHaveAttribute('data-mode', 'start');
  return frame;
}

async function chapterIntro(page: Page, touch: boolean, id: number, title?: string, still?: string) {
  const frame = await chapterSetup(page, id);
  const dialog = frame.locator('dialog#chapter-intro:modal');
  if (title) {
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(title);
    if (still) {
      await renderChapter(page);
      await shot(page, still);
    }
    if (!touch) {
      await page.keyboard.press('Escape');
      await expect(dialog).toBeVisible();
      await expect(frame.locator('#curtain')).toBeHidden();
    }
    await pressChapter(dialog.locator('#chapter-continue'), touch);
  }
  await expect(frame.locator('dialog#chapter-intro[open]')).toHaveCount(0);
}

async function start(page: Page, through: number, touch: boolean) {
  await page.goto('/?test=1&act3=1&owner=0&look=classic' + (touch ? '&ui=new' : ''));
  await waitForFirstScreen(page);
  await page.evaluate(through => {
    localStorage.setItem('tarpit.seenSiegeBroadsides', '["thirdAct","fourthAct"]');
    window.__tarpit!.setCampaignProgress!(Object.fromEntries(Array.from({ length: through }, (_, i) => [i + 1, 2])));
    window.__tarpit!.setMuted(true);
  }, through);
  await press(page, 'title:campaign', touch);
  await onScreen(page, 'levelMap');
}

/** Put level 35 past its final spawn and let the normal result and save rules run. */
async function stageCitadelResult(page: Page) {
  await page.evaluate(() => {
    const scene = window.__tarpit!.game.scene.getScene('game') as GameScene;
    const state = scene.state;
    state.phase = 'setup';
    state.wave = state.level!.waves.length - 1;
    if (!scene.startWave().ok) throw new Error('Could not start the final Citadel wave.');
    state.spawnedPerGroup = state.level!.waves[state.wave - 1].groups.map(group => group.count);
    state.enemies = [];
    scene.advance(2);
  });
}

export async function playRoad(page: Page, touch: boolean) {
  const errors: string[] = [];
  const loaded = new Set<string>();
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', req => {
    const set = new URL(req.url()).pathname.match(/\/(market|bonfire|refund)\.html$/);
    if (set) loaded.add(set[1]);
  });
  await prepareChapters(page);
  await start(page, 34, touch);
  // While 35 remains unbeaten the Market tab must not exist.
  expect(await api(page, t => Object.keys(t.uiRects()))).not.toContain('title:act:5');
  await press(page, 'title:act:4', touch);
  expect(await api(page, t => t.levelStops().at(-1)?.id)).toBe(35);
  await press(page, 'title:stop:35', touch);
  await onScreen(page, 'levelCard');
  await press(page, 'title:play', touch);
  await onScreen(page, 'game');
  // Only the Citadel result is staged, using the tier-five test's spent last wave.
  await stageCitadelResult(page);
  await onScreen(page, 'result');
  expect(await api(page, t => t.campaignResult())).toMatchObject({ levelId: 35, complete: '', nextId: 36 });
  expect(loaded.size).toBe(0);
  await shot(page, '35-won');
  await press(page, 'nextLevel', touch);
  const frame = chapterFrame(page);
  for (let id = 36; id <= 65; id++) {
    const title = titles[id as keyof typeof titles];
    await chapterIntro(page, touch, id, title, id + '-intro');
    if (title) {
      await renderChapter(page);
      await shot(page, id + '-setup');
      expect(loaded.size).toBe(1 + (id - 36) / 10);
    }
    await playChapter(page, id, touch);
    const result = await save(page);
    expect(result.stars[id], 'stars on ' + id).toBe(3);
    expect(result.stars[id + 1]).toBeUndefined();
    expect(result.ownerStars).toBeUndefined();
    if ([36, 45, 55, 65].includes(id)) await shot(page, id + '-won');
    const next = frame.locator(id < 45 ? '#next' : '#action');
    await pressChapter(next, touch);
  }
  await expect(page.locator('#chapter')).toHaveCount(0);
  await onScreen(page, 'levelMap');
  expect(await api(page, t => t.levelStops().map(s => s.stars))).toEqual(Array(10).fill(3));
  await shot(page, '65-map');
  expect(errors).toEqual([]);
}

export async function checkAccess(page: Page, touch: boolean) {
  await prepareChapters(page);
  await start(page, 35, touch);
  const frame = chapterFrame(page);
  const click = (id: string) => pressChapter(frame.locator('#' + id), touch);
  await press(page, 'title:stop:37', touch);
  await expect(page.locator('#chapter')).toHaveCount(0);
  expect(await api(page, t => t.levelStops().filter(s => s.open).map(s => s.id))).toEqual([36]);
  await shot(page, '36-map');
  const before = await save(page);
  await page.goto('/?test=1&owner=1&chapter=bonfire&ui=new');
  await onScreen(page, 'levelMap');
  await press(page, 'title:stop:46', touch);
  await chapterIntro(page, touch, 46, titles[46]);
  await playChapter(page, 46, touch);
  expect(await save(page)).toEqual({ ...before, ownerStars: { 46: 3 } });
  await click('repeat');
  await chapterIntro(page, touch, 46);
  await click('speed');
  await click('mute');
  await click('browse');
  await expect(page.locator('#chapter')).toHaveCount(0);
  await onScreen(page, 'levelMap');
  expect(await api(page, t => t.levelStops()[0])).toMatchObject({ id: 46, stars: 3 });
  await press(page, 'title:act:7', touch);
  await page.waitForFunction(() => window.__tarpit!.titleReady() && !!window.__tarpit!.uiRects()['title:stop:56']);
  // A chapter's first visit can occur on a later board in owner mode.
  await press(page, 'title:stop:57', touch);
  await chapterIntro(page, touch, 57, titles[56]);
  await expect(frame.locator('#speed')).toHaveAttribute('aria-pressed', 'true');
  await expect(frame.locator('#mute')).toHaveAttribute('aria-pressed', 'false');
  await click('action');
  await click('pause');
  await expect(frame.locator('#resume')).toBeVisible();
  await click('resume');
  await click('pause');
  await click('levels');
  await expect(page.locator('#chapter')).toHaveCount(0);
  await onScreen(page, 'levelMap');
  expect(await api(page, t => t.levelStops()[0].id)).toBe(56);

  // Reading the owner's Market intro leaves the ordinary player's first visit unread.
  await page.goto('/?test=1&owner=1&chapter=market&ui=new');
  await onScreen(page, 'levelMap');
  await press(page, 'title:stop:36', touch);
  await chapterIntro(page, touch, 36, titles[36]);
  await click('browse');
  await onScreen(page, 'levelMap');

  // A chapter shortcut grants no regular passes even when combined with the board hash.
  await page.goto('/?test=1&owner=0&act3=1&chapter=bonfire#B10');
  await waitForFirstScreen(page);
  await press(page, 'title:campaign', touch);
  await onScreen(page, 'levelMap');
  expect(await api(page, t => t.levelStops().filter(s => s.open).map(s => s.id))).toEqual([36]);
  await press(page, 'title:stop:36', touch);
  await chapterIntro(page, touch, 36, titles[36]);
  await playChapter(page, 36, touch);
  await click('restart');
  await chapterIntro(page, touch, 36);
  await click('browse');
  await expect(page.locator('#chapter')).toHaveCount(0);
  await page.reload();
  await waitForFirstScreen(page);
  await press(page, 'title:campaign', touch);
  await onScreen(page, 'levelMap');
  expect(await api(page, t => t.levelStops().find(s => s.next)?.id)).toBe(37);
  await press(page, 'title:stop:37', touch);
  await chapterIntro(page, touch, 37);
  const after = await save(page);
  expect(after).toEqual({ ...before, stars: { ...before.stars, 36: 3 }, ownerStars: { 46: 3 } });

  for (const [set, hash] of [['market', 'A10'], ['bonfire', 'B10'], ['refund', 'C10']]) {
    await page.goto('/' + set + '.html?act3=1&owner=1#' + hash);
    await expect(page).toHaveURL(url => url.pathname === '/' && !url.search && !url.hash);
    await waitForFirstScreen(page);
    await expect(page.locator('#chapter')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('tarpit.ownerMode'))).toBeNull();
    expect(await save(page)).toEqual(after);
  }
  // The isolated chapters build extends the candidate's normal road.
  // With only level 36 passed here, a forged Refund link must open exactly
  // the ordinary Market sheet, with neither owner shortcuts nor save writes.
  for (const link of ['/?test=1', '/?test=1&chapter=refund']) {
    await page.goto(link);
    await waitForFirstScreen(page);
    await press(page, 'title:campaign', touch);
    await onScreen(page, 'levelMap');
    expect(await api(page, t => t.levelStops().map(stop => stop.id))).toEqual([36, 37, 38, 39, 40, 41, 42, 43, 44, 45]);
    expect(await api(page, t => t.levelStops().filter(stop => stop.open).map(stop => stop.id))).toEqual([36, 37]);
    expect(await api(page, t => t.levelStops().find(stop => stop.next)?.id)).toBe(37);
    const tabs = await api(page, t => Object.keys(t.uiRects()).filter(k => k.startsWith('title:act:')));
    expect(tabs).toHaveLength(touch ? 4 : 7);
    expect(tabs).toContain('title:act:7');
    await press(page, 'title:act:7', touch);
    expect(await api(page, t => t.levelStops().at(-1)?.id)).toBe(45);
    await expect(page.locator('#chapter')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('tarpit.ownerMode'))).toBeNull();
    expect(await save(page)).toEqual(after);
  }
}

/** Exercise the 3D tier five board and its real chapter handoff through the built entry. */
export async function checkCitadelHandoff(page: Page, touch: boolean) {
  const owner = !touch;
  await prepareChapters(page);
  const initialSave = serializeProgress(wonThrough(countThrough(34), () => 2 as const));
  await page.addInitScript(initial => {
    if (window !== window.top || localStorage.getItem('tarpit.campaign')) return;
    localStorage.setItem('tarpit.campaign', initial);
    // The query parameter opens a separate review scene. Use the title's saved look.
    localStorage.setItem('tarpit.look', '3d');
    localStorage.setItem('tarpit.seenBroadsides', '["opening","secondAct","ending"]');
    localStorage.setItem('tarpit.seenSiegeBroadsides', '["thirdAct","fourthAct"]');
    localStorage.setItem('tarpit.seenSiegeTips', '[31,32,33,34,35]');
  }, initialSave);
  // Desktop is live for the sound check. Phone uses the existing deterministic full-level bot.
  await page.goto('/?act3=1&renderer=canvas&ui=new&' + (owner ? 'owner=1' : 'owner=0&test=1'));
  await waitForFirstScreen(page);
  await press(page, 'title:campaign', touch);
  await page.waitForFunction(() => window.__tarpit?.titleReady() && !!window.__tarpit.uiRects()['title:stop:35']);
  await press(page, 'title:stop:35', touch);
  await page.waitForFunction(() => window.__tarpit?.titleReady() && !!window.__tarpit.uiRects()['title:play']);
  await press(page, 'title:play', touch);

  await page.waitForFunction(() => {
    const t = window.__tarpit;
    const view = t?.look3d?.();
    return view?.webgl2 && view.frames > 0 && view.drawCalls > 0 && view.colours > 1 && !!t?.uiRects().startWave;
  }, undefined, { timeout: 90_000 });
  expect(await page.evaluate(() => {
    const scene = window.__tarpit!.game.scene.getScene('game') as GameScene;
    return [scene.state.level?.id, scene.state.map.id, scene.state.phase];
  })).toEqual([35, 'citadel5', 'setup']);
  await shot(page, '35-3d-setup');

  if (owner) {
    await press(page, 'startWave');
    await page.waitForFunction(() => {
      const sound = window.__tarpit!.audio();
      return sound.context === 'running' && (sound.played['siege.drum'] ?? 0) > 0;
    }, undefined, { timeout: 20_000 });
    await press(page, 'mute');
    const muted = await audio(page);
    expect(muted.muted).toBe(true);
    await page.waitForFunction(before => (window.__tarpit!.audio().requested['siege.drum'] ?? 0) > before,
      muted.requested['siege.drum'] ?? 0, { timeout: 20_000 });
    expect((await audio(page)).played['siege.drum']).toBe(muted.played['siege.drum']);
    // Match the established tier-five fixture after proving a live first wave and its sound.
    await stageCitadelResult(page);
  } else {
    expect(await api(page, t => t.runBot('botGood'))).toBe('won');
  }

  await page.waitForFunction(() => !!window.__tarpit?.uiRects().nextLevel);
  expect(await page.evaluate(() => {
    const scene = window.__tarpit!.game.scene.getScene('game') as GameScene;
    return scene.campaignResult();
  })).toMatchObject({ levelId: 35, complete: '', nextId: 36, stars: 3 });
  const before = JSON.parse(initialSave);
  expect(await save(page)).toEqual(owner
    ? { ...before, ownerStars: { 35: 3 } }
    : { ...before, stars: { ...before.stars, 35: 3 } });
  await shot(page, '35-3d-won');
  await press(page, 'nextLevel', touch);
  await chapterIntro(page, touch, 36, titles[36], '36-after-3d-intro');
  await playChapter(page, 36, touch);
  expect(await save(page)).toEqual(owner
    ? { ...before, ownerStars: { 35: 3, 36: 3 } }
    : { ...before, stars: { ...before.stars, 35: 3, 36: 3 } });
  await shot(page, '36-after-3d-won');
}
