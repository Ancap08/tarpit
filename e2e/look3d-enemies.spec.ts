import { expect, test } from '@playwright/test';
import { ENEMY_KINDS } from '../src/game/look3d/tables';
import { openLook3d, SPIKE_CELLS } from './look3d';

// Milestone 63: every enemy kind the look has a model for is drawn walking
// (or flying) and falling, in a game played under the sim's own rules. No
// pixel baselines: each check reads the sim's and the view's own state.

// The ram (step T3) is a siege machine that rolls only on the citadel's tier five, in grey; it does not fall and
// is checked on its ramp by e2e/look3d-citadel-five-ram.spec.ts.
const KINDS = Object.keys(ENEMY_KINDS).filter(kind => kind !== 'ram').sort();
// Strong towers by the road, so every kind is brought down (the bosses come in waves 3 and 4).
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
    // Six more Musketeers, each upgraded twice, on free cells beside them: enough to bring both bosses down.
    let more = 0;
    for (const cell of cells) {
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const col = cell.col + dc, row = cell.row + dr;
        if (more >= 6 || !api.buildAt!(col, row, 'musketeer').ok) continue;
        api.upgradeAt!(col, row);
        api.upgradeAt!(col, row, 'A');
        more++;
      }
    }
    if (more < 6) throw new Error(`only ${more} more towers were built`);
    const sent = new Set<string>();
    let most = 0;
    for (let wave = 0; wave < 4 && api.state!().phase !== 'lost'; wave++) {
      api.startWave!();
      for (let i = 0; i < 20_000 && api.state!().phase === 'wave'; i++) {
        scene.advance(1, false);
        // Every tick: a Harpy lives only a few under this many guns.
        for (const enemy of api.state!().enemies) sent.add(enemy.type);
        most = Math.max(most, api.state!().enemies.length);
      }
    }
    api.step!(1);
    const view = api.look3d!()!;
    // The flat looks' bodies (walkers, bosses and flyers have a layer each) are not drawn over the 3D ones.
    const flat = (scene as unknown as { enemySprites: Record<'layer' | 'bossLayer' | 'airLayer', { visible: boolean }> }).enemySprites;
    const flatShown = [flat.layer, flat.bossLayer, flat.airLayer].some((layer) => layer.visible);
    return { sent: [...sent].sort(), cast: view.cast, most, phase: api.state!().phase, flatShown };
  }, { cells: SPIKE_CELLS, cast: CAST });
  expect(seen.sent).toEqual(KINDS);
  expect(seen.flatShown).toBe(false);
  expect(seen.cast.walked).toEqual(KINDS);
  expect(seen.cast.fell).toEqual(KINDS);
});
