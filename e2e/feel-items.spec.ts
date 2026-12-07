import { expect, test, type Page } from '@playwright/test';
import { FEEL_LIMITS, LEVEL_TIERS, RECIPES, recipeLength } from '../src/game/audio/recipes';
import { DENY, PANEL, PULSE } from '../src/game/ui/feel';
import { buttonCentre } from './campaign';
import { audio, onScene, startPlay } from './sound';
import { waitForTitle } from './title';

// Milestone 64 (interface feel), items 3 to 8, desktop, real play unless a
// test says otherwise: the refusal, the Gold count, the Start Wave pulse,
// the recharge fill, the panels and the build-site markers. Each is checked
// for what the player gets (the action, the sound asked for, what is on
// screen) and for the rule that nothing waits for an animation.

const NEW = '/?ui=new&look=classic&renderer=canvas&perf=1';

type Loose = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const scene = <R>(page: Page, f: (s: Loose) => R): Promise<R> => onScene(page, f as never, null) as Promise<R>;
const frames = (page: Page, n = 2) => page.evaluate((n) => new Promise<void>((resolve) => {
  const step = () => (n-- > 0 ? requestAnimationFrame(step) : resolve());
  step();
}), n);

test('the refusal knock keeps its stated length, peak and level, and is shorter than the two notes it stands in for', async ({ page }) => {
  await page.goto('/?test=1');
  await page.waitForFunction(() => window.__tarpit?.audioLab !== undefined);
  const render = (name: string, phone = false) => page.evaluate(([n, p]) => window.__tarpit!.audioLab.render(n as string, p as boolean), [name, phone]);
  const knock = await render('deny');
  const notes = await render('refuse');
  console.log(`deny: ${knock.length.toFixed(3)} s, peak ${knock.peak.toFixed(3)}, loud ${knock.loud.toFixed(3)}; refuse: ${notes.length.toFixed(3)} s, peak ${notes.peak.toFixed(3)}, loud ${notes.loud.toFixed(3)}`);
  expect(knock.length).toBeCloseTo(recipeLength(RECIPES.deny), 6);
  expect(knock.length).toBeLessThanOrEqual(FEEL_LIMITS.deny.length);
  expect(knock.length).toBeLessThan(notes.length / 2);
  expect(knock.peak).toBeLessThanOrEqual(FEEL_LIMITS.deny.peak);
  expect(knock.afterMax).toBeLessThan(1e-3);
  // Heard, and no louder than the refusal it replaces or than a tower's impact.
  expect(knock.loud).toBeGreaterThanOrEqual(LEVEL_TIERS.action[0]);
  expect(knock.loud).toBeLessThanOrEqual(notes.loud);
  expect(knock.loud).toBeLessThanOrEqual((await render('impact.cannon')).loud);
  // A phone speaker still plays at least half of it.
  expect((await render('deny', true)).rms / knock.rms).toBeGreaterThanOrEqual(0.5);
});

test('a click on a cell that cannot take the tower knocks and marks the cell; the mark is gone in under half a second', async ({ page }) => {
  await startPlay(page, NEW);
  const p = await buttonCentre(page, 'bar:musketeer');
  await page.mouse.click(p.x, p.y);
  // A point on the trail can never take a tower.
  const at = await page.evaluate(() => {
    const point = (window.__tarpit!.game.scene.getScene('game') as unknown as { state: { map: { path: { x: number; y: number }[] } } }).state.map.path[1];
    return window.__tarpit!.worldToPage(point.x, point.y);
  });
  const before = await audio(page);
  await page.mouse.click(at.x, at.y);
  const state = await scene(page, (s) => ({ marks: s.denyMark.count, towers: s.state.towers.length, pick: s.pick }));
  expect(state).toEqual({ marks: 1, towers: 0, pick: 'musketeer' });
  const after = await audio(page);
  expect(after.requested.deny).toBe((before.requested.deny ?? 0) + 1);
  expect(after.requested.refuse).toBeUndefined();
  await page.waitForFunction(() => (window.__tarpit!.game.scene.getScene('game') as unknown as { denyMark: { count: number } }).denyMark.count === 0, undefined, { timeout: 2000 });
});

