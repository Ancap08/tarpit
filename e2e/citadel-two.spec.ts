import { expect, test } from '@playwright/test';
import { api, press } from './campaign';
import { onScreen } from './campaignScreens';
import { waitForFirstScreen } from './title';
import { watch } from './actThreePass';
import { buildOnShapedGround, expectControlsClear, expectWallSpotTax, expectTaxPriceShown, expectWhichRoadShown, openTierTwo, shakeAPillowWindow, stillTwo, TIERS } from './citadelTwo';

// Step T1 of the citadel's tiers on the desktop, in Classic (Classic and Painted players see it): level 32
// opens on tier two's board, takes towers by click on open ground and on a wall spot and none on the bank,
// the ravine or the castle, and its pillow windows feather walkers.

test('level 32 on tier two in Classic, by mouse', async ({ page }) => {
  const errors = watch(page);
  await openTierTwo(page);
  expect(await api(page, t => t.layout())).toBe('landscape');
  await expectControlsClear(page, 'classic');
  await stillTwo(page, 'classic-setup');
  await buildOnShapedGround(page);
  await stillTwo(page, 'classic-built');
  await shakeAPillowWindow(page);
  expect(errors).toEqual([]);
});

// Step T2: levels 33 and 34 the same, on tiers three and four; the next-wave line names both roads, and the
// Royal Survey and Quartering act on wall spots.
// Step T3: level 35 too, on tier five.
for (const tier of [TIERS[33], TIERS[34], TIERS[35]]) {
  test(`level ${tier.id} on its tier in Classic, by mouse`, async ({ page }) => {
    const errors = watch(page);
    await openTierTwo(page, false, '&look=classic', tier);
    expect(await api(page, t => t.layout())).toBe('landscape');
    await expectControlsClear(page, 'classic', tier);
    await expectWhichRoadShown(page, tier);
    await expectTaxPriceShown(page, tier);
    await stillTwo(page, 'classic-setup', tier);
    await buildOnShapedGround(page, false, false, tier);
    await expectWallSpotTax(page, tier);
    await stillTwo(page, 'classic-built', tier);
    await shakeAPillowWindow(page, false, tier);
    expect(errors).toEqual([]);
  });
}

// Step T1 fix round: a save written before level 32 moved to tier two (the format of base 1d898b8, which this
// change does not touch: src/sim/campaignProgress.ts) still shows its stars for level 32 on the map.
const SAVED_BEFORE = '{"v":2,"stars":{"1":3,"2":3,"3":3,"4":3,"5":3,"6":3,"7":3,"8":3,"9":3,"10":3,"11":3,"12":3,"13":3,"14":3,"15":3,'
  + '"16":3,"17":3,"18":3,"19":3,"20":3,"21":3,"22":3,"23":3,"24":3,"25":3,"26":3,"27":3,"28":3,"29":3,"30":3,"31":3,"32":2},"keepFrom":31}';

test('stars saved for level 32 before the move are still shown', async ({ page }) => {
  await page.addInitScript(saved => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('tarpit.campaign', saved);
    localStorage.setItem('tarpit.seenBroadsides', '["opening","secondAct","ending"]');
    localStorage.setItem('tarpit.seenSiegeBroadsides', '["thirdAct","fourthAct"]');
  }, SAVED_BEFORE);
  await page.goto('/?test=1&act3=1');
  await waitForFirstScreen(page, { showTips: true, showStory: true });
  await press(page, 'title:campaign', false);
  await onScreen(page, 'levelMap');
  if (!(await api(page, t => t.levelStops().some(stop => stop.id === 32)))) {
    await press(page, 'title:act:4', false);
    await onScreen(page, 'levelMap');
  }
  const stops = await api(page, t => t.levelStops().map(({ id, stars, open }) => ({ id, stars, open })));
  expect(stops.find(stop => stop.id === 31)).toEqual({ id: 31, stars: 3, open: true });
  expect(stops.find(stop => stop.id === 32)).toEqual({ id: 32, stars: 2, open: true });
  expect(await page.evaluate(() => localStorage.getItem('tarpit.campaign'))).toContain('"32":2');
});
