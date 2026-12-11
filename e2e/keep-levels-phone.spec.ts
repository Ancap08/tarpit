import { expect, test, type Page } from '@playwright/test';
import { createGame } from '../src/sim/game';
import { ENEMY_STATS } from '../src/sim/enemies';
import { KEEP_LEVELS } from '../src/sim/keepLevels';
import { distanceOnRoad } from '../src/sim/roads';
import { LEVEL_STORY } from '../src/game/names';
import { ACT_THREE_IDS, keepId, NO_OLD_KEEP, OLD_KEEP_LEVEL } from './campaignOrder';
import { checkLabel } from './hudButtonLabels';
import { waitForGame } from './painted';
import { rectPage } from './phone';
import { waitForTitle } from './title';
import { casesOf } from './casesOf';
import type { GameScene } from '../src/game/GameScene';

const review = process.env.PW_KEEP_LEVEL_REVIEW;
async function capture(page: Page, name: string) {
  if (review) await page.screenshot({ path: `${review}/390x844-${name}.png`, scale: 'css' });
}

// The level on the Old Keep, if any, and its sky's plates; the strike is the night storm's. Since step T3 there is
// none: the painted siege gate and the two-road fan have no route (the exhibition, ?keep=1, draws neither).
const OLD_LEVEL = KEEP_LEVELS.find(level => level.id === OLD_KEEP_LEVEL);
const STORM = OLD_LEVEL?.keepSky === 'night storm';
const SKY = `sky-${STORM ? 'night' : OLD_LEVEL?.keepSky}-half.webp`;

test('the painted outer gate follows the blocker through damage, repair and breach', async ({ page }) => {
  test.skip(!OLD_LEVEL, NO_OLD_KEEP);
  const plates: string[] = [];
  page.on('request', request => {
    const name = new URL(request.url()).pathname.split('/').at(-1)!;
    if (request.url().includes('/assets/keep/') && name.endsWith('.webp')) plates.push(name);
  });
  await page.goto(`/?test=1&act3=1&keep=${OLD_KEEP_LEVEL}`);
  await page.waitForFunction(() => !!window.__tarpit?.keep?.());
  expect(plates).toEqual(expect.arrayContaining(['siege-portrait-half.webp', SKY, ...(STORM ? ['strike-half.webp'] : [])]));
  expect(plates.every(name => name.endsWith('-half.webp') && !name.includes('-wide'))).toBe(true);
  const gate = () => page.evaluate(() => {
    const scene = window.__tarpit!.game.scene.getScene('game') as GameScene;
    const image = scene['keep']!.outerGate!;
    const { x, y } = scene.boardLayout.toScreen(scene.state.gate!);
    return { frame: image.frame.name, aligned: image.x === x - scene.boardLayout.map.x && image.y === y - scene.boardLayout.map.y };
  });
  const damage = (fraction: number) => page.evaluate(fraction => {
    const api = window.__tarpit!, gate = api.state!().gate!;
    gate.hp = Math.floor(gate.maxHp * fraction);
    gate.fallen = fraction === 0;
    api.step!(0);
  }, fraction);

  expect(await gate()).toEqual({ frame: '0', aligned: true });
  await damage(.60);
  expect(await gate()).toEqual({ frame: '1', aligned: true });
  const repair = await rectPage(page, 'repair');
  await page.touchscreen.tap(repair.x, repair.y);
  expect(await gate()).toEqual({ frame: '0', aligned: true });
  await damage(.24);
  expect(await gate()).toEqual({ frame: '2', aligned: true });
  await damage(0);
  expect(await gate()).toEqual({ frame: '3', aligned: true });

  plates.length = 0;
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForFunction(() => {
    const scene = window.__tarpit!.game.scene.getScene('game') as GameScene;
    return !!scene['keep']?.outerGate && !scene.boardLayout.turned;
  });
  expect(plates).toEqual(expect.arrayContaining(['siege-wide-half.webp', SKY, ...(STORM ? ['strike-wide-half.webp'] : [])]));
  expect(plates.every(name => name.endsWith('-half.webp') && !name.includes('-portrait'))).toBe(true);
  expect(await gate()).toEqual({ frame: '3', aligned: true });
});

