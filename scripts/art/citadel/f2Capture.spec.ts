// Citadel finishing batch, step F2: stills of levels 31 to 35 in the 3D look,
// mid-fight, for the review (docs/review/citadel-finish/f2/). Not part of the
// game's test suite; run by hand (f2-capture.config.ts). Writes into OUT
// (default docs/review/citadel-finish/f2):
//   MODE=stills  l<level>-<view>-<TAG>.png: six towers, walkers on every road and a crowd at the gate, full setting
//   MODE=busy    busy-l<level>-<view>.json: six towers and 40 walkers on the phone layouts, the game stepped 60
//                ticks a second, on each setting: the frame-time readout's median and 95th (look3d().medianMs)
// LEVELS=32,33 picks levels (default 31 to 35); VIEWS=upright,sideways picks views.
// Reads the game only through window.__tarpit (test mode), so the frames are the same on every run.
import { test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { api } from '../../../e2e/campaign';
import { openCitadel } from '../../../e2e/citadel';
import { openTierTwo, TIERS } from '../../../e2e/citadelTwo';

const OUT = process.env.OUT ?? 'docs/review/citadel-finish/f2';
const MODE = process.env.MODE ?? 'stills';
const TAG = process.env.TAG ?? 'after';
const LEVELS = (process.env.LEVELS ?? '31,32,33,34,35').split(',').map(Number);
const VIEW3D = `(window.__tarpit.game.scene.getScene('game').view3d)`;

/** Six open cells a tower may stand on, per level (level 31's are step C6's; the tiers' their ?perf=1 cells, board.ts). */
const CELLS: Record<number, [number, number][]> = {
  31: [[12, 6], [29, 6], [13, 5], [19, 8], [20, 11], [24, 8]],
  32: [[16, 4], [19, 4], [14, 9], [16, 8], [10, 9], [16, 3]],
  33: [[16, 4], [19, 4], [5, 9], [23, 12], [6, 12], [16, 6]],
  34: [[23, 4], [25, 3], [8, 8], [15, 12], [10, 9], [19, 6]],
  35: [[16, 4], [19, 4], [12, 8], [20, 9], [14, 12], [17, 6]],
};

async function open3d(page: Page, level: number, touch: boolean): Promise<void> {
  await page.addInitScript(() => localStorage.setItem('tarpit.look', '3d'));
  if (level === 31) await openCitadel(page, touch, '');
  else await openTierTwo(page, touch, '', TIERS[level as 32 | 33 | 34 | 35]);
  await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 90_000 });
  await page.evaluate(`${VIEW3D}.setQuality('full')`);
  await api(page, t => t.step!(0));
}

/** Six towers, walkers spread along every road and a crowd at the gate, kept alive; the gate standing. */
async function setUp(page: Page, level: number, walkers = 18): Promise<void> {
  await page.evaluate(({ cells, walkers }) => {
    const t = window.__tarpit!, s = t.state!();
    s.gold = 50_000;
    const kinds = s.level!.allowedTowers;
    cells.forEach(([c, r], i) => t.buildAt!(c, r, kinds[i % kinds.length]));
    if (s.phase === 'setup') t.startWave!();
    t.spawnHorde!(walkers);
    s.lives = 1000;
    const roads: (string | undefined)[] = s.map.mainRoad ? [s.map.mainRoad, ...(s.map.otherRoads ?? []).map((r) => r.id)] : [undefined];
    const types = ['goblin', 'wolf', 'goblin', 'troll', 'shieldbearer', 'goblin'] as const;
    const gate = s.gate!.distance;
    s.enemies.slice(-walkers).forEach((e, i) => {
      const road = roads[i % roads.length];
      if (road) (e as { road?: string }).road = road;
      // Most along the road, the last four at the gate.
      e.distance = i >= walkers - 4 ? gate - 8 - (i - walkers + 4) * 10 : 60 + (i / walkers) * (gate - 120);
      (e as { type: string }).type = types[i % types.length];
      e.hp = 100_000;
      (e as { maxHp?: number }).maxHp = 100_000;
    });
    t.step!(1);
  }, { cells: CELLS[level], walkers });
  await page.waitForTimeout(300);
}

async function play(page: Page, ticks: number): Promise<void> {
  await page.evaluate((ticks) => {
    const t = window.__tarpit!, s = t.state!();
    s.lives = 1000;
    for (const e of s.enemies) e.hp = Math.max(e.hp, 50_000);
    if (s.gate) s.gate.hp = s.gate.maxHp;
    t.step!(ticks);
  }, ticks);
}

const VIEWS = ([
  ['upright', { width: 390, height: 844 }, 2],
  ['sideways', { width: 844, height: 390 }, 2],
  ['desktop', { width: 1280, height: 800 }, 1],
] as const).filter(([name]) => !process.env.VIEWS || process.env.VIEWS.split(',').includes(name));

for (const level of LEVELS) for (const [name, viewport, scale] of VIEWS) {
  test.describe(`level ${level} ${name}`, () => {
    test.use({ viewport, deviceScaleFactor: scale, hasTouch: name !== 'desktop', isMobile: name !== 'desktop' });

    test(`still of level ${level} ${name}`, async ({ page }) => {
      test.skip(MODE !== 'stills');
      mkdirSync(OUT, { recursive: true });
      await open3d(page, level, name !== 'desktop');
      await page.waitForTimeout(500);
      await setUp(page, level);
      await play(page, 60);
      await page.waitForTimeout(500);
      await api(page, t => t.step!(0));
      await page.screenshot({ path: `${OUT}/l${level}-${name}-${viewport.width}x${viewport.height}-${TAG}.png` });
    });

    test(`busy wave on level ${level} ${name}`, async ({ page }) => {
      test.skip(MODE !== 'busy' || name === 'desktop');
      mkdirSync(OUT, { recursive: true });
      await open3d(page, level, true);
      await setUp(page, level, 40);
      await page.evaluate(() => {
        const t = window.__tarpit!;
        let last = performance.now(), owed = 0;
        const walk = (now: number) => {
          owed += Math.min(100, now - last) * 0.06;
          last = now;
          const ticks = Math.floor(owed);
          owed -= ticks;
          const s = t.state!();
          s.lives = 1000;
          if (s.gate) s.gate.hp = s.gate.maxHp;
          for (const e of s.enemies) e.hp = Math.max(e.hp, 100_000);
          for (const e of s.enemies) if (e.distance > s.gate!.distance - 20) e.distance -= 600;
          if (ticks) t.step!(ticks);
          requestAnimationFrame(walk);
        };
        requestAnimationFrame(walk);
      });
      const out: Record<string, unknown> = {};
      for (const quality of ['full', 'light'] as const) {
        await page.evaluate(`${VIEW3D}.setQuality('${quality}')`);
        await page.waitForTimeout(1500);
        await page.evaluate(`${VIEW3D}.frameGap(null)`);
        await page.waitForTimeout(8000);
        const view = await page.evaluate(() => window.__tarpit!.look3d!() as unknown as { medianMs: number; p95Ms: number; quality: string; enemies: number });
        const info = await page.evaluate(`(() => { const s = ${VIEW3D}.renderer.info.render; return { triangles: s.triangles, drawCalls: s.calls }; })()`);
        out[quality] = { quality: view.quality, enemies: view.enemies, medianMs: Math.round(view.medianMs * 100) / 100, p95Ms: Math.round(view.p95Ms * 100) / 100, ...(info as object) };
      }
      writeFileSync(`${OUT}/busy-l${level}-${name}.json`, JSON.stringify(out, null, 2));
    });
  });
}
