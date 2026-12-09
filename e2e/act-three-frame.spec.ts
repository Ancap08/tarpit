import { expect, test, type Page } from '@playwright/test';
import { CAMPAIGN_TEXT, LEVEL_NAMES, LEVEL_STORY, STORY_TEXT, levelNumberText, levelRuleLines, lockedLevelText } from '../src/game/names';
import { CAMPAIGN_ACTS, actLevels } from '../src/game/ui/campaignMap';
import { ACT_THREE_LEVELS, KEEP_MARKER, LEVELS, allTowers, type CampaignProgress } from '../src/sim';
import { api, mapPress, press, visibleTexts } from './campaign';
import { ACT_THREE_IDS, KEEP_IDS, LAST_BEFORE_KEEP, countThrough, keepId, wonThrough } from './campaignOrder';
import { checkSpacing, onScreen } from './campaignScreens';
import { waitForFirstScreen } from './title';

// Milestones 66 and 68: with the switch on, Act Three is ten ordinary levels
// (21 to 30) and the Old Keep is Act Four (31 to 35). Desktop project, mouse; the
// first test also turns the page to a phone's portrait size.

const SEEN = '["opening","secondAct","ending"]';
const CAMPAIGN_KEY = 'tarpit.campaign';
const actNames: string[] = [CAMPAIGN_TEXT.actOne, CAMPAIGN_TEXT.actTwo, CAMPAIGN_TEXT.actThree, CAMPAIGN_TEXT.actFour];
/** Every level up to and including this one is won with three stars. */
const through = (id: number): CampaignProgress => wonThrough(countThrough(id), () => 3 as const);
const words = (page: Page) => api(page, t => t.campaignLabels().map(line => line.text));
const firstStop = (page: Page) => api(page, t => t.levelStops()[0].id);
const rawSave = (page: Page) => page.evaluate(key => localStorage.getItem(key), CAMPAIGN_KEY);

function watch(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}

/** The title with the switch on, the given levels won and the given act broadsides already read. */
async function open(page: Page, progress: CampaignProgress, siegeSeen: string[] = []) {
  await page.goto('/?test=1&act3=1');
  await waitForFirstScreen(page, { showStory: true });
  await page.evaluate(({ progress, seen, siegeSeen }) => {
    localStorage.setItem('tarpit.seenBroadsides', seen);
    localStorage.setItem('tarpit.seenSiegeBroadsides', JSON.stringify(siegeSeen));
    window.__tarpit!.setCampaignProgress!(progress);
  }, { progress, seen: SEEN, siegeSeen });
  await press(page, 'title:campaign');
}

/** Store a save before the game's first load only; a reload keeps what the game wrote. */
const seed = (page: Page, data: Record<string, string>) => page.addInitScript(data => {
  if (sessionStorage.getItem('seeded')) return;
  sessionStorage.setItem('seeded', '1');
  for (const [key, value] of Object.entries(data)) localStorage.setItem(key, value);
}, data);

async function play(page: Page, id: number) {
  await press(page, `title:stop:${id}`);
  await onScreen(page, 'levelCard');
  await press(page, 'title:play');
  await onScreen(page, 'game');
  expect(await api(page, t => t.state().level!.id)).toBe(id);
}

async function win(page: Page) {
  await page.evaluate(() => {
    const t = window.__tarpit!;
    const s = t.state!();
    s.wave = s.level!.waves.length;
    s.lives = 15;
    s.phase = 'won';
    t.step!(0);
  });
  await onScreen(page, 'result');
}

