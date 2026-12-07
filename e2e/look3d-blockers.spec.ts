import { expect, test } from '@playwright/test';
import { openLook3d } from './look3d';

// Milestone 63: the Guards and the Barricade are drawn by the 3D look as
// models on the road, not flat over it. No pixel baselines: each check reads
// the sim's and the view's own state.

type Quiet = { advance(n: number, redraw: boolean): void };

test('the Guards stand on the road, strike, and stand down when their time is up', async ({ page }) => {
  await openLook3d(page, 'test=1&towers=all');
  const seen = await page.evaluate(() => {
    const api = window.__tarpit!;
    const scene = api.game.scene.getScene('game') as unknown as Quiet;
    const cast = () => api.look3dCast!()!.blockers;
    api.startWave!();
    // Goblins are on the first stretch of the road; the guards go in ahead of them.
    scene.advance(200, false);
    const at = api.state!().map.path[1];
    const placed = api.useSpecialAt!('guards', at.x, at.y).ok;
    scene.advance(1, false);
    const standing = cast().guards;
    const sim = api.state!().blockers.filter((blocker) => blocker.kind === 'guard').length;
    let striking = 0, going = 0;
    for (let i = 0; i < 900; i++) {
      scene.advance(1, false);
      striking = Math.max(striking, cast().striking);
      going = Math.max(going, cast().going);
    }
    return { placed, standing, sim, striking, going, after: cast().guards, afterGoing: cast().going, simAfter: api.state!().blockers.length };
  });
  expect(seen.placed).toBe(true);
  expect(seen.sim).toBe(4);
  expect(seen.standing).toBe(4);
  expect(seen.striking).toBeGreaterThan(0);
  // Each one falls or stands down, and is then gone.
  expect(seen.going).toBeGreaterThan(0);
  expect(seen).toMatchObject({ after: 0, afterGoing: 0, simAfter: 0 });
});

test('the Barricade lies across the road, and its wreck shows a moment when it breaks', async ({ page }) => {
  await openLook3d(page, 'test=1&towers=all');
  const seen = await page.evaluate(() => {
    const api = window.__tarpit!;
    const scene = api.game.scene.getScene('game') as unknown as Quiet;
    const cast = () => api.look3dCast!()!.blockers;
    api.startWave!();
    scene.advance(200, false);
    const at = api.state!().map.path[1];
    const placed = api.useSpecialAt!('barricade', at.x, at.y).ok;
    scene.advance(1, false);
    const standing = cast().barricade;
    // It drops in: off the ground on its first drawn tick, down a quarter of a second on, with no crack yet.
    api.step!(1);
    const dropping = cast().drop;
    scene.advance(14, false);
    api.step!(1);
    const landed = { drop: cast().drop, cracks: cast().cracks };
    // A set of cracks more at three quarters, a half and a quarter of its health (the test's own hand on the health).
    const wall = (api.game.scene.getScene('game') as unknown as { state: { blockers: { kind: string; hp: number; maxHp: number }[] } }).state.blockers.find((one) => one.kind === 'barricade')!;
    const cracks: number[] = [];
    for (const share of [0.8, 0.7, 0.45, 0.2]) {
      wall.hp = wall.maxHp * share;
      api.step!(1);
      cracks.push(cast().cracks);
    }
    let wreck = false, ticks = 0, chips = 0;
    // The enemies' blows knock chips off it as they break it.
    for (; ticks < 6000 && api.state!().blockers.length > 0; ticks++) {
      scene.advance(1, false);
      chips = Math.max(chips, cast().chips);
    }
    scene.advance(2, false);
    api.step!(1);
    wreck = cast().wreck;
    const gone = cast().barricade, splinters = cast().splinters;
    scene.advance(200, false);
    api.step!(1);
    const lying = cast().splinters;
    scene.advance(300, false);
    api.step!(1);
    return { placed, standing, dropping, landed, cracks, wreck, gone, ticks, chips, wreckAfter: cast().wreck, splinters, lying, swept: cast().splinters };
  });
  expect(seen.dropping).toBeGreaterThan(5);
  expect(seen.landed).toEqual({ drop: 0, cracks: 0 });
  expect(seen.cracks).toEqual([0, 1, 2, 3]);
  // Splinters lie where it broke for eight seconds, after the wreck has sunk away.
  expect(seen).toMatchObject({ splinters: 18, lying: 18, swept: 0 });
  expect(seen.placed).toBe(true);
  expect(seen.standing).toBe(true);
  expect(seen.ticks).toBeLessThan(6000);
  expect(seen.chips).toBeGreaterThan(0);
  expect(seen).toMatchObject({ wreck: true, gone: false, wreckAfter: false });
});

