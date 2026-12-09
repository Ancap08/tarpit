// Serve the production build on 4581, then run with Node's TypeScript stripping.
//
// Historical (milestone 59): its `?keep=21` links are the Old Keep's numbers before
// milestone 66 moved the Keep to 31 to 35, and Rent Overdue (now level 31) is
// played on the citadel, which has no `?keep=` link. It no longer reaches the
// keep it reviewed; docs/review/m59 holds its results.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium, type Browser, type Page } from '@playwright/test';
import { measureRentBattle } from '../../e2e/rent-battle-measure.ts';
import type { GameScene } from '../../src/game/GameScene';

const scratch = resolve(process.argv[2]);
const mode = process.argv[3];
assert.ok(mode === 'baseline' || mode === 'built', 'Usage: m59-review.ts SCRATCH baseline|built');
assert.equal(process.env.PW_PORT, '4581');
const selection = process.argv[4];
assert.ok(!selection || ['shots', 'cost', 'identity'].includes(selection));
const base = 'http://localhost:4581';
const output = mode === 'baseline' ? scratch : process.env.TARPIT_M59_REVIEW_OUTPUT ?? 'docs/review/m59/build';
const sizes = [
  { width: 390, height: 656, dpr: 2 },
  { width: 390, height: 844, dpr: 3 },
  { width: 1280, height: 800, dpr: 1 },
];
const sha256 = (data: Buffer | string) => createHash('sha256').update(data).digest('hex');

async function open(page: Page, ui: string, level: number) {
  await page.goto(`${base}/?test=1&owner=1&look=painted&ui=${ui}${level >= 21 ? `&keep=${level}` : ''}`);
  if (level < 21) {
    await page.waitForFunction(() => window.__tarpit?.titleReady?.());
    await page.evaluate(level => level ? window.__tarpit!.startLevel!(level) : window.__tarpit!.startGame!(), level);
  }
  await page.waitForFunction(keep => window.__tarpit?.scene?.() === 'game' && !!window.__tarpit.uiRects().startWave &&
    (!keep || !!window.__tarpit.keep?.()), level >= 21);
}

async function captureBattle(page: Page, wave: number, ticks: number, towers: boolean) {
  return page.evaluate(({ wave, ticks, towers }) => {
    const api = window.__tarpit!;
    const scene = api.game.scene.getScene('game') as GameScene;
    const state = scene.state;
    if (towers) {
      state.gold = 1000;
      const sites = state.map.buildSites!;
      for (const [i, type] of [[0, 'longbow'], [3, 'musketeer'], [4, 'longbow'],
        [6, 'musketeer'], [7, 'longbow'], [9, 'cannon']] as const) {
        if (!scene.build(sites[i], type).ok) throw new Error(`Can't build at socket ${i}`);
      }
    }
    state.wave = wave - 1;
    if (!api.startWave!().ok) throw new Error(`Can't start wave ${wave}`);
    // The worst-moment scan preserves the full-health door for comparability.
    for (let tick = 0; tick < ticks; tick++) {
      const gate = state.gate!;
      gate.hp = gate.maxHp;
      for (const enemy of state.enemies) if (enemy.blockedTicks) enemy.blockedTicks = 0;
      scene.advance(1);
    }
    return { wave, ticks, enemies: state.enemies.length, towers: state.towers.length };
  }, { wave, ticks, towers });
}

