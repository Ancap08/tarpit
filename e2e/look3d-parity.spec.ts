import { createHash } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { castLevel } from '../src/game/look3d/castScenario';
import { paradeLevel } from '../src/game/look3d/paradeScenario';
import { BOARD_CELLS, BOARDS_3D, finishDrawing, openClassicSpike, openLook3d, placeLongbow } from './look3d';

// Milestone 60: the 3D look only draws. The same inputs (six Longbows placed
// by clicks through each look's own cellToPage, an upgrade, a sale and three
// waves, ticked one at a time) must give the same sim event record in Classic and in 3D,
// on every board the look draws (milestone 62).

async function play(page: Page, cells: { col: number; row: number }[]): Promise<{ hash: string; ticks: number; events: number; kills: number; state: string; map: string }> {
  for (const cell of cells) await placeLongbow(page, cell);
  const record = await page.evaluate((cells) => {
    const api = window.__tarpit!;
    // Tick without drawing (software GL is slow in CI); draw once a second so the 3D view still runs.
    const scene = api.game.scene.getScene('game') as unknown as { advance(n: number, redraw: boolean): void };
    const log: unknown[] = [];
    const take = () => log.push([api.state!().tick, api.events!()]);
    let kills = 0;
    for (let wave = 0; wave < 3; wave++) {
      api.startWave!();
      take();
      for (let i = 0; i < 20_000 && api.state!().phase === 'wave'; i++) {
        // A player acting mid-wave: the 3D look's lookahead must recompute without touching the sim.
        if (wave === 1 && i === 300) {
          api.upgradeAt!(cells[1].col, cells[1].row);
          take();
        }
        if (wave === 1 && i === 500) {
          api.sellAt!(cells[4].col, cells[4].row);
          take();
        }
        scene.advance(1, i % 60 === 0);
        take();
        kills += api.events!().filter((event) => event.kind === 'kill').length;
      }
    }
    const state = api.state!();
    return { log: JSON.stringify(log), ticks: state.tick, events: log.length, kills, towers: state.towers.length, map: state.map.id, state: JSON.stringify({ ...state, map: state.map.id, level: state.level?.id }) };
  }, cells);
  // Five stand at the end: six were placed and one sold.
  expect(record.towers).toBe(cells.length - 1);
  return { hash: createHash('sha256').update(record.log).digest('hex'), ticks: record.ticks, events: record.events, kills: record.kills, state: record.state, map: record.map };
}

/**
 * The Meadow in the default run for both scenarios, and the Pass (the goat track) for the spike scenario too;
 * every board in the nightly workflow (@nightly).
 */
const nightlyBoard = (board: string, gate: readonly string[] = ['meadow']) => (gate.includes(board) ? {} : { tag: '@nightly' });

for (const board of BOARDS_3D) {
  test(`Classic and the 3D look play the spike scenario on ${board} to the same sim event record`, nightlyBoard(board, ['meadow', 'pass']), async ({ browser }) => {
    test.setTimeout(240_000);
    const classicPage = await browser.newPage();
    await openClassicSpike(classicPage, board);
    const classic = await play(classicPage, BOARD_CELLS[board]);
    await classicPage.close();
    const page3d = await browser.newPage();
    await openLook3d(page3d, `test=1&board=${board}`);
    const look3d = await play(page3d, BOARD_CELLS[board]);
    await finishDrawing(page3d);
    await page3d.close();
    expect(classic.map).toBe(board);
    expect(look3d.map).toBe(board);
    expect(classic.kills).toBeGreaterThan(50);
    expect(classic.ticks).toBeGreaterThan(3000);
    expect(look3d.ticks).toBe(classic.ticks);
    expect(look3d.state).toBe(classic.state);
    expect(look3d.hash).toBe(classic.hash);
    console.log(`look3d parity on ${board}: ${classic.ticks} ticks, ${classic.events} records, ${classic.kills} kills, sha256 ${classic.hash}`);
  });
}

// Milestone 61b: all six towers. One of each on every board, every one upgraded,
// both choices of level 3 taken, a sale, a move of the future by the player
// in mid-wave, and the three specials the 3D look draws, over four waves.
// In this order along the trail every tower gets to fire: the weak ones first.
const CAST = ['tarpit', 'firepot', 'longbow', 'musketeer', 'cannon', 'mortar'] as const;

