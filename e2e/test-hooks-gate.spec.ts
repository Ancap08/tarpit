import { expect, test } from '@playwright/test';
import { keepLook } from './title';

const LIVE_HOOKS = ['animState', 'audio', 'audioLab', 'canvasToPage', 'cellToPage', 'decor', 'fx', 'game', 'layout', 'pageLock', 'pause', 'paused', 'resume', 'setMuted', 'titleReady', 'towerAngle', 'uiRects', 'worldToPage'];

// Milestone 65: 3D is the default look, so a live page that plays in 3D also has the 3D look's
// read-only hooks. The speed gauge's frame-gap hook (look3dFrameGap) is test-only: ?test=1 or ?perf=1.
test('the production hook list on the 3D default look', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/');
  await page.waitForFunction(() => window.__tarpit?.game.scene.isActive('title'));
  const keys = await page.evaluate(() => Object.keys(window.__tarpit!).sort());
  expect(keys).toEqual([...LIVE_HOOKS, 'look3d', 'look3dBar', 'look3dCast', 'look3dContrast', 'look3dQuality', 'look3dRings'].sort());
});

test.describe('on Painted', () => {
  // Milestone 65: live pages here keep the old default look, Painted (3D is the default now).
  test.beforeEach(({ page }) => keepLook(page));

  // Milestone 25c (B5): the test-only GameScene.spawnHorde works only with
  // ?test=1 or ?perf=1. Without them the page keeps its read-only hooks
  // (game, uiRects, canvasToPage, layout, cellToPage, worldToPage, animState, titleReady,
  // and from milestone 31 fx and towerAngle; 34: decor;
  // live.spec.ts),
  // window.__tarpit has no spawnHorde, and calling the scene's method adds no
  // enemy.
  test('spawnHorde does nothing outside test and perf mode', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto('/?renderer=canvas');
    await page.waitForFunction(() => window.__tarpit?.game.scene.isActive('title'));
    const r = await page.evaluate(async () => {
      const t = window.__tarpit!;
      const keys = Object.keys(t).sort();
      const title = t.game.scene.getScene('title') as unknown as { play(d?: string): void };
      title.play();
      await new Promise((resolve) => setTimeout(resolve, 300));
      const scene = t.game.scene.getScene('game') as unknown as { spawnHorde(n: number): boolean; state: { enemies: unknown[] } };
      const before = scene.state.enemies.length;
      const ran = scene.spawnHorde(50);
      return { keys, ran, before, after: scene.state.enemies.length };
    });
    expect(r.keys).toEqual(LIVE_HOOKS);
    expect(r).toMatchObject({ ran: false, before: 0, after: 0 });
  });

  test('spawnHorde works with ?perf=1 on the live loop', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto('/?renderer=canvas&perf=1');
    await page.waitForFunction(() => window.__tarpit?.game.scene.isActive('title'));
    const r = await page.evaluate(async () => {
      const t = window.__tarpit!;
      const title = t.game.scene.getScene('title') as unknown as { play(d?: string): void };
      title.play();
      await new Promise((resolve) => setTimeout(resolve, 300));
      const scene = t.game.scene.getScene('game') as unknown as { spawnHorde(n: number): boolean; state: { enemies: unknown[] } };
      return { ran: scene.spawnHorde(50), keys: Object.keys(t).length, alive: scene.state.enemies.length };
    });
    expect(r.ran).toBe(true);
    expect(r.keys).toBe(18); // Includes the three live pause hooks.
    expect(r.alive).toBeGreaterThanOrEqual(50);
  });
});