test('a press on a card greyed for want of gold knocks, does not go down, and turns the Gold number rose', async ({ page }) => {
  await startPlay(page, NEW);
  await scene(page, (s) => { s.state.gold = 5; });
  await page.waitForFunction(() => !(window.__tarpit!.game.scene.getScene('game') as unknown as { hud: { bar: { buttons: { isEnabled: boolean }[] } } }).hud.bar.buttons[0].isEnabled);
  // Let the count down from the starting figure finish, so the colour seen is the refusal's.
  await page.waitForTimeout(700);
  const rest = await scene(page, (s) => s.hud.gold.style.color);
  const p = await buttonCentre(page, 'bar:musketeer');
  const before = (await audio(page)).requested;
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  const down = await scene(page, (s) => ({ press: s.hud.bar.buttons[0].pressState, deny: s.hud.bar.buttons[0].denyState.denied, pick: s.pick }));
  expect(down.press).toMatchObject({ depth: 0, inset: 0, shown: false });
  expect(down.deny).toBe(true);
  await frames(page);
  expect(await scene(page, (s) => s.hud.gold.style.color)).toBe('#ff8d8f');
  await page.mouse.up();
  expect(await scene(page, (s) => s.pick)).toBeNull();
  const after = (await audio(page)).requested;
  expect(after.deny).toBe((before.deny ?? 0) + 1);
  expect(after.press ?? 0).toBe(before.press ?? 0);
  // It settles: no shake left, the usual edge, the usual gold.
  await page.waitForFunction(() => {
    const s = window.__tarpit!.game.scene.getScene('game') as unknown as { hud: { gold: { style: { color: string } }; bar: { buttons: { denyState: { denied: boolean; shake: number } }[] } } };
    const deny = s.hud.bar.buttons[0].denyState;
    return !deny.denied && deny.shake === 0 && s.hud.gold.style.color !== '#ff8d8f';
  }, undefined, { timeout: 2000 });
  expect(await scene(page, (s) => s.hud.gold.style.color)).toBe(rest);
  expect(DENY.shakeMs).toBeLessThan(300);
});

test('the Gold number counts to its figure while every rule follows the true figure at once', async ({ page }) => {
  await startPlay(page, NEW);
  await scene(page, (s) => { s.state.gold = 100; });
  await page.waitForFunction(() => (window.__tarpit!.game.scene.getScene('game') as unknown as { hud: { gold: { text: string } } }).hud.gold.text === '100', undefined, { timeout: 3000 });
  // A gain of 100: 400 ms of counting.
  await scene(page, (s) => { s.state.gold = 200; });
  await frames(page, 3);
  const mid = await scene(page, (s) => ({ shown: Number(s.hud.gold.text), told: s.hudStrings().gold, color: s.hud.gold.style.color, cannon: s.hud.bar.buttons[1].isEnabled }));
  expect(mid.shown).toBeGreaterThan(100);
  expect(mid.shown).toBeLessThan(200);
  expect(mid.told).toBe('Gold 200');
  expect(mid.color).toBe('#fff3c9');
  // What can be afforded follows the true figure, not the one on screen.
  expect(mid.cannon).toBe(true);
  await page.waitForFunction(() => (window.__tarpit!.game.scene.getScene('game') as unknown as { hud: { gold: { text: string; style: { color: string } } } }).hud.gold.text === '200', undefined, { timeout: 2000 });
  await page.waitForFunction(() => (window.__tarpit!.game.scene.getScene('game') as unknown as { hud: { gold: { style: { color: string } } } }).hud.gold.style.color === '#ffda92');
  // A spend counts down, in rose, and makes no sound of its own.
  const before = (await audio(page)).requested;
  await scene(page, (s) => { s.state.gold = 150; });
  await frames(page, 3);
  const down = await scene(page, (s) => ({ shown: Number(s.hud.gold.text), color: s.hud.gold.style.color }));
  expect(down.shown).toBeLessThan(200);
  expect(down.shown).toBeGreaterThan(150);
  expect(down.color).toBe('#ff8d8f');
  await page.waitForFunction(() => (window.__tarpit!.game.scene.getScene('game') as unknown as { hud: { gold: { text: string } } }).hud.gold.text === '150', undefined, { timeout: 2000 });
  expect((await audio(page)).requested).toEqual(before);
});

