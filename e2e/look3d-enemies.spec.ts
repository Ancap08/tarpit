import { expect, test } from '@playwright/test';
import { ENEMY_KINDS } from '../src/game/look3d/tables';
import { openLook3d, SPIKE_CELLS } from './look3d';

// Milestone 63: every enemy kind the look has a model for is drawn walking
// (or flying) and falling, in a game played under the sim's own rules. No
// pixel baselines: each check reads the sim's and the view's own state.

const KINDS = Object.keys(ENEMY_KINDS).sort();
// Strong towers by the road, so every kind is brought down.
const CAST = ['cannon', 'mortar', 'longbow', 'musketeer', 'longbow', 'musketeer'] as const;

test('every enemy kind walks its road and falls', async ({ page }) => {
  test.setTimeout(240_000);
  await openLook3d(page, 'test=1&enemies=all');
  const seen = await page.evaluate(({ cells, cast }) => {
    const api = window.__tarpit!;
    const scene = api.game.scene.getScene('game') as unknown as { advance(n: number, redraw: boolean): void };
    cells.forEach((cell, i) => {
      if (!api.buildAt!(cell.col, cell.row, cast[i]).ok) throw new Error(`${cast[i]} was refused`);
      api.upgradeAt!(cell.col, cell.row);
    });
    const sent = new Set<string>();
    let most = 0;
    for (let wave = 0; wave < 4 && api.state!().phase !== 'lost'; wave++) {
      api.startWave!();
      for (let i = 0; i < 20_000 && api.state!().phase === 'wave'; i++) {
        scene.advance(1, false);
        if (i % 20) continue;
        for (const enemy of api.state!().enemies) sent.add(enemy.type);
        most = Math.max(most, api.state!().enemies.length);
      }
    }
    api.step!(1);
    const view = api.look3d!()!;
    return { sent: [...sent].sort(), cast: view.cast, most, phase: api.state!().phase };
  }, { cells: SPIKE_CELLS, cast: CAST });
  expect(seen.sent).toEqual(KINDS);
  expect(seen.cast.walked).toEqual(KINDS);
  expect(seen.cast.fell).toEqual(KINDS);
});
