import { expect, test, type Page } from '@playwright/test';
import { openLook3d } from './look3d';

// Milestone 63: the three Specials in the 3D look. The Powder Keg's blast,
// the Fire Arrows' volley and burning ground, the Tar Barrel's throw and
// pool: each read from the view's own state, with the sim's radius and time.
// And the fault found on a phone: in play (not test mode) the Keg's map
// shake covered the 3D board with a flat colour.

type Special = 'keg' | 'tarBarrel' | 'fireArrows';
const open = (page: Page, more = '') => openLook3d(page, `test=1&towers=all${more}`);

/** The wave started, played until the first enemy is on the road's third stretch, and `special` used there. Then `ticks` single steps. */
async function cast(page: Page, special: Special, ticks: number, light = false) {
  return page.evaluate(({ special, ticks, light }) => {
    const api = window.__tarpit!;
    const scene = api.game.scene.getScene('game') as unknown as { advance(n: number, redraw: boolean): void; look3dQuality(q: string): void };
    if (light) scene.look3dQuality('light');
    api.startWave!();
    const path = api.state!().map.path;
    const at = { x: (path[2].x + path[3].x) / 2, y: (path[2].y + path[3].y) / 2 };
    let far = Math.hypot(at.x - path[2].x, at.y - path[2].y);
    for (let i = 1; i <= 2; i++) far += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
    for (let i = 0; i < 6000 && !api.state!().enemies.some((enemy) => enemy.distance >= far + 25); i++) scene.advance(1, false);
    api.step!(1);
    const before = api.look3dCast!()!;
    const used = api.useSpecialAt!(special, at.x, at.y);
    for (let i = 0; i < ticks; i++) api.step!(1);
    return { ok: used.ok, before, zone: api.state!().zones[0] ?? null };
  }, { special, ticks, light });
}

/** Play `ticks` on, drawing only the last `drawn` of them (a drawn step lets go that tick's loose puffs). */
const look = (page: Page, ticks = 0, drawn = 1) => page.evaluate(({ ticks, drawn }) => {
  const api = window.__tarpit!;
  const scene = api.game.scene.getScene('game') as unknown as { advance(n: number, redraw: boolean): void };
  if (ticks > drawn) scene.advance(ticks - drawn, false);
  for (let i = 0; i < Math.min(ticks, drawn); i++) api.step!(1);
  return { ...api.look3dCast!()!, zones: api.state!().zones.length, phase: api.state!().phase };
}, { ticks, drawn });

/** Play on, drawing nothing, until no zone is left; then one drawn step. */
const toZonesEnd = (page: Page) => page.evaluate(() => {
  const api = window.__tarpit!;
  const scene = api.game.scene.getScene('game') as unknown as { advance(n: number, redraw: boolean): void };
  for (let i = 0; i < 2000 && api.state!().zones.length > 0; i++) scene.advance(1, false);
  api.step!(1);
  return { ...api.look3dCast!()!, zones: api.state!().zones.length };
});

test('the Powder Keg: a flash, a ring, a scorch, fire, smoke and flung pieces, all gone in time', async ({ page }) => {
  await open(page);
  const seen = await cast(page, 'keg', 3);
  expect(seen.ok).toBe(true);
  const early = await look(page);
  // Two lights on the ground, the shockwave ring and the scorch.
  expect(early.fx.marks - seen.before.fx.marks).toBe(4);
  expect(early.fx.puffs - seen.before.fx.puffs).toBeGreaterThan(40);
  expect(early.specials.debris).toBe(28);
  expect(early.shakes).toBe(1);
  // A second later the lights and the ring are gone; the scorch and the pieces are still there.
  const later = await look(page, 60);
  expect(later.fx.marks - seen.before.fx.marks).toBe(1);
  expect(later.specials.debris).toBe(28);
  // And after seven seconds nothing is left.
  const after = await look(page, 380);
  expect(after.fx.marks).toBe(0);
  expect(after.specials.debris).toBe(0);
});