async function playCast(page: Page, cells: readonly { col: number; row: number }[]): Promise<{ hash: string; ticks: number; kills: number; state: string; fired: string[]; drawn: { machines: number; shots: number; zones: number; marks: number } | null }> {
  const record = await page.evaluate(({ cells, cast }) => {
    const api = window.__tarpit!;
    const scene = api.game.scene.getScene('game') as unknown as { advance(n: number, redraw: boolean): void };
    const log: unknown[] = [];
    const take = () => log.push([api.state!().tick, api.events!()]);
    // A special is used at a corner of the board's road, a point in the sim's own units: the same in either look, on any board.
    const special = (type: 'keg' | 'tarBarrel', corner: number) => {
      const at = api.state!().map.path[corner];
      return api.useSpecialAt!(type, at.x, at.y);
    };
    const ok = (result: { ok: boolean }, what: string) => {
      if (!result.ok) throw new Error(`${what} was refused: ${JSON.stringify(result)}`);
      take();
    };
    cells.forEach((cell, i) => ok(api.buildAt!(cell.col, cell.row, cast[i]), `build ${cast[i]}`));
    let kills = 0;
    const fired = new Set<string>();
    const drawn = { machines: 0, shots: 0, zones: 0, marks: 0 };
    // What the player does, by wave and tick of that wave.
    const acts: Record<string, () => void> = {
      '0:200': () => ok(special('keg', 1), 'keg'),
      '0:400': () => cells.slice(0, 3).forEach((cell) => ok(api.upgradeAt!(cell.col, cell.row), 'upgrade')),
      '1:100': () => cells.slice(3).forEach((cell) => ok(api.upgradeAt!(cell.col, cell.row), 'upgrade')),
      '2:150': () => cells.forEach((cell, i) => ok(api.upgradeAt!(cell.col, cell.row, i % 2 ? 'B' : 'A'), 'choice')),
      '3:120': () => ok(special('tarBarrel', 2), 'tar barrel'),
      '3:500': () => ok(api.sellAt!(cells[0].col, cells[0].row), 'sell'),
    };
    for (let wave = 0; wave < 4; wave++) {
      api.startWave!();
      take();
      for (let i = 0; i < 20_000 && api.state!().phase === 'wave'; i++) {
        acts[`${wave}:${i}`]?.();
        scene.advance(1, i % 60 === 0);
        take();
        for (const shot of api.state!().shots) fired.add(shot.tower);
        kills += api.events!().filter((event) => event.kind === 'kill').length;
        if (i % 60 === 0) {
          const view = api.look3dCast?.();
          if (view) {
            drawn.machines = Math.max(drawn.machines, view.machines.machines);
            drawn.shots = Math.max(drawn.shots, view.machines.shots);
            drawn.zones = Math.max(drawn.zones, view.fx.zones);
            drawn.marks = Math.max(drawn.marks, view.fx.upgradeMarks);
          }
        }
      }
    }
    const state = api.state!();
    return {
      log: JSON.stringify(log), ticks: state.tick, kills, fired: [...fired].sort(), drawn: api.look3dCast?.() ? drawn : null,
      state: JSON.stringify({ ...state, map: state.map.id, level: state.level?.id }),
    };
  }, { cells, cast: CAST });
  return { hash: createHash('sha256').update(record.log).digest('hex'), ticks: record.ticks, kills: record.kills, state: record.state, fired: record.fired, drawn: record.drawn };
}

for (const board of BOARDS_3D) {
  test(`Classic and the 3D look play all six towers on ${board} to the same sim event record`, nightlyBoard(board), async ({ browser }) => {
    test.setTimeout(480_000);
    const classicPage = await browser.newPage();
    // The 3D look's own scenario for the board (on the Pass its second file takes the goat track).
    await openClassicSpike(classicPage, board, castLevel(board));
    const classic = await playCast(classicPage, BOARD_CELLS[board]);
    await classicPage.close();
    const page3d = await browser.newPage();
    await openLook3d(page3d, `test=1&towers=all&board=${board}`);
    const look3d = await playCast(page3d, BOARD_CELLS[board]);
    await finishDrawing(page3d);
    await page3d.close();
    // Every tower fired, in both looks (on Switchback and the Pass the Goblins do not live to reach the Cannon, last along the road).
    expect(classic.fired).toEqual([...CAST].filter((type) => (board !== 'switchback' && board !== 'pass') || type !== 'cannon').sort());
    expect(classic.kills).toBeGreaterThan(60);
    expect(look3d.ticks).toBe(classic.ticks);
    expect(look3d.state).toBe(classic.state);
    expect(look3d.hash).toBe(classic.hash);
    // And the 3D look drew them: four machines beside the Longbow and the Musketeer, their shots in the air, the Tar Barrel's zone, six towers' upgrade marks.
    expect(look3d.drawn).toMatchObject({ machines: 4, zones: 1, marks: 6 });
    expect(look3d.drawn!.shots).toBeGreaterThan(0);
    console.log(`look3d six-tower parity on ${board}: ${classic.ticks} ticks, ${classic.kills} kills, sha256 ${classic.hash}`);
  });
}