for (const viewport of [{ width: 960, height: 580 }, { width: 390, height: 844 }]) {
  test(`after level 20 the map opens on Act Three with ten stops and each card names its rule at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = watch(page);
    await page.setViewportSize(viewport);
    await open(page, through(LEVELS.length));
    await onScreen(page, 'thirdAct');
    expect(await words(page)).toEqual(expect.arrayContaining([STORY_TEXT.thirdActNotice, STORY_TEXT.thirdActReply]));
    await checkSpacing(page);
    await press(page, 'title:continue');
    await onScreen(page, 'levelMap');
    expect(ACT_THREE_IDS).toEqual([21, 22, 23, 24, 25, 26, 27, 28, 29, 30]);
    expect(await api(page, t => t.levelStops().map(({ id, open, next }) => [id, open, next])))
      .toEqual([[21, true, true], ...ACT_THREE_IDS.slice(1).map(id => [id, false, false])]);
    expect(await words(page)).toEqual(expect.arrayContaining([CAMPAIGN_TEXT.actThree, ...CAMPAIGN_TEXT.actTabs]));
    expect(await words(page)).not.toContain(CAMPAIGN_TEXT.actFour);
    await checkSpacing(page);
    for (const level of ACT_THREE_LEVELS) {
      await test.step(`Level ${level.id} card`, async () => {
        await page.evaluate(stars => window.__tarpit!.setCampaignProgress!(stars), through(level.id - 1));
        await onScreen(page, 'levelMap');
        await press(page, `title:stop:${level.id}`);
        await onScreen(page, 'levelCard');
        const rules = levelRuleLines(level);
        // The Climb, the Crest and the Summit are the Pass and its collectors; they add no rule row.
        expect(rules.length > 0, `level ${level.id} rule rows`).toBe(![26, 27, 30].includes(level.id));
        const card = [levelNumberText(level.id), LEVEL_NAMES[level.id].name, LEVEL_STORY[level.id].notice, ...rules];
        let shown = await words(page);
        // A card too long for one side keeps its map notes on the reverse.
        const paged = await api(page, t => !!t.uiRects()['title:cardPage']);
        expect(shown).toEqual(expect.arrayContaining(card));
        expect(shown).not.toContain(CAMPAIGN_TEXT.gateRule);
        expect(shown).not.toContain('Old Keep');
        await checkSpacing(page);
        if (paged) {
          await press(page, 'title:cardPage');
          await onScreen(page, 'levelCard');
          shown = await words(page);
          await checkSpacing(page);
          await press(page, 'title:cardPage');
          await onScreen(page, 'levelCard');
        }
        expect(shown).toContain(LEVEL_NAMES[level.id].twist);
        await press(page, 'title:back');
        await onScreen(page, 'levelMap');
      });
    }
    expect(errors).toEqual([]);
  });
}

test('the four act pages turn by their tabs and by the arrow keys, and a locked act says what to win', async ({ page }) => {
  const errors = watch(page);
  const firsts = CAMPAIGN_ACTS.map(act => actLevels(act)[0].id);
  expect(firsts).toEqual([1, 11, ACT_THREE_IDS[0], KEEP_IDS[0]]);

  // With only Act Two won, Act Four is locked behind the last level of Act Three.
  await open(page, through(LEVELS.length), ['thirdAct']);
  await onScreen(page, 'levelMap');
  expect(await firstStop(page)).toBe(ACT_THREE_IDS[0]);
  expect((await api(page, t => Object.keys(t.uiRects()))).filter(key => key.startsWith('title:act')))
    .toEqual(CAMPAIGN_ACTS.map(act => `title:act:${act}`));
  await press(page, 'title:act:4');
  expect(await api(page, t => t.ui())).toMatchObject({ lockedMessage: lockedLevelText(LAST_BEFORE_KEEP) });
  expect(await firstStop(page)).toBe(ACT_THREE_IDS[0]);
  await page.keyboard.press('ArrowRight');
  await onScreen(page, 'levelMap');
  expect(await firstStop(page)).toBe(ACT_THREE_IDS[0]);

  // With Act Three won every page is open.
  await page.evaluate(stars => window.__tarpit!.setCampaignProgress!(stars), through(LAST_BEFORE_KEEP));
  await onScreen(page, 'levelMap');
  await press(page, 'title:act:4');
  await onScreen(page, 'fourthAct');
  expect(await words(page)).toEqual(expect.arrayContaining([STORY_TEXT.fourthActNotice, STORY_TEXT.fourthActReply]));
  await press(page, 'title:continue');
  await onScreen(page, 'levelMap');
  for (const act of [4, 1, 3, 2, 4] as const) {
    await press(page, `title:act:${act}`);
    await onScreen(page, 'levelMap');
    expect(await api(page, t => t.levelStops().map(stop => stop.id)), `tab ${act}`).toEqual(actLevels(act).map(level => level.id));
    expect(await api(page, t => t.ui())).toMatchObject({ lockedMessage: null });
    expect(await words(page)).toContain(actNames[act - 1]);
    expect((await words(page)).filter(text => actNames.includes(text))).toEqual([actNames[act - 1]]);
    await checkSpacing(page);
  }

  // An arrow key walks the open stops and turns the page past the end of a sheet.
  const turn = async (key: 'ArrowLeft' | 'ArrowRight', stops: number) => {
    const from = await firstStop(page);
    let presses = 0;
    while (await firstStop(page) === from && presses < stops + 1) {
      await page.keyboard.press(key);
      await onScreen(page, 'levelMap');
      presses++;
    }
    return presses;
  };
  // The Keep's sheet opens on its next level, the first: one press leaves it.
  expect(await turn('ArrowLeft', 1)).toBe(1);
  expect(await firstStop(page)).toBe(ACT_THREE_IDS[0]);
  // It arrives on the last stop of the sheet before, so one press goes forward again.
  expect(await turn('ArrowRight', 1)).toBe(1);
  expect(await firstStop(page)).toBe(KEEP_IDS[0]);
  for (const act of [3, 2, 1] as const) {
    const leaving = actLevels((act + 1) as 2 | 3 | 4).length;
    expect(await turn('ArrowLeft', leaving), `left to act ${act}`).toBe(act === 3 ? 1 : leaving);
    expect(await firstStop(page)).toBe(firsts[act - 1]);
  }
  // Going forward it arrives on the first stop, so the next turn walks the whole sheet.
  for (const act of [2, 3, 4] as const) {
    const leaving = actLevels((act - 1) as 1 | 2 | 3).length;
    expect(await turn('ArrowRight', leaving), `right to act ${act}`).toBe(act === 2 ? 1 : leaving);
    expect(await firstStop(page)).toBe(firsts[act - 1]);
  }
  await page.keyboard.press('Enter');
  await onScreen(page, 'levelCard');
  expect(await api(page, t => t.ui())).toMatchObject({ levelId: KEEP_IDS[0] });
  expect(errors).toEqual([]);
});

test('level 21 is an ordinary game without the Cannon or the Mortar, and level 22 offers no upgrade', async ({ page }) => {
  const errors = watch(page);
  const [requisitioned, embargo] = ACT_THREE_LEVELS;
  await open(page, through(LEVELS.length), ['thirdAct']);
  await onScreen(page, 'levelMap');
  await play(page, requisitioned.id);
  const field = await api(page, t => ({
    gate: t.state().gate, map: t.state().map.id, keep: !!t.keep?.(), gold: t.state().gold, keys: Object.keys(t.uiRects()),
  }));
  expect(field.gate).toBeUndefined();
  expect(field).toMatchObject({ map: 'meadow', keep: false, gold: requisitioned.startGold });
  expect(requisitioned.map).toBe('meadow');
  await expect(page.locator('#game [aria-hidden=true] canvas')).toHaveCount(0);
  expect(field.keys.filter(key => /^(gate|repair|wallSite|road:|window:)/.test(key))).toEqual([]);
  // The bar keeps all six slots, as on every level; a tower the level withholds is locked in its slot.
  const slots = await page.evaluate(() => {
    const t = window.__tarpit!;
    const scene = t.game.scene.getScene('game');
    return Object.keys(t.uiRects()).filter(key => key.startsWith('bar:')).map(key => {
      const type = key.slice(4);
      const lock = scene.children.getByName(`bar-lock:${type}`) as Phaser.GameObjects.Graphics | null;
      return { type, locked: !!lock?.visible && lock.alpha > 0 && lock.commandBuffer.length > 0 };
    });
  });
  const taken = allTowers.filter(type => !requisitioned.allowedTowers.includes(type));
  expect(taken).toEqual(['cannon', 'mortar']);
  expect(slots.map(slot => slot.type).sort()).toEqual([...allTowers].sort());
  for (const { type, locked } of slots) expect(locked, `${type} drawn lock`).toBe((taken as string[]).includes(type));
  for (const type of allTowers) {
    const offered = !taken.includes(type);
    await press(page, `bar:${type}`);
    expect(await api(page, t => t.ui().pick), `${type} picked from the bar`).toBe(offered ? type : null);
    if (offered) await press(page, `bar:${type}`);
    expect(await api(page, t => t.ui().pick)).toBeNull();
  }
  for (const type of taken) {
    expect(await page.evaluate(type => {
      const t = window.__tarpit!;
      t.state!().gold = 5000;
      for (let col = 1; col < 29; col++) for (let row = 1; row < 15; row++) {
        const result = t.buildAt!(col, row, type);
        if (result.ok || result.reason !== 'tower-locked') return { col, row, ...result };
      }
      return 'locked everywhere';
    }, type), type).toBe('locked everywhere');
  }

  // Build one tower through the scene and open its panel with a real click.
  const buildAndOpen = async () => {
    const cell = await page.evaluate(() => {
      const t = window.__tarpit!;
      t.state!().gold = 5000;
      for (let col = 1; col < 29; col++) for (let row = 1; row < 15; row++) {
        if (t.buildAt!(col, row, 'musketeer').ok) return { col, row };
      }
      throw new Error('No cell took a tower');
    });
    await mapPress(page, cell.col, cell.row);
    await page.waitForFunction(() => !!window.__tarpit!.uiRects()['panel:close']);
    return { cell, keys: (await api(page, t => Object.keys(t.uiRects()))).filter(key => key.startsWith('panel:')) };
  };
  // Level 21 still upgrades, so the missing button on 22 is the embargo and not the fixture.
  expect((await buildAndOpen()).keys).toEqual(expect.arrayContaining(['panel:upgrade', 'panel:sell']));

  await win(page);
  await press(page, 'nextLevel');
  await onScreen(page, 'levelCard');
  expect(await api(page, t => t.ui())).toMatchObject({ levelId: embargo.id });
  await press(page, 'title:play');
  await onScreen(page, 'game');
  expect(await api(page, t => ({ id: t.state().level!.id, gate: t.state().gate, map: t.state().map.id })))
    .toEqual({ id: embargo.id, gate: undefined, map: embargo.map });
  expect(embargo.maxTowerLevel).toBe(1);
  const { cell, keys } = await buildAndOpen();
  expect(keys).toContain('panel:sell');
  expect(keys.filter(key => /upgrade|path/i.test(key))).toEqual([]);
  expect(await page.evaluate(({ col, row }) => window.__tarpit!.upgradeAt!(col, row).ok, cell)).toBe(false);
  expect(errors).toEqual([]);
});

test('winning level 30 closes the act and leads through the fourth broadside to level 31', async ({ page }) => {
  const errors = watch(page);
  const last = ACT_THREE_IDS.at(-1)!;
  await open(page, through(last - 1), ['thirdAct']);
  await onScreen(page, 'levelMap');
  await play(page, last);
  await win(page);
  const result = await api(page, t => t.campaignResult());
  expect(result).toMatchObject({ levelId: last, actClose: STORY_TEXT.thirdActClose, complete: '', nextId: KEEP_IDS[0] });
  expect([last, KEEP_IDS[0]]).toEqual([30, 31]);
  expect(await visibleTexts(page)).toContain(STORY_TEXT.thirdActClose);
  await checkSpacing(page);
  await press(page, 'nextLevel');
  await onScreen(page, 'fourthAct');
  expect(await words(page)).toEqual(expect.arrayContaining([STORY_TEXT.fourthActNotice, STORY_TEXT.fourthActReply]));
  await press(page, 'title:continue');
  await onScreen(page, 'levelCard');
  expect(await api(page, t => t.ui())).toMatchObject({ levelId: KEEP_IDS[0] });
  expect(await words(page)).toEqual(expect.arrayContaining([LEVEL_NAMES[KEEP_IDS[0]].name, CAMPAIGN_TEXT.gateRule]));
  expect(await page.evaluate(() => localStorage.getItem('tarpit.seenSiegeBroadsides'))).toBe('["thirdAct","fourthAct"]');
  await press(page, 'title:play');
  await onScreen(page, 'game');
  expect(await api(page, t => ({ id: t.state().level!.id, map: t.state().map.id, gate: !!t.state().gate })))
    .toEqual({ id: KEEP_IDS[0], map: 'citadel', gate: true });
  expect(errors).toEqual([]);
});

test('an old Keep save without the marker loads its stars on 31 and 32, and the next save carries the marker', async ({ page }) => {
  const errors = watch(page);
  const twenty = Object.fromEntries(LEVELS.map(level => [level.id, 3]));
  // Written before Act Three took these numbers: 21 and 22 are the Keep's first two levels.
  const old = JSON.stringify({ v: 2, stars: { ...twenty, 21: 3, 22: 1 } });
  expect(old).not.toContain(KEEP_MARKER);
  await seed(page, { [CAMPAIGN_KEY]: old, 'tarpit.seenBroadsides': SEEN, 'tarpit.seenSiegeBroadsides': '["thirdAct"]' });
  await page.goto('/?test=1&act3=1');
  await waitForFirstScreen(page, { showStory: true });
  const moved = { ...twenty, [keepId(1)]: 3, [keepId(2)]: 1 };
  expect(await api(page, t => t.progress())).toEqual(moved);
  await press(page, 'title:campaign');
  await onScreen(page, 'levelMap');
  // Act Three is unplayed, so the map opens there and the Keep waits behind it.
  expect(await api(page, t => t.levelStops().map(({ id, open, stars, next }) => [id, open, stars, next])))
    .toEqual([[21, true, 0, true], ...ACT_THREE_IDS.slice(1).map(id => [id, false, 0, false])]);
  await press(page, 'title:act:4');
  expect(await api(page, t => t.ui())).toMatchObject({ lockedMessage: lockedLevelText(LAST_BEFORE_KEEP) });
  // Reading moves nothing on disk.
  expect(await rawSave(page)).toBe(old);

  await play(page, 21);
  await win(page);
  const saved = JSON.parse((await rawSave(page))!);
  expect(saved).toEqual({ v: 2, stars: { ...moved, 21: 3 }, [KEEP_MARKER]: 31 });
  expect(saved.stars[22]).toBeUndefined();
  // With the marker the stars stay where they are on the next load.
  await page.reload();
  await waitForFirstScreen(page, { showStory: true });
  expect(await api(page, t => t.progress())).toEqual({ ...moved, 21: 3 });
  // The Keep's stars show on its own sheet once Act Three is won.
  await page.evaluate(stars => window.__tarpit!.setCampaignProgress!(stars),
    { ...moved, ...Object.fromEntries(ACT_THREE_IDS.map(id => [id, 2])) });
  await page.evaluate(() => localStorage.setItem('tarpit.seenSiegeBroadsides', '["thirdAct","fourthAct"]'));
  await press(page, 'title:campaign');
  await onScreen(page, 'levelMap');
  expect(await api(page, t => t.levelStops().map(({ id, open, stars, next }) => [id, open, stars, next]))).toEqual([
    [keepId(1), true, 3, false], [keepId(2), true, 1, false], [keepId(3), true, 0, true],
    [keepId(4), false, 0, false], [keepId(5), false, 0, false],
  ]);
  expect(errors).toEqual([]);
});

test('a save of levels 1 to 20 is left byte for byte by a load, and a better win writes it without the marker', async ({ page }) => {
  const errors = watch(page);
  const stars = Object.fromEntries(LEVELS.map(level => [level.id, level.id === LEVELS.length ? 1 : 3]));
  const old = JSON.stringify({ v: 2, stars });
  await seed(page, { [CAMPAIGN_KEY]: old, 'tarpit.seenBroadsides': SEEN, 'tarpit.seenSiegeBroadsides': '["thirdAct"]' });
  await page.goto('/?test=1&act3=1');
  await waitForFirstScreen(page, { showStory: true });
  expect(await api(page, t => t.progress())).toEqual(stars);
  await press(page, 'title:campaign');
  await onScreen(page, 'levelMap');
  expect(await firstStop(page)).toBe(ACT_THREE_IDS[0]);
  expect(await rawSave(page)).toBe(old);
  await page.reload();
  await waitForFirstScreen(page, { showStory: true });
  expect(await rawSave(page)).toBe(old);

  // A better result on level 20 is saved as it always was.
  await press(page, 'title:campaign');
  await onScreen(page, 'levelMap');
  await press(page, 'title:act:2');
  await onScreen(page, 'levelMap');
  await play(page, LEVELS.length);
  await win(page);
  const rewritten = (await rawSave(page))!;
  expect(rewritten).toBe(JSON.stringify({ v: 2, stars: { ...stars, [LEVELS.length]: 3 } }));
  expect(rewritten).not.toContain(KEEP_MARKER);
  expect(errors).toEqual([]);
});
