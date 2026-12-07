import { expect, test, type Page } from '@playwright/test';
import { openLook3d, SPIKE_CELLS } from './look3d';

// Milestone 61b: the towers that are machines (Cannon, Mortar, Tar Pit,
// Fire Pot) beside the two figures (Longbow, Musketeer), their shots, and the states every
// tower shows: upgrade levels and choices, range and placement previews,
// the specials, selling. No pixel baselines: each check reads the game's and
// the view's own state.

type Quiet = { advance(n: number, redraw: boolean): void };
// In this order along the trail every tower gets to fire: the weak ones first.
const CAST = ['tarpit', 'firepot', 'longbow', 'musketeer', 'cannon', 'mortar'] as const;
const FIGURES: readonly string[] = ['longbow', 'musketeer'];
const MACHINES = CAST.filter((type) => !FIGURES.includes(type));
const open = (page: Page, more = '') => openLook3d(page, `test=1&towers=all${more}`);
const view = (page: Page) => page.evaluate(() => window.__tarpit!.look3d!()!);
const key = (cell: { col: number; row: number }) => cell.row * 30 + cell.col;

/** One of each tower on the spike's cells. */
async function buildCast(page: Page): Promise<void> {
  await page.evaluate(({ cells, cast }) => {
    cells.forEach((cell, i) => {
      const built = window.__tarpit!.buildAt!(cell.col, cell.row, cast[i]);
      if (!built.ok) throw new Error(`${cast[i]} was refused`);
    });
    window.__tarpit!.step!(1);
  }, { cells: SPIKE_CELLS, cast: CAST });
}

test('every tower is offered, placed and drawn: four machines beside the Longbow and the Musketeer', async ({ page }) => {
  await open(page);
  const bar = await page.evaluate(() => Object.keys(window.__tarpit!.uiRects()).filter((name) => name.startsWith('bar:')));
  for (const type of CAST) expect(bar).toContain(`bar:${type}`);
  const before = (await view(page)).triangles;
  await buildCast(page);
  const after = await view(page);
  expect(after.machines.machines).toBe(MACHINES.length);
  // Milestone 63: a gunner stands by the Cannon and by the Mortar, a stoker by the Tar Pit and by the Fire Pot.
  expect(after.machines.crews).toBe(4);
  expect(after.towers).toBe(FIGURES.length);
  expect(after.triangles).toBeGreaterThan(before);
  // Nothing upgraded: no gold trim, no ring, no badge.
  expect(after.machines.trimmed).toBe(0);
  expect(after.fx.upgradeMarks).toBe(0);
});

