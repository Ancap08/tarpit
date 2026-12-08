// Milestone 63, the Fire Arrows as a showpiece in the 3D look: whole-screen
// frame sequences of the wind-up (the archers raise their arrows, the sky
// dims), the cancelled aim, and the volley from the tap to the burning
// ground, at 844 x 390 and 1280 x 800, by day and at night. Run after
// `npm run build`:
//
//   PW_PORT=4173 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m63VolleyReview.ts
//
// Headless Chromium on this Mac's GPU (ANGLE on Metal). `--light` uses the
// light setting and adds `-light` to the names; `--board riverbend` another
// board; `--quick` makes the 844 x 390 day sheets only. PW_DIST names a
// build other than `dist`, PW_OUT a folder other than the review folder.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Page } from '@playwright/test';
import { preview } from 'vite';
import { FFMPEG } from './m60Tools.ts';

const port = Number(process.env.PW_PORT);
assert.ok(Number.isInteger(port) && port > 0, 'Set PW_PORT to a dedicated preview port.');
const origin = `http://127.0.0.1:${port}`;
const output = process.env.PW_OUT ?? 'docs/review/m63-specials';
const arg = (name: string) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : undefined);
const light = process.argv.includes('--light'), quick = process.argv.includes('--quick'), board = arg('--board');
const SIZES = [{ width: 844, height: 390, dpr: 3 }, { width: 1280, height: 800, dpr: 2 }].slice(0, quick ? 1 : 2);
const GPU = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'];
/** Ticks after the special is chosen (the wind-up), after the aim is cancelled, and after the tap. */
const WINDUP = [0, 6, 12, 18, 24, 40], CANCEL = [8, 16, 30], VOLLEY = [3, 10, 18, 25, 29, 36, 60, 100, 128, 150, 260, 640];
/** The moments also taken close, at the screen's own pixels, around the point hit. */
const CLOSE = [18, 29, 60, 100, 128, 150];

const ffmpeg = (...args: string[]) => execFileSync(FFMPEG, ['-y', '-loglevel', 'error', ...args]);
type Scene = { advance(n: number, redraw: boolean): void; look3dQuality(q: string): void; selectSpecial(type: string): void; cancelSpecial(): void; redraw(): void };

/** Test mode, the wave under way, the first enemies on the road's third stretch: the point to aim at. */
async function ready(page: Page, sky: string): Promise<{ x: number; y: number }> {
  await page.goto(`${origin}/?test=1&look=3d&towers=all${sky === 'night' ? '&sky=night' : ''}${board ? `&board=${board}` : ''}`);
  await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 60_000 });
  return page.evaluate((light) => {
    const api = window.__tarpit!;
    const scene = api.game.scene.getScene('game') as unknown as Scene;
    if (light) scene.look3dQuality('light');
    api.startWave!();
    const path = api.state!().map.path;
    const at = { x: (path[2].x + path[3].x) / 2, y: (path[2].y + path[3].y) / 2 };
    let far = Math.hypot(at.x - path[2].x, at.y - path[2].y);
    for (let i = 1; i <= 2; i++) far += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
    for (let i = 0; i < 6000 && !api.state!().enemies.some((enemy) => enemy.distance >= far + 25); i++) scene.advance(1, false);
    api.step!(1);
    return at;
  }, light);
}

const browser = await chromium.launch({ args: GPU });
const server = await preview({ preview: { port, strictPort: true, host: '127.0.0.1' }, build: { outDir: process.env.PW_DIST ?? 'dist' }, logLevel: 'silent' });
const dir = await mkdtemp(join(tmpdir(), 'm63-volley-'));
await mkdir(output, { recursive: true });
try {
  for (const sky of quick ? ['day'] : ['day', 'night']) {
    for (const size of SIZES) {
      const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.dpr });
      const page = await context.newPage();
      const at = await ready(page, sky);
      const tag = `${sky}-${size.width}x${size.height}${board ? `-${board}` : ''}${light ? '-light' : ''}`;
      let shots: string[] = [];
      const step = (n: number) => page.evaluate((n) => {
        for (let i = 0; i < n; i++) window.__tarpit!.step!(1);
      }, n);
      const shoot = async (name: string) => {
        await page.waitForTimeout(120);
        const shot = join(dir, `${tag}-${name}.png`);
        await page.screenshot({ path: shot, scale: 'css' });
        shots.push(shot);
      };
      /** The shots so far as one sheet, `columns` across, each 844 px wide at most. */
      const sheet = (name: string, columns: number) => {
        const rows = Math.ceil(shots.length / columns), wide = Math.min(size.width, 844);
        ffmpeg(...shots.flatMap((shot) => ['-i', shot]), '-filter_complex',
          `${shots.map((_, i) => `[${i}:v]scale=${wide}:-2[s${i}]`).join(';')};${shots.map((_, i) => `[s${i}]`).join('')}xstack=inputs=${shots.length}:grid=${columns}x${rows}:fill=black`,
          '-q:v', '3', join(output, `${name}-${tag}.jpg`));
        shots = [];
        console.log(`${name}-${tag}`);
      };
      const scene = (run: string) => page.evaluate((run) => {
        const scene = window.__tarpit!.game.scene.getScene('game') as unknown as Scene;
        if (run === 'choose') scene.selectSpecial('fireArrows');
        else scene.cancelSpecial();
        scene.redraw();
      }, run);

      // The wind-up, then the cancelled aim.
      let now = 0;
      await scene('choose');
      for (const moment of WINDUP) {
        await step(moment - now);
        now = moment;
        await shoot(`windup-${moment}`);
      }
      await scene('cancel');
      now = 0;
      for (const moment of CANCEL) {
        await step(moment - now);
        now = moment;
        await shoot(`cancel-${moment}`);
      }
      sheet('fireArrows-windup', 3);

      // Chosen again, raised, and used.
      await scene('choose');
      await step(40);
      const used = await page.evaluate(({ x, y }) => window.__tarpit!.useSpecialAt!('fireArrows', x, y), at);
      assert.ok(used.ok, `The Fire Arrows were refused: ${JSON.stringify(used)}`);
      const p = await page.evaluate(({ x, y }) => window.__tarpit!.cellToPage(Math.floor(x / 32), Math.floor(y / 32)), at);
      const half = size.width > 1000 ? 170 : 105, close: string[] = [];
      const clip = {
        x: Math.max(0, Math.min(size.width - half * 2, Math.round(p.x - half))),
        y: Math.max(0, Math.min(size.height - half * 2, Math.round(p.y - half * 1.15))),
        width: half * 2, height: half * 2,
      };
      now = 0;
      for (const moment of VOLLEY) {
        await step(moment - now);
        now = moment;
        await shoot(`volley-${moment}`);
        if (CLOSE.includes(moment)) {
          const shot = join(dir, `${tag}-close-${moment}.png`);
          await page.screenshot({ path: shot, clip });
          close.push(shot);
        }
      }
      sheet('fireArrows-volley', 3);
      ffmpeg(...close.flatMap((shot) => ['-i', shot]), '-filter_complex', `hstack=inputs=${close.length},scale=2400:-2`, '-q:v', '3', join(output, `fireArrows-close-${tag}.jpg`));
      await context.close();
    }
  }
} finally {
  await rm(dir, { recursive: true, force: true });
  await server.close();
  await browser.close();
}
