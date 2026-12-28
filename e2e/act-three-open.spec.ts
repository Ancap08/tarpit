// Normal campaign access through the Citadel, including old review URLs.
import { expect, test, type Page } from '@playwright/test';
import { KEEP_MARKER } from '../src/sim';
import { KEEP_FIRST_LEVEL } from '../src/sim/keepLevels';
import { CAMPAIGN_TEXT, STORY_TEXT, lockedLevelText } from '../src/game/names';
import type { TarpitTestApi } from '../src/game/testGlobal';
import { api, press } from './campaign';
import { ACT_THREE_IDS, KEEP_IDS } from './campaignOrder';
import { onScreen } from './campaignScreens';
import { waitForFirstScreen } from './title';

const stars = (through: number) => Object.fromEntries(Array.from({ length: through }, (_, i) => [i + 1, 3 as const]));
const range = (first: number, count: number) => Array.from({ length: count }, (_, i) => first + i);
const seen = {
  'tarpit.seenBroadsides': '["opening","secondAct","ending"]',
  'tarpit.seenTips': JSON.stringify(range(1, 20)),
  'tarpit.seenActThreeTips': JSON.stringify(ACT_THREE_IDS),
};

async function seed(page: Page, through: number, records: Record<string, string> = seen) {
  // A save past level 20 carries the marker the game writes with it; without one, stars at 21 to 25 are read as the Old Keep's old numbers.
  await page.addInitScript(({ table, records, marker }) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('tarpit.campaign', JSON.stringify({ v: 2, stars: table, ...marker }));
    for (const [key, value] of Object.entries(records)) localStorage.setItem(key, value);
  }, { table: stars(through), records, marker: through > 20 ? { [KEEP_MARKER]: KEEP_FIRST_LEVEL } : {} });
}

const uiKeys = (page: Page) => api(page, t => Object.keys(t.uiRects()));
const stopIds = (page: Page) => api(page, t => t.levelStops().map(stop => stop.id));

test('a player with no switch sees Act Three on the map, locked until level 20, and Act Four locked until level 30', async ({ page }, info) => {
  const touch = info.project.name !== 'chromium';
  await seed(page, 19);
  await page.goto('/?test=1');
  await waitForFirstScreen(page, { showTips: true, showStory: true });
  await press(page, 'title:campaign', touch);
  await onScreen(page, 'levelMap');
  expect((await uiKeys(page)).filter(key => key.startsWith('title:act'))).toEqual(['title:act:1', 'title:act:2', 'title:act:3', 'title:act:4']);
  expect(await api(page, t => t.campaignLabels().map(label => label.text))).toEqual(expect.arrayContaining([...CAMPAIGN_TEXT.actTabs]));
  await press(page, 'title:act:4', touch);
  expect(await api(page, t => t.ui())).toMatchObject({ lockedMessage: lockedLevelText(30) });
  await press(page, 'title:act:3', touch);
  expect(await api(page, t => t.ui())).toMatchObject({ lockedMessage: lockedLevelText(20) });
  expect(await stopIds(page)).not.toEqual(ACT_THREE_IDS);
});

