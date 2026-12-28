import { expect, test, type Page } from '@playwright/test';
import { STORY_TEXT } from '../src/game/names';
import { KEEP_MARKER, serializeProgress, type CampaignProgress } from '../src/sim';
import { api, press } from './campaign';
import { ACT_THREE_IDS, KEEP_IDS, LAST_BEFORE_KEEP, countThrough, keepId, wonThrough } from './campaignOrder';
import { onScreen } from './campaignScreens';
import { waitForFirstScreen } from './title';

// Verifier (Claude Sonnet), milestone 52c: saved progress and story across the
// Act Three switch. Desktop project, mouse. Each test sets a limit for a CI
// machine about four times slower than this one.

// The first n levels in campaign order, written as the game writes a save:
// one that holds a level past 20 carries the marker for the Keep's numbers.
const wins = (n: number, extra: Record<number, number> = {}) => serializeProgress(
  { ...wonThrough(n, i => (i + 1) % 4), ...extra } as CampaignProgress);
const OLD_SEEN = '["opening","secondAct","ending"]';

function watch(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}
const storage = (page: Page) => page.evaluate(() =>
  Object.fromEntries(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])));
const seed = (page: Page, data: Record<string, string>) => page.addInitScript(d => {
  // Only the first document of the test; a reload keeps whatever the game wrote.
  if (sessionStorage.getItem('seeded')) return;
  sessionStorage.setItem('seeded', '1');
  for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v);
}, data);
async function win(page: Page) {
  await page.evaluate(() => {
    const t = window.__tarpit!; const s = t.state!();
    s.wave = s.level!.waves.length; s.lives = 15; s.phase = 'won'; t.step!(0);
  });
  await onScreen(page, 'result');
}

test('a save written with Act Three on loads and keeps everything with the switch off', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watch(page);
  const written = {
    'tarpit.campaign': wins(20, { 21: 3, 22: 2, 23: 1, 24: 3, 25: 3, 26: 1, 27: 2, 28: 3, 29: 1, 30: 1, [keepId(1)]: 2, [keepId(2)]: 3 }),
    'tarpit.seenBroadsides': OLD_SEEN,
  };
  expect(JSON.parse(written['tarpit.campaign'])[KEEP_MARKER]).toBe(KEEP_IDS[0]);
  await seed(page, written);
  await page.goto('/?test=1&act3=1');
  await waitForFirstScreen(page, { showStory: true });
  await press(page, 'title:campaign');
  await onScreen(page, 'fourthAct'); // the next level is in the Keep: marks its broadside as seen
  await press(page, 'title:continue');
  await onScreen(page, 'levelMap');
  expect(await api(page, t => t.levelStops().map(s => [s.id, s.stars]))).toEqual(
    [[keepId(1), 2], [keepId(2), 3], [keepId(3), 0], [keepId(4), 0], [keepId(5), 0]]);
  const withSwitchOn = await storage(page);
  expect(withSwitchOn['tarpit.campaign']).toBe(written['tarpit.campaign']);
  expect(withSwitchOn['tarpit.seenSiegeBroadsides']).toContain('fourthAct');

  // A player returning without the old switch resumes on the first unfinished tier.
  await page.goto('/?test=1');
  await waitForFirstScreen(page, { showStory: true });
  await press(page, 'title:campaign');
  await onScreen(page, 'levelMap');
  expect(await api(page, t => t.levelStops().find(s => s.next)?.id)).toBe(keepId(3));
  await press(page, 'title:act:3');
  await onScreen(page, 'thirdAct');
  await press(page, 'title:continue');
  await onScreen(page, 'levelMap');
  const stops = await api(page, t => t.levelStops().map(s => [s.id, s.open, s.stars]));
  expect(stops.map(s => s[0])).toEqual(ACT_THREE_IDS);
  expect(stops.every(s => s[1])).toBe(true);
  expect(await api(page, t => Object.keys(t.uiRects()).filter(key => key.startsWith('title:act')))).toEqual(['title:act:1', 'title:act:2', 'title:act:3', 'title:act:4']);
  expect(stops.map(s => s[2])).toEqual([3, 2, 1, 3, 3, 1, 2, 3, 1, 1]);
  // Replay level 30 through the real route: the siege follows, and the Keep's stars stay in the save.
  await press(page, 'title:stop:30');
  await onScreen(page, 'levelCard');
  await press(page, 'title:play');
  await onScreen(page, 'game');
  await win(page);
  const result = await api(page, t => t.campaignResult());
  expect(result?.actClose).toBe(STORY_TEXT.thirdActClose);
  expect(result?.nextId).toBe(keepId(1));
  expect(result?.complete).toBe('');
  const after = await storage(page);
  // The switch-off visit shows Act Three's broadside, so that record gains one entry; every other record is as it was.
  for (const key of Object.keys(withSwitchOn).filter(key => !['tarpit.campaign', 'tarpit.seenSiegeBroadsides'].includes(key))) expect(after[key], key).toBe(withSwitchOn[key]);
  expect(JSON.parse(after['tarpit.seenSiegeBroadsides']!)).toEqual(expect.arrayContaining(['thirdAct', 'fourthAct']));
  // Level 30 was replayed for a better result (1 to 2 or 3 stars); the rest of Act Three and the Keep are untouched.
  expect(after['tarpit.campaign']).not.toBe(withSwitchOn['tarpit.campaign']);
  const rewritten = JSON.parse(after['tarpit.campaign']!);
  const stars = rewritten.stars;
  expect(Object.keys(stars)).toHaveLength(32);
  expect([21, 22, 23, 24, 25, 26, 27, 28, 29].map(id => stars[id])).toEqual([3, 2, 1, 3, 3, 1, 2, 3, 1]);
  expect(stars[30]).toBeGreaterThan(1);
  expect([keepId(1), keepId(2)].map(id => stars[id])).toEqual([2, 3]);
  expect(stars[20]).toBe(0); // not replayed
  // The switch-off visit keeps the marker, so the Keep's stars are not moved a second time.
  expect(rewritten[KEEP_MARKER]).toBe(KEEP_IDS[0]);
  expect(errors).toEqual([]);
});

