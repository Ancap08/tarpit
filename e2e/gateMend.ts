import { expect, type Page } from '@playwright/test';
import type { GameScene } from '../src/game/GameScene';
import { api, press } from './campaign';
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
    : `${mending ? 'Mending' : 'Gate'} ${hp}%`;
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
