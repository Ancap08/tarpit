import { expect, type Page } from '@playwright/test';
import type { GameScene } from '../src/game/GameScene';
import { api, press } from './campaign';
import { GATE_TEXT } from '../src/game/names';
import { CITADEL_LEVEL, expectGateClear, openCitadel } from './citadel';

// The gate mends itself between waves (docs/SCOPE-v5.md; DESIGN.md "Siege
// gate"), checked on level 31's gate plate: the label says the gate is
// mending, the bar rises, and the plate and Repair stay where they were.

export type Interface = 'old' | 'new';

/** Level 31 from the level map in owner mode, in 3D (the stored look) or Classic, in the old or the new interface. */
export async function openMend(page: Page, look: '3d' | 'classic', ui: Interface, touch = false): Promise<void> {
  if (look === '3d') {
    await page.addInitScript(() => localStorage.setItem('tarpit.look', '3d'));
    await openCitadel(page, touch, `&owner=1&ui=${ui}`);
    await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 90_000 });
  } else {
    await openCitadel(page, touch, `&owner=1&look=classic&ui=${ui}`);
  }
  expect(await api(page, t => !!t.look3d?.())).toBe(look === '3d');
}

type Plate = { text: string; visible: boolean; bar: number; gate: unknown; repair: unknown };

/** The plate's label, its bar's drawn fill (px in the new interface, a fraction in the old) and where the plate and Repair are. */
export function plate(page: Page): Promise<Plate> {
  return page.evaluate(() => {
    const t = window.__tarpit!;
    const scene = t.game.scene.getScene('game') as unknown as GameScene;
    const status = scene.children.getByName('gate-status') as Phaser.GameObjects.Text;
    const hud = (scene as unknown as { hud: { gate: { lastFraction: number } } }).hud.gate;
    const rects = t.uiRects();
    return { text: status.text, visible: status.visible, bar: hud.lastFraction, gate: rects.gate, repair: rects.repair };
  });
}

/** Start wave 1, then clear it with the gate at half health, as if the trolls had reached it. */
export async function clearWaveDamaged(page: Page, touch = false): Promise<void> {
  await press(page, 'startWave', touch);
  expect(await api(page, t => {
    const s = t.state();
    s.enemies = [];
    s.packs = [];
    s.spawnedPerGroup = s.level!.waves[s.wave - 1].groups.map(group => group.count);
    s.gate!.hp = s.gate!.maxHp / 2;
    t.step(1);
    return { phase: s.phase, hp: s.gate!.hp, mendLeft: s.gate!.mendLeft };
  })).toEqual({ phase: 'setup', hp: 2400, mendLeft: 480 });
}

/**
 * The whole check: a damaged gate after a wave reads as mending, its bar rises over 4 s of setup and stops at
 * the share (60%), and the plate and Repair do not move. `still` is called at the plate's moments.
 */
export async function expectMending(page: Page, ui: Interface, still: (name: string) => Promise<void>, touch = false): Promise<void> {
  const label = (hp: number, mending: boolean) => ui === 'old'
    ? mending ? 'Gate mending' : 'Gate'
    : mending ? GATE_TEXT.mending : `Gate ${hp}%`;
  await page.evaluate(() => window.__tarpit!.step!(0));
  const before = await plate(page);
  expect(before.visible).toBe(true);
  await clearWaveDamaged(page, touch);
  const start = await plate(page);
  expect(start.text).toBe(label(50, true));
  await still('1-mending-starts');
  await api(page, t => t.step(120));
  expect(await api(page, t => t.state().gate!.hp)).toBe(2640);
  const half = await plate(page);
  expect(half.text).toBe(label(55, true));
  expect(half.bar).toBeGreaterThan(start.bar);
  await expectGateClear(page);
  await still('2-mending-halfway');
  await api(page, t => t.step(120));
  expect(await api(page, t => ({ hp: t.state().gate!.hp, mendLeft: t.state().gate!.mendLeft }))).toEqual({ hp: 2880, mendLeft: 0 });
  const done = await plate(page);
  expect(done.text).toBe(label(60, false));
  expect(done.bar).toBeGreaterThan(half.bar);
  // Waiting longer mends no more.
  await api(page, t => t.step(600));
  expect(await api(page, t => t.state().gate!.hp)).toBe(2880);
  await still('3-mending-done');
  // The plate and Repair stay put through the whole break.
  for (const later of [start, half, done]) {
    expect(later.gate).toEqual(start.gate);
    expect(later.repair).toEqual(start.repair);
  }
  expect(start.gate).toBeTruthy();
  expect(start.repair).toBeTruthy();
  // Repair is unchanged: 1,300 HP for 45 gold.
  expect(await api(page, t => t.state().gold)).toBeGreaterThanOrEqual(45);
  await press(page, 'repair', touch);
  expect(await api(page, t => t.state().gate!.hp)).toBe(2880 + CITADEL_LEVEL.gate.repairHp);
}

/** Phone sizes the plate's mending label must show at: upright, and on its side (two phones). */
export const PHONE_SIZES = [[390, 844], [844, 390], [667, 375]] as const;

/**
 * The verifier found "Mending NN%" hidden on an upright phone: the new plate hides a label it cannot fit.
 * After a damaged wave, the label shows the mending sign and is visible, also with the gate one tick from
 * full (where a percentage would read 100%), and the plate and Repair stay where they were.
 */
export async function expectMendingLabelShown(page: Page, ui: Interface, touch: boolean, still?: () => Promise<void>): Promise<string[]> {
  // The new plate's sign starts with the word (it read "Mending NN%" before the phone fix).
  const mending = (text: string) => ui === 'old' ? text === 'Gate mending' : /^Mending\b/.test(text);
  await clearWaveDamaged(page, touch);
  const seen: string[] = [];
  const start = await plate(page);
  seen.push(start.text);
  expect(mending(start.text), start.text).toBe(true);
  expect(start.visible, `${start.text} is hidden`).toBe(true);
  await still?.();
  // Still mending one tick from full, where a percentage would be at its longest.
  await api(page, t => {
    const gate = t.state().gate!;
    gate.hp = gate.maxHp - 9;
    gate.mendLeft = 9;
    t.step(1);
  });
  const longest = await plate(page);
  seen.push(longest.text);
  expect(await api(page, t => t.state().gate!.mendLeft)).toBeGreaterThan(0);
  expect(mending(longest.text), longest.text).toBe(true);
  expect(longest.visible, `${longest.text} is hidden`).toBe(true);
  expect(longest.gate).toEqual(start.gate);
  expect(longest.repair).toEqual(start.repair);
  return seen;
}

/** With GATE_MEND_REVIEW=1, an upright phone's still of the plate mending (CSS pixels, to keep it small). */
export function phoneStill(page: Page, name: string): (() => Promise<void>) | undefined {
  if (!process.env.GATE_MEND_REVIEW || page.viewportSize()?.width !== 390) return undefined;
  return async () => {
    await page.evaluate(() => window.__tarpit!.step!(0));
    await page.screenshot({ path: `docs/review/gate-mend/${name}-mending.png`, scale: 'css' });
  };
}