test('each machine turns to its target, moves as it fires, and its shot lands on the sim\'s tick', async ({ page }) => {
  await open(page);
  await buildCast(page);
  const seen = await page.evaluate(({ machines }) => {
    const api = window.__tarpit!;
    const scene = api.game.scene.getScene('game') as unknown as Quiet;
    const yaw0 = api.look3dCast!()!.machines.yaws;
    const fired: Record<string, number> = {}, turned: Record<number, number> = {}, moved: Record<number, number> = {};
    let inAir = 0, impacts = 0, puffs = 0, flashing = 0, stuck = 0;
    api.startWave!();
    for (let i = 0; i < 2000 && api.state!().phase === 'wave'; i++) {
      // Each tick is posed (not drawn: the test runner's software GL takes seconds a frame) and read.
      scene.advance(1, false);
      for (const shot of api.state!().shots) fired[shot.tower] = (fired[shot.tower] ?? 0) + 1;
      const now = api.look3dCast!()!;
      inAir = Math.max(inAir, now.machines.shots);
      impacts = Math.max(impacts, now.fx.marks);
      puffs = Math.max(puffs, now.fx.puffs);
      flashing = Math.max(flashing, now.tints.flashing);
      stuck = Math.max(stuck, now.stuck);
      for (const [cell, yaw] of Object.entries(now.machines.yaws)) turned[+cell] = Math.max(turned[+cell] ?? 0, Math.abs(yaw - yaw0[+cell]));
      for (const [cell, by] of Object.entries(now.machines.moved)) moved[+cell] = Math.max(moved[+cell] ?? 0, by);
    }
    return { fired, turned, moved, inAir, impacts, puffs, flashing, stuck, tally: api.look3dCast!()!.machines, machines };
  }, { machines: MACHINES });
  for (const type of CAST) expect(seen.fired[type], `${type} fired`).toBeGreaterThan(0);
  CAST.forEach((type, i) => {
    if (FIGURES.includes(type)) return;
    const cell = key(SPIKE_CELLS[i]);
    expect(seen.turned[cell], `${type} turned`).toBeGreaterThan(0.2);
    expect(seen.moved[cell], `${type} moved as it fired`).toBeGreaterThan(0.03);
  });
  expect(seen.inAir).toBeGreaterThan(1);
  expect(seen.impacts).toBeGreaterThan(0);
  expect(seen.puffs).toBeGreaterThan(0);
  // Milestone 63: an enemy that is hit flashes.
  expect(seen.flashing).toBeGreaterThan(0);
  // The Longbow's arrows stay in the Goblins they strike.
  expect(seen.stuck).toBeGreaterThan(0);
  // With nobody touching the game every shot was foreseen: it left early and landed on the tick the sim fired.
  const machineShots = MACHINES.reduce((sum, type) => sum + seen.fired[type], 0);
  expect(seen.tally.late).toBe(0);
  expect(seen.tally.missed).toBe(0);
  expect(seen.tally.foreseen).toBe(machineShots);
});

test('upgrades show: gold trim and a ring at level 2, a badge for each choice at level 3', async ({ page }) => {
  await open(page);
  await buildCast(page);
  const levels = await page.evaluate((cells) => {
    const api = window.__tarpit!;
    const read = () => {
      api.step!(1);
      const now = api.look3d!()!;
      return { trimmed: now.machines.trimmed, rings: now.fx.upgradeMarks, badges: now.fx.badges };
    };
    for (const cell of cells) if (!api.upgradeAt!(cell.col, cell.row).ok) throw new Error('upgrade refused');
    const two = read();
    cells.forEach((cell, i) => {
      if (!api.upgradeAt!(cell.col, cell.row, i % 2 ? 'B' : 'A').ok) throw new Error('choice refused');
    });
    return { two, three: read(), paths: api.state!().towers.map((tower) => tower.path) };
  }, SPIKE_CELLS);
  const trimmed = MACHINES.length;
  expect(levels.two).toEqual({ trimmed, rings: CAST.length, badges: 0 });
  expect(levels.three).toEqual({ trimmed, rings: CAST.length, badges: CAST.length });
  expect(levels.paths.sort()).toEqual(['A', 'A', 'A', 'B', 'B', 'B']);
});

test('placing a machine shows it faint on the cell with its range, and the Mortar its least range too', async ({ page }) => {
  await open(page);
  const points = await page.evaluate((cell) => {
    const api = window.__tarpit!, bar = api.uiRects()['bar:mortar'];
    return { bar: api.canvasToPage(bar.x + bar.width / 2, bar.y + bar.height / 2), cell: api.cellToPage(cell.col, cell.row) };
  }, SPIKE_CELLS[4]);
  await page.mouse.click(points.bar.x, points.bar.y);
  await page.mouse.move(points.cell.x, points.cell.y);
  await page.evaluate(() => window.__tarpit!.step!(1));
  const hover = await page.evaluate(() => ({ view: window.__tarpit!.look3d!()!, rings: window.__tarpit!.look3dRings!() }));
  expect(hover.view.machines.ghost).toBe('mortar');
  expect(hover.view.machines.machines).toBe(0);
  expect(hover.rings).toEqual([{ range: 220 }, { range: 70, inner: true }]);
  await page.mouse.click(points.cell.x, points.cell.y);
  await page.keyboard.press('Escape');
  await page.mouse.move(5, 5);
  await page.evaluate(() => window.__tarpit!.step!(1));
  const placed = await view(page);
  expect(placed.machines.machines).toBe(1);
  expect(placed.machines.ghost).toBeNull();
});

