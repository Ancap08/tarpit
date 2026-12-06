import { expect, test, type Page } from '@playwright/test';
import { PRESS } from '../src/game/ui/feel';
import { buttonCentre } from './campaign';
import { audio } from './sound';
import { waitForTitle } from './title';

// Milestone 64 (interface feel) on the phone, upright and on its side, by
// touch, in real play (no ?test=1): a finger on a new-interface control
// shows the pressed state and clicks before it lifts, and a tower placed by
// taps thuds in Classic and in Painted.

type Press = { feel: string; depth: number; inset: number; shown: boolean };

const speedPress = (page: Page): Promise<{ press: Press; speed: string }> => page.evaluate(() => {
  const scene = window.__tarpit!.game.scene.getScene('game') as unknown as {
    hud: { speedButton: { pressState: Press } }; hudStrings(): { speed: string };
  };
  return { press: scene.hud.speedButton.pressState, speed: scene.hudStrings().speed };
});

async function play(page: Page, look: string): Promise<void> {
  await page.goto(`/?ui=new&look=${look}&renderer=canvas`);
  await waitForTitle(page);
  const p = await buttonCentre(page, 'title:play');
  await page.touchscreen.tap(p.x, p.y);
  await page.waitForFunction(() => window.__tarpit?.game.scene.isActive('game') && window.__tarpit.uiRects()['bar:musketeer'] !== undefined);
}

for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
  test.describe(`${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport });

    for (const reducedMotion of ['no-preference', 'reduce'] as const) {
      test(`a finger on a control shows the press and clicks before it lifts (${reducedMotion})`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion });
        await play(page, 'classic');
        const touch = await page.context().newCDPSession(page);
        const p = await buttonCentre(page, 'speed');
        const before = (await audio(page)).requested.press ?? 0;
        await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] });
        const down = await speedPress(page);
        // Reduced motion keeps the pressed colours and drops the movement.
        expect(down.press).toEqual(reducedMotion === 'reduce'
          ? { feel: 'still', depth: 1, inset: 0, shown: true }
          : { feel: 'full', depth: 1, inset: PRESS.insetPx, shown: true });
        expect(down.speed).toBe('1x');
        expect((await audio(page)).requested.press).toBe(before + 1);
        await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        expect((await speedPress(page)).speed).toBe('2x');
        await page.waitForFunction(() => {
          const scene = window.__tarpit!.game.scene.getScene('game') as unknown as { hud: { speedButton: { pressState: { depth: number; shown: boolean } } } };
          const press = scene.hud.speedButton.pressState;
          return press.depth === 0 && !press.shown;
        });
        expect((await audio(page)).requested.press).toBe(before + 1);
      });
    }

    for (const look of ['classic', 'painted']) {
      test(`a tower placed by taps thuds and raises dust in ${look}`, async ({ page }) => {
        test.setTimeout(60_000);
        await play(page, look);
        const tap = async (p: { x: number; y: number }) => page.touchscreen.tap(p.x, p.y);
        await tap(await buttonCentre(page, 'bar:musketeer'));
        const cell = await page.evaluate(() => window.__tarpit!.cellToPage(7, 5));
        await tap(cell);
        await page.waitForFunction(() => window.__tarpit!.uiRects().buildConfirm !== undefined);
        // Watch for the dust from before the tap, so a fast or slow frame cannot hide it.
        await page.evaluate(() => {
          const scene = window.__tarpit!.game.scene.getScene('game') as unknown as { placeDust: { count: number }; events: Phaser.Events.EventEmitter; registry: Phaser.Data.DataManager };
          scene.registry.set('dustSeen', 0);
          scene.events.on('postupdate', () => scene.registry.set('dustSeen', Math.max(scene.registry.get('dustSeen'), scene.placeDust.count)));
        });
        await tap(await buttonCentre(page, 'buildConfirm'));
        await page.waitForFunction(() => (window.__tarpit!.game.scene.getScene('game') as unknown as { state: { towers: unknown[] } }).state.towers.length === 1);
        await page.waitForFunction(() => window.__tarpit!.game.scene.getScene('game').registry.get('dustSeen') === 1);
        const a = await audio(page);
        expect(a.requested.place).toBe(1);
        expect(a.requested.build).toBeUndefined();
        await page.waitForFunction(() => (window.__tarpit!.game.scene.getScene('game') as unknown as { placeDust: { count: number } }).placeDust.count === 0, undefined, { timeout: 3000 });
      });
    }
  });
}
