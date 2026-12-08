import { expect, test } from '@playwright/test';
import { openLook3d, placeLongbow, SPIKE_CELLS, fastFrames, stepDownBySlowFrames } from './look3d';

// Milestone 61a: the spike made sound. No pixel baselines (a GPU does not
// draw the same pixels everywhere): each check reads the game's and the
// view's own state, or compares two pictures taken in the same run.

// The runner draws WebGL in software, a few frames a second: the look3d
// project in playwright.config.ts gives these tests one worker and 120 s.

/** The game scene's tick without a redraw: the runner draws a frame of WebGL in a sixth of a second. */
type Quiet = { advance(n: number, redraw: boolean): void };

test('health bars hang over the figures the 3D camera draws', async ({ page }) => {
  await openLook3d(page);
  await placeLongbow(page, SPIKE_CELLS[0]);
  await placeLongbow(page, SPIKE_CELLS[1]);
  await page.keyboard.press('Escape');
  await page.mouse.move(5, 5);
  await page.evaluate(() => window.__tarpit!.startWave!());
  // Tick until a Goblin is hurt and still walking.
  await page.evaluate(() => {
    const api = window.__tarpit!;
    const scene = api.game.scene.getScene('game') as unknown as Quiet;
    for (let i = 0; i < 2000; i++) {
      const enemies = api.state!().enemies;
      if (enemies.length >= 2 && enemies.some((enemy) => enemy.hp < Math.max(...enemies.map((other) => other.hp)))) break;
      scene.advance(1, false);
    }
    api.step!(0);
  });
  const hurt = await page.evaluate(() => {
    const api = window.__tarpit!;
    const scene = api.game.scene.getScene('game') as unknown as { boardLayout: { toScreen(p: { x: number; y: number }): { x: number; y: number } } };
    const along = (distance: number): { x: number; y: number } => {
      const path = api.state!().map.path;
      let left = distance;
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1], b = path[i], length = Math.hypot(b.x - a.x, b.y - a.y);
        if (left <= length) return { x: a.x + ((b.x - a.x) * left) / length, y: a.y + ((b.y - a.y) * left) / length };
        left -= length;
      }
      return path[path.length - 1];
    };
    const full = Math.max(...api.state!().enemies.map((enemy) => enemy.hp));
    return api.state!().enemies.filter((enemy) => enemy.hp < full).map((enemy) =>
      ({ id: enemy.id, bar: api.look3dBar!(enemy.id), ground: scene.boardLayout.toScreen(along(enemy.distance)) }));
  });
  expect(hurt.length).toBeGreaterThan(0);
  for (const { bar, ground } of hurt) {
    expect(bar).not.toBeNull();
    // Over the figure: within its lane of the trail's centre, and a figure's height above the ground it stands on.
    expect(Math.abs(bar!.x - ground.x)).toBeLessThan(16);
    expect(ground.y - bar!.y).toBeGreaterThan(14);
    expect(ground.y - bar!.y).toBeLessThan(60);
  }
  // And a bar is really painted there: a level run of one flat colour just above the anchor.
  const shot = (await page.screenshot()).toString('base64');
  const runs = await page.evaluate(async ({ png, anchors }) => {
    const image = new Image();
    image.src = `data:image/png;base64,${png}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(image, 0, 0);
    return anchors.map((anchor) => {
      const at = window.__tarpit!.canvasToPage(anchor.x, anchor.y);
      let best = 0;
      for (let y = Math.round(at.y) - 12; y <= Math.round(at.y); y++) {
        const row = ctx.getImageData(Math.round(at.x) - 18, y, 36, 1).data;
        let run = 1;
        for (let x = 1; x < 36; x++) {
          const same = row[x * 4] === row[x * 4 - 4] && row[x * 4 + 1] === row[x * 4 - 3] && row[x * 4 + 2] === row[x * 4 - 2];
          run = same ? run + 1 : 1;
          best = Math.max(best, run);
        }
      }
      return best;
    });
  }, { png: shot, anchors: hurt.map((entry) => entry.bar!) });
  for (const run of runs) expect(run).toBeGreaterThanOrEqual(12);
});

test('a Longbow placed with a Goblin in range stands with its bow drawn and looses at once', async ({ page }) => {
  await openLook3d(page);
  const cell = SPIKE_CELLS[0];
  await page.evaluate(() => window.__tarpit!.startWave!());
  // A Goblin walks into the range of the cell before anything is built.
  await page.evaluate(() => {
    const api = window.__tarpit!;
    const scene = api.game.scene.getScene('game') as unknown as Quiet;
    const path = api.state!().map.path;
    const near = () => api.state!().enemies.some((enemy) => {
      let left = enemy.distance, p = path[path.length - 1];
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1], b = path[i], length = Math.hypot(b.x - a.x, b.y - a.y);
        if (left <= length) {
          p = { x: a.x + ((b.x - a.x) * left) / length, y: a.y + ((b.y - a.y) * left) / length };
          break;
        }
        left -= length;
      }
      return Math.hypot(p.x - 112, p.y - 176) < 110;
    });
    for (let i = 0; i < 2000 && !near(); i++) scene.advance(1, false);
    api.step!(0);
  });
  const points = await page.evaluate(({ col, row }) => {
    const api = window.__tarpit!;
    const bar = api.uiRects()['bar:longbow'];
    return { bar: api.canvasToPage(bar.x + bar.width / 2, bar.y + bar.height / 2), cell: api.cellToPage(col, row) };
  }, cell);
  await page.mouse.click(points.bar.x, points.bar.y);
  await page.mouse.move(points.cell.x, points.cell.y);
  const start = await page.evaluate(() => {
    window.__tarpit!.step!(0);
    return window.__tarpit!.look3d!()!;
  });
  // The ghost has a target: it starts to draw, and after the draw's ten ticks it holds a full bow.
  expect(start.ghostDraw).not.toBeNull();
  expect(start.ghostDraw!).toBeLessThan(0.2);
  const drawn = await page.evaluate(() => {
    window.__tarpit!.step!(10);
    return window.__tarpit!.look3d!()!;
  });
  expect(drawn.ghostDraw).toBe(1);
  await page.mouse.click(points.cell.x, points.cell.y);
  const placed = await page.evaluate(() => {
    window.__tarpit!.step!(0);
    return { view: window.__tarpit!.look3d!()!, towers: window.__tarpit!.state!().towers.length, tick: window.__tarpit!.state!().tick };
  });
  expect(placed.towers).toBe(1);
  expect(placed.view.held).toBe(1);
  // The sim fires on the very next tick; the archer looses then.
  const fired = await page.evaluate(() => {
    window.__tarpit!.step!(1);
    const api = window.__tarpit!;
    return { view: api.look3d!()!, shots: api.state!().shots.length, hits: api.events!().filter((event) => event.kind === 'hit').length };
  });
  expect(fired.shots).toBe(1);
  expect(fired.hits).toBe(1);
  expect(fired.view.held).toBe(0);
  expect(fired.view.shots).toBe(1);
});

test('a sold tower gives back what it held on the GPU', async ({ page }) => {
  await openLook3d(page);
  const cell = SPIKE_CELLS[2];
  const cycle = () => page.evaluate(({ col, row }) => {
    const api = window.__tarpit!;
    api.buildAt!(col, row, 'longbow');
    api.step!(2);
    const standing = api.look3d!()!;
    api.sellAt!(col, row);
    // Milestone 61b: a sold tower shrinks away over 14 ticks before it is given back.
    api.step!(16);
    return { standing, sold: api.look3d!()! };
  }, cell);
  const first = await cycle();
  expect(first.standing.towers).toBe(1);
  expect(first.sold.towers).toBe(0);
  // A standing archer holds a bone texture of its own; selling it gives that back.
  expect(first.standing.textures).toBeGreaterThan(first.sold.textures);
  for (let i = 0; i < 5; i++) {
    const again = await cycle();
    expect(again.sold.textures).toBe(first.sold.textures);
    expect(again.sold.geometries).toBe(first.sold.geometries);
    expect(again.standing.textures).toBe(first.standing.textures);
  }
});

test.describe('on a screen with two device pixels to one', () => {
  test.use({ deviceScaleFactor: 2 });

  test('the light setting draws fewer pixels, fewer trees and a smaller shadow pass', async ({ page }) => {
    await openLook3d(page);
    const full = await page.evaluate(() => {
      // Past the load's warm-up frames (see below).
      for (let i = 0; i < 4; i++) window.__tarpit!.step!(1);
      return window.__tarpit!.look3d!()!;
    });
    expect(full).toMatchObject({ quality: 'full', auto: true, size: { width: 1920, height: 960 } });
    const light = await page.evaluate(() => {
      window.__tarpit!.look3dQuality!('light');
      window.__tarpit!.step!(1);
      return window.__tarpit!.look3d!()!;
    });
    expect(light).toMatchObject({ quality: 'light', auto: false, size: { width: 1440, height: 720 } });
    expect(light.triangles).toBeLessThan(full.triangles * 0.6);
    expect(light.colours).toBeGreaterThan(8);
    const back = await page.evaluate(() => {
      window.__tarpit!.look3dQuality!('auto');
      // A change of setting makes the Specials' shaders ready again: their spare pieces are drawn, too small to see, for three frames (fx.ts warm()).
      for (let i = 0; i < 4; i++) window.__tarpit!.step!(1);
      return window.__tarpit!.look3d!()!;
    });
    expect(back).toMatchObject({ quality: 'full', auto: true });
    expect(back.triangles).toBe(full.triangles);
  });
});

test('a device measured too slow is given the light setting, and keeps it', async ({ page }) => {
  // Counted frames at the full setting with bloom and the grade, waited for as state: 38 s on a Mac's software
  // drawing, and CI's runner takes 2.5 to 5 times as long across this project (2026-12-08), past the project's 120 s.
  test.setTimeout(240_000);
  // A player's page (no ?perf=1) has no readout and no frame-gap hook.
  await page.goto('/?look=3d');
  await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 60_000 });
  expect(await page.locator('[data-look3d-perf]').count()).toBe(0);
  expect(await page.evaluate(() => 'look3dFrameGap' in window.__tarpit!)).toBe(false);
  // Live play (perf mode, not test mode). The speed gauge is fed slow frames (stepDownBySlowFrames), so the
  // steps are the same on any renderer: no device name and no test machine speed is involved.
  await page.goto('/?look=3d&perf=1');
  await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 60_000 });
  await fastFrames(page);
  expect(await page.evaluate(() => window.__tarpit!.look3d!()!)).toMatchObject({ quality: 'full', graded: true });
  // Bloom and the grade must go before the setting does (milestone 63).
  expect(await stepDownBySlowFrames(page)).toEqual(['full graded', 'full', 'light']);
  // Kept: real (fast or slow) frames afterwards do not bring the full setting back.
  const frames = await page.evaluate(() => window.__tarpit!.look3d!()!.frames);
  await page.waitForFunction((from) => window.__tarpit!.look3d!()!.frames > from + 30, frames, { timeout: 0 });
  const after = await page.evaluate(() => window.__tarpit!.look3d!()!);
  expect(after).toMatchObject({ quality: 'light', auto: true, graded: false });
});

test('?perf=1 shows the frame time on the device and can load 40 enemies and 6 towers', async ({ page }) => {
  await page.goto('/?look=3d&perf=1');
  await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 60_000 });
  const readout = page.locator('[data-look3d-perf]');
  await expect(readout).toBeVisible();
  await page.locator('[data-look3d-load]').click();
  await page.waitForFunction(() => {
    const view = window.__tarpit!.look3d!()!;
    return view.towers === 6 && view.enemies >= 40;
  }, undefined, { timeout: 60_000 });
  await expect(readout).toContainText(/median \d+\.\d ms\s+95th \d+\.\d ms/, { timeout: 30_000 });
  await expect(readout).toContainText(/4\d enemies\s+6 towers/, { timeout: 30_000 });
  // The setting button pins full, then light, then hands the choice back to the measured speed.
  const setting = page.locator('[data-look3d-setting]');
  await setting.click();
  await expect(setting).toHaveText('Setting: full');
  await setting.click();
  await expect(setting).toHaveText('Setting: light');
  expect((await page.evaluate(() => window.__tarpit!.look3d!()!)).quality).toBe('light');
  await setting.click();
  await expect(setting).toHaveText(/\(auto\)/);
});

test('night is the same board under a darker light', async ({ page }) => {
  await openLook3d(page);
  const day = await page.evaluate(() => window.__tarpit!.look3d!()!);
  await openLook3d(page, 'test=1&sky=night');
  const night = await page.evaluate(() => ({ view: window.__tarpit!.look3d!()!, keepSky: window.__tarpit!.state!().level?.keepSky, map: window.__tarpit!.state!().map.id }));
  expect(day.sky).toBe('day');
  expect(night.view.sky).toBe('night');
  expect(night.keepSky).toBe('night storm');
  expect(night.map).toBe('meadow');
  // Milestone 63 lit the night to be read: plainly darker than day, no longer under 0.7 of it (it measures about 0.78).
  expect(night.view.brightness).toBeLessThan(day.brightness * 0.85);
  expect(night.view.colours).toBeGreaterThan(8);
  // The same models: nothing more is drawn or fetched for night.
  expect(night.view.triangles).toBe(day.triangles);
  expect(night.view.modelBytes).toBe(day.modelBytes);
});

for (const look of ['classic', 'painted'] as const) {
  test(`a ${look} game started from the title after a 3D session draws as it does on a fresh visit`, async ({ page }) => {
    const play = async (after3d: boolean): Promise<Buffer> => {
      if (after3d) {
        await openLook3d(page);
        await placeLongbow(page, SPIKE_CELLS[0]);
        // Back to the title, as the pause menu does.
        await page.evaluate(() => window.__tarpit!.game.scene.getScene('game').scene.start('title'));
      } else await page.goto('/?test=1');
      await page.waitForFunction(() => window.__tarpit?.titleReady?.());
      const select = () => page.evaluate((look) => {
        const title = window.__tarpit!.game.scene.getScene('title') as unknown as { selectLook(look: string): void };
        title.selectLook(look);
      }, look);
      if (after3d) {
        // Milestone 65: leaving the 3D look loads the page again, without ?look=, in the chosen look.
        await Promise.all([page.waitForURL((url) => !url.searchParams.has('look')), select()]);
        await page.waitForFunction(() => window.__tarpit?.titleReady?.());
      } else await select();
      await page.evaluate(() => window.__tarpit!.startGame!());
      await page.waitForFunction(() => window.__tarpit!.game.scene.isActive('game'));
      await page.evaluate(() => {
        const api = window.__tarpit!;
        api.buildAt!(6, 4, 'longbow');
        api.startWave!();
        api.step!(240);
      });
      expect(await page.evaluate(() => document.querySelectorAll('canvas[data-look="3d"]').length)).toBe(0);
      return page.screenshot();
    };
    const fresh = await play(false);
    const after = await play(true);
    expect(after.equals(fresh)).toBe(true);
  });
}