test('Start Wave pulses only once a tower stands and nothing is open, and any touch stops it', async ({ page }) => {
  await startPlay(page, NEW);
  const pulsing = () => scene(page, (s) => s.hud.pulsing as boolean);
  // No tower yet: it never pulses, however long nothing is touched.
  await page.waitForTimeout(PULSE.waitMs + 500);
  expect(await pulsing()).toBe(false);
  const beside = await page.evaluate(() => {
    const t = window.__tarpit!;
    const r = t.uiRects().startWave;
    const a = t.canvasToPage(r.x - 16, r.y + r.height / 2 - 8);
    const b = t.canvasToPage(r.x - 8, r.y + r.height / 2 + 8);
    return { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y };
  });
  expect(PULSE.growPx).toBeGreaterThanOrEqual(16);
  const quiet = await page.screenshot({ clip: beside });
  expect((await page.screenshot({ clip: beside })).equals(quiet)).toBe(true);
  expect((await scene(page, (s) => s.build({ col: 7, row: 5 }, 'musketeer'))).ok).toBe(true);
  await page.waitForFunction(() => (window.__tarpit!.game.scene.getScene('game') as unknown as { hud: { pulsing: boolean } }).hud.pulsing, undefined, { timeout: 4000 });
  // It is seen well outside the button: the screen changes in a strip 8 to 16 px beyond its left edge.
  let seen = false;
  for (let i = 0; i < 40 && !seen; i++) seen = !(await page.screenshot({ clip: beside })).equals(quiet);
  expect(seen).toBe(true);
  // Nothing moved under it: the button is where it was.
  const rect = await page.evaluate(() => window.__tarpit!.uiRects().startWave);
  // A touch anywhere stops it at once.
  const grass = await page.evaluate(() => window.__tarpit!.cellToPage(2, 2));
  await page.mouse.move(grass.x, grass.y);
  await page.mouse.down();
  await frames(page);
  expect(await pulsing()).toBe(false);
  await page.mouse.up();
  expect(await page.evaluate(() => window.__tarpit!.uiRects().startWave)).toEqual(rect);
  // With a tower picked it stays off.
  const p = await buttonCentre(page, 'bar:musketeer');
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(PULSE.waitMs + 400);
  expect(await pulsing()).toBe(false);
  await page.mouse.click(p.x, p.y);
  await page.waitForFunction(() => (window.__tarpit!.game.scene.getScene('game') as unknown as { hud: { pulsing: boolean } }).hud.pulsing, undefined, { timeout: 4000 });
  // Starting the wave ends it, and the press was never delayed by it.
  const start = await buttonCentre(page, 'startWave');
  await page.mouse.click(start.x, start.y);
  expect(await scene(page, (s) => s.state.phase)).toBe('wave');
  await frames(page);
  expect(await pulsing()).toBe(false);
});

test('the Special button fills as the charge comes back, then flashes and pops the bolt once', async ({ page }) => {
  await startPlay(page, NEW);
  expect((await scene(page, (s) => s.build({ col: 7, row: 5 }, 'musketeer'))).ok).toBe(true);
  expect((await scene(page, (s) => s.startWave())).ok).toBe(true);
  await scene(page, (s) => {
    s.state.specialCharges = 0;
    s.state.specialRechargeTicks = 90;
    s.registry.set('pop', 1);
    s.registry.set('fills', []);
    s.events.on('postupdate', () => {
      s.registry.set('pop', Math.max(s.registry.get('pop'), s.hud.specialButton.iconScale));
      const fill = s.hud.rechargeFill.commandBuffer.length;
      if (s.state.specialRechargeTicks > 0 && fill) s.registry.get('fills').push(s.state.specialRechargeTicks);
    });
  });
  await page.waitForFunction(() => (window.__tarpit!.game.scene.getScene('game') as unknown as { state: { specialCharges: number } }).state.specialCharges > 0, undefined, { timeout: 5000 });
  await page.waitForTimeout(400);
  const seen = await scene(page, (s) => ({ pop: s.registry.get('pop') as number, fills: (s.registry.get('fills') as number[]).length, scale: s.hud.specialButton.iconScale as number, left: s.hud.rechargeFill.commandBuffer.length as number }));
  // The fill was drawn on many frames on the way, not in a few steps.
  expect(seen.fills).toBeGreaterThan(20);
  expect(seen.pop).toBeGreaterThan(1.1);
  expect(seen.pop).toBeLessThanOrEqual(1.25);
  // Over: the bolt is its own size again and the flash has gone.
  expect(seen.scale).toBe(1);
  expect(seen.left).toBe(0);
  expect((await audio(page)).requested.chargeReady).toBe(1);
});

