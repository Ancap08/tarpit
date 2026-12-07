import { test, type Page } from '@playwright/test';
import { freePlayHasNoHelps, purseByGold, quickHandsByHold, startLevel, testModeKeepsCheat, type Presser } from './helps';

// Milestone 71: the hidden helps by mouse at 1280 x 800, in the classic and
// the new interface (and the painted look). Shared steps in helps.ts.

test.use({ viewport: { width: 1280, height: 800 } });

const mouse = (page: Page): Presser => ({
  tap: (at) => page.mouse.click(at.x, at.y),
  async hold(at, ms, during) {
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await page.waitForTimeout(ms);
    if (during) await during();
    await page.mouse.up();
  },
});

for (const [name, query] of [['classic', ''], ['new interface', '&ui=new'], ['painted look', '&look=painted']] as const) {
  test.describe(name, () => {
    test('coin purse: five clicks on Gold find 50 gold once; five more are the old cheat', async ({ page }) => {
      await startLevel(page, `&helps=1${query}`);
      await purseByGold(page, mouse(page));
    });

    test('quick hands: a one-second press on the recharging Special readies it, only after the purse, once', async ({ page }) => {
      await startLevel(page, `&helps=1${query}`);
      await quickHandsByHold(page, mouse(page));
    });
  });
}

test('Free play has no helps: Gold clicks are the cheat and a held Special does nothing', async ({ page }) => {
  await startLevel(page, '&helps=1&ui=new', true);
  await freePlayHasNoHelps(page, mouse(page));
});

test('test mode without &helps=1 keeps the old cheat in a campaign level', async ({ page }) => {
  await startLevel(page, '');
  await testModeKeepsCheat(page, mouse(page));
});