test('the Fire Arrows: a volley over the first second, flames for the zone\'s whole time, nothing after', async ({ page }) => {
  await open(page);
  const seen = await cast(page, 'fireArrows', 6);
  expect(seen.ok).toBe(true);
  expect(seen.zone).toMatchObject({ type: 'fireArrows', radius: 90 });
  const early = await look(page);
  // Arrows are in the air; none has landed.
  expect(early.specials.arrows).toBeGreaterThan(0);
  expect(early.specials.arrows).toBeLessThan(24);
  const landed = await look(page, 80);
  expect(landed.specials).toMatchObject({ zones: 1, arrows: 24, flames: 24 });
  expect(landed.fx.burning).toBeGreaterThan(0);
  // Embers and smoke rise while it burns.
  const burning = await look(page, 200, 14);
  expect(burning.specials.flames).toBe(24);
  expect(burning.fx.puffs).toBeGreaterThan(2);
  const after = await toZonesEnd(page);
  expect(after.zones).toBe(0);
  expect(after.specials).toMatchObject({ zones: 0, arrows: 0, flames: 0 });
});

test('the Tar Barrel: the barrel in the air, a pool to the true radius, tar on those wading, nothing after', async ({ page }) => {
  await open(page);
  const seen = await cast(page, 'tarBarrel', 5);
  expect(seen.ok).toBe(true);
  expect(seen.zone).toMatchObject({ type: 'tarBarrel', radius: 100 });
  const early = await look(page);
  expect(early.specials).toMatchObject({ zones: 1, barrels: 1, pools: 0 });
  const pooled = await look(page, 70);
  expect(pooled.specials).toMatchObject({ zones: 1, barrels: 0, pools: 1 });
  // Every enemy on the ground inside the pool wades: tar to its shins.
  const inside = await page.evaluate(() => {
    const api = window.__tarpit!, state = api.state!(), zone = state.zones[0];
    return { tarred: state.enemies.filter((enemy) => (enemy.specialSlowTicksLeft ?? 0) > 0).length, radius: zone.radius };
  });
  expect(inside.tarred).toBeGreaterThan(0);
  expect(pooled.specials.wading).toBeGreaterThan(0);
  expect(pooled.specials.wading).toBeLessThanOrEqual(inside.tarred);
  const after = await toZonesEnd(page);
  expect(after.zones).toBe(0);
  expect(after.specials).toMatchObject({ zones: 0, pools: 0, barrels: 0 });
});

test('the light setting draws the Specials with less', async ({ page }) => {
  await open(page);
  await cast(page, 'fireArrows', 90, true);
  expect((await look(page)).specials).toMatchObject({ arrows: 14, flames: 14 });
});

for (const query of ['look=3d&ui=new&towers=all&layout=a', 'look=3d&towers=all']) {
  test(`in play the Keg leaves the 3D board showing: no flat colour over it (${query})`, async ({ page }) => {
    // A phone on its side, as the fault was found; not test mode, so the game runs and its effects are on.
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto(`/?${query}`);
    await page.waitForFunction(() => window.__tarpit?.game.scene.isActive('game') && document.querySelectorAll('canvas').length > 1, undefined, { timeout: 60_000 });
    await page.waitForTimeout(1500);
    // For 0.4 s after the Keg (its shake was 0.22 s): the Phaser camera over the board stays see-through and whole.
    const seen = await page.evaluate(() => new Promise<{ ok: boolean; frames: number; opaque: number; split: number; shakes: number }>((resolve) => {
      const scene = window.__tarpit!.game.scene.getScene('game') as unknown as {
        startWave(): unknown;
        useSpecialAt(type: string, x: number, y: number): { ok: boolean };
        state: { map: { path: { x: number; y: number }[] } };
        cameras: { main: { backgroundColor: { alpha: number } }; cameras: unknown[] };
      };
      scene.startWave();
      const path = scene.state.map.path;
      const ok = scene.useSpecialAt('keg', (path[1].x + path[2].x) / 2, (path[1].y + path[2].y) / 2).ok;
      const started = performance.now(), cameras = scene.cameras.cameras.length;
      let frames = 0, opaque = 0, split = 0;
      // Looked at the moment the Keg is used (the shake changed the camera at once) and then on a timer:
      // this project's software drawing gives only a few frames in the time.
      const check = () => {
        frames++;
        if (scene.cameras.main.backgroundColor.alpha > 0) opaque++;
        if (scene.cameras.cameras.length !== cameras) split++;
      };
      check();
      const timer = setInterval(() => {
        check();
        if (performance.now() - started < 400) return;
        clearInterval(timer);
        resolve({ ok, frames, opaque, split, shakes: window.__tarpit!.fx()!.shakes });
      }, 10);
    }));
    expect(seen.ok).toBe(true);
    expect(seen.frames).toBeGreaterThan(1);
    expect(seen).toMatchObject({ opaque: 0, split: 0, shakes: 0 });
  });
}