for (const board of ['meadow', 'riverbend', 'switchback']) {
  test(`${board}: the Guards stand in a file on the road, at a bend too, under one level squad bar`, async ({ page }) => {
    await openLook3d(page, `test=1&towers=all&board=${board}`);
    const seen = await page.evaluate(() => {
      const api = window.__tarpit!;
      const scene = api.game.scene.getScene('game') as unknown as Quiet & { boardLayout: { toScreen(p: { x: number; y: number }): { x: number; y: number } } };
      api.startWave!();
      scene.advance(30, false);
      // Aimed at the road's second corner: the squad stands round the bend.
      const path = api.state!().map.path, corner = path[2];
      const placed = api.useSpecialAt!('guards', corner.x, corner.y).ok;
      // They march in for a third of a second: the first drawn tick finds them down the road, and they stand at their places after.
      api.step!(1);
      const first = api.look3dCast!()!.blockers.at.map((man) => ({ ...man }));
      scene.advance(24, false);
      api.step!(1);
      const toRoad = (x: number, y: number) => Math.min(...path.slice(1).map((b, i) => {
        const a = path[i], length = Math.hypot(b.x - a.x, b.y - a.y);
        const t = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / (length * length)));
        return Math.hypot(x - (a.x + (b.x - a.x) * t), y - (a.y + (b.y - a.y) * t));
      }));
      const drawn = api.look3dCast!()!.blockers.at, bars = api.ui!().special.guards;
      const row = bars.map((one) => ({ slot: one.id % 4, ...one.hpBar! })).sort((a, b) => a.slot - b.slot);
      return {
        row, feet: drawn.map((man) => scene.boardLayout.toScreen(man).y),
        placed, back: drawn.map((man) => { const was = first.find((one) => one.id === man.id); return was ? Math.hypot(was.x - man.x, was.y - man.y) : -1; }),
        men: drawn.map((man) => {
          const bar = bars.find((one) => one.id === man.id), under = scene.boardLayout.toScreen(man);
          return { fromMiddle: toRoad(man.x, man.y), barOff: bar ? Math.hypot(bar.point.x - under.x, bar.point.y - under.y) : -1 };
        }),
      };
    });
    expect(seen.placed).toBe(true);
    expect(seen.men).toHaveLength(4);
    // Each began well down the road from the place he ends at.
    expect(Math.min(...seen.back)).toBeGreaterThan(30);
    for (const man of seen.men) {
      // A footprint of 13.4 px (0.3 of the figure's 44.8) inside the road's half-width of 20.
      expect(man.fromMiddle + 13.44).toBeLessThanOrEqual(20);
      expect(man.barOff).toBeGreaterThanOrEqual(0);
      expect(man.barOff).toBeLessThan(0.75);
    }
    // One level row, slot by slot left to right with a gap between, above every man's feet.
    expect(seen.row).toHaveLength(4);
    expect(new Set(seen.row.map((bar) => bar.y)).size).toBe(1);
    for (let i = 1; i < 4; i++) expect(seen.row[i].x).toBeGreaterThanOrEqual(seen.row[i - 1].x + seen.row[i - 1].width);
    expect(seen.row[0].y + seen.row[0].height).toBeLessThan(Math.min(...seen.feet));
  });
}

test('aiming the Guards and the Barricade shows what will happen: the four places, the bar across the road, or the refusal and its reason', async ({ page }) => {
  await openLook3d(page, 'test=1&towers=all');
  const spots = await page.evaluate(() => {
    const api = window.__tarpit!;
    api.startWave!();
    api.step!(1);
    const path = api.state!().map.path, on = { x: (path[2].x + path[3].x) / 2, y: (path[2].y + path[3].y) / 2 };
    const toPage = (p: { x: number; y: number }) => api.cellToPage(Math.floor(p.x / 32), Math.floor(p.y / 32));
    const level = path[3].y === path[2].y;
    return { on: toPage(on), off: toPage({ x: on.x + (level ? 0 : 100), y: on.y + (level ? 100 : 0) }) };
  });
  const aim = async (special: string, at: { x: number; y: number }) => {
    await page.evaluate((special) => (window.__tarpit!.game.scene.getScene('game') as unknown as { selectSpecial(type: string): void }).selectSpecial(special), special);
    await page.mouse.move(at.x, at.y);
    return page.evaluate(() => {
      window.__tarpit!.step!(1);
      return window.__tarpit!.look3dCast!()!.fx.aim;
    });
  };
  expect(await aim('guards', spots.on)).toEqual({ places: 4, wall: false, refused: false, reason: '' });
  expect(await aim('barricade', spots.on)).toEqual({ places: 0, wall: true, refused: false, reason: '' });
  // Off the road the sim's placement refuses, and its reason is shown.
  expect(await aim('guards', spots.off)).toEqual({ places: 0, wall: false, refused: true, reason: 'Aim closer to the trail.' });
  expect(await aim('barricade', spots.off)).toEqual({ places: 0, wall: false, refused: true, reason: 'Aim closer to the trail.' });
  // An area special shows its circle and none of these.
  expect(await aim('keg', spots.on)).toEqual({ places: 0, wall: false, refused: false, reason: '' });
  expect((await page.evaluate(() => window.__tarpit!.look3dCast!()!.fx.aiming))).toBe(true);
});
