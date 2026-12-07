import { expect, type Page } from '@playwright/test';
import type { TarpitTestApi } from '../src/game/testGlobal';
import { HELP_TEXT } from '../src/game/names';
import { waitForTitle } from './title';

// Milestone 71, the hidden helps: shared steps for helps.spec.ts (desktop,
// mouse, 1280 x 800) and helps-phone.spec.ts (390 x 844 touch). Every button
// is found with uiRects() and mapped with canvasToPage(); the gestures are
// real presses. Test mode keeps the helps off unless the page asks with
// &helps=1, so the existing gold cheat specs are unchanged.

export type Point = { x: number; y: number };

/** A real press on the page: a tap, or a press held `ms` before it lifts. */
export interface Presser {
  tap(at: Point): Promise<void>;
  hold(at: Point, ms: number, during?: () => Promise<void>): Promise<void>;
}

export const api = <T>(page: Page, f: (a: TarpitTestApi) => T): Promise<T> =>
  page.evaluate(`(${f.toString()})(window.__tarpit)`) as Promise<T>;
export const state = (page: Page) => api(page, (a) => a.state());
export const ui = (page: Page) => api(page, (a) => a.ui());

/** The page centre of a uiRects() button. */
export async function rectPage(page: Page, name: string): Promise<Point> {
  const r = (await api(page, (a) => a.uiRects()))[name];
  expect(r, `uiRects()['${name}']`).toBeTruthy();
  return page.evaluate(([x, y]) => window.__tarpit!.canvasToPage(x, y), [r.x + r.width / 2, r.y + r.height / 2]);
}

/** Open `query` in test mode and start campaign level 1 (or Free play with `free`). */
export async function startLevel(page: Page, query: string, free = false): Promise<void> {
  await page.goto(`/?test=1${query}`);
  await waitForTitle(page);
  if (free) await api(page, (a) => a.startGame());
  else await api(page, (a) => a.startLevel(1));
}

export async function tapGold(page: Page, press: Presser, n: number): Promise<void> {
  const at = await rectPage(page, 'gold');
  for (let i = 0; i < n; i++) await press.tap(at);
}

/** Wave 1 running with its keg cast, so the Special recharges. */
export async function castAndRecharge(page: Page): Promise<void> {
  await api(page, (a) => {
    a.startWave();
    a.step(60);
    const r = a.useSpecialAt('keg', 300, 300);
    if (!r.ok) throw new Error(`keg refused: ${r.reason}`);
    a.step(1);
  });
  const s = await state(page);
  expect([s.specialCharges, s.specialRechargeTicks > 0]).toEqual([0, true]);
}

/**
 * Five quick presses on Gold find the purse: +50, a short line, no cheat
 * mark. Five more do nothing: the gold cheat does not answer in a campaign
 * level (Kyle, DECISIONS.md 2026-12-07).
 */
export async function purseByGold(page: Page, press: Presser): Promise<void> {
  const gold = (await state(page)).gold;
  await tapGold(page, press, 4);
  expect((await state(page)).gold).toBe(gold);
  await tapGold(page, press, 1);
  const s = await state(page);
  expect([s.gold, s.cheated, typeof s.purseTick]).toEqual([gold + 50, false, 'number']);
  expect((await ui(page)).momentBanner).toBe(HELP_TEXT.purse.text);
  expect((await api(page, (a) => a.hudText())).cheat).toBe('');
  await tapGold(page, press, 5);
  const after = await state(page);
  expect([after.gold, after.cheated]).toEqual([gold + 50, false]);
  expect((await api(page, (a) => a.hudText())).cheat).toBe('');
}

/**
 * Quick hands by a held press on the recharging Special: nothing before the
 * purse; after it a one-second hold readies the charge without opening the
 * Special; a short press does nothing while recharging; a normal tap on the
 * ready button aims the keg as before.
 */
export async function quickHandsByHold(page: Page, press: Presser): Promise<void> {
  await castAndRecharge(page);
  const special = await rectPage(page, 'special');
  await press.hold(special, 1300);
  expect((await state(page)).specialCharges).toBe(0);
  expect(await api(page, (a) => a.findPurse())).toMatchObject({ ok: true });
  // Let the purse's line run out (test mode ages banners by tick), still well inside the recharge.
  await api(page, (a) => a.step(180));
  expect((await ui(page)).momentBanner).toBeNull();
  // A short press is not a hold.
  await press.hold(special, 300);
  expect((await state(page)).specialCharges).toBe(0);
  await press.hold(special, 1300, async () => {
    expect((await state(page)).specialCharges).toBe(1);
  });
  const s = await state(page);
  expect([s.specialCharges, s.specialRechargeTicks, typeof s.quickHandsTick, s.cheated]).toEqual([1, 0, 'number', false]);
  expect((await ui(page)).special).toMatchObject({ aiming: null, menuOpen: false, ready: true });
  expect((await ui(page)).momentBanner).toBe(HELP_TEXT.quickHands.text);
  await press.tap(special);
  expect((await ui(page)).special.aiming).toBe('keg');
  // Once per level: cast again and the next hold does nothing.
  await press.tap(special);
  expect(await api(page, (a) => a.useSpecialAt('keg', 300, 300))).toMatchObject({ ok: true });
  await api(page, (a) => a.step(1));
  await press.hold(special, 1300);
  expect((await state(page)).specialCharges).toBe(0);
}

/** Free play with &helps=1: five presses on Gold are the old cheat, and a held Special does nothing. */
export async function freePlayHasNoHelps(page: Page, press: Presser): Promise<void> {
  const gold = (await state(page)).gold;
  await tapGold(page, press, 5);
  const s = await state(page);
  expect([s.gold, s.cheated, s.purseTick]).toEqual([gold + 500, true, undefined]);
  await castAndRecharge(page);
  await press.hold(await rectPage(page, 'special'), 1300);
  expect((await state(page)).specialCharges).toBe(0);
}

/** Without &helps=1 in test mode, a campaign level's five presses stay the old cheat. */
export async function testModeKeepsCheat(page: Page, press: Presser): Promise<void> {
  const gold = (await state(page)).gold;
  await tapGold(page, press, 5);
  const s = await state(page);
  expect([s.gold, s.cheated, s.purseTick]).toEqual([gold + 500, true, undefined]);
}
