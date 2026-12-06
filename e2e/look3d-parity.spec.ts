import { createHash } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { CAST_LEVEL } from '../src/game/look3d/castScenario';
import { openClassicSpike, openLook3d, placeLongbow, SPIKE_CELLS } from './look3d';

// Milestone 60: the 3D look only draws. The same inputs (six Longbows placed
// by clicks through each look's own cellToPage, an upgrade, a sale and three
// waves, ticked one at a time) must give the same sim event record in Classic and in 3D.

async function play(page: Page): Promise<{ hash: string; ticks: number; events: number; kills: number; state: string }> {
  for (const cell of SPIKE_CELLS) await placeLongbow(page, cell);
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
    return { log: JSON.stringify(log), ticks: state.tick, events: log.length, kills, state: JSON.stringify({ ...state, map: state.map.id, level: state.level?.id }) };
  }, SPIKE_CELLS);
  return { hash: createHash('sha256').update(record.log).digest('hex'), ticks: record.ticks, events: record.events, kills: record.kills, state: record.state };
}

test('Classic and the 3D look play the spike scenario to the same sim event record', async ({ browser }) => {
  test.setTimeout(240_000);
  const classicPage = await browser.newPage();
  await openClassicSpike(classicPage);
  const classic = await play(classicPage);
  await classicPage.close();
  const page3d = await browser.newPage();
  await openLook3d(page3d);
  const look3d = await play(page3d);
  await page3d.close();
  expect(classic.kills).toBeGreaterThan(50);
  expect(classic.ticks).toBeGreaterThan(3000);
  expect(look3d.ticks).toBe(classic.ticks);
  expect(look3d.state).toBe(classic.state);
  expect(look3d.hash).toBe(classic.hash);
  console.log(`look3d parity: ${classic.ticks} ticks, ${classic.events} records, ${classic.kills} kills, sha256 ${classic.hash}`);
});

// Milestone 61b: all six towers. One of each on Meadow, every one upgraded,
// both choices of level 3 taken, a sale, a move of the future by the player
// in mid-wave, and the three specials the 3D look draws, over four waves.
// In this order along the trail every tower gets to fire: the weak ones first.
const CAST = ['tarpit', 'firepot', 'longbow', 'musketeer', 'cannon', 'mortar'] as const;

async function playCast(page: Page): Promise<{ hash: string; ticks: number; kills: number; state: string; fired: string[]; drawn: { machines: number; shots: number; zones: number; marks: number } | null }> {
  const record = await page.evaluate(({ cells, cast }) => {
    const api = window.__tarpit!;
    const scene = api.game.scene.getScene('game') as unknown as { advance(n: number, redraw: boolean): void };
    const log: unknown[] = [];
    const take = () => log.push([api.state!().tick, api.events!()]);
    // A special is used at a point of the board, in the sim's own units: the same in either look.
    const special = (type: 'keg' | 'tarBarrel', x: number, y: number) => api.useSpecialAt!(type, x, y);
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
      '0:200': () => ok(special('keg', 80, 272), 'keg'),
      '0:400': () => cells.slice(0, 3).forEach((cell) => ok(api.upgradeAt!(cell.col, cell.row), 'upgrade')),
      '1:100': () => cells.slice(3).forEach((cell) => ok(api.upgradeAt!(cell.col, cell.row), 'upgrade')),
      '2:150': () => cells.forEach((cell, i) => ok(api.upgradeAt!(cell.col, cell.row, i % 2 ? 'B' : 'A'), 'choice')),
      '3:120': () => ok(special('tarBarrel', 200, 160), 'tar barrel'),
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
  }, { cells: SPIKE_CELLS, cast: CAST });
  return { hash: createHash('sha256').update(record.log).digest('hex'), ticks: record.ticks, kills: record.kills, state: record.state, fired: record.fired, drawn: record.drawn };
}

test('Classic and the 3D look play all six towers to the same sim event record', async ({ browser }) => {
  test.setTimeout(480_000);
  const classicPage = await browser.newPage();
  await openClassicSpike(classicPage, CAST_LEVEL);
  const classic = await playCast(classicPage);
  await classicPage.close();
  const page3d = await browser.newPage();
  await openLook3d(page3d, 'test=1&towers=all');
  const look3d = await playCast(page3d);
  await page3d.close();
  // Every tower fired, in both looks.
  expect(classic.fired).toEqual([...CAST].sort());
  expect(classic.kills).toBeGreaterThan(60);
  expect(look3d.ticks).toBe(classic.ticks);
  expect(look3d.state).toBe(classic.state);
  expect(look3d.hash).toBe(classic.hash);
  // And the 3D look drew them: five machines beside the Longbow, their shots in the air, the Tar Barrel's zone, six towers' upgrade marks.
  expect(look3d.drawn).toMatchObject({ machines: 5, zones: 1, marks: 6 });
  expect(look3d.drawn!.shots).toBeGreaterThan(0);
  console.log(`look3d six-tower parity: ${classic.ticks} ticks, ${classic.kills} kills, sha256 ${classic.hash}`);
});