test('a save with level 20 done opens Act Three, its broadside once, and level 21 can start', async ({ page }, info) => {
  const touch = info.project.name !== 'chromium';
  await seed(page, 20);
  await page.goto('/?test=1');
  await waitForFirstScreen(page, { showTips: true, showStory: true });
  await press(page, 'title:campaign', touch);
  await onScreen(page, 'thirdAct');
  await press(page, 'title:continue', touch);
  await onScreen(page, 'levelMap');
  expect(await stopIds(page)).toEqual(ACT_THREE_IDS);
  expect(await api(page, t => t.levelStops().map(({ id, open, next }) => [id, open, next])))
    .toEqual(ACT_THREE_IDS.map(id => [id, id === 21, id === 21]));
  await press(page, 'title:stop:21', touch);
  await onScreen(page, 'levelCard');
  await press(page, 'title:play', touch);
  await onScreen(page, 'game');
  expect(await api(page, t => t.state().level?.id)).toBe(21);
  // The hidden coin purse needs only a campaign level, not the switch: it works here and does not cheat.
  const gold = await api(page, t => t.state().gold);
  expect(await api(page, t => t.findPurse().ok)).toBe(true);
  expect(await api(page, t => [t.state().gold, t.state().cheated])).toEqual([gold + 50, false]);
  const requested = await page.evaluate(() => performance.getEntriesByType('resource').map(entry => new URL(entry.name).pathname)
    .filter(path => /\/assets\/(keep|act3)\//.test(path)));
  expect(requested, 'Act Three needs no Old Keep file').toEqual([]);
});

test('winning level 20 closes the act and offers level 21; winning level 30 opens the Citadel', async ({ page }, info) => {
  const touch = info.project.name !== 'chromium';
  const win = () => page.evaluate(() => {
    const t = window.__tarpit as TarpitTestApi;
    const state = t.state();
    state.wave = state.level!.waves.length;
    state.lives = 20;
    state.phase = 'won';
    t.step(0);
  });
  await seed(page, 19, { ...seen, 'tarpit.seenSiegeBroadsides': '["thirdAct"]' });
  await page.goto('/?test=1');
  await waitForFirstScreen(page, { showTips: true, showStory: true });
  await api(page, t => t.startLevel!(20));
  await win();
  await onScreen(page, 'result');
  expect(await api(page, t => t.campaignResult())).toMatchObject({ levelId: 20, nextId: 21, actClose: STORY_TEXT.secondActClose, complete: '' });
  await press(page, 'nextLevel', touch);
  await onScreen(page, 'levelCard');
  expect(await api(page, t => t.ui())).toMatchObject({ levelId: 21 });

  // seed() only runs on the first load. Write the later progress before reloading.
  await page.evaluate(table => window.__tarpit!.setCampaignProgress!(table), stars(29));
  await page.goto('/?test=1&owner=0');
  await waitForFirstScreen(page, { showTips: true, showStory: true });
  await api(page, t => t.startLevel!(30));
  await win();
  await onScreen(page, 'result');
  expect(await api(page, t => t.campaignResult())).toMatchObject({ levelId: 30, nextId: 31, actClose: STORY_TEXT.thirdActClose, complete: '' });
  expect(await uiKeys(page)).toContain('nextLevel');
  await press(page, 'nextLevel', touch);
  await onScreen(page, 'fourthAct');
  await press(page, 'title:continue', touch);
  await onScreen(page, 'levelCard');
  expect(await api(page, t => t.ui())).toMatchObject({ levelId: 31 });
});

for (const query of ['', '&act3=0', '&act3=true', '&act3=', '&act3=2', '&owner=0', '&keep=0']) {
  test(`a Citadel save opens the first Market stop and retains Act Four (${query || 'plain link'})`, async ({ page }, info) => {
    const touch = info.project.name !== 'chromium';
    await seed(page, 35, { ...seen, 'tarpit.seenSiegeBroadsides': '["thirdAct","fourthAct","siegeEnding"]' });
    await page.goto('/?test=1' + query);
    await waitForFirstScreen(page, { showTips: true, showStory: true });
    await press(page, 'title:campaign', touch);
    await onScreen(page, 'levelMap');
    const keys = await uiKeys(page);
    expect(keys).toContain('title:act:5');
    expect(await stopIds(page)).toEqual(range(36, 10));
    expect(await api(page, t => t.levelStops().filter(stop => stop.open).map(stop => stop.id))).toEqual([36]);
    expect(await api(page, t => t.levelStops().find(stop => stop.next)?.id)).toBe(36);
    await press(page, 'title:act:4', touch);
    await expect.poll(() => stopIds(page)).toEqual(KEEP_IDS);
    const citadelKeys = await uiKeys(page);
    expect(citadelKeys).toContain('title:act:4');
    expect(citadelKeys.filter(key => key.startsWith('title:stop:'))).toEqual(KEEP_IDS.map(id => `title:stop:${id}`));
    expect(await api(page, t => t.levelStops().every(stop => stop.open))).toBe(true);
    expect(await api(page, t => t.levelStops().some(stop => stop.next))).toBe(false);
    expect(ACT_THREE_IDS.some(id => citadelKeys.includes(`title:stop:${id}`))).toBe(false);
    // Move past the cleared Citadel. No later Market stops are unlocked.
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => stopIds(page)).toEqual(range(36, 10));
    expect(await api(page, t => t.levelStops().filter(s => s.open).map(s => s.id))).toEqual([36]);
  });
}

test('the legacy switch still opens Act Four after Act Three', async ({ page }, info) => {
  const touch = info.project.name !== 'chromium';
  await seed(page, 30, { ...seen, 'tarpit.seenSiegeBroadsides': '["thirdAct","fourthAct","siegeEnding"]' });
  await page.goto('/?test=1&act3=1');
  await waitForFirstScreen(page, { showTips: true, showStory: true });
  await press(page, 'title:campaign', touch);
  await onScreen(page, 'levelMap');
  expect((await uiKeys(page)).filter(key => key.startsWith('title:act'))).toEqual(['title:act:1', 'title:act:2', 'title:act:3', 'title:act:4']);
  expect(await stopIds(page)).toEqual(KEEP_IDS);
});