test('a sold machine shrinks away and is gone, with what it held', async ({ page }) => {
  await open(page);
  await buildCast(page);
  const before = await view(page);
  const sold = await page.evaluate((cells) => {
    const api = window.__tarpit!;
    for (const cell of cells) if (!api.sellAt!(cell.col, cell.row).ok) throw new Error('sale refused');
    api.step!(1);
    const during = api.look3d!()!;
    api.step!(40);
    return { during, after: api.look3d!()! };
  }, SPIKE_CELLS);
  expect(sold.during.machines.machines).toBe(0);
  expect(sold.after.machines.machines).toBe(0);
  expect(sold.after.towers).toBe(0);
  expect(sold.after.triangles).toBeLessThan(before.triangles);
  // Machines share their model's geometry: selling leaves no more on the GPU than before any was built.
  expect(sold.after.geometries).toBeLessThanOrEqual(before.geometries);
});

test('the Keg does not shake the camera under reduce-motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  const seen = await page.evaluate(() => {
    const api = window.__tarpit!;
    api.startWave!();
    const ok = api.useSpecialAt!('keg', 60, 272).ok;
    api.step!(1);
    return { ok, shakes: api.look3dCast!()!.shakes, marks: api.look3dCast!()!.fx.marks };
  });
  expect(seen.ok).toBe(true);
  expect(seen.marks).toBeGreaterThanOrEqual(2);
  expect(seen.shakes).toBe(0);
});

test('the specials: the Keg\'s blast, the Tar Barrel\'s puddle and the Fire Arrows\' patch, and rings under those caught', async ({ page }) => {
  await open(page);
  await buildCast(page);
  const seen = await page.evaluate(() => {
    const api = window.__tarpit!;
    const scene = api.game.scene.getScene('game') as unknown as Quiet;
    // A special is used at a point of the board, in the sim's own units.
    const cast = (type: 'keg' | 'tarBarrel' | 'fireArrows', x: number, y: number) => api.useSpecialAt!(type, x, y);
    const look = () => {
      api.step!(1);
      return api.look3d!()!.fx;
    };
    // Play to the wave that unlocks the last special, with Goblins on the first stretch of trail.
    const results: Record<string, unknown> = {};
    for (let wave = 0; wave < 8; wave++) {
      api.startWave!();
      for (let i = 0; i < 260; i++) scene.advance(1, false);
      if (wave === 0) {
        const before = look().marks;
        results.keg = cast('keg', 60, 272).ok;
        results.kegMarks = look().marks - before;
        results.shakes = api.look3dCast!()!.shakes;
      }
      if (wave === 3) {
        results.tar = cast('tarBarrel', 60, 272).ok;
        for (let i = 0; i < 30; i++) scene.advance(1, false);
        const fx = look();
        results.tarZones = fx.zones;
        results.tarred = fx.tarred;
        results.coated = api.look3dCast!()!.tints.coated;
        results.simTarred = api.state!().enemies.filter((enemy) => (enemy.specialSlowTicksLeft ?? 0) > 0 || (enemy.slowTicksLeft ?? 0) > 0).length;
      }
      if (wave === 6) {
        results.fire = cast('fireArrows', 60, 272).ok;
        for (let i = 0; i < 30; i++) scene.advance(1, false);
        const fx = look();
        results.fireZones = fx.zones;
        results.burning = fx.burning;
        results.glowing = api.look3dCast!()!.tints.glowing;
        results.simBurning = api.state!().enemies.filter((enemy) => (enemy.burnTicksLeft ?? 0) > 0).length;
      }
      for (let i = 0; i < 20_000 && api.state!().phase === 'wave'; i++) scene.advance(1, false);
    }
    api.step!(1);
    results.zonesAfter = api.look3d!()!.fx.zones;
    return results;
  });
  expect(seen).toMatchObject({ keg: true, tar: true, fire: true, tarZones: 1, fireZones: 1, zonesAfter: 0 });
  expect(seen.kegMarks as number).toBeGreaterThanOrEqual(2);
  // Milestone 63: the Keg shakes the camera once.
  expect(seen.shakes).toBe(1);
  expect(seen.simTarred as number).toBeGreaterThan(0);
  expect(seen.tarred).toBe(seen.simTarred);
  expect(seen.simBurning as number).toBeGreaterThan(0);
  expect(seen.burning).toBe(seen.simBurning);
  // Milestone 63: the tarred are drawn dark and the burning glow, each on its own figure.
  expect(seen.coated).toBe(seen.simTarred);
  expect(seen.glowing).toBe(seen.simBurning);
});

