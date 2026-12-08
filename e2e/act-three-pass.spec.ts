import { expect, test } from '@playwright/test';
import { CAMPAIGN_TEXT, LEVEL_NAMES, STORY_TEXT, levelRuleLines } from '../src/game/names';
import { ACT_THREE_LEVELS, PASS_GOAT_ROAD } from '../src/sim';
import { PASS_IDS, expectPreviewsFit, openActThree, playLevel, still, watch } from './actThreePass';
import { api, press, visibleTexts } from './campaign';
import { ACT_THREE_IDS } from './campaignOrder';
import { checkSpacing, onScreen } from './campaignScreens';

// Milestone 68, desktop project (960 x 580, mouse, Classic): the five Pass
// levels start from their cards, the goat track opens on level 29 only, and
// the act runs on from level 25 to level 26.

const level = (id: number) => ACT_THREE_LEVELS.find(entry => entry.id === id)!;

test('the Act Three page has ten stops and every Pass level starts on the Pass with its own rules', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watch(page);
  await openActThree(page, 30);
  expect(await api(page, t => t.levelStops().map(stop => stop.id))).toEqual([...ACT_THREE_IDS]);
  await checkSpacing(page);
  await still(page, 'act-three-map');
  for (const id of PASS_IDS) {
    await test.step(`Level ${id}`, async () => {
      await press(page, `title:stop:${id}`);
      await onScreen(page, 'levelCard');
      const shown = await api(page, t => t.campaignLabels().map(line => line.text));
      expect(shown).toEqual(expect.arrayContaining([LEVEL_NAMES[id].name, ...levelRuleLines(level(id))]));
      await checkSpacing(page);
      await still(page, `card-${id}`);
      await press(page, 'title:play');
      await onScreen(page, 'game');
      const state = await api(page, t => {
        const s = t.state();
        return { id: s.level!.id, map: s.map.id, roads: (s.map.otherRoads ?? []).map(road => road.id), gate: !!s.gate,
          taxes: Object.keys(s.level!.taxes ?? {}), gold: s.gold, keys: Object.keys(t.uiRects()) };
      });
      expect(state).toMatchObject({ id, map: 'pass', gate: false, gold: level(id).startGold,
        roads: id === 29 ? [PASS_GOAT_ROAD] : [], taxes: id === 28 ? ['curfew'] : [] });
      // Nothing of the Old Keep's screen comes with a second road.
      expect(state.keys.filter(key => /^(gate|repair|wallSite|road:|window:)/.test(key))).toEqual([]);
      await still(page, `level-${id}-setup`);
      await openActThree(page, 30);
    });
  }
  expect(errors).toEqual([]);
});

test('on level 29 the wolves walk the goat track, join the road at the crest and can be shot there', async ({ page }) => {
  const errors = watch(page);
  await openActThree(page, 29);
  await playLevel(page, 29);
  // Wave 1 has no wolves; from wave 2 the next-wave line names both ways in.
  const previews = await expectPreviewsFit(page, 6);
  expect(previews[0]).toBe('Next: 58 Collector');
  expect(previews[1]).toBe('Next: Road 81 Redcoat · Track 25 Hound');
  for (const text of previews.slice(1)) expect(text).toMatch(/Track \d+ Hound/);
  await page.evaluate(() => {
    const t = window.__tarpit!;
    const s = t.state!();
    s.gold = 2000;
    // The crest's high ground, over the place the track joins the road.
    t.buildAt!(11, 1, 'longbow');
    t.buildAt!(13, 1, 'musketeer');
    s.wave = 1;
    t.step!(0);
  });
  await page.evaluate(() => { window.__tarpit!.startWave!(); window.__tarpit!.step!(60 * 4); });
  const early = await api(page, t => t.state().enemies.map(e => ({ type: e.type, road: e.road, distance: e.distance })));
  expect(early.filter(e => e.type === 'wolf').length).toBeGreaterThanOrEqual(2);
  expect(early.filter(e => e.type === 'wolf').every(e => e.road === 'goat')).toBe(true);
  expect(early.filter(e => e.type !== 'wolf').every(e => e.road === undefined)).toBe(true);
  await still(page, 'level-29-goat-track');
  const before = await api(page, t => t.state().gold);
  await page.evaluate(() => window.__tarpit!.step!(60 * 20));
  // Wolves past the join are on the crest with the shieldbearers still down on the coil.
  const late = await api(page, t => ({ gold: t.state().gold, lives: t.state().lives }));
  expect(late.gold).toBeGreaterThan(before);
  await still(page, 'level-29-wolves-on-the-crest');
  expect(errors).toEqual([]);
});

test('winning level 25 leads on to level 26 with no act close, and level 26 walks the coil', async ({ page }) => {
  const errors = watch(page);
  await openActThree(page, 25);
  await press(page, 'title:stop:25');
  await onScreen(page, 'levelCard');
  await press(page, 'title:play');
  await onScreen(page, 'game');
  await page.evaluate(() => {
    const t = window.__tarpit!;
    const s = t.state!();
    s.wave = s.level!.waves.length;
    s.lives = 15;
    s.phase = 'won';
    t.step!(0);
  });
  await onScreen(page, 'result');
  expect(await api(page, t => t.campaignResult())).toMatchObject({ levelId: 25, actClose: '', complete: '', nextId: 26 });
  expect(await visibleTexts(page)).not.toContain(STORY_TEXT.thirdActClose);
  await press(page, 'nextLevel');
  await onScreen(page, 'levelCard');
  expect(await api(page, t => t.campaignLabels().map(line => line.text))).toEqual(expect.arrayContaining([LEVEL_NAMES[26].name, CAMPAIGN_TEXT.inForce]));
  await press(page, 'title:play');
  await onScreen(page, 'game');
  // Wave 2 is the first wolf pack: twenty seconds in, wolves are on all three lanes of the coil.
  await page.evaluate(() => {
    const t = window.__tarpit!;
    t.state!().wave = 1;
    t.step!(0);
    t.startWave!();
    t.step!(60 * 14);
  });
  const rows = await api(page, t => t.state().enemies.filter(e => e.type === 'wolf').map(e => Math.round(e.distance)));
  expect(rows.length).toBeGreaterThan(15);
  expect(rows.some(d => d < 320) && rows.some(d => d > 384 && d < 640) && rows.some(d => d > 704 && d < 960)).toBe(true);
  await still(page, 'level-26-coil');
  await still(page, 'level-26-coil-close', { x: 0, y: 250, width: 420, height: 260 });
  expect(errors).toEqual([]);
});