test('the tower panel fades in and out; its buttons work from the first frame in and none from the first frame out', async ({ page }) => {
  await startPlay(page, NEW);
  expect((await scene(page, (s) => s.build({ col: 7, row: 5 }, 'musketeer'))).ok).toBe(true);
  const cell = await page.evaluate(() => window.__tarpit!.cellToPage(7, 5));
  await page.mouse.click(cell.x, cell.y);
  const opened = await scene(page, (s) => ({ alpha: s.panel.motion.pose.alpha as number, rect: !!s.panel.rect }));
  expect(opened.rect).toBe(true);
  expect(opened.alpha).toBeLessThan(1);
  // Upgrade at once, while it is still coming in.
  const up = await buttonCentre(page, 'panel:upgrade');
  await page.mouse.click(up.x, up.y);
  expect(await scene(page, (s) => s.state.towers[0].upgraded)).toBe(true);
  await page.waitForFunction(() => (window.__tarpit!.game.scene.getScene('game') as unknown as { panel: { motion: { pose: { alpha: number; offset: number } } } }).panel.motion.pose.alpha === 1);
  const close = await buttonCentre(page, 'panel:close');
  const sell = await buttonCentre(page, 'panel:sell');
  await page.mouse.click(close.x, close.y);
  // Closed for every rule at once; the picture is still leaving.
  const closing = await scene(page, (s) => ({ rect: s.panel.rect, cell: s.panel.cell, leaving: s.panel.motion.leaving as boolean, seen: s.panel.paper.visible as boolean }));
  expect(closing).toEqual({ rect: null, cell: null, leaving: true, seen: true });
  // A click where Remove still shows does nothing.
  await page.mouse.click(sell.x, sell.y);
  expect(await scene(page, (s) => s.state.towers.length)).toBe(1);
  await page.waitForFunction(() => !(window.__tarpit!.game.scene.getScene('game') as unknown as { panel: { paper: { visible: boolean } } }).panel.paper.visible, undefined, { timeout: 2000 });
  expect(PANEL.outMs).toBeLessThan(PANEL.inMs);
});

test('the pause panel comes in while the game is held and Resume works at once', async ({ page }) => {
  await startPlay(page, NEW);
  const pause = await buttonCentre(page, 'pause');
  await page.mouse.click(pause.x, pause.y);
  const held = await scene(page, (s) => ({ paused: s.paused as boolean, alpha: s.pausePanel.motion.pose.alpha as number }));
  expect(held.paused).toBe(true);
  expect(held.alpha).toBeLessThan(1);
  const resume = await buttonCentre(page, 'pause:resume');
  await page.mouse.click(resume.x, resume.y);
  expect(await scene(page, (s) => s.paused)).toBe(false);
  expect(await page.evaluate(() => window.__tarpit!.uiRects()['pause:resume'])).toBeUndefined();
  await page.waitForFunction(() => !(window.__tarpit!.game.scene.getScene('game') as unknown as { pausePanel: { paper: { visible: boolean } } }).pausePanel.paper.visible, undefined, { timeout: 2000 });
  // Paused again and left alone, it finishes coming in on real time.
  await page.mouse.click(pause.x, pause.y);
  await page.waitForFunction(() => (window.__tarpit!.game.scene.getScene('game') as unknown as { pausePanel: { motion: { pose: { alpha: number; offset: number } } } }).pausePanel.motion.pose.alpha === 1, undefined, { timeout: 2000 });
  expect(await scene(page, (s) => s.pausePanel.motion.pose.offset)).toBe(0);
});

test('a build-site marker goes when a tower is built on its cell and comes back when it is sold', async ({ page }) => {
  await startPlay(page, NEW);
  const cell = await scene(page, (s) => s.siteMarks[0].cell as { col: number; row: number });
  const mark = () => scene(page, (s) => ({ alpha: s.siteMarks[0].image.alpha as number, visible: s.siteMarks[0].image.visible as boolean, others: (s.siteMarks as Loose[]).slice(1).every((m) => m.image.alpha === 1 && m.image.visible) }));
  expect(await mark()).toEqual({ alpha: 1, visible: true, others: true });
  expect((await onScene(page, (s, c) => s.build(c, 'musketeer'), cell)).ok).toBe(true);
  await page.waitForFunction(() => !(window.__tarpit!.game.scene.getScene('game') as unknown as { siteMarks: { image: { visible: boolean } }[] }).siteMarks[0].image.visible, undefined, { timeout: 2000 });
  expect(await mark()).toEqual({ alpha: 0, visible: false, others: true });
  expect((await onScene(page, (s, c) => s.sell(c), cell)).ok).toBe(true);
  await page.waitForFunction(() => (window.__tarpit!.game.scene.getScene('game') as unknown as { siteMarks: { image: { alpha: number } }[] }).siteMarks[0].image.alpha === 1, undefined, { timeout: 2000 });
  expect((await mark()).visible).toBe(true);
});

