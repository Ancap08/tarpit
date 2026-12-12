import { expect, test } from '@playwright/test';
import type { GameScene } from '../src/game/GameScene';
import { press } from './campaign';
import { onScreen } from './campaignScreens';
import { TIERS } from './citadelTwo';
import { audio, onScene, rectCentre } from './sound';
import { waitForGame } from './painted';

// Citadel step T3 fix round, tier five (level 35) with the mouse: the keg Special on a crowd held at the gate, and
// the ordinary sounds of a battle there. Since the finishing batch's step F3 the siege sounds (drum, creak, bell,
// ram) play on the tiers too (e2e/citadel-sound.spec.ts).

test('level 35: a keg on the crowd held at the gate hits every walker in it', async ({ page }) => {
  await page.goto('/?test=1&act3=1&keep=35&look=classic');
  await onScreen(page, 'game');
  const { point, positions, replay } = await page.evaluate(() => {
    const api = window.__tarpit!;
    const scene = api.game.scene.getScene('game') as GameScene;
    const state = api.state!();
    api.startWave!();
    state.spawnedPerGroup = state.level!.waves[0].groups.map(group => group.count);
    const road = state.map.mainRoad ?? 'east';
    state.enemies = Array.from({ length: 60 }, (_, id) => ({
      id, type: 'troll' as const, road, hp: 950, distance: state.gate!.distance, slow: 0, slowTicksLeft: 0,
    }));
    state.enemies.push({ id: 60, type: 'harpy', road, hp: 36, distance: 0, slow: 0, slowTicksLeft: 0 });
    state.nextEnemyId = 61;
    const drawCrowd = () => {
      api.step!(0);
      return Array.from({ length: 60 }, (_, id) => {
        const { x, y } = api.animState(id)!;
        return { x, y };
      });
    };
    const positions = drawCrowd();
    state.enemies.reverse();
    const replay = drawCrowd();
    // Aim at the crowd's middle.
    const middle = positions.reduce((a, p) => ({ x: a.x + p.x / positions.length, y: a.y + p.y / positions.length }), { x: 0, y: 0 });
    const { x, y } = scene.boardLayout.toWorld(middle);
    return { point: api.worldToPage(x, y), positions, replay };
  });
  // The held crowd takes the same places whatever the order of the rules' list (who stands where may change).
  const places = (list: { x: number; y: number }[]) => list.map(p => `${p.x},${p.y}`).sort();
  expect(places(replay)).toEqual(places(positions));
  await press(page, 'special');
  await press(page, 'special:keg');
  // The Old Keep's siege screens marked the walkers a keg would land on; the tiers have no such preview.
  await page.mouse.move(point.x, point.y);
  await page.mouse.click(point.x, point.y);
  const hp = await page.evaluate(() => window.__tarpit!.state!().enemies.map(enemy => [enemy.id, enemy.hp]));
  expect(hp).toEqual([[60, 36], ...Array.from({ length: 60 }, (_, i) => [59 - i, 890])]);
});

test('level 35: the wave horn and a shot sound (real mode)', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/?keep=35&look=classic&renderer=canvas&perf=1');
  await waitForGame(page);
  // The first gesture: a click on the board's empty top edge.
  const pause = await rectCentre(page, 'pause');
  await page.mouse.click(pause.x, 4);
  await page.waitForFunction(() => window.__tarpit!.audio().context === 'running');
  const spot = TIERS[35].spot;
  expect(await onScene(page, (scene, spot) => {
    scene.state.gold = 1e5;
    scene.state.lives = 1e5;
    return scene.build(spot, 'musketeer').ok && scene.startWave().ok;
  }, spot)).toBe(true);
  // A walker before the musketeer's wall spot, while the wave's own walkers come in. There is no ordinary sound for a
  // blow on the gate: the rules raise no event for it (movement.ts); the gate's sounds are the siege sounds
  // (audio/siegeAudio.ts), on the tiers since step F3.
  await page.evaluate(() => {
    const scene = window.__tarpit!.game.scene.getScene('game') as GameScene;
    const state = scene.state, road = state.map.mainRoad ?? 'east';
    state.enemies.push({ id: 901, type: 'troll', road, hp: 1e6, distance: state.gate!.distance - 96, slow: 0, slowTicksLeft: 0 });
  });
  await page.waitForFunction(() => {
    const requested = window.__tarpit!.audio().requested;
    return requested.waveStart > 0 && requested['shot.musketeer'] > 0 && requested.hit > 0;
  }, undefined, { timeout: 30_000 });
  const { requested, played } = await audio(page);
  expect(played.waveStart, 'the wave horn played').toBeGreaterThan(0);
  expect(requested['shot.musketeer']).toBeGreaterThan(0);
  expect(played['shot.musketeer'], 'a shot played').toBeGreaterThan(0);
  expect(requested.hit, 'its hit').toBeGreaterThan(0);
  // Step F3: the siege drum beats in the wave, as on the Old Keep (it was silent on the tiers before).
  expect(requested['siege.drum'], 'the siege drum').toBeGreaterThan(0);
});
