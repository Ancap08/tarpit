import { createHash } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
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
