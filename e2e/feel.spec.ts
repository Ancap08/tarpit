import { expect, test, type Page } from '@playwright/test';
import { FEEL_LIMITS, LEVEL_TIERS, RECIPES, recipeLength } from '../src/game/audio/recipes';
import { PRESS } from '../src/game/ui/feel';
import { buttonCentre } from './campaign';
import { audio, onScene, startPlay } from './sound';
import { waitForTitle } from './title';

// Milestone 64 (interface feel), desktop: the click and the thud rendered
// offline against their stated limits; a mouse press on a new-interface
// control; and that the old interface and test mode are as they were.

type Press = { feel: string; depth: number; inset: number; shown: boolean };

const speedPress = (page: Page): Promise<{ press: Press; speed: string }> => page.evaluate(() => {
  const scene = window.__tarpit!.game.scene.getScene('game') as unknown as {
    hud: { speedButton: { pressState: Press } }; hudStrings(): { speed: string };
  };
  return { press: scene.hud.speedButton.pressState, speed: scene.hudStrings().speed };
});

test('the click and the thud keep their stated length, peak and level', async ({ page }) => {
  await page.goto('/?test=1');
  await page.waitForFunction(() => window.__tarpit?.audioLab !== undefined);
  for (const name of ['press', 'place'] as const) {
    const s = await page.evaluate((n) => window.__tarpit!.audioLab.render(n), name);
    console.log(`${name}: ${s.length.toFixed(3)} s, peak ${s.peak.toFixed(3)}, loud ${s.loud.toFixed(3)}`);
    expect(s.length, name).toBeCloseTo(recipeLength(RECIPES[name]), 6);
    expect(s.length, `${name} length`).toBeLessThanOrEqual(FEEL_LIMITS[name].length);
    expect(s.peak, `${name} peak`).toBeLessThanOrEqual(FEEL_LIMITS[name].peak);
    expect(s.loud, `${name} is audible`).toBeGreaterThanOrEqual(LEVEL_TIERS.action[0]);
    expect(s.afterMax, `${name} is silent after its length`).toBeLessThan(1e-3);
  }
  // Neither is louder than a tower's impact or a kill, so neither masks them.
  const level = async (name: string) => (await page.evaluate((n) => window.__tarpit!.audioLab.render(n), name)).loud;
  const [click, thud, tap] = [await level('press'), await level('place'), await level('tap')];
  expect(click).toBeLessThanOrEqual(tap * 1.05);
  for (const other of ['impact.cannon', 'impact.longbow', 'impact.mortar', 'death.large']) expect(thud, other).toBeLessThanOrEqual((await level(other)) * 1.01);
  expect(thud).toBeLessThan(LEVEL_TIERS.moment[0]);
});

const cardPress = (page: Page): Promise<{ press: Press; pick: string | null }> => page.evaluate(() => {
  const scene = window.__tarpit!.game.scene.getScene('game') as unknown as {
    hud: { bar: { buttons: { pressState: Press }[] } }; pick: string | null;
  };
  return { press: scene.hud.bar.buttons[0].pressState, pick: scene.pick };
});

test('a mouse press on a new-interface control shows at once, clicks on the way down, and acts on release', async ({ page }) => {
  await startPlay(page, '/?ui=new&look=classic&renderer=canvas&perf=1');
  const before = (await audio(page)).requested.press ?? 0;
  const p = await buttonCentre(page, 'bar:musketeer');
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  const down = await cardPress(page);
  expect(down.press).toEqual({ feel: 'full', depth: 1, inset: PRESS.insetPx, shown: true });
  expect(down.pick).toBeNull();
  expect((await audio(page)).requested.press).toBe(before + 1);
  // Held far past the hold: still down.
  await page.waitForTimeout(PRESS.holdMs + PRESS.releaseMs + 100);
  expect((await cardPress(page)).press.depth).toBe(1);
  await page.mouse.up();
  // The action ran with the release; the animation that follows delays nothing.
  expect((await cardPress(page)).pick).toBe('musketeer');
  await page.waitForFunction(() => {
    const scene = window.__tarpit!.game.scene.getScene('game') as unknown as { hud: { bar: { buttons: { pressState: { depth: number; inset: number } }[] } } };
    const press = scene.hud.bar.buttons[0].pressState;
    return press.depth === 0 && press.inset === 0;
  });
  // One click for one press, and no old tap.
  const a = await audio(page);
  expect(a.requested.press).toBe(before + 1);
  expect(a.requested.tap).toBeUndefined();
  // A second press is taken at once, and a third while the second is still easing back.
  await page.mouse.down();
  await page.mouse.up();
  expect((await cardPress(page)).pick).toBeNull();
  await page.mouse.down();
  await page.mouse.up();
  expect((await cardPress(page)).pick).toBe('musketeer');
});