async function shots(browser: Browser) {
  const gates: Record<string, number> = mode === 'built'
    ? JSON.parse(await readFile(join(scratch, 'baseline-ticks.json'), 'utf8')) : {};
  for (const { width, height, dpr } of sizes) {
    for (const ui of ['new', 'old']) {
      if (ui === 'old' && height === 844) continue;
      const name = `${ui}-${width}x${height}`;
      const phone = width === 390;
      const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr,
        isMobile: phone, hasTouch: phone });
      try {
        const page = await context.newPage();
        if (mode === 'baseline') {
          await open(page, ui, 21);
          const { gateTick } = await page.evaluate(measureRentBattle, { wave: 1, fallen: false, towers: false, animated: true });
          assert.ok(gateTick > 0, `No worst wave 1 moment at ${name}`);
          gates[name] = gateTick;
        }
        await open(page, ui, 21);
        await page.screenshot({ path: join(output, `level21-${name}-setup.png`), scale: 'css' });
        const battle = await captureBattle(page, 1, gates[name], false);
        assert.ok(battle.enemies > 0);
        await page.screenshot({ path: join(output, `level21-${name}-wave1.png`), scale: 'css' });
        console.log(name, battle);
        if (ui === 'new' && height !== 844) {
          await open(page, ui, 21);
          await page.evaluate(() => {
            window.__tarpit!.startWave!();
            window.__tarpit!.step!(2400);
          });
          await page.screenshot({ path: join(scratch, `${mode}-c2-${width}x${height}-wave.png`), scale: 'css' });
        }
        if (mode === 'built' && ui === 'new') {
          await open(page, ui, 21);
          const crowded = await captureBattle(page, 3, 1472, true);
          assert.equal(crowded.towers, 6);
          assert.ok(crowded.enemies > 0);
          await page.screenshot({ path: join(output, `level21-${name}-wave3.png`), scale: 'css' });
          if (height === 656 || width === 1280) {
            await open(page, ui, 21);
            for (const [label, hp] of [['full', 1], ['worn', .55], ['critical', .25], ['fallen', 0]] as const) {
              const frame = await page.evaluate(hp => {
                const api = window.__tarpit!;
                const scene = api.game.scene.getScene('game') as GameScene;
                const gate = scene.state.gate!;
                gate.hp = gate.maxHp * hp;
                gate.fallen = hp === 0;
                api.step!(0);
                return scene['keep']!.outerGate!.frame.name;
              }, hp);
              assert.equal(frame, String(['full', 'worn', 'critical', 'fallen'].indexOf(label)));
              await page.screenshot({ path: join(output, `level21-${name}-gate-${label}.png`), scale: 'css' });
            }
          }
        }
      } finally { await context.close(); }
    }
  }
  if (mode === 'baseline') await writeFile(join(scratch, 'baseline-ticks.json'), JSON.stringify(gates, null, 2));
}

async function identity(browser: Browser) {
  const hashes: Record<string, string> = {};
  for (const { width, height, dpr } of sizes.filter(size => size.height !== 844)) {
    for (const ui of ['new', 'old']) {
      const phone = width === 390;
      const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr,
        isMobile: phone, hasTouch: phone });
      try {
        const page = await context.newPage();
        for (const level of Array.from({ length: 26 }, (_, i) => i).filter(i => i !== 21)) {
          const stem = `${level || 'free-play'}-${ui}-${width}x${height}`;
          await open(page, ui, level);
          hashes[`${stem}-setup`] = sha256(await page.screenshot({ scale: 'css' }));
          const state = await page.evaluate(() => {
            const api = window.__tarpit!;
            if (!api.startWave!().ok) throw new Error('Identity fixture could not start wave 1');
            api.step!(720);
            return JSON.stringify(api.state!());
          });
          hashes[`${stem}-wave`] = sha256(await page.screenshot({ scale: 'css' }));
          hashes[`${stem}-state`] = sha256(state);
        }
      } finally { await context.close(); }
    }
  }
  await writeFile(join(scratch, `${mode}-identity.json`), JSON.stringify(hashes, null, 2));
  if (mode === 'built') {
    const previous = JSON.parse(await readFile(join(scratch, 'baseline-identity.json'), 'utf8'));
    assert.deepEqual(Object.keys(hashes), Object.keys(previous));
    const different = Object.keys(hashes).filter(name => hashes[name] !== previous[name]);
    console.log(`Identity: ${Object.keys(hashes).length - different.length}/${Object.keys(hashes).length} exact hashes`, different);
    assert.deepEqual(different, []);
    await writeFile(join(output, 'identity-sha256.json'), JSON.stringify({
      beforeRevision: 'a8181f5',
      fixture: 'Phaser Canvas, setup PNG, wave 1 tick 720 PNG and simulator state, both interfaces',
      matched: Object.keys(hashes).length,
      sha256: hashes,
    }, null, 2) + '\n');
  } else console.log(`Identity baseline: ${Object.keys(hashes).length} hashes`);
}