test('aiming a special shows its circle on the ground', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const api = window.__tarpit!;
    api.startWave!();
    api.step!(30);
  });
  const centre = async (name: string) => page.evaluate((name) => {
    const api = window.__tarpit!, r = api.uiRects()[name];
    return api.canvasToPage(r.x + r.width / 2, r.y + r.height / 2);
  }, name);
  expect((await view(page)).fx.aiming).toBe(false);
  const special = await centre('special');
  await page.mouse.click(special.x, special.y);
  const keg = await centre('special:keg');
  await page.mouse.click(keg.x, keg.y);
  const spot = await page.evaluate(() => window.__tarpit!.cellToPage(10, 7));
  await page.mouse.move(spot.x, spot.y);
  await page.evaluate(() => window.__tarpit!.step!(1));
  expect((await view(page)).fx.aiming).toBe(true);
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__tarpit!.step!(1));
  expect((await view(page)).fx.aiming).toBe(false);
});

/** The mean brightness (0 to 255) of a box of the page, from a screenshot. */
async function brightness(page: Page, clip: { x: number; y: number; width: number; height: number }): Promise<number> {
  const shot = await page.screenshot({ clip });
  return page.evaluate(async (png) => {
    const image = new Image();
    image.src = `data:image/png;base64,${png}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(image, 0, 0);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) sum += data[i] + data[i + 1] + data[i + 2];
    return sum / ((data.length / 4) * 3);
  }, shot.toString('base64'));
}

test('the Tar Barrel\'s puddle shows on the far half of the board, where the ground is further from the camera than its middle', async ({ page }) => {
  await open(page);
  await buildCast(page);
  // Grass inside the puddle to come, with no trail, tower or Goblin on it.
  const at = await page.evaluate(() => window.__tarpit!.cellToPage(7, 6));
  const clip = { x: Math.round(at.x) - 8, y: Math.round(at.y) - 8, width: 16, height: 16 };
  await page.evaluate(() => {
    const api = window.__tarpit!;
    const scene = api.game.scene.getScene('game') as unknown as Quiet;
    // Wave 4 opens the Tar Barrel.
    for (let wave = 0; wave < 4; wave++) {
      api.startWave!();
      for (let i = 0; i < (wave === 3 ? 300 : 20_000) && api.state!().phase === 'wave'; i++) scene.advance(1, false);
    }
    api.step!(1);
  });
  const before = await brightness(page, clip);
  const cast = await page.evaluate(() => {
    const result = window.__tarpit!.useSpecialAt!('tarBarrel', 200, 160);
    window.__tarpit!.step!(40);
    return { ok: result.ok, zones: window.__tarpit!.state!().zones.length };
  });
  expect(cast).toEqual({ ok: true, zones: 1 });
  expect(await brightness(page, clip)).toBeLessThan(before * 0.7);
});