test('a tower placed in the new interface thuds and raises dust; the old chime is not asked for', async ({ page }) => {
  await startPlay(page, '/?ui=new&look=classic&renderer=canvas&perf=1');
  const dust = await onScene(page, (scene) => {
    const s = scene as unknown as { build(c: object, t: string): { ok: boolean }; placeDust?: { count: number } };
    const before = s.placeDust?.count;
    const ok = s.build({ col: 7, row: 5 }, 'musketeer').ok;
    return { before, ok, after: s.placeDust?.count };
  }, null);
  expect(dust).toEqual({ before: 0, ok: true, after: 1 });
  const a = await audio(page);
  expect(a.requested.place).toBe(1);
  expect(a.requested.build).toBeUndefined();
  await page.waitForFunction(() => (window.__tarpit!.audio().played.place ?? 0) === 1);
  // The dust is over in well under a second and leaves nothing behind.
  await page.waitForFunction(() => (window.__tarpit!.game.scene.getScene('game') as unknown as { placeDust: { count: number } }).placeDust.count === 0, undefined, { timeout: 2000 });
  // A refused build makes neither.
  const refused = await onScene(page, (scene) => {
    const s = scene as unknown as { build(c: object, t: string): { ok: boolean }; placeDust: { count: number } };
    return { ok: s.build({ col: 7, row: 5 }, 'musketeer').ok, dust: s.placeDust.count };
  }, null);
  expect(refused).toEqual({ ok: false, dust: 0 });
  expect((await audio(page)).requested.place).toBe(1);
});

test('the old interface keeps its tap on release and its build chime, with no dust object', async ({ page }) => {
  await startPlay(page);
  const p = await buttonCentre(page, 'speed');
  await page.mouse.move(p.x, p.y);
  const taps = (await audio(page)).requested.tap ?? 0;
  await page.mouse.down();
  expect((await audio(page)).requested.tap ?? 0).toBe(taps);
  expect((await speedPress(page)).press).toMatchObject({ feel: 'none', inset: 0 });
  await page.mouse.up();
  expect((await audio(page)).requested.tap).toBe(taps + 1);
  const built = await onScene(page, (scene) => {
    const s = scene as unknown as { build(c: object, t: string): { ok: boolean }; placeDust?: object };
    return { ok: s.build({ col: 7, row: 5 }, 'musketeer').ok, dust: s.placeDust === undefined };
  }, null);
  expect(built).toEqual({ ok: true, dust: true });
  const a = await audio(page);
  expect(a.requested.build).toBe(1);
  expect(a.requested.press).toBeUndefined();
  expect(a.requested.place).toBeUndefined();
});

test('test mode in the new interface times nothing: the press is the raw pointer state and there is no dust', async ({ page }) => {
  await page.goto('/?ui=new&test=1&look=classic');
  await waitForTitle(page);
  await page.evaluate(() => window.__tarpit!.startGame!());
  const p = await buttonCentre(page, 'speed');
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  expect((await speedPress(page)).press).toEqual({ feel: 'none', depth: 1, inset: 0, shown: true });
  await page.mouse.up();
  // No hold: the press is gone with the release, in the same instant.
  const up = await speedPress(page);
  expect(up.press).toEqual({ feel: 'none', depth: 0, inset: 0, shown: false });
  expect(up.speed).toBe('2x');
  expect(await page.evaluate(() => {
    window.__tarpit!.buildAt!(7, 5, 'musketeer');
    return (window.__tarpit!.game.scene.getScene('game') as unknown as { placeDust?: object }).placeDust === undefined;
  })).toBe(true);
});
