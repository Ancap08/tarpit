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
    const before = api.look3dCast!()!, brightness = api.look3d!()!.brightness;
    const used = api.useSpecialAt!(special, at.x, at.y);
    for (let i = 0; i < ticks; i++) api.step!(1);
    return { ok: used.ok, before, zone: api.state!().zones[0] ?? null, brightness };
  }, { special, ticks, light });
}

/** Play `ticks` on, drawing only the last `drawn` of them (a drawn step lets go that tick's loose puffs). */
const look = (page: Page, ticks = 0, drawn = 1) => page.evaluate(({ ticks, drawn }) => {
  const api = window.__tarpit!;
  const scene = api.game.scene.getScene('game') as unknown as { advance(n: number, redraw: boolean): void };
  if (ticks > drawn) scene.advance(ticks - drawn, false);
  for (let i = 0; i < Math.min(ticks, drawn); i++) api.step!(1);
  return { ...api.look3dCast!()!, zones: api.state!().zones.length, phase: api.state!().phase, brightness: api.look3d!()!.brightness, flatTufts: api.look3d!()!.flatTufts };
}, { ticks, drawn });

/** Play on, drawing nothing, until no zone is left; then one drawn step. */
const toZonesEnd = (page: Page) => page.evaluate(() => {
  const api = window.__tarpit!;
  const scene = api.game.scene.getScene('game') as unknown as { advance(n: number, redraw: boolean): void };
  for (let i = 0; i < 2000 && api.state!().zones.length > 0; i++) scene.advance(1, false);
  api.step!(1);
  return { ...api.look3dCast!()!, zones: api.state!().zones.length, flatTufts: api.look3d!()!.flatTufts };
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

test('the Fire Arrows: archers loose a wall of arrows from the town side, one great flame stands, then the ground burns for the zone\'s whole time', async ({ page }) => {
  await open(page);
  const seen = await cast(page, 'fireArrows', 5);
  expect(seen.ok).toBe(true);
  expect(seen.zone).toMatchObject({ type: 'fireArrows', radius: 90 });
  expect(seen.before.specials).toMatchObject({ archers: 0, dusk: 0, loose: false });
  // The archers stand with bows up, the cue shows, the sky is a quarter dimmer, and arrows are in the air.
  const early = await look(page);
  expect(early.specials).toMatchObject({ archers: 16, loose: true, blaze: false });
  expect(early.specials.dusk).toBeCloseTo(0.25, 5);
  expect(early.specials.arrows).toBeGreaterThan(0);
  // More arrows fly than leave a flame, their shadow is on the ground, and a banner stands either side of the road's end.
  expect(early.specials.wall).toBeGreaterThan(0);
  expect(early.specials.shade).toBeGreaterThan(0);
  expect(early.specials.banners).toBe(2);
  expect(early.brightness).toBeLessThan(seen.brightness * 0.9);
  // Half a second on every arrow is down, the great flame stands and those in the circle panic.
  const word = await look(page, 40, 3);
  expect(word.specials).toMatchObject({ zones: 1, arrows: 60, flames: 60, wall: 60, shade: 0, blaze: true, loose: false });
  expect(word.specials.panicking).toBe(1);
  expect(word.fx.burning).toBeGreaterThan(0);
  // By two and a half seconds the sky is back, the archers are gone and the ground burns as before.
  const burning = await look(page, 130, 14);
  expect(burning.specials).toMatchObject({ archers: 0, dusk: 0, blaze: false, flames: 60, panicking: 0 });
  expect(burning.fx.puffs).toBeGreaterThan(2);
  expect(burning.brightness).toBeGreaterThan(seen.brightness * 0.9);
  const after = await toZonesEnd(page);
  expect(after.zones).toBe(0);
  expect(after.specials).toMatchObject({ zones: 0, arrows: 0, flames: 0, wall: 0, banners: 0, archers: 0 });
});

test('aiming the Fire Arrows: the archers raise their arrows and the sky dims; a cancelled aim lowers them', async ({ page }) => {
  await open(page);
  const seen = await page.evaluate(() => {
    const api = window.__tarpit!;
    const scene = api.game.scene.getScene('game') as unknown as { selectSpecial(type: string): void; cancelSpecial(): void; redraw(): void };
    const now = () => api.look3dCast!()!.specials;
    api.startWave!();
    api.step!(1);
    const before = now();
    scene.selectSpecial('fireArrows');
    for (let i = 0; i < 40; i++) api.step!(1);
    const raised = now(), ticks = api.state!().tick;
    scene.cancelSpecial();
    for (let i = 0; i < 40; i++) api.step!(1);
    return { before, raised, lowered: now(), ticks, zones: api.state!().zones.length, charges: api.state!().specialCharges };
  });
  expect(seen.before).toMatchObject({ archers: 0, raise: 0, dusk: 0 });
  expect(seen.raised).toMatchObject({ archers: 16, raise: 1 });
  expect(seen.raised.dusk).toBeCloseTo(0.25, 5);
  expect(seen.lowered).toMatchObject({ archers: 0, raise: 0, dusk: 0 });
  // Nothing was used: the charge is still there.
  expect(seen).toMatchObject({ zones: 0, charges: 1 });
});

test('the Tar Barrel: the barrel in the air, a pool to the true radius, tar on those wading, then the sack of feathers, nothing after', async ({ page }) => {
  // Slow in software, not waiting on time: 13 to 30 s on a Mac's software drawing; on CI over 2 min and then
  // 2.3 min (2026-12-08), the runners differing nearly two times from run to run.
  test.setTimeout(300_000);
  await open(page);
  const seen = await cast(page, 'tarBarrel', 5);
  expect(seen.ok).toBe(true);
  expect(seen.zone).toMatchObject({ type: 'tarBarrel', radius: 100 });
  const early = await look(page);
  expect(early.specials).toMatchObject({ zones: 1, barrels: 1, pools: 0, sacks: 0, feathers: 0, feathered: 0 });
  // Tar and feather: the sack is in the air once the pool is out.
  expect((await look(page, 38)).specials).toMatchObject({ pools: 1, sacks: 1, feathers: 0 });
  expect(early.flatTufts).toBe(0);
  const pooled = await look(page, 60);
  expect(pooled.specials).toMatchObject({ zones: 1, barrels: 0, pools: 1, sacks: 0 });
  // The sack has burst: feathers in the air, and on those wading.
  expect(pooled.specials.feathers).toBeGreaterThan(72);
  expect(pooled.specials.feathered).toBeGreaterThan(0);
  expect(pooled.specials.feathered).toBeLessThanOrEqual(pooled.specials.wading);
  // No grass pokes through the pool: the tufts in it lie flat.
  expect(pooled.flatTufts).toBeGreaterThan(0);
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
  expect(after.specials).toMatchObject({ zones: 0, pools: 0, barrels: 0, sacks: 0 });
  expect(after.flatTufts).toBe(0);
});

test('every Special\'s shader is ready before play: using all three makes no new one', async ({ page }) => {
  // 143 drawn frames at the full setting: 40 s on a Mac's software drawing; on CI over 2 min and then 3.1 min
  // (2026-12-08), the runners differing nearly two times from run to run.
  test.setTimeout(420_000);
  await open(page);
  const seen = await page.evaluate(() => {
    const api = window.__tarpit!;
    const scene = api.game.scene.getScene('game') as unknown as { state: { specialCharges: number; lastSpecialTick?: number; specialRechargeTicks: number } };
    api.startWave!();
    // A few drawn frames, so the warm-up at load is over.
    for (let i = 0; i < 8; i++) api.step!(1);
    const before = api.look3d!()!.programs, marks = api.look3dCast!()!.fx.marks;
    const at = api.state!().map.path[1];
    const used: boolean[] = [];
    for (const type of ['keg', 'tarBarrel', 'fireArrows'] as const) {
      // The test's own charge: a wave gives one.
      scene.state.specialCharges = 1;
      scene.state.lastSpecialTick = -1;
      scene.state.specialRechargeTicks = 0;
      used.push(api.useSpecialAt!(type, at.x, at.y).ok);
      for (let i = 0; i < 45; i++) api.step!(1);
    }
    return { before, marks, used, after: api.look3d!()!.programs, zones: api.state!().zones.length };
  });
  expect(seen.used).toEqual([true, true, true]);
  expect(seen.zones).toBe(2);
  expect(seen.marks).toBe(0);
  expect(seen.before).toBeGreaterThan(0);
  expect(seen.after).toBe(seen.before);
});

test('the light setting draws the Specials with less', async ({ page }) => {
  await open(page);
  await cast(page, 'fireArrows', 60, true);
  // The archers and a smaller volley from the town side; no great flame, no dimmed sky, no panic.
  expect((await look(page)).specials).toMatchObject({ arrows: 24, flames: 24, wall: 12, archers: 12, blaze: false, dusk: 0, panicking: 0 });
});

for (const query of ['look=3d&ui=new&towers=all&layout=a', 'look=3d&towers=all']) {
  test(`in play the Keg leaves the 3D board showing: no flat colour over it (${query})`, query === 'look=3d&towers=all' ? { tag: '@smoke3d' } : {}, async ({ page }) => {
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

test('in play: choosing the Fire Arrows winds up without stopping the game, the tap looses, and the clock slows for a moment and recovers', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/?look=3d&ui=new&towers=all&layout=a');
  await page.waitForFunction(() => window.__tarpit?.game.scene.isActive('game') && document.querySelectorAll('canvas').length > 1, undefined, { timeout: 60_000 });
  await page.waitForTimeout(1500);
  type Play = {
    startWave(): unknown; selectSpecial(type: string): void; cancelSpecial(): void;
    useSpecialAt(type: string, x: number, y: number): { ok: boolean };
    look3dCast(): { specials: { archers: number; raise: number; dusk: number; arrows: number }; shakes: number };
    state: { tick: number; specialCharges: number; zones: unknown[]; map: { path: { x: number; y: number }[] } };
    hush: { tick: number; sinceMs: number } | null; speed: number;
  };
  const read = () => page.evaluate(() => {
    const scene = window.__tarpit!.game.scene.getScene('game') as unknown as Play;
    return { ...scene.look3dCast().specials, tick: scene.state.tick, hush: scene.hush !== null, zones: scene.state.zones.length, charges: scene.state.specialCharges };
  });
  // Wait for the drawn state, not a share of real time: CI's software drawing gives under a frame a second in play.
  type Seen = Awaited<ReturnType<typeof read>>;
  const until = async (done: (seen: Seen) => boolean) => {
    for (;;) {
      const seen = await read();
      if (done(seen)) return seen;
      await page.waitForTimeout(100);
    }
  };
  await page.evaluate(() => {
    const scene = window.__tarpit!.game.scene.getScene('game') as unknown as Play;
    scene.startWave();
    scene.selectSpecial('fireArrows');
  });
  const chosen = await read();
  // The arrows rise over drawn frames; the game ticks on under them.
  const raised = await until((seen) => seen.raise === 1 && Math.abs(seen.dusk - 0.25) < 1e-5 && seen.tick > chosen.tick + 3);
  expect(raised.archers).toBe(16);
  expect(raised.raise).toBe(1);
  expect(raised.dusk).toBeCloseTo(0.25, 5);
  // The wind-up cost no game time: the game ran on under it, and nothing was spent.
  // (Software drawing gives about one tick a frame, so a few ticks, not a fixed share of real time.)
  expect(raised.tick).toBeGreaterThan(chosen.tick + 3);
  expect(raised).toMatchObject({ zones: 0, charges: 1 });

  // Cancelled: they lower, the sky returns.
  await page.evaluate(() => (window.__tarpit!.game.scene.getScene('game') as unknown as Play).cancelSpecial());
  expect(await until((seen) => seen.archers === 0 && seen.raise === 0 && seen.dusk === 0)).toMatchObject({ archers: 0, raise: 0, dusk: 0, zones: 0, charges: 1 });

  // Chosen again and used: the volley, and a slow moment that ends.
  const used = await page.evaluate(() => {
    const scene = window.__tarpit!.game.scene.getScene('game') as unknown as Play;
    scene.selectSpecial('fireArrows');
    const at = scene.state.map.path[1];
    const ok = scene.useSpecialAt('fireArrows', at.x, at.y).ok;
    return { ok, hush: scene.hush !== null, speed: scene.speed };
  });
  expect(used).toEqual({ ok: true, hush: true, speed: 1 });
  // Software drawing gives this project a tick a frame, so the 26 ticks to the landing and the slow moment take a while.
  await page.waitForFunction(() => (window.__tarpit!.game.scene.getScene('game') as unknown as { hush: unknown }).hush === null, undefined, { timeout: 60_000 });
  const after = await read();
  expect(after).toMatchObject({ hush: false, zones: 1, arrows: 60 });
  // The slow moment is over (hush is null above) and the game runs on at its own speed. Software drawing gives a few
  // ticks a second, so this asks that it keeps running, not for a share of real time.
  expect((await until((seen) => seen.tick > after.tick + 3)).tick).toBeGreaterThan(after.tick + 3);
  expect(await page.evaluate(() => (window.__tarpit!.game.scene.getScene('game') as unknown as { speed: number }).speed)).toBe(1);
});

test('under reduce-motion the Fire Arrows have no slow moment, no camera dip and no panic', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/?look=3d&towers=all');
  await page.waitForFunction(() => window.__tarpit?.game.scene.isActive('game') && document.querySelectorAll('canvas').length > 1, undefined, { timeout: 60_000 });
  await page.waitForTimeout(1500);
  const used = await page.evaluate(() => {
    const scene = window.__tarpit!.game.scene.getScene('game') as unknown as {
      startWave(): unknown; useSpecialAt(type: string, x: number, y: number): { ok: boolean }; hush: unknown; view3d: { showpiece: boolean };
      state: { map: { path: { x: number; y: number }[] } };
    };
    scene.startWave();
    const at = scene.state.map.path[1];
    return { ok: scene.useSpecialAt('fireArrows', at.x, at.y).ok, hush: scene.hush !== null, showpiece: scene.view3d.showpiece };
  });
  expect(used).toEqual({ ok: true, hush: false, showpiece: false });
});

// Milestone 63: the whole cast makes no shader in play. Every enemy kind, the six towers upgraded (the Longbow's
// arrows stick in enemies), and all five Specials, the Barricade struck until it cracks and breaks: every shader
// they need is made at load (the stuck arrow's and the Barricade's cracks were not, and cost a 56 to 180 ms frame).
test('the whole cast and all five Specials make no new shader in play', async ({ page }) => {
  test.setTimeout(480_000);
  await openLook3d(page, 'test=1&enemies=all&board=meadow');
  const seen = await page.evaluate(() => {
    const api = window.__tarpit!;
    type Scene = { state: { specialCharges: number; lastSpecialTick?: number; specialRechargeTicks: number; blockers: { kind: string; hp: number; maxHp: number }[] }; advance(n: number, redraw: boolean): void };
    const scene = api.game.scene.getScene('game') as unknown as Scene;
    const cells = [{ col: 3, row: 5 }, { col: 6, row: 4 }, { col: 11, row: 5 }, { col: 14, row: 9 }, { col: 19, row: 10 }, { col: 22, row: 8 }];
    const towers = ['tarpit', 'firepot', 'longbow', 'musketeer', 'cannon', 'mortar'] as const;
    const built = cells.map((cell, i) => api.buildAt!(cell.col, cell.row, towers[i]).ok && api.upgradeAt!(cell.col, cell.row).ok);
    api.startWave!();
    // The towers and the first enemies drawn, and the load's warm-up over.
    for (let i = 0; i < 6; i++) api.step!(1);
    const before = api.look3d!()!.programs;
    const path = api.state!().map.path;
    const pointAt = (distance: number) => {
      let left = distance;
      for (let i = 1; i < path.length; i++) {
        const length = Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
        if (left <= length) return { x: path[i - 1].x + ((path[i].x - path[i - 1].x) * left) / length, y: path[i - 1].y + ((path[i].y - path[i - 1].y) * left) / length };
        left -= length;
      }
      return path[path.length - 1];
    };
    type Kind = 'barricade' | 'fireArrows' | 'guards' | 'tarBarrel' | 'keg';
    const use = (type: Kind) => {
      const lead = Math.max(0, ...api.state!().enemies.map((enemy) => enemy.distance));
      for (const ahead of [60, 90, 120, 30, 150, 0]) {
        // The test's own charge: in play a wave gives one at a time.
        scene.state.specialCharges = 1;
        scene.state.lastSpecialTick = -1;
        scene.state.specialRechargeTicks = 0;
        const at = pointAt(lead + ahead);
        if (api.useSpecialAt!(type, at.x, at.y).ok) return true;
      }
      return false;
    };
    // Ticks after the first arrow sticks: the Specials then, so the Barricade does not hold the crowd out of the Longbow's range.
    const used: Record<string, boolean> = {}, plan: Record<number, Kind> = { 10: 'barricade', 150: 'fireArrows', 250: 'guards', 350: 'tarBarrel', 450: 'keg' };
    // The test's own blows to the Barricade, so it shows all three sets of cracks.
    const blow: Record<number, number> = { 50: 0.7, 65: 0.45, 80: 0.2 };
    let stuck = 0, cracked = 0, from = -1;
    for (let tick = 1; tick <= 2200 && api.state!().phase === 'wave' && (from < 0 || tick - from <= 560); tick++) {
      const since = from < 0 ? -1 : tick - from;
      if (plan[since]) used[plan[since]] = use(plan[since]);
      const wall = scene.state.blockers.find((blocker) => blocker.kind === 'barricade');
      if (wall && blow[since] !== undefined) wall.hp = Math.floor(wall.maxHp * blow[since]);
      // Every tick posed, and every eighth drawn (software drawing is slow): a stuck arrow, a crack, the wreck and the
      // Specials' pieces all show for longer than that, so each is drawn and needs its shader.
      scene.advance(1, tick % 8 === 0);
      const cast = api.look3dCast!()!;
      stuck = Math.max(stuck, cast.stuck);
      if (from < 0 && stuck > 0) from = tick;
      cracked = Math.max(cracked, cast.blockers.cracks);
    }
    return { built, used, stuck, cracked, before, after: api.look3d!()!.programs };
  });
  expect(seen.built).toEqual([true, true, true, true, true, true]);
  expect(seen.used).toEqual({ barricade: true, fireArrows: true, guards: true, tarBarrel: true, keg: true });
  // What was drawn: arrows stuck in enemies, the Barricade with all three sets of cracks. (Its breaking comes only from
  // enemies' blows in the sim; the wreck and splinters are made ready at load with it, blockers.ts warm().)
  expect(seen.stuck, JSON.stringify(seen)).toBeGreaterThan(0);
  expect(seen.cracked).toBe(3);
  expect(seen.after).toBe(seen.before);
});