test('reduced motion: the figure changes at once, the refused card does not shake, panels only fade and Start Wave gets a steady outline', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startPlay(page, NEW);
  await scene(page, (s) => { s.state.gold = 5; });
  await frames(page, 3);
  expect(await scene(page, (s) => s.hud.gold.text)).toBe('5');
  const p = await buttonCentre(page, 'bar:musketeer');
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await frames(page, 3);
  const refused = await scene(page, (s) => ({ ...s.hud.bar.buttons[0].denyState, gold: s.hud.gold.style.color, goldX: s.hud.gold.x === s.hud.clean.goldX }));
  expect(refused).toEqual({ denied: true, shake: 0, gold: '#ff8d8f', goldX: true });
  await page.mouse.up();
  await scene(page, (s) => { s.state.gold = 1000; });
  expect((await scene(page, (s) => s.build({ col: 7, row: 5 }, 'musketeer'))).ok).toBe(true);
  // The steady outline in place of the ring.
  await page.waitForFunction(() => (window.__tarpit!.game.scene.getScene('game') as unknown as { hud: { pulseKey: string } }).hud.pulseKey === 'still', undefined, { timeout: 4000 });
  const cell = await page.evaluate(() => window.__tarpit!.cellToPage(7, 5));
  await page.mouse.click(cell.x, cell.y);
  const pose = await scene(page, (s) => s.panel.motion.pose as { offset: number; alpha: number });
  expect(pose.offset).toBe(0);
  expect(pose.alpha).toBeLessThan(1);
  await page.waitForFunction(() => (window.__tarpit!.game.scene.getScene('game') as unknown as { panel: { motion: { pose: { alpha: number } } } }).panel.motion.pose.alpha === 1);
  // A marker under a new tower goes at once.
  const site = await scene(page, (s) => s.siteMarks[0].cell as { col: number; row: number });
  expect((await onScene(page, (s, c) => s.build(c, 'musketeer'), site)).ok).toBe(true);
  await frames(page, 2);
  expect(await scene(page, (s) => s.siteMarks[0].image.visible)).toBe(false);
});

test('test mode in the new interface shows none of it: no mark, no count, no pulse, panels at once', async ({ page }) => {
  await page.goto('/?ui=new&test=1&look=classic');
  await waitForTitle(page);
  await page.evaluate(() => window.__tarpit!.startGame!());
  const s0 = await page.evaluate(() => {
    const s = window.__tarpit!.game.scene.getScene('game') as unknown as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    window.__tarpit!.buildAt!(7, 5, 'musketeer');
    s.state.gold = 321;
    s.redraw();
    return { mark: s.denyMark === undefined, gold: s.hud.gold.text, pulse: s.hud.startPulse === undefined };
  });
  expect(s0).toEqual({ mark: true, gold: '321', pulse: true });
  const cell = await page.evaluate(() => window.__tarpit!.cellToPage(7, 5));
  await page.mouse.click(cell.x, cell.y);
  expect(await page.evaluate(() => (window.__tarpit!.game.scene.getScene('game') as unknown as { panel: { motion: { pose: object } } }).panel.motion.pose)).toEqual({ offset: 0, alpha: 1 });
  const close = await buttonCentre(page, 'panel:close');
  await page.mouse.click(close.x, close.y);
  expect(await page.evaluate(() => (window.__tarpit!.game.scene.getScene('game') as unknown as { panel: { paper: { visible: boolean } } }).panel.paper.visible)).toBe(false);
});

test('the old interface keeps its two-note refusal and hides no marker', async ({ page }) => {
  await startPlay(page);
  expect((await scene(page, (s) => s.build({ col: 7, row: 5 }, 'musketeer'))).ok).toBe(true);
  expect((await scene(page, (s) => s.build({ col: 7, row: 5 }, 'musketeer'))).ok).toBe(false);
  const a = await audio(page);
  expect(a.requested.refuse).toBe(1);
  expect(a.requested.deny).toBeUndefined();
  expect(await scene(page, (s) => ({ marks: s.siteMarks.length, deny: s.denyMark === undefined }))).toEqual({ marks: 0, deny: true });
});