test('a public player with levels 1 to 20 done wins level 21 and the save gains the star and the Keep marker', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watch(page);
  const old = serializeProgress(wonThrough(20, () => 2) as CampaignProgress);
  expect(JSON.parse(old)[KEEP_MARKER]).toBeUndefined(); // a save as the game wrote it before any level past 20
  await seed(page, { 'tarpit.campaign': old, 'tarpit.seenBroadsides': OLD_SEEN });
  await page.goto('/?test=1'); // no switch
  await waitForFirstScreen(page, { showStory: true });
  await press(page, 'title:campaign');
  await onScreen(page, 'thirdAct');
  await press(page, 'title:continue');
  await onScreen(page, 'levelMap');
  expect(await api(page, t => t.levelStops().map(s => s.id))).toEqual(ACT_THREE_IDS);
  await press(page, 'title:stop:21');
  await onScreen(page, 'levelCard');
  await press(page, 'title:play');
  await onScreen(page, 'game');
  await win(page);
  expect(await api(page, t => t.campaignResult())).toMatchObject({ levelId: 21, nextId: 22 });
  const saved = JSON.parse((await storage(page))['tarpit.campaign']!);
  expect(saved.stars[21]).toBeGreaterThan(0);
  expect(Object.keys(saved.stars)).toHaveLength(21);
  expect(saved[KEEP_MARKER]).toBe(KEEP_IDS[0]);
  await page.reload();
  await waitForFirstScreen(page, { showStory: true });
  await press(page, 'title:campaign');
  await onScreen(page, 'levelMap'); // no broadside the second time
  expect(await api(page, t => t.levelStops().find(s => s.next)?.id)).toBe(22);
  expect(await api(page, t => t.progress()[21])).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('a player in Act Two reaches Act Three through level 20 with the new close and no old ending', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watch(page);
  await seed(page, { 'tarpit.campaign': wins(14), 'tarpit.seenBroadsides': '["opening","secondAct"]' });
  await page.goto('/?test=1&act3=1');
  await waitForFirstScreen(page, { showStory: true });
  await press(page, 'title:campaign');
  await onScreen(page, 'levelMap');
  await press(page, 'title:act:3');
  expect(await api(page, t => t.levelStops()[0].id)).toBeLessThan(21);
  // Jump the saved progress to level 19 done and play level 20 for real.
  await page.evaluate(w => window.__tarpit!.setCampaignProgress!(JSON.parse(w).stars), wins(19));
  await onScreen(page, 'levelMap');
  await press(page, 'title:stop:20');
  await onScreen(page, 'levelCard');
  await press(page, 'title:play');
  await onScreen(page, 'game');
  await win(page);
  const result = await api(page, t => t.campaignResult());
  expect(result?.actClose).toBe('He will be back, and he is bringing the army.');
  expect(result?.complete).toBe('');
  expect(result?.nextId).toBe(21);
  await press(page, 'nextLevel');
  await onScreen(page, 'thirdAct');
  const data = await storage(page);
  expect(data['tarpit.seenSiegeBroadsides']).toBe('["thirdAct"]');
  expect(data['tarpit.seenBroadsides']).toBe('["opening","secondAct"]'); // 'ending' is still unseen for a switch-off visit
  expect(errors).toEqual([]);
});

