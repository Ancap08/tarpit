import { expect, test } from '@playwright/test';
import { TOWN_KIND } from '../src/game/look3d/tables';
import { openLook3d, SPIKE_CELLS } from './look3d';

// Milestone 63, part c: the 3D town shows its condition as lives are lost,
// a sack of coin leaves with every collector that gets through, the King's
// banner goes up when the town is taken and the townsfolk cheer a win. No
// pixel baselines: each check reads the sim's and the view's own state.

type Quiet = { advance(n: number, redraw: boolean): void };

test('the town wears down as lives are lost, sacks leave it, and the King\'s banner goes up at the end', async ({ page }) => {
  await openLook3d(page, 'test=1&enemies=all');
  const seen = await page.evaluate(() => {
    const api = window.__tarpit!;
    const scene = api.game.scene.getScene('game') as unknown as Quiet;
    const town = () => api.look3dCast!()!.town;
    const first = { ...town(), lives: api.state!().lives };
    // Nothing is built: every collector gets through.
    api.startWave!();
    const at: Record<string, ReturnType<typeof town> & { lives: number }> = {};
    let inAir = 0, wrong = 0;
    for (let i = 0; i < 6000 && api.state!().phase === 'wave'; i++) {
      scene.advance(1, false);
      const now = town(), lives = api.state!().lives;
      inAir = Math.max(inAir, now.sacks);
      // One sack for each collector that got through (each costs a life here).
      if (now.released !== first.lives - lives) wrong++;
      at[now.condition] ??= { ...now, lives };
    }
    return { first, at, inAir, wrong, last: { ...town(), lives: api.state!().lives }, phase: api.state!().phase };
  });
  expect(seen.first).toMatchObject({ drawn: true, condition: 'untouched', flag: 'town', height: TOWN_KIND.flagTop, folk: TOWN_KIND.folkAt.length, debris: 0, smoke: 0, sacks: 0, released: 0, lives: 20 });
  // 18 or more lives is untouched, 12 to 17 scuffed, 1 to 11 battered (the star rule).
  expect(seen.at.scuffed.lives).toBeLessThanOrEqual(17);
  expect(seen.at.scuffed.lives).toBeGreaterThanOrEqual(12);
  expect(seen.at.battered.lives).toBeLessThanOrEqual(11);
  expect(seen.at.scuffed).toMatchObject({ flag: 'town', height: TOWN_KIND.flagTop, folk: TOWN_KIND.folkAt.length, debris: 1, smoke: 1 });
  expect(seen.at.battered).toMatchObject({ flag: 'town', height: TOWN_KIND.flagHalf, folk: 0, debris: 2, smoke: 3 });
  expect(seen.inAir).toBeGreaterThan(0);
  expect(seen.wrong).toBe(0);
  expect(seen.phase).toBe('lost');
  expect(seen.last).toMatchObject({ condition: 'taken', outcome: 'lost', flag: 'king', height: TOWN_KIND.flagTop, folk: 0, cheering: false, lives: 0 });
});

test('the townsfolk come out and cheer a win', async ({ page }) => {
  test.setTimeout(240_000);
  await openLook3d(page, 'test=1&enemies=all');
  const seen = await page.evaluate((cells) => {
    const api = window.__tarpit!;
    const scene = api.game.scene.getScene('game') as unknown as Quiet;
    // Musketeers, each upgraded twice, on and beside six cells by the road: enough to win.
    for (const cell of cells) {
      for (const [dc, dr] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (!api.buildAt!(cell.col + dc, cell.row + dr, 'musketeer').ok) continue;
        api.upgradeAt!(cell.col + dc, cell.row + dr);
        api.upgradeAt!(cell.col + dc, cell.row + dr, 'A');
      }
    }
    for (let wave = 0; wave < 40 && api.state!().phase === 'setup'; wave++) {
      api.startWave!();
      for (let i = 0; i < 20_000 && api.state!().phase === 'wave'; i++) scene.advance(1, false);
    }
    return { phase: api.state!().phase, lives: api.state!().lives, town: api.look3dCast!()!.town };
  }, SPIKE_CELLS);
  expect(seen.phase).toBe('won');
  expect(seen.town).toMatchObject({ outcome: 'won', flag: 'town', folk: TOWN_KIND.folkAt.length, cheering: true });
});
