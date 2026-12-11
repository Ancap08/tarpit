import { expect, test, type Page } from '@playwright/test';
import { api, press } from './campaign';
import { watch } from './actThreePass';
import { openTierTwo, stillTwo, TIERS } from './citadelTwo';

// Step T3 of the citadel's tiers: level 35's ram on tier five's siege ramp, in the 3D look. The ram (a grey stand-in
// built in code, look3d/ram.ts) climbs the ramp from the berm to the gate's landing on the drawn ground, and when a
// pillow window feathers it, it rolls back down the ramp still facing the gate, then climbs again.

const RAM = 900;
const tier = TIERS[35];

/** The ram's sim distance and its figure: height over the board's zero, and its turn. */
const ram = (page: Page) => page.evaluate((id) => {
  const t = window.__tarpit!;
  const scene = t.game.scene.getScene('game') as unknown as { view3d: { enemies: Map<number, { root: { position: { x: number; y: number; z: number }; rotation: { y: number }; visible: boolean } }> } };
  const enemy = t.state!().enemies.find((e) => e.id === id);
  const figure = scene.view3d.enemies.get(id);
  return { distance: enemy?.distance ?? -1, feathered: !!enemy?.feathered, y: figure?.root.position.y ?? NaN, yaw: figure?.root.rotation.y ?? NaN, shown: !!figure?.root.visible };
}, RAM);

for (const [name, viewport, touch] of [['desktop', { width: 960, height: 580 }, false], ['upright', { width: 390, height: 844 }, true]] as const) {
  test.describe(`level 35's ram in the 3D look, ${name}`, () => {
    test.use({ viewport, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 3 : 1 });

    test('climbs the siege ramp and rolls back down it when feathered', async ({ page }) => {
      const errors = watch(page);
      await page.addInitScript(() => localStorage.setItem('tarpit.look', '3d'));
      await openTierTwo(page, touch, '', tier);
      await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 90_000 });
      await press(page, 'startWave', touch);
      // Only the ram on the board, at the ramp's foot on the berm; nothing else comes this wave.
      await page.evaluate((id) => {
        const s = window.__tarpit!.state!();
        s.spawnedPerGroup = s.spawnedPerGroup.map((_, i) => s.level!.waves[s.wave - 1].groups[i].count);
        s.enemies = [{ id, road: 'west', type: 'ram', distance: 1000, hp: 1e6, slow: 0, slowTicksLeft: 0 }];
        window.__tarpit!.step!(0);
      }, RAM);
      await page.waitForTimeout(200);
      const foot = await ram(page);
      expect(foot.shown).toBe(true);
      // Up the ramp: measured each second of play until it is near the ramp's top (the landing is at 1,232 px).
      const climb = [foot];
      for (let i = 0; i < 40 && climb.at(-1)!.distance < 1200; i++) {
        await api(page, (t) => t.step(60));
        await page.waitForTimeout(50);
        climb.push(await ram(page));
      }
      const top = climb.at(-1)!;
      expect(top.distance).toBeGreaterThanOrEqual(1200);
      // The ground under it has risen most of the 48 px from the berm to the plateau's height (40 at 1,200 px).
      expect(top.y - foot.y).toBeGreaterThan(32);
      expect(climb.every((c, i) => i === 0 || c.y >= climb[i - 1].y - 0.5)).toBe(true);
      await stillTwo(page, '3d-ram-top', tier);
      // Feathered on the ramp: it rolls back down, facing the gate as before.
      await press(page, 'window:0', touch);
      expect((await ram(page)).feathered).toBe(true);
      const back = [];
      for (let i = 0; i < 4; i++) {
        await api(page, (t) => t.step(20));
        await page.waitForTimeout(50);
        back.push(await ram(page));
      }
      const low = back.reduce((a, b) => (b.distance < a.distance ? b : a));
      expect(low.distance).toBeLessThan(top.distance - 20);
      expect(low.y).toBeLessThan(top.y - 3);
      expect(Math.abs(low.yaw - top.yaw)).toBeLessThan(0.05);
      await stillTwo(page, '3d-ram-back', tier);
      // Then it climbs again.
      await api(page, (t) => t.step(240));
      expect((await ram(page)).distance).toBeGreaterThan(low.distance);
      expect(errors).toEqual([]);
    });
  });
}
