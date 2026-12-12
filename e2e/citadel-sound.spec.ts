import { expect, test, type Page } from '@playwright/test';
import type { GameScene } from '../src/game/GameScene';
import { serializeProgress } from '../src/sim';
import { press } from './campaign';
import { countThrough, wonThrough } from './campaignOrder';
import { audio, count, rectCentre } from './sound';
import { waitForFirstScreen } from './title';
import { waitForGame } from './painted';

// Citadel finishing batch, step F3: the siege sounds on the citadel's tiers, levels 31 to 35, with the Old Keep's
// cues (audio/siegeAudio.ts): the drum while a wave is on, the creak as the gate is worn a stage further, the bell
// when it falls with a last stand, the ram's roll and its knock on the gate, the hammer of a repair, and the pillow
// window's thump. Each cue sounds on its event, and with the mute pressed it is asked for but not heard. Real mode
// (no ?test=1: test mode makes no sound), the Classic drawing; the events are made by writing the rules' state.

test.describe.configure({ timeout: 60_000 });

/** Open level `id` in real mode and give the page its first gesture, so its audio runs. */
async function open(page: Page, id: 31 | 32 | 33 | 34 | 35): Promise<void> {
  if (id === 31) {
    // Level 31 has no direct link: the campaign, with every level before it won.
    await page.addInitScript((save) => {
      localStorage.setItem('tarpit.campaign', save);
      localStorage.setItem('tarpit.seenBroadsides', '["opening","secondAct","ending"]');
      localStorage.setItem('tarpit.seenSiegeBroadsides', '["thirdAct","fourthAct"]');
      localStorage.setItem('tarpit.seenSiegeTips', '[31,32,33,34,35]');
    }, serializeProgress(wonThrough(countThrough(30), () => 3 as const)));
    await page.goto('/?act3=1&look=classic&renderer=canvas&perf=1');
    await waitForFirstScreen(page, { showStory: true, showTips: true });
    await press(page, 'title:campaign');
    await page.waitForFunction(() => window.__tarpit?.titleReady() && !!window.__tarpit.uiRects()['title:play'] || !!window.__tarpit?.uiRects()['title:act:4']);
    if (!(await page.evaluate(() => !!window.__tarpit!.uiRects()['title:stop:31']))) await press(page, 'title:act:4');
    await page.waitForFunction(() => window.__tarpit?.titleReady() && !!window.__tarpit.uiRects()['title:stop:31']);
    await press(page, 'title:stop:31');
    await page.waitForFunction(() => window.__tarpit?.titleReady() && !!window.__tarpit.uiRects()['title:play']);
    await press(page, 'title:play');
  } else {
    await page.goto(`/?keep=${id}&look=classic&renderer=canvas&perf=1`);
  }
  await waitForGame(page);
  const pause = await rectCentre(page, 'pause');
  await page.mouse.click(pause.x, 4);
  await page.waitForFunction(() => window.__tarpit!.audio().context === 'running');
  expect(await page.evaluate(() => (window.__tarpit!.game.scene.getScene('game') as GameScene).state.level!.id)).toBe(id);
  await page.evaluate(() => {
    const state = (window.__tarpit!.game.scene.getScene('game') as GameScene).state;
    state.gold = 1e5;
    state.lives = 1e5;
  });
}

/** Run `f` on the live game's state. */
function onState(page: Page, f: string): Promise<unknown> {
  return page.evaluate(`(() => { const scene = window.__tarpit.game.scene.getScene('game'); const state = scene.state; ${f} })()`);
}

/** Wait until `name` has been asked for more than `before` times. */
const asked = (page: Page, name: string, before: number) =>
  page.waitForFunction(([name, before]) => (window.__tarpit!.audio().requested[name as string] ?? 0) > (before as number), [name, before] as const, { timeout: 20_000 });
/** Wait until `name` has been heard more than `before` times. */
const heard = (page: Page, name: string, before: number) =>
  page.waitForFunction(([name, before]) => (window.__tarpit!.audio().played[name as string] ?? 0) > (before as number), [name, before] as const, { timeout: 20_000 });

/**
 * The cue sounds on its event; then, with the mute pressed, the same event asks for it again and it is not heard.
 * `event` makes the event happen (state written in the page); `again` makes it once more (default: the same).
 */
async function cue(page: Page, name: string, event: string, again = event): Promise<void> {
  const before = await count(page, 'played', name);
  await onState(page, event);
  await heard(page, name, before);
  await press(page, 'mute');
  expect((await audio(page)).muted).toBe(true);
  const muted = await audio(page);
  await onState(page, again);
  await asked(page, name, muted.requested[name] ?? 0);
  expect(await count(page, 'played', name), `${name} is not heard with the mute on`).toBe(muted.played[name] ?? 0);
  await press(page, 'mute');
}

const WAVE = `if (state.phase === 'setup') scene.startWave();`;

