import { test, type Page } from '@playwright/test';
import { freePlayHasNoHelps, purseByGold, quickHandsByHold, startLevel, type Presser } from './helps';

// Milestone 71, phone project (390 x 844 touch): the hidden helps by touch in
// the classic and the new interface. Holds go through CDP touch events.

const touch = async (page: Page): Promise<Presser> => {
  const client = await page.context().newCDPSession(page);
  return {
    tap: (at) => page.touchscreen.tap(at.x, at.y),
    async hold(at, ms, during) {
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at.x, y: at.y }] });
      await page.waitForTimeout(ms);
      if (during) await during();
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    },
  };
};

for (const [name, query] of [['classic', ''], ['new interface', '&ui=new']] as const) {
  test.describe(name, () => {
    test('coin purse: five taps on Gold find 50 gold once; five more are the old cheat', async ({ page }) => {
      await startLevel(page, `&helps=1${query}`);
      await purseByGold(page, await touch(page));
    });

    test('quick hands: a one-second touch on the recharging Special readies it, only after the purse, once', async ({ page }) => {
      await startLevel(page, `&helps=1${query}`);
      await quickHandsByHold(page, await touch(page));
    });
  });
}

test('Free play has no helps by touch', async ({ page }) => {
  await startLevel(page, '&helps=1', true);
  await freePlayHasNoHelps(page, await touch(page));
});