test('a full two-road gate renders an ID-stable fan at its true contact point', async ({ page }) => {
  test.skip(!OLD_LEVEL, NO_OLD_KEEP);
  const { map, gate } = createGame({ level: OLD_LEVEL! });
  const sill = { east: distanceOnRoad(map, 'east', gate!)!, west: distanceOnRoad(map, 'west', gate!)! };
  await page.goto(`/?test=1&act3=1&keep=${OLD_KEEP_LEVEL}`);
  await page.waitForFunction(() => window.__tarpit?.keep?.());
  const proof = await page.evaluate(sill => {
    const scene = window.__tarpit!.game.scene.getScene('game') as GameScene;
    scene.spawnHorde(30);
    const enemies = scene.state.enemies;
    for (const enemy of enemies) {
      const road = enemy.id % 2 ? 'east' : 'west';
      enemy.road = road;
      enemy.distance = sill[road];
    }
    scene.redraw();
    const feet = enemies.map(e => scene.animState(e.id)!);
    enemies.reverse();
    scene.redraw();
    const repeat = enemies.map(e => scene.animState(e.id)!).reverse();
    return {
      distinct: new Set(feet.map(f => f.x + ':' + f.y)).size,
      stable: feet.every((f, i) => f.x === repeat[i].x && f.y === repeat[i].y && f.scale === repeat[i].scale),
      held: enemies.every(e => e.distance === sill[e.road as keyof typeof sill]),
    };
  }, sill);
  expect(proof).toEqual({ distinct: 30, stable: true, held: true });
});

// The ?keep= link opens 32 to 35, on the citadel's tiers since step T3; level 31 is played on the citadel
// (e2e/citadel-phone.spec.ts).
for (const level of casesOf('private Keep levels', KEEP_LEVELS.filter(level => level.map !== 'citadel'))) {
  test(`private Keep level ${level.id} loads and plays its own waves`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto(`/?test=1&keep=${level.id}`);
    await waitForGame(page);
    const initial = await page.evaluate(() => {
      const state = window.__tarpit!.state!();
      return { level: state.level, gold: state.gold, lives: state.lives, map: state.map.id, roads: state.map.otherRoads?.length ?? 0,
        mainRoad: state.map.mainRoad, gateHp: state.gate?.hp, windows: state.windows?.length ?? 0, tax: state.wallSiteTax };
    });
    const board = createGame({ level }).map;
    expect(initial).toMatchObject({
      level, gold: level.startGold, lives: 20, map: level.map, roads: board.otherRoads?.length ?? 0, mainRoad: board.mainRoad,
      gateHp: level.gate.maxHp, windows: level.windows?.length ?? 0,
    });
    expect(initial.tax).toEqual(level.wallSiteTax);
    if (level.id === keepId(2)) {
      await page.evaluate(() => {
        const api = window.__tarpit!;
        api.state!().gate!.hp -= api.state!().level!.gate!.repairHp;
        api.step!(0);
      });
      const repair = page.getByRole('button', { name: `Repair ${level.gate.repairCost}. Costs the third star` });
      await expect(repair).toBeEnabled();
      await checkLabel(page, 'repair', 'Costs the third star');
      await capture(page, `level-${level.id}-repair-warning`);
      await page.evaluate(() => {
        const api = window.__tarpit!;
        api.state!().gate!.hp = api.state!().gate!.maxHp;
        api.step!(0);
      });
    }
    if (initial.tax?.kind === 'royalSurvey') {
      for (const [index, site] of initial.tax.sites.entries()) {
        const key = index === 0 ? 'wallSite' : `wallSite:${index}`;
        expect(await page.evaluate(key => {
          const api = window.__tarpit!;
          const rect = api.uiRects()[key];
          return rect.x >= 0 && rect.x + rect.width <= api.game.scale.width;
        }, key)).toBe(true);
        // A tier's Survey chip carries a lock and no word (step T2).
        if (level.map === 'keep') await checkLabel(page, key, 'Surveyed');
        const pos = await rectPage(page, key);
        await page.touchscreen.tap(pos.x, pos.y);
        expect(await page.evaluate(({ col, row }) => [
          window.__tarpit!.buildAt!(col, row, 'musketeer').ok, window.__tarpit!.state!().gold,
        ], site)).toEqual([false, initial.gold]);
      }
    }
    await page.evaluate(() => {
      window.__tarpit!.runBot!('botGood', 1);
    });
    const preview = await page.evaluate(() => window.__tarpit!.hudText!().next);
    const harpies = level.waves[1].groups.filter(group => group.type === 'harpy');
    expect(preview.match(/\b\d+ Harpy\b/g)).toEqual([`${harpies.reduce((total, group) => total + group.count, 0)} Harpy`]);
    await page.evaluate(() => {
      const api = window.__tarpit!;
      api.startWave!();
      api.step!(16 * 60);
    });
    expect(await page.evaluate(() => {
      const state = window.__tarpit!.state!();
      return [state.wave, state.phase, state.nextEnemyId > state.level!.waves[0].groups.reduce((n, group) => n + group.count, 0)];
    })).toEqual([2, 'wave', true]);
    await capture(page, `level-${level.id}-wave-2`);
  });
}

