import { expect, test, type Page } from '@playwright/test';
import type { TarpitTestApi } from '../src/game/testGlobal';
import { finishDrawing, openLook3d } from './look3d';

// A page closed with software drawing still queued blocks the next page's load in the same worker (look3d.ts
// finishDrawing; CI run 48163296337: the Powder Keg test after the horde test). Runs after a failure too.
test.afterEach(({ page }) => finishDrawing(page));

// Milestone 72: the won and lost result screens in the 3D look, reached by
// playing the spike's six waves through the real simulation (test mode: time
// is frozen and step() drives it, with no drawing between ticks). Mirrors
// e2e/end-screens.spec.ts. Few frames: CI draws the 3D look in software.

const api = <R, A = undefined>(page: Page, f: (t: TarpitTestApi, arg: A) => R, arg?: A) =>
  page.evaluate(({ src, arg }) => new Function('t', 'arg', `return (${src})(t, arg)`)(window.__tarpit, arg), { src: f.toString(), arg }) as Promise<R>;

/**
 * Play on, starting each wave as it can start, until the game is won or lost (cap 90000 ticks); the steps draw nothing, the end draws once (a frame costs seconds in software). With `spend`,
 * the gold earned between waves goes on more Longbows (the first cells in reading order that take one). Each call draws a frame in the 3D look, hence the stop when the gold is spent.
 */
function playOut(page: Page, spend: boolean): Promise<string> {
  return api(page, (t, spend) => {
    const scene = t.game.scene.getScene('game') as unknown as { advance(n: number, redraw?: boolean): void };
    for (let ticks = 0; ticks < 90_000; ticks += 1500) {
      const phase = t.state().phase;
      if (phase === 'won' || phase === 'lost') { t.step(0); return phase; }
      if (phase === 'setup') {
        if (spend) {
          for (let row = 0; row < 15 && t.state().gold >= 40; row++) {
            for (let col = 0; col < 30 && t.state().gold >= 40; col++) t.buildAt(col, row, 'longbow');
          }
        }
        t.startWave();
      }
      scene.advance(1500, false);
    }
    return t.state().phase;
  }, spend);
}

/** The state of a game that just started over. */
async function expectFresh(page: Page): Promise<void> {
  expect(await api(page, (t) => t.state())).toMatchObject({ phase: 'setup', tick: 0, wave: 0, towers: [], enemies: [] });
  expect(await api(page, (t) => t.endScreen())).toBeNull();
  expect(await api(page, (t) => t.speed())).toBe(1);
  expect((await api(page, (t) => t.uiRects())).playAgain).toBeUndefined();
}

/**
 * Click [Play again], then wait for the new game and for the 3D look to draw a frame of it. The new game has a
 * view of its own (its frame count starts again), so the count is read after the restart, not before.
 */
async function playAgain(page: Page): Promise<void> {
  const point = await api(page, (t) => { const r = t.uiRects().playAgain; return t.canvasToPage(r.x + r.width / 2, r.y + r.height / 2); });
  await page.mouse.click(point.x, point.y);
  await page.waitForFunction(() => { const t = window.__tarpit!; return t.endScreen!() === null && t.state!().tick === 0; }, undefined, { timeout: 30_000 });
  const frames = await page.evaluate(() => window.__tarpit!.look3d!()!.frames);
  await page.waitForFunction((n) => (window.__tarpit!.look3d?.()?.frames ?? 0) > n, frames, { timeout: 90_000 });
}

// Timeout: the first 3D frame (up to 90 s), a few thousand ticks with no drawing, then two more frames (30 s and 90 s
// waits at most). 18 s in software on a Mac; 240 s is over 4x that, and over the waits' sum (210 s), for CI's slow runners.
test('with no towers the 3D look loses, shows the lost screen and plays again', async ({ page }) => {
  test.setTimeout(240_000);
  await openLook3d(page);
  expect(await playOut(page, false)).toBe('lost');
  expect(await api(page, (t) => t.state())).toMatchObject({ phase: 'lost', lives: 0 });
  expect(await api(page, (t) => t.endScreen())).toBe('lost');
  expect(Object.keys(await api(page, (t) => t.uiRects()))).toEqual(expect.arrayContaining(['playAgain', 'menu']));
  // A tap on the board under the veil builds nothing.
  await page.mouse.click(300, 200);
  expect(await api(page, (t) => t.state().towers)).toEqual([]);
  await playAgain(page);
  await expectFresh(page);
});

// Timeout: as above, plus one drawn frame for each of about 20 towers placed (buildAt draws a frame; the loop stops
// at the first call the gold cannot pay, so no call is wasted). 32 s in software on a Mac; CI's slow runner took over
// 120 s, so 480 s (15x) like the neighbours that draw many frames.
test('Longbows bought between waves win the 3D look, show the won screen and play again', async ({ page }) => {
  test.setTimeout(480_000);
  await openLook3d(page);
  expect(await playOut(page, true)).toBe('won');
  expect(await api(page, (t) => t.endScreen())).toBe('won');
  expect(await api(page, (t) => t.state())).toMatchObject({ phase: 'won' });
  expect(Object.keys(await api(page, (t) => t.uiRects()))).toEqual(expect.arrayContaining(['playAgain', 'menu']));
  await playAgain(page);
  await expectFresh(page);
});
