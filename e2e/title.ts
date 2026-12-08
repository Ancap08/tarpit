import type { Page } from '@playwright/test';

/** Phaser registers a scene's buttons on its first rendered frame. */
export async function waitForFirstScreen(page: Page, { showTips = false, showStory = false } = {}): Promise<void> {
  await page.waitForFunction(() => window.__tarpit?.titleReady?.() && !!window.__tarpit.uiRects()['title:freePlay']);
  // Tests targeting later screens start as returning readers. Story tests keep real storage.
  if (!showStory) await page.evaluate(() => localStorage.setItem('tarpit.seenBroadsides', JSON.stringify(['opening', 'secondAct', 'ending'])));
  if (!showTips) await page.evaluate(() => window.__tarpit?.setTipsEnabled?.(false));
}

/** Reach the map and difficulty picker that existing Free play specs exercise. */
export async function waitForTitle(page: Page): Promise<void> {
  await page.waitForFunction(() => window.__tarpit?.titleReady?.());
  const point = await page.evaluate(() => {
    const api = window.__tarpit!;
    const rect = api.uiRects()['title:freePlay'];
    return rect ? api.canvasToPage(rect.x + rect.width / 2, rect.y + rect.height / 2) : null;
  });
  if (point) await page.mouse.click(point.x, point.y);
  await page.waitForFunction(() => window.__tarpit?.titleReady?.() && !!window.__tarpit.uiRects()['title:play']);
}

/**
 * Milestone 65: a live page (no ?test=1) with no stored look opens in 3D. A
 * spec written for the old default, Painted, about something other than the
 * look, keeps it: `look` is stored before the page loads, unless the page has
 * stored a look of its own since (a reload keeps the title's choice). A
 * ?test=1 page is left alone, so a whole file can keep the look.
 */
export async function keepLook(page: Pick<Page, 'addInitScript'>, look: 'painted' | 'classic' = 'painted'): Promise<void> {
  await page.addInitScript((look) => {
    if (new URLSearchParams(location.search).get('test') === '1') return;
    try {
      if (localStorage.getItem('tarpit.look') === null) localStorage.setItem('tarpit.look', look);
    } catch {
      // Storage that throws (a test of hostile storage): nothing to keep; the page plays its default.
    }
  }, look);
}