const rendered = (page: Page, frames: number) => page.evaluate(frames => new Promise<void>(resolve => {
  const callback = () => { if (--frames === 0) resolve(); else requestAnimationFrame(callback); };
  requestAnimationFrame(callback);
}), frames);

const retained = (page: Page) => page.evaluate(() => {
  const images = new Set<HTMLImageElement | HTMLCanvasElement>();
  const game = window.__tarpit!.game;
  const scene = game.scene.getScene('game') as GameScene;
  const surround = scene['keep']!['surround'];
  // Baked level 21 keeps these hidden masks in test mode for pixel tests.
  // Live play releases the same sources after stamping the terrain.
  const probes = new Set([surround['rentShadow'], ...surround['castle']].filter(canvas => canvas?.hidden));
  for (const texture of Object.values(game.textures.list)) {
    for (const source of texture.source) images.add(source.image as HTMLImageElement | HTMLCanvasElement);
  }
  for (const canvas of document.querySelectorAll<HTMLCanvasElement>('#game [aria-hidden=true] canvas')) {
    if (!probes.has(canvas)) images.add(canvas);
  }
  return [...images].reduce((sum, image) => sum + 4 * ('naturalWidth' in image
    ? image.naturalWidth * image.naturalHeight : image.width * image.height), 0);
});

async function cost(browser: Browser) {
  const cost: Record<string, unknown> = {};
  for (const ui of ['new', 'old']) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3,
      isMobile: true, hasTouch: true });
    try {
      const page = await context.newPage();
      await open(page, ui, 21);
      const setup = await retained(page);
      const fixture = await captureBattle(page, 3, 1472, true);
      const battle = await retained(page);
      const cdp = await context.newCDPSession(page);
      await cdp.send('Performance.enable');
      const busy = async () => (await cdp.send('Performance.getMetrics')).metrics.find(m => m.name === 'TaskDuration')!.value;
      await rendered(page, 45);
      const samples = [];
      for (let i = 0; i < 5; i++) {
        const start = await busy();
        await rendered(page, 60);
        samples.push((await busy() - start) * 1000 / 60);
      }
      const median = [...samples].sort((a, b) => a - b)[2];
      cost[ui] = { ...fixture, setup, battle, mainThreadMsPerFrame: median, samples };
      console.log('390x844 DPR 3, Phaser Canvas, frozen six-tower wave 3 at tick 1472', ui, cost[ui]);
      if (mode === 'built') assert.ok(Math.max(setup, battle) <= 60_000_000);
    } finally { await context.close(); }
  }
  await writeFile(join(scratch, `${mode}-cost.json`), JSON.stringify(cost, null, 2));
  if (mode === 'built') {
    const baseline = JSON.parse(await readFile(join(scratch, 'baseline-cost.json'), 'utf8'));
    await writeFile(join(output, 'frame-cost.json'), JSON.stringify({
      fixture: {
        renderer: `Phaser Canvas in Playwright Chromium ${browser.version()}`,
        viewport: '390x844 DPR 3',
        scene: 'Level 21, frozen wave 3 at tick 1472 with six towers and 25 enemies',
        frameCost: 'Median of five 60-frame samples, Chromium main-thread TaskDuration',
        retainedBytes: 'Unique retained Phaser texture sources and panorama canvases, in decoded RGBA bytes',
      },
      baseline,
      built: cost,
    }, null, 2) + '\n');
  }
}

await mkdir(output, { recursive: true });
const browser = await chromium.launch();
try {
  if (!selection || selection === 'shots') await shots(browser);
  if (!selection || selection === 'cost') await cost(browser);
  if (!selection || selection === 'identity') await identity(browser);
} finally {
  await browser.close();
}