// Milestone 63: every enemy kind the look draws (the parade: Goblin, Wolf,
// Shieldbearer, Harpy, Troll, Grumblefoot, Grumblemaw) against all six towers,
// and all five Specials, Fire Arrows, Guards and Barricade among them, each
// used as soon as a charge is ready. On the Meadow: the boards are covered above.
const SPECIALS = ['keg', 'fireArrows', 'guards', 'barricade', 'tarBarrel'] as const;

async function playParade(page: Page, cells: readonly { col: number; row: number }[]): Promise<{ hash: string; ticks: number; state: string; kinds: string[]; used: string[] }> {
  const record = await page.evaluate(({ cells, cast, specials }) => {
    const api = window.__tarpit!;
    const scene = api.game.scene.getScene('game') as unknown as { advance(n: number, redraw: boolean): void };
    const log: unknown[] = [];
    const take = () => log.push([api.state!().tick, api.events!()]);
    const ok = (result: { ok: boolean }, what: string) => {
      if (!result.ok) throw new Error(`${what} was refused: ${JSON.stringify(result)}`);
      take();
    };
    cells.forEach((cell, i) => ok(api.buildAt!(cell.col, cell.row, cast[i]), `build ${cast[i]}`));
    cells.forEach((cell) => ok(api.upgradeAt!(cell.col, cell.row), 'upgrade'));
    const kinds = new Set<string>(), used: string[] = [], queue = [...specials];
    for (let wave = 0; wave < 4 && api.state!().phase !== 'lost'; wave++) {
      api.startWave!();
      take();
      for (let i = 0; i < 30_000 && api.state!().phase === 'wave'; i++) {
        const state = api.state!();
        // A Special as soon as a charge is ready, on the road ahead of the first enemy: the same point in either look.
        if (i >= 120 && state.specialCharges > 0 && queue.length > 0 && state.enemies.length > 0) {
          const path = state.map.path, leg = 2 + (used.length % 2), type = queue.shift()!;
          const at = { x: (path[leg].x + path[leg + 1].x) / 2, y: (path[leg].y + path[leg + 1].y) / 2 };
          ok(api.useSpecialAt!(type, at.x, at.y), type);
          used.push(type);
        }
        scene.advance(1, i % 60 === 0);
        take();
        for (const enemy of api.state!().enemies) kinds.add(enemy.type);
      }
    }
    const state = api.state!();
    return { log: JSON.stringify(log), ticks: state.tick, kinds: [...kinds].sort(), used, state: JSON.stringify({ ...state, map: state.map.id, level: state.level?.id }) };
  }, { cells, cast: CAST, specials: SPECIALS });
  return { hash: createHash('sha256').update(record.log).digest('hex'), ticks: record.ticks, state: record.state, kinds: record.kinds, used: record.used };
}

test('Classic and the 3D look play every enemy kind and all five Specials on the Meadow to the same sim event record', async ({ browser }) => {
  test.setTimeout(600_000);
  const classicPage = await browser.newPage();
  await openClassicSpike(classicPage, 'meadow', paradeLevel('meadow'));
  const classic = await playParade(classicPage, BOARD_CELLS.meadow);
  await classicPage.close();
  const page3d = await browser.newPage();
  await openLook3d(page3d, 'test=1&enemies=all&board=meadow');
  const look3d = await playParade(page3d, BOARD_CELLS.meadow);
  await finishDrawing(page3d);
  await page3d.close();
  expect(classic.kinds).toEqual(['boss', 'goblin', 'grumblemaw', 'harpy', 'shieldbearer', 'troll', 'wolf']);
  expect(classic.used).toEqual([...SPECIALS]);
  expect(look3d.kinds).toEqual(classic.kinds);
  expect(look3d.used).toEqual(classic.used);
  expect(look3d.ticks).toBe(classic.ticks);
  expect(look3d.state).toBe(classic.state);
  expect(look3d.hash).toBe(classic.hash);
  console.log(`look3d every-enemy parity on meadow: ${classic.ticks} ticks, specials ${classic.used.join(', ')}, sha256 ${classic.hash}`);
});
