import { expect, test, type Page } from '@playwright/test';
import { buttonCentre } from './campaign';
import { audio } from './sound';
import { waitForTitle } from './title';

// Milestone 64 (interface feel), items 3 to 8 on the phone, upright and on
// its side, by touch, in real play (no ?test=1): a refused tap is seen and
// heard, and every panel takes a tap in its first frame and none once it
// has been closed.

type Loose = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const scene = <R>(page: Page, f: (s: Loose) => R): Promise<R> =>
  page.evaluate(`(${f.toString()})(window.__tarpit.game.scene.getScene('game'))`) as Promise<R>;

async function play(page: Page, look = 'classic'): Promise<void> {
  await page.goto(`/?ui=new&look=${look}&renderer=canvas`);
  await waitForTitle(page);
  const p = await buttonCentre(page, 'title:play');
  await page.touchscreen.tap(p.x, p.y);
  await page.waitForFunction(() => window.__tarpit?.game.scene.isActive('game') && window.__tarpit.uiRects()['bar:musketeer'] !== undefined);
}

const tap = async (page: Page, key: string) => {
  const p = await buttonCentre(page, key);
  await page.touchscreen.tap(p.x, p.y);
};

for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
  test.describe(`${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport });

    for (const reducedMotion of ['no-preference', 'reduce'] as const) {
      test(`a tap on a card the gold cannot buy knocks and turns the Gold number rose (${reducedMotion})`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion });
        await play(page);
        // The Mortar costs more than the starting gold.
        expect(await scene(page, (s) => s.hud.bar.buttons[4].isEnabled)).toBe(false);
        const touch = await page.context().newCDPSession(page);
        const p = await buttonCentre(page, 'bar:mortar');
        const before = (await audio(page)).requested;
        await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] });
        await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        const down = await scene(page, (s) => ({ ...s.hud.bar.buttons[4].denyState, depth: s.hud.bar.buttons[4].pressState.depth, gold: s.hud.gold.style.color, pick: s.pick }));
        // Milestone 76: the upright phone's Gold is on parchment, so its warning is the red ink (WOOD.inkRed); sideways keeps the rose.
        const upright = page.viewportSize()!.height > page.viewportSize()!.width;
        expect(down).toMatchObject({ denied: true, depth: 0, gold: upright ? '#9c2a22' : '#ff8d8f', pick: null });
        if (reducedMotion === 'reduce') expect(down.shake).toBe(0);
        await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        const after = (await audio(page)).requested;
        expect(after.deny).toBe((before.deny ?? 0) + 1);
        expect(after.press ?? 0).toBe(before.press ?? 0);
        expect(after.refuse).toBeUndefined();
        // At rest the upright Gold is the dark ink on its parchment (WOOD.ink); sideways keeps the gold.
        await page.waitForFunction((rest) => {
          const s = window.__tarpit!.game.scene.getScene('game') as unknown as { hud: { gold: { style: { color: string } }; bar: { buttons: { denyState: { denied: boolean } }[] } } };
          return !s.hud.bar.buttons[4].denyState.denied && s.hud.gold.style.color === rest;
        }, upright ? '#3a2913' : '#ffda92', { timeout: 2000 });
      });

      test(`the build confirm, the tower panel and the pause panel take a tap at once (${reducedMotion})`, async ({ page }) => {
        test.setTimeout(60_000);
        await page.emulateMedia({ reducedMotion });
        await play(page);
        await tap(page, 'bar:musketeer');
        const cell = await page.evaluate(() => window.__tarpit!.cellToPage(7, 5));
        await page.touchscreen.tap(cell.x, cell.y);
        // The confirm is up in the same instant as the tap, still fading in, and builds at once.
        const confirm = await scene(page, (s) => ({ rect: !!s.uiRects().buildConfirm, alpha: s.confirmMotion.pose.alpha as number, offset: s.confirmMotion.pose.offset as number }));
        expect(confirm.rect).toBe(true);
        expect(confirm.alpha).toBeLessThan(1);
        if (reducedMotion === 'reduce') expect(confirm.offset).toBe(0);
        else expect(confirm.offset).toBeGreaterThan(0);
        await tap(page, 'buildConfirm');
        expect(await scene(page, (s) => s.state.towers.length)).toBe(1);
        expect(await page.evaluate(() => window.__tarpit!.uiRects().buildConfirm)).toBeUndefined();
        // The tower panel: open, sell at once.
        await scene(page, (s) => { s.pick = null; });
        await page.touchscreen.tap(cell.x, cell.y);
        expect(await scene(page, (s) => s.panel.motion.pose.alpha as number)).toBeLessThan(1);
        await tap(page, 'panel:sell');
        expect(await scene(page, (s) => s.state.towers.length)).toBe(0);
        expect(await scene(page, (s) => s.panel.rect)).toBeNull();
        await page.waitForFunction(() => !(window.__tarpit!.game.scene.getScene('game') as unknown as { panel: { paper: { visible: boolean } } }).panel.paper.visible, undefined, { timeout: 2000 });
        // Pause and resume, each in the frame of its tap.
        await tap(page, 'pause');
        expect(await scene(page, (s) => s.paused)).toBe(true);
        await tap(page, 'pause:resume');
        expect(await scene(page, (s) => s.paused)).toBe(false);
        await page.waitForFunction(() => !(window.__tarpit!.game.scene.getScene('game') as unknown as { pausePanel: { paper: { visible: boolean } } }).pausePanel.paper.visible, undefined, { timeout: 2000 });
      });
    }

    test('the reward cards take a tap while they are still coming in and none once one is picked', async ({ page }) => {
      await play(page);
      await scene(page, (s) => { s.state.pendingBoon = { wave: 5, options: ['longBarrels', 'keenArrows', 'warChest'] }; });
      await page.waitForFunction(() => window.__tarpit!.uiRects()['reward:keenArrows'] !== undefined);
      await tap(page, 'reward:keenArrows');
      const picked = await scene(page, (s) => ({ pending: s.state.pendingBoon, boons: s.state.boons, leaving: s.reward.motion.leaving as boolean, seen: s.reward.view.visible as boolean }));
      expect(picked.pending).toBeNull();
      expect(picked.boons).toEqual(['keenArrows']);
      await page.waitForFunction(() => !(window.__tarpit!.game.scene.getScene('game') as unknown as { reward: { view: { visible: boolean } } }).reward.view.visible, undefined, { timeout: 2000 });
      expect(await page.evaluate(() => Object.keys(window.__tarpit!.uiRects()).filter(key => key.startsWith('reward:')))).toEqual([]);
    });
  });
}
