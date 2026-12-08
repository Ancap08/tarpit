import { expect, test } from '@playwright/test';
import { STEP_MS } from '../src/game/loop';
import { finishDrawing, openLook3d } from './look3d';

// A page closed with software drawing still queued blocks the next page's load in the same worker (look3d.ts
// finishDrawing; CI run 48163296337: the Powder Keg test after the horde test). Runs after a failure too.
test.afterEach(({ page }) => finishDrawing(page));

// Milestone 72: the 3D look runs the same fixed 60 Hz ticks as the other
// looks, at 1x, 2x and 3x, and a paused game stands still and then resumes.
// Real time cannot be measured on CI's software drawing (under a frame a
// second), so the page's own update() is fed whole steps of time inside one
// evaluate (nothing can run between them) and the ticks it runs are counted.
// The pause test waits on state. Mirrors e2e/live.spec.ts and e2e/pause.spec.ts.

type Scene = {
  state: { tick: number; phase: string; enemies: { id: number; distance: number }[] };
  startWave(): { ok: boolean };
  setSpeed(s: 1 | 2 | 3): void;
  update(time: number, delta: number): void;
};

// Timeout: a live page's first 3D frame (up to 90 s), then six update() calls that each draw once. 9 s in software on a Mac.
test('the 3D look runs 60 ticks a second at 1x, double at 2x, triple at 3x, and caps a stalled frame', async ({ page }) => {
  test.setTimeout(240_000);
  await openLook3d(page, 'perf=1');
  const ticks = await page.evaluate((step) => {
    const scene = window.__tarpit!.game.scene.getScene('game') as unknown as Scene;
    scene.startWave();
    const run = (speed: 1 | 2 | 3, ms: number) => {
      scene.setSpeed(speed);
      const before = scene.state.tick;
      scene.update(0, ms);
      return scene.state.tick - before;
    };
    return { x1: run(1, 6 * step), x2: run(2, 6 * step), x3: run(3, 6 * step), stalled: run(1, 100 * step) };
  }, STEP_MS);
  expect(ticks).toEqual({ x1: 6, x2: 12, x3: 18, stalled: 20 });
});

// Timeout: a live page's first frame (up to 90 s), the wave's first ticks (90 s), three loop frames and the resume (60 s
// each), and the 30 s audio waits: the waits' sum is 390 s. 18 s in software on a Mac, 43 s on CI; 480 s like the neighbours.
test('a paused 3D game stands still, makes no sound, and resumes where it was', async ({ page }) => {
  test.setTimeout(480_000);
  await openLook3d(page, 'perf=1');
  await page.mouse.click(2, 2);
  await page.waitForFunction(() => window.__tarpit!.audio().context === 'running', undefined, { timeout: 30_000 });
  await page.evaluate(() => (window.__tarpit!.game.scene.getScene('game') as unknown as Scene).startWave());
  await page.waitForFunction(() => (window.__tarpit!.game.scene.getScene('game') as unknown as Scene).state.tick > 30, undefined, { timeout: 90_000 });
  await page.evaluate(() => window.__tarpit!.pause());
  expect(await page.evaluate(() => window.__tarpit!.paused())).toBe(true);
  await page.waitForFunction(() => window.__tarpit!.audio().context === 'suspended', undefined, { timeout: 30_000 });
  const snapshot = () => page.evaluate(() => {
    const scene = window.__tarpit!.game.scene.getScene('game') as unknown as Scene;
    return { tick: scene.state.tick, enemies: scene.state.enemies.map((e) => [e.id, e.distance]), view: window.__tarpit!.look3d!()!.enemies};
  });
  const still = await snapshot();
  // Wait for the page's own loop to run three more frames while paused (the 3D look draws no frame while the game is paused): the game must not move under them.
  const loop = await page.evaluate(() => window.__tarpit!.game.loop.frame);
  await page.waitForFunction((frame) => window.__tarpit!.game.loop.frame >= frame + 3, loop, { timeout: 60_000 });
  const later = await snapshot();
  expect(later).toMatchObject({ tick: still.tick, enemies: still.enemies, view: still.view });
  await page.evaluate(() => window.__tarpit!.resume());
  await page.waitForFunction((tick) => (window.__tarpit!.game.scene.getScene('game') as unknown as Scene).state.tick > tick, still.tick, { timeout: 60_000 });
  expect(await page.evaluate(() => window.__tarpit!.paused())).toBe(false);
  await page.waitForFunction(() => window.__tarpit!.audio().context === 'running', undefined, { timeout: 30_000 });
});
