import { expect, test, type Page } from '@playwright/test';
import type { GameScene } from '../src/game/GameScene';
import { serializeProgress } from '../src/sim';
import { CAMPAIGN_IDS, keepId, wonThrough, NO_OLD_KEEP, OLD_KEEP_LEVEL } from './campaignOrder';
import { audio, count, countContexts, contexts, press } from './sound';
import { keepLook, waitForFirstScreen } from './title';

// Milestone 65: live pages here keep the old default look, Painted (3D is the default now).
test.beforeEach(({ context }) => keepLook(context));

test.describe.configure({ timeout: 60_000 });

async function waitForKeep(page: Page) {
  await page.waitForFunction(() => window.__tarpit?.game.scene.isActive('game')
    && !!window.__tarpit.uiRects()['startWave']
    && document.querySelector<HTMLElement>('#keep-status')?.hidden,
  undefined, { timeout: 40_000 });
}

// The siege sound set on the Old Keep's siege screens. Since step T3 no level is on the Old Keep (the exhibition has
// no siege screens): these checks skip. The citadel's tiers, 31 to 35, have the same cues since the finishing batch's
// step F3, tested in citadel-sound.spec.ts.
async function openKeep(page: Page, options: string) {
  test.skip(OLD_KEEP_LEVEL === undefined, NO_OLD_KEEP);
  await page.goto(`/?keep=${OLD_KEEP_LEVEL}&renderer=canvas${options}`);
  await waitForKeep(page);
  await page.mouse.click(1, 1);
}

function siegeCues(counts: Record<string, number>) {
  return Object.keys(counts).filter(name => name.startsWith('siege.'));
}

test('the HUD mute button silences the active siege drum and restores it', async ({ page }) => {
  await openKeep(page, '&act3=1');
  await page.waitForFunction(() => window.__tarpit!.audio().context === 'running');
  await press(page, 'startWave', false);
  await page.waitForFunction(() => !!window.__tarpit!.audio().played['siege.drum']);
  await press(page, 'mute', false);
  const muted = await audio(page);
  expect(muted.muted).toBe(true);
  await page.waitForFunction(before => window.__tarpit!.audio().requested['siege.drum'] > before,
    muted.requested['siege.drum']);
  expect(await count(page, 'played', 'siege.drum')).toBe(muted.played['siege.drum']);
  await press(page, 'mute', false);
  await page.waitForFunction(before => window.__tarpit!.audio().played['siege.drum'] > before,
    muted.played['siege.drum']);
});

test('with Act Three off, the hidden siege continues to use the old sound set', async ({ page }) => {
  await openKeep(page, '&act3=0');
  await page.waitForFunction(() => window.__tarpit!.audio().context === 'running');
  await press(page, 'startWave', false);
  expect(await count(page, 'played', 'waveStart')).toBe(1);
  await page.evaluate(() => {
    const scene = window.__tarpit!.game.scene.getScene('game') as GameScene;
    scene.state.gate!.hp = scene.state.gate!.maxHp / 10;
  });
  await page.waitForFunction(() => {
    const scene = window.__tarpit!.game.scene.getScene('game') as GameScene;
    return scene.state.waveTick > 75;
  });
  const heard = await audio(page);
  expect(siegeCues(heard.requested)).toEqual([]);
  expect(siegeCues(heard.played)).toEqual([]);
});

test('test mode plays no siege cues and creates no audio context', async ({ page }) => {
  await countContexts(page);
  await openKeep(page, '&act3=1&test=1');
  await page.evaluate(() => {
    const api = window.__tarpit!;
    api.startWave!();
    api.state!().gate!.hp = 0;
    api.step!(180);
  });
  expect(await audio(page)).toMatchObject({ enabled: false, context: 'none', requested: {}, played: {} });
  expect(await contexts(page)).toBe(0);
});

test('the first ending honours the mute choice in the siege HUD', async ({ page }) => {
  const finale = keepId(5);
  const stop = `title:stop:${finale}`;
  // Every level but the finale is won, written as the game writes it.
  await page.addInitScript(({ save, finale }) => {
    localStorage.setItem('tarpit.campaign', save);
    localStorage.setItem('tarpit.seenBroadsides', '["opening","secondAct","ending"]');
    localStorage.setItem('tarpit.seenSiegeBroadsides', '["thirdAct","fourthAct"]');
    localStorage.setItem('tarpit.seenSiegeTips', JSON.stringify([finale]));
  }, { save: serializeProgress(wonThrough(CAMPAIGN_IDS.length - 1, () => 3 as const)), finale });
  await page.goto('/?act3=1&renderer=canvas');
  await waitForFirstScreen(page, { showStory: true, showTips: true });
  await press(page, 'title:campaign', false);
  await page.waitForFunction(stop => window.__tarpit?.titleReady() && !!window.__tarpit.uiRects()[stop], stop);
  await press(page, stop, false);
  await page.waitForFunction(() => window.__tarpit?.titleReady() && !!window.__tarpit.uiRects()['title:play']);
  await press(page, 'title:play', false);
  await waitForKeep(page);
  await page.waitForFunction(() => window.__tarpit!.audio().context === 'running');
  await press(page, 'mute', false);
  await page.evaluate(() => {
    const scene = window.__tarpit!.game.scene.getScene('game') as GameScene;
    const state = scene.state;
    state.phase = 'won';
    state.wave = state.level!.waves.length;
    scene.advance(0);
  });
  await press(page, 'menu', false);
  await page.waitForFunction(() => window.__tarpit?.titleReady() && !!window.__tarpit.uiRects()['title:continue']);
  const ending = await audio(page);
  expect(ending.muted).toBe(true);
  expect(ending.requested['siege.ending']).toBe(1);
  expect(ending.played['siege.ending']).toBeUndefined();
  await press(page, 'title:continue', false);
  // Continue opens the newly unlocked market. Return to the Citadel and
  // make sure both the handoff and the tab change preserve the mute.
  await page.waitForFunction(() => window.__tarpit?.titleReady() && !!window.__tarpit.uiRects()['title:stop:36']);
  expect((await audio(page)).muted).toBe(true);
  await press(page, 'title:act:4', false);
  await page.waitForFunction(stop => window.__tarpit?.titleReady() && !!window.__tarpit.uiRects()[stop], stop);
  // The Old Keep's siege HUD mutes for the session only. Since step T3 the finale is on tier five, whose HUD has the
  // ordinary mute, which is kept after the ending.
  expect((await audio(page)).muted).toBe(OLD_KEEP_LEVEL !== finale);
});
