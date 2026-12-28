import { expect, test } from '@playwright/test';
import type { GameScene } from '../src/game/GameScene';
import { FINALE } from './campaignOrder';
import { TIERS } from './citadelTwo';

// This benchmark runs in the phone project, which otherwise ignores the
// look3d project's Metal launch flags. Keep the software lane on CI and
// allow an explicit PW_GPU=0 comparison without relaxing the budget.
if (process.platform === 'darwin' && (process.env.PW_GPU === '1' || (!process.env.PW_GPU && !process.env.CI))) {
  test.use({ launchOptions: { args: ['--use-angle=metal', '--enable-gpu'] } });
}

for (const [label, visit] of [['Old Keep', '1']]) {
  test(`low detail reduces the main-thread cost of the same ${label} phone battle`, { tag: '@keep-cost' }, async ({ page, context }) => {
    // Seven 80-frame samples plus transitions. Leave room for each frame to
    // take four times as long on a runner as it does on the measurement Mac.
    test.setTimeout(120_000);
    await page.goto(`/?keep=${visit}&perf=1&keepTier=2`);
    await page.waitForFunction(() => window.__tarpit?.keep?.());
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await cdp.send('Performance.enable');
    const busy = async () =>
      (await cdp.send('Performance.getMetrics')).metrics.find(m => m.name === 'TaskDuration')!.value;

    await page.evaluate(() => {
      const s = window.__tarpit!.game.scene.getScene('game') as GameScene;
      for (const [site, type] of [[4, 'musketeer'], [3, 'longbow'], [5, 'cannon'], [8, 'tarpit']] as const) {
        if (!s.build(s.state.map.buildSites![site], type).ok) throw Error('Could not place performance fixture tower');
      }
      s.spawnHorde(40);
      s.state.spawnedPerGroup = (s.state.level?.waves ?? s.state.fixedWaves)![0].groups.map(group => group.count);
      s.state.lives = 10_000;
      function refill() {
        const missing = 40 - s.state.enemies.length;
        if (missing > 0) s.spawnHorde(missing);
        requestAnimationFrame(refill);
      }
      requestAnimationFrame(refill);
    });

    const frames = (count: number) => page.evaluate(count => new Promise<void>(resolve => {
      let remaining = count;
      function frame() {
        if (--remaining === 0) resolve();
        else requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    }), count);
    async function sample(tier: 0 | 2) {
      await page.evaluate(tier => {
        const s = window.__tarpit!.game.scene.getScene('game') as GameScene;
        const keep = s['keep']!;
        keep['quality'].tier = tier;
        // Begin each sample in the same dry interval, outside the opening
        // and before the next flash. The battle and sim continue normally.
        s['clock'].nowMs = 8_000;
        keep['previous'] = -Infinity;
      }, tier);
      await frames(16);
      const start = await busy();
      await frames(80);
      return (await busy() - start) * 1000 / 80;
    }

    // Discard the initial high-tier sample while the battle warms up.
    await sample(2);
    const samples: Record<0 | 2, number[]> = { 0: [], 2: [] };
    // Reverse the order in the middle pair to spread time-dependent effects.
    for (const order of [[2, 0], [0, 2], [2, 0]] as const) {
      for (const tier of order) {
        samples[tier].push(await sample(tier));
      }
    }
    const median = (tier: keyof typeof samples) => [...samples[tier]].sort((a, b) => a - b)[1];
    const measured = JSON.stringify(samples);
    console.log(`${label} at 4× CPU, main-thread ms/frame:`, measured);
    expect(median(0), measured).toBeLessThanOrEqual(median(2) * 0.90);
  });
}

// Since step T3 the finale is played on the citadel's tier five, in the 3D look by default; its low detail is the
// 3D look's light setting (no bloom or grade, fewer trees and shadows). The same phone battle on both settings.
test(`low detail reduces the main-thread cost of the same level ${FINALE} phone battle (tier five, 3D)`, { tag: '@keep-cost' }, async ({ page, context }) => {
  test.setTimeout(180_000);
  await page.goto(`/?keep=${FINALE}&act3=1&perf=1`);
  await page.waitForFunction(() => window.__tarpit?.look3d?.() && !!window.__tarpit.uiRects()['startWave'], undefined, { timeout: 60_000 });
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await cdp.send('Performance.enable');
  const busy = async () =>
    (await cdp.send('Performance.getMetrics')).metrics.find(m => m.name === 'TaskDuration')!.value;

  const renderer = await page.evaluate(() => {
    for (const canvas of document.querySelectorAll('canvas')) {
      const gl = canvas.getContext('webgl2');
      const debug = gl?.getExtension('WEBGL_debug_renderer_info');
      if (gl && debug) return String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL));
    }
    return 'unreported';
  });
  console.log('Level 35 WebGL renderer:', renderer);
  const tier = TIERS[35];
  await page.evaluate(cells => {
    const t = window.__tarpit!, s = t.game.scene.getScene('game') as GameScene;
    s.state.gold = 10_000;
    for (const [cell, type] of cells) {
      if (!s.build(cell, type).ok) throw Error('Could not place performance fixture tower');
    }
    s.spawnHorde(40);
    s.state.spawnedPerGroup = s.state.level!.waves[0].groups.map(group => group.count);
    s.state.lives = 10_000;
    function refill() {
      const missing = 40 - s.state.enemies.length;
      if (missing > 0) s.spawnHorde(missing);
      requestAnimationFrame(refill);
    }
    requestAnimationFrame(refill);
  }, [[tier.spot, 'musketeer'], [tier.berm, 'longbow'], [tier.shelf, 'cannon'], [tier.yard, 'tarpit']] as const);

  const frames = (count: number) => page.evaluate(count => new Promise<void>(resolve => {
    let remaining = count;
    function frame() {
      if (--remaining === 0) resolve();
      else requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }), count);
  async function sample(setting: 'full' | 'light') {
    await page.evaluate(setting => window.__tarpit!.look3dQuality!(setting), setting);
    expect(await page.evaluate(() => window.__tarpit!.look3d!()!.quality)).toBe(setting);
    const before = Date.now();
    await frames(16);
    console.log(setting, '16 warm-up frames in ms', Date.now() - before);
    const start = await busy();
    await frames(80);
    const elapsed = (await busy() - start) * 1000 / 80;
    console.log(setting, '96 total frames in ms', Date.now() - before);
    return elapsed;
  }

  // Discard the initial full sample while the battle warms up.
  await sample('full');
  const samples: Record<'full' | 'light', number[]> = { full: [], light: [] };
  for (const order of [['full', 'light'], ['light', 'full'], ['full', 'light']] as const) {
    for (const setting of order) samples[setting].push(await sample(setting));
  }
  const median = (setting: keyof typeof samples) => [...samples[setting]].sort((a, b) => a - b)[1];
  const measured = JSON.stringify(samples);
  console.log(`level ${FINALE} (3D) at 4× CPU, main-thread ms/frame:`, measured);
  expect(median('light'), measured).toBeLessThanOrEqual(median('full') * 0.90);
});