for (const id of [31, 32, 33, 34, 35] as const) {
  test(`level ${id}: the siege drum beats while a wave is on, and not with the mute on`, async ({ page }) => {
    await open(page, id);
    await cue(page, 'siege.drum', WAVE);
  });
}

test('level 35: the gate creaks as it is worn a stage further', async ({ page }) => {
  await open(page, 35);
  await onState(page, WAVE);
  await cue(page, 'siege.creak', 'state.gate.hp = state.gate.maxHp * 0.6;', 'state.gate.hp = state.gate.maxHp * 0.3;');
});

test('level 33: the bell rings when the gate falls and the last stand begins', async ({ page }) => {
  await open(page, 33);
  await onState(page, WAVE);
  // A troll at the gate breaks its last hit point; the rules then start the last stand.
  const fall = `state.gate.hp = 1; state.gate.fallen = false; state.gate.lastStandTicksLeft = 0;
    state.enemies.push({ id: 9000 + state.tick, type: 'troll', road: state.map.mainRoad, hp: 1e6, distance: state.gate.distance, slow: 0, slowTicksLeft: 0 });`;
  await cue(page, 'siege.bell', fall, `state.gate.hp = state.gate.maxHp; ${fall}`);
});

test('level 35: the ram rolls on the road and knocks on the gate', async ({ page }) => {
  await open(page, 35);
  await onState(page, WAVE);
  const ram = (d: number) => `state.enemies = state.enemies.filter((e) => e.type !== 'ram'); state.gate.hp = state.gate.maxHp;
    state.enemies.push({ id: 9100 + state.tick, type: 'ram', road: state.map.mainRoad, hp: 1e7, distance: state.gate.distance - ${d}, slow: 0, slowTicksLeft: 0 });`;
  await cue(page, 'siege.ramRoll', ram(200));
  await cue(page, 'siege.ramKnock', ram(4));
});

test('level 35: a repair of the gate is hammered', async ({ page }) => {
  // Level 34's Repair costs the third star instead of gold (its tax); level 35's is the ordinary paid one. A repair
  // is bought between waves (gate.ts repairStatus), so the level stays in its setup.
  await open(page, 35);
  const before = await count(page, 'played', 'siege.hammer');
  await onState(page, 'state.gate.hp = state.gate.maxHp * 0.5;');
  await page.waitForFunction(() => !!window.__tarpit!.uiRects().repair);
  await press(page, 'repair');
  await heard(page, 'siege.hammer', before);
  await press(page, 'mute');
  const muted = await audio(page);
  await onState(page, 'state.gate.hp = state.gate.maxHp * 0.5;');
  await page.waitForFunction(() => !!window.__tarpit!.uiRects().repair);
  await press(page, 'repair');
  await asked(page, 'siege.hammer', muted.requested['siege.hammer'] ?? 0);
  expect(await count(page, 'played', 'siege.hammer')).toBe(muted.played['siege.hammer'] ?? 0);
});

test('level 32: a pillow window thumps when it is shaken', async ({ page }) => {
  await open(page, 32);
  await onState(page, WAVE);
  // A walker on window 0's stretch of the road (e2e/citadelTwo.ts TIERS[32].window), so the press takes.
  const walker = `state.enemies.push({ id: 9200 + state.tick, type: 'goblin', road: 'west', hp: 1e6, distance: 1300, slow: 0, slowTicksLeft: 0 });`;
  const before = await count(page, 'played', 'siege.pillowThump');
  await onState(page, walker);
  await press(page, 'window:0');
  await heard(page, 'siege.pillowThump', before);
  await press(page, 'mute');
  const muted = await audio(page);
  // The window again, with a fresh walker on its stretch.
  await onState(page, `${walker} state.windows[0].used = false;`);
  await press(page, 'window:0');
  await asked(page, 'siege.pillowThump', muted.requested['siege.pillowThump'] ?? 0);
  expect(await count(page, 'played', 'siege.pillowThump')).toBe(muted.played['siege.pillowThump'] ?? 0);
});

test('level 33: the mute choice holds through the result and back to the map', async ({ page }) => {
  await open(page, 33);
  await onState(page, WAVE);
  await heard(page, 'siege.drum', 0);
  await press(page, 'mute');
  const muted = await audio(page);
  expect(muted.muted).toBe(true);
  // The level is lost: the result screen, then the map.
  await onState(page, 'state.lives = 0; state.gate.hp = 0;');
  await page.waitForFunction(() => {
    const scene = window.__tarpit!.game.scene.getScene('game') as GameScene;
    return scene.state.phase === 'lost' || scene.state.phase === 'won';
  });
  await page.waitForTimeout(1500);
  const after = await audio(page);
  expect(after.muted).toBe(true);
  // Nothing played since the mute: no siege cue, no result fanfare.
  for (const [name, n] of Object.entries(after.played)) expect(n, `${name} played after the mute`).toBe(muted.played[name] ?? 0);
  await press(page, 'menu');
  await page.waitForFunction(() => window.__tarpit?.titleReady());
  expect((await audio(page)).muted).toBe(true);
});