test('a save finished through Act Three meets the Keep broadside once and stars for its first level persist', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watch(page);
  const first = KEEP_IDS[0];
  await seed(page, {
    'tarpit.campaign': wins(countThrough(LAST_BEFORE_KEEP)), 'tarpit.seenBroadsides': OLD_SEEN,
    'tarpit.seenSiegeBroadsides': '["thirdAct"]',
  });
  await page.goto('/?test=1&act3=1');
  await waitForFirstScreen(page, { showStory: true });
  await press(page, 'title:campaign');
  await onScreen(page, 'fourthAct');
  await press(page, 'title:continue');
  await onScreen(page, 'levelMap');
  expect(await api(page, t => t.levelStops().map(s => s.id))).toEqual(KEEP_IDS);
  await press(page, `title:stop:${first}`);
  await onScreen(page, 'levelCard');
  await press(page, 'title:play');
  await onScreen(page, 'game');
  expect(await api(page, t => t.state().map.id)).toBe('citadel');
  await win(page);
  const data = await storage(page);
  expect(data['tarpit.seenBroadsides']).toBe(OLD_SEEN);
  expect(data['tarpit.seenSiegeBroadsides']).toBe('["thirdAct","fourthAct"]');
  await page.reload();
  await waitForFirstScreen(page, { showStory: true });
  await press(page, 'title:campaign');
  await onScreen(page, 'levelMap'); // no broadside the second time
  expect(await api(page, t => t.levelStops().find(s => s.next)?.id)).toBe(keepId(2));
  expect(await page.evaluate(id => window.__tarpit!.progress!()[id], first)).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('a player in Act Three reaches the Old Keep through its last level with the act close and no ending', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watch(page);
  const last = ACT_THREE_IDS.at(-1)!;
  expect(last).toBe(LAST_BEFORE_KEEP);
  await seed(page, {
    'tarpit.campaign': wins(countThrough(ACT_THREE_IDS[1])), 'tarpit.seenBroadsides': OLD_SEEN,
    'tarpit.seenSiegeBroadsides': '["thirdAct"]',
  });
  await page.goto('/?test=1&act3=1');
  await waitForFirstScreen(page, { showStory: true });
  await press(page, 'title:campaign');
  await onScreen(page, 'levelMap');
  await press(page, 'title:act:4');
  expect(await api(page, t => t.levelStops()[0].id)).toBeLessThan(KEEP_IDS[0]);
  // Jump the saved progress to one level short of the Keep and play that level for real.
  await page.evaluate(w => window.__tarpit!.setCampaignProgress!(JSON.parse(w).stars), wins(countThrough(last) - 1));
  await onScreen(page, 'levelMap');
  await press(page, `title:stop:${last}`);
  await onScreen(page, 'levelCard');
  await press(page, 'title:play');
  await onScreen(page, 'game');
  await win(page);
  const result = await api(page, t => t.campaignResult());
  expect(result?.actClose).toBe(STORY_TEXT.thirdActClose);
  expect(result?.complete).toBe('');
  expect(result?.nextId).toBe(KEEP_IDS[0]);
  await press(page, 'nextLevel');
  await onScreen(page, 'fourthAct');
  const data = await storage(page);
  expect(data['tarpit.seenSiegeBroadsides']).toBe('["thirdAct","fourthAct"]');
  expect(data['tarpit.seenBroadsides']).toBe(OLD_SEEN);
  expect(errors).toEqual([]);
});
