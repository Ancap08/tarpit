import { expect, type Page } from '@playwright/test';
import type { TarpitTestApi } from '../src/game/testGlobal';
import type { CampaignProgress } from '../src/sim';
import { api, press } from './campaign';
import { countThrough, wonThrough } from './campaignOrder';
import { onScreen } from './campaignScreens';
import { waitForFirstScreen } from './title';

// Milestone 68: levels 26 to 30 on the Mountain Pass, reached through the
// campaign with the Act Three switch on.

export const PASS_IDS = [26, 27, 28, 29, 30] as const;
/** Every level up to and including this one is won with three stars. */
export const through = (id: number): CampaignProgress => wonThrough(countThrough(id), () => 3 as const);

export function watch(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}

/** The Act Three map with every level before `id` won and the act's broadside read. */
export async function openActThree(page: Page, id: number, touch = false, query = ''): Promise<void> {
  await page.goto(`/?test=1&act3=1${query}`);
  await waitForFirstScreen(page, { showStory: true });
  await page.evaluate(progress => {
    localStorage.setItem('tarpit.seenBroadsides', '["opening","secondAct","ending"]');
    localStorage.setItem('tarpit.seenSiegeBroadsides', '["thirdAct"]');
    window.__tarpit!.setCampaignProgress!(progress);
  }, through(id - 1));
  await press(page, 'title:campaign', touch);
  await onScreen(page, 'levelMap');
}

export async function playLevel(page: Page, id: number, touch = false): Promise<void> {
  await press(page, `title:stop:${id}`, touch);
  await onScreen(page, 'levelCard');
  await press(page, 'title:play', touch);
  await onScreen(page, 'game');
  expect(await api(page, t => ({ id: t.state().level!.id, map: t.state().map.id, gate: !!t.state().gate })))
    .toEqual({ id, map: 'pass', gate: false });
}

/** Review stills are written only when asked for; a plain run leaves the folder alone. */
export async function still(page: Page, name: string, clip?: { x: number; y: number; width: number; height: number }): Promise<void> {
  if (!process.env.M68_REVIEW) return;
  const { width, height } = page.viewportSize()!;
  await page.waitForTimeout(300);
  await page.screenshot({ path: `docs/review/m68/${name}-${width}x${height}.png`, ...(clip ? { clip } : {}) });
}

/** The next-wave line for each wave of the level in play: one or two lines, inside the HUD, clear of its buttons. */
export async function expectPreviewsFit(page: Page, waves: number): Promise<string[]> {
  const texts: string[] = [];
  for (let wave = 1; wave <= waves; wave++) {
    const result = await page.evaluate(wave => {
      const t = window.__tarpit as TarpitTestApi;
      t.state().wave = wave - 1;
      t.step(0);
      const scene = t.game.scene.getScene('game');
      const previewText = t.hudText().next;
      const label = scene.children.list.find(child => child.type === 'Text' &&
        (child as Phaser.GameObjects.Text).visible && (child as Phaser.GameObjects.Text).text === previewText) as Phaser.GameObjects.Text | undefined;
      const box = label?.getBounds();
      if (!label || !box) return null;
      const top = t.canvasToPage(box.x, box.y);
      const bottom = t.canvasToPage(box.right, box.bottom);
      const intrusions = Object.entries(t.uiRects())
        .filter(([key]) => key === 'special' || key === 'startWave' || key === 'speed' || key.startsWith('boon:'))
        .filter(([, r]) => box.x < r.x + r.width && box.right > r.x && box.y < r.y + r.height && box.bottom > r.y).map(([key]) => key);
      const hud = t.layout() === 'portrait' ? { top: 0, bottom: 76 } : { top: 480, bottom: 580 };
      return { text: label.text, lines: label.getWrappedText().length, top, bottom, intrusions, hudFit: box.y >= hud.top && box.bottom <= hud.bottom };
    }, wave);
    expect(result, `wave ${wave} preview`).not.toBeNull();
    expect(result!.lines, result!.text).toBeLessThanOrEqual(2);
    expect(result!.top.x).toBeGreaterThanOrEqual(0);
    expect(result!.bottom.x).toBeLessThanOrEqual(page.viewportSize()!.width);
    expect(result!.intrusions, result!.text).toEqual([]);
    expect(result!.hudFit, result!.text).toBe(true);
    texts.push(result!.text.replace(/\n/g, ' '));
  }
  await page.evaluate(() => { window.__tarpit!.state!().wave = 0; window.__tarpit!.step!(0); });
  return texts;
}
