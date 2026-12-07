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
    let wreck = false, ticks = 0;
    for (; ticks < 6000 && api.state!().blockers.length > 0; ticks++) scene.advance(1, false);
    scene.advance(2, false);
    wreck = cast().wreck;
    const gone = cast().barricade;
    scene.advance(200, false);
    return { placed, standing, wreck, gone, ticks, wreckAfter: cast().wreck };
  });
  expect(seen.placed).toBe(true);
  expect(seen.standing).toBe(true);
  expect(seen.ticks).toBeLessThan(6000);
  expect(seen).toMatchObject({ wreck: true, gone: false, wreckAfter: false });
});

for (const board of ['meadow', 'riverbend', 'switchback']) {
  test(`${board}: the Guards stand in a file on the road, at a bend too, and each bar is over its man`, async ({ page }) => {
    await openLook3d(page, `test=1&towers=all&board=${board}`);
    const seen = await page.evaluate(() => {
      const api = window.__tarpit!;
      const scene = api.game.scene.getScene('game') as unknown as Quiet & { boardLayout: { toScreen(p: { x: number; y: number }): { x: number; y: number } } };
      api.startWave!();
      scene.advance(30, false);
      // Aimed at the road's second corner: the squad stands round the bend.
      const path = api.state!().map.path, corner = path[2];
      const placed = api.useSpecialAt!('guards', corner.x, corner.y).ok;
      api.step!(1);
      const toRoad = (x: number, y: number) => Math.min(...path.slice(1).map((b, i) => {
        const a = path[i], length = Math.hypot(b.x - a.x, b.y - a.y);
        const t = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / (length * length)));
        return Math.hypot(x - (a.x + (b.x - a.x) * t), y - (a.y + (b.y - a.y) * t));
      }));
      const drawn = api.look3dCast!()!.blockers.at, bars = api.ui!().special.guards;
      return {
        placed,
        men: drawn.map((man) => {
          const bar = bars.find((one) => one.id === man.id), under = scene.boardLayout.toScreen(man);
          return { fromMiddle: toRoad(man.x, man.y), barOff: bar ? Math.hypot(bar.point.x - under.x, bar.point.y - under.y) : -1 };
        }),
      };
    });
    expect(seen.placed).toBe(true);
    expect(seen.men).toHaveLength(4);
    for (const man of seen.men) {
      // A footprint of 13.4 px (0.3 of the figure's 44.8) inside the road's half-width of 20.
      expect(man.fromMiddle + 13.44).toBeLessThanOrEqual(20);
      expect(man.barOff).toBeGreaterThanOrEqual(0);
      expect(man.barOff).toBeLessThan(0.75);
    }
  });
}
