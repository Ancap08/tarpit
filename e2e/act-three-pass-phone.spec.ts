import { expect, test } from '@playwright/test';
import { LEVEL_NAMES, levelRuleLines } from '../src/game/names';
import { ACT_THREE_LEVELS } from '../src/sim';
import { PASS_IDS, expectPreviewsFit, openActThree, playLevel, still, watch } from './actThreePass';
import { api, mapPress, press } from './campaign';
import { CAMPAIGN_IDS } from './campaignOrder';
import { checkSpacing, onScreen } from './campaignScreens';
import { waitForFirstScreen } from './title';

// Milestone 68 on a 390 x 844 touch phone, turned to portrait.

test('each Pass level card fits a phone and names its rules', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watch(page);
  await openActThree(page, 30, true);
  await checkSpacing(page);
  await still(page, 'act-three-map');
  for (const id of PASS_IDS) {
    await press(page, `title:stop:${id}`, true);
    await onScreen(page, 'levelCard');
    const level = ACT_THREE_LEVELS.find(entry => entry.id === id)!;
    expect(await api(page, t => t.campaignLabels().map(line => line.text)))
      .toEqual(expect.arrayContaining([LEVEL_NAMES[id].name, ...levelRuleLines(level)]));
    await checkSpacing(page);
    await still(page, `card-${id}`);
    await press(page, 'title:back', true);
    await onScreen(page, 'levelMap');
  }
  expect(errors).toEqual([]);
});

test('level 29 plays in portrait: the next-wave line fits and a tap builds over the goat track\'s join', async ({ page }) => {
  const errors = watch(page);
  await openActThree(page, 29, true);
  await playLevel(page, 29, true);
  expect(await api(page, t => t.layout())).toBe('portrait');
  const previews = await expectPreviewsFit(page, 6);
  expect(previews[1]).toContain('Track 25 Hound');
  // On touch the first tap on a cell arms it and the second builds.
  await press(page, 'bar:longbow', true);
  await mapPress(page, 11, 1, true);
  await mapPress(page, 11, 1, true);
  expect(await api(page, t => t.state().towers.map(tower => ({ ...tower.cell })))).toEqual([{ col: 11, row: 1 }]);
  // No tower lands on the track: it runs through the crags.
  await press(page, 'bar:musketeer', true);
  for (const [col, row] of [[2, 4], [4, 3], [6, 2]] as const) {
    await mapPress(page, col, row, true);
    await mapPress(page, col, row, true);
  }
  expect(await api(page, t => t.state().towers.map(tower => ({ ...tower.cell })))).toEqual([{ col: 11, row: 1 }]);
  await page.evaluate(() => {
    const t = window.__tarpit!;
    t.state!().wave = 1;
    t.step!(0);
    t.startWave!();
    t.step!(60 * 4);
  });
  expect(await api(page, t => t.state().enemies.filter(e => e.road === 'goat').length)).toBeGreaterThanOrEqual(2);
  await still(page, 'level-29-goat-track');
  expect(errors).toEqual([]);
});

for (const [name, query] of [['Classic', ''], ['Paper', '&ui=new']] as const) {
  test(`the owner page holds a tips button for all 35 levels on a phone in ${name}`, async ({ page }) => {
    const errors = watch(page);
    await page.goto(`/?test=1&owner=1${query}`);
    await waitForFirstScreen(page, { showTips: true, showStory: true });
    await press(page, 'title:owner', true);
    await onScreen(page, 'owner');
    await still(page, `owner-page-${name.toLowerCase()}`);
    const boxes = await api(page, t => Object.entries(t.uiRects()).filter(([key]) => key.startsWith('title:owner:') || key === 'title:back')
      .map(([key, r]) => {
        const a = t.canvasToPage(r.x, r.y);
        const b = t.canvasToPage(r.x + r.width, r.y + r.height);
        return { key, x: a.x, y: a.y, right: b.x, bottom: b.y };
      }));
    const tips = boxes.filter(box => box.key.startsWith('title:owner:tips:'));
    expect(tips.map(box => Number(box.key.split(':').pop()))).toEqual([...CAMPAIGN_IDS]);
    const { width, height } = page.viewportSize()!;
    for (const box of boxes) {
      expect(box.right - box.x, box.key).toBeGreaterThanOrEqual(43.5);
      expect(box.bottom - box.y, box.key).toBeGreaterThanOrEqual(43.5);
      expect(box.x >= 0 && box.y >= 0 && box.right <= width && box.bottom <= height, box.key).toBe(true);
    }
    // No two targets overlap.
    for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) {
      const apart = a.right <= b.x || b.right <= a.x || a.bottom <= b.y || b.bottom <= a.y;
      expect(apart, `${a.key} and ${b.key}`).toBe(true);
    }
    expect(errors).toEqual([]);
  });
}
