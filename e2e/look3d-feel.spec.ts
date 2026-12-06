import { expect, test } from '@playwright/test';
import { audio } from './sound';
import { openLook3d, SPIKE_CELLS } from './look3d';

// Milestone 64 (interface feel) in the 3D look, real play: a placed tower
// thuds there too. The 3D look draws its own build effect, so the Phaser
// dust is not made. Runs in the look3d project (one worker).
test('a tower placed in the 3D look with the new interface thuds, with no Phaser dust', async ({ page }) => {
  await openLook3d(page, 'ui=new');
  const built = await page.evaluate((cell) => {
    const scene = window.__tarpit!.game.scene.getScene('game') as unknown as {
      state: { gold: number }; build(c: object, t: string): { ok: boolean }; placeDust?: object;
    };
    scene.state.gold = 1000;
    return { ok: scene.build(cell, 'longbow').ok, dust: scene.placeDust === undefined };
  }, SPIKE_CELLS[0]);
  expect(built).toEqual({ ok: true, dust: true });
  const a = await audio(page);
  expect(a.requested.place).toBe(1);
  expect(a.requested.build).toBeUndefined();
});