test('the actual finale groups put the Ram at the gate and the King in the yard', async ({ page }) => {
  test.setTimeout(120_000);
  const level = KEEP_LEVELS[4];
  const { map, gate } = createGame({ level });
  const finale = level.waves.at(-1)!;
  const ram = finale.groups.find(group => group.type === 'ram')!;
  const king = finale.groups.find(group => group.type === 'grumblemaw')!;
  const contactTick = (type: typeof ram | typeof king) =>
    Math.ceil(60 * (type.delay + distanceOnRoad(map, type.road, gate!)! / ENEMY_STATS[type.type].speed)) + 2;
  const ramAtGate = contactTick(ram) + 60;
  await page.goto(`/?test=1&keep=${level.id}`);
  await waitForGame(page);
  await page.evaluate(({ advance, groups }) => {
    const api = window.__tarpit!;
    const state = api.state!();
    state.wave = state.level!.waves.length - 1;
    api.startWave!();
    // Stage the two named groups from the finale without the escort.
    state.spawnedPerGroup = groups.map(group => ['ram', 'grumblemaw'].includes(group.type) ? 0 : group.count);
    api.step!(advance);
  }, { advance: ramAtGate, groups: finale.groups });
  const atGate = await page.evaluate(() => {
    const state = window.__tarpit!.state!();
    return { ram: state.enemies.some(enemy => enemy.type === 'ram'), damaged: state.gate!.hp < state.gate!.maxHp, fallen: state.gate!.fallen };
  });
  expect(atGate).toEqual({ ram: true, damaged: true, fallen: false });
  await capture(page, `level-${level.id}-ram-at-gate`);
  await page.evaluate((advance) => {
    const api = window.__tarpit!;
    api.state!().gate!.hp = 1;
    api.step!(advance);
  }, contactTick(king) - ramAtGate + 45);
  const kingsDistance = await page.evaluate(() => window.__tarpit!.state!().enemies.find(enemy => enemy.type === 'grumblemaw')?.distance);
  expect(kingsDistance).toBeGreaterThan(distanceOnRoad(map, king.road, gate!)!);
  expect(await page.evaluate(() => window.__tarpit!.state!().gate!.fallen)).toBe(true);
  await capture(page, `level-${level.id}-king-in-yard`);
});

test('a private win shows the reply, saves nothing and offers another play of the same level', async ({ page }) => {
  // A private (?keep=) visit to an Old Keep level. Since step T3 none is left: ?keep=32 to 35 open the tier levels,
  // which save a win like a campaign visit (docs/review/citadel-tiers/t3/README.md, open items).
  test.skip(!OLD_LEVEL, NO_OLD_KEEP);
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    localStorage.setItem('tarpit.campaign', '{"v":2,"stars":{"1":3}}');
    localStorage.setItem('tarpit.seenTips', '["1"]');
  });
  const second = OLD_KEEP_LEVEL!;
  await page.goto(`/?test=1&keep=${second}`);
  await waitForGame(page);
  const storage = () => page.evaluate(() => JSON.stringify(Object.entries({ ...localStorage }).sort()));
  const before = await storage();
  const won = await page.evaluate(() => window.__tarpit!.runBot!('botGood'));
  expect(won).toBe('won');
  expect(await page.evaluate(() => window.__tarpit!.campaignResult!())).toMatchObject({
    levelId: second, nextId: null, complete: '', story: LEVEL_STORY[second].reply,
  });
  expect(await storage()).toEqual(before);
  const replay = await rectPage(page, 'playAgain');
  await page.touchscreen.tap(replay.x, replay.y);
  await page.waitForFunction(() => {
    const api = window.__tarpit;
    return api?.game.scene.isActive('game') && api.state!().phase === 'setup';
  });
  expect(await page.evaluate(() => window.__tarpit!.state!().level!.id)).toBe(second);
  expect(await storage()).toEqual(before);
});

test('neither a number past the Keep range nor an Act Three number opens the Keep', async ({ page }) => {
  // Neither a number past the Keep's old range nor the old numbers themselves, now Act Three's, select it.
  for (const id of [26, ...ACT_THREE_IDS]) {
    await page.goto(`/?test=1&keep=${id}`);
    await waitForTitle(page);
    expect(await page.evaluate(() => window.__tarpit!.keep?.()), `keep=${id}`).toBeUndefined();
  }
});
