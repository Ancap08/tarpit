// Milestone 63, the Specials in the 3D look: frame strips of the Powder
// Keg, the Fire Arrows and the Tar Barrel, at 1280 x 800 and 844 x 390, by
// day and at night. Run after `npm run build`:
//
//   PW_PORT=4173 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m63SpecialsReview.ts
//
// Headless Chromium on this Mac's GPU (ANGLE on Metal). `--only keg` (or
// fireArrows, tarBarrel) makes one special's strips; `--light` uses the
// light setting and adds `-light` to the names. PW_DIST names a build other
// than `dist`, PW_OUT a folder other than the review folder.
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
const SIZES = [{ width: 1280, height: 800, dpr: 2, half: 170 }, { width: 844, height: 390, dpr: 3, half: 105 }];
const GPU = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'];
/** Ticks after the cast at which each strip's pictures are taken. */
const MOMENTS = {
  keg: [2, 7, 14, 30, 70, 200],
  fireArrows: [12, 32, 60, 120, 400, 635],
  tarBarrel: [9, 19, 50, 62, 80, 120, 240, 620],
} as const;
type Special = keyof typeof MOMENTS;
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] as Special : undefined;
const light = process.argv.includes('--light');

const ffmpeg = (...args: string[]) => execFileSync(FFMPEG, ['-y', '-loglevel', 'error', ...args]);

/** Test mode, the wave under way, and `special` used on the road's third stretch as the first enemies cross it. */
async function cast(page: Page, sky: string, special: Special): Promise<{ x: number; y: number }> {
  await page.goto(`${origin}/?test=1&look=3d&towers=all${sky === 'night' ? '&sky=night' : ''}`);
  await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 60_000 });
  return page.evaluate(({ special, light }) => {
    const api = window.__tarpit!;
    const scene = api.game.scene.getScene('game') as unknown as { advance(n: number, redraw: boolean): void; look3dQuality(q: string): void };
    if (light) scene.look3dQuality('light');
    api.startWave!();
    // The middle of the road's third stretch, and the game played until the first enemy is on it.
    const path = api.state!().map.path;
    const at = { x: (path[2].x + path[3].x) / 2, y: (path[2].y + path[3].y) / 2 };
    let far = Math.hypot(at.x - path[2].x, at.y - path[2].y);
    for (let i = 1; i <= 2; i++) far += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
    for (let i = 0; i < 6000 && !api.state!().enemies.some((enemy) => enemy.distance >= far + 25); i++) scene.advance(1, false);
    api.step!(1);
    const used = api.useSpecialAt!(special, at.x, at.y);
    if (!used.ok) throw new Error(`${special} was refused: ${JSON.stringify(used)}`);
    return at;
  }, { special, light });
}

const browser = await chromium.launch({ args: GPU });
const server = await preview({ preview: { port, strictPort: true, host: '127.0.0.1' }, build: { outDir: process.env.PW_DIST ?? 'dist' }, logLevel: 'silent' });
const dir = await mkdtemp(join(tmpdir(), 'm63-specials-'));
await mkdir(output, { recursive: true });
try {
  for (const special of Object.keys(MOMENTS) as Special[]) {
    if (only && only !== special) continue;
    for (const sky of ['day', 'night']) {
      for (const size of SIZES) {
        const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.dpr });
        const page = await context.newPage();
        const at = await cast(page, sky, special);
        const p = await page.evaluate(({ x, y }) => window.__tarpit!.cellToPage(Math.floor(x / 32), Math.floor(y / 32)), at);
        const clip = {
          x: Math.max(0, Math.min(size.width - size.half * 2, Math.round(p.x - size.half))),
          y: Math.max(0, Math.min(size.height - size.half * 2, Math.round(p.y - size.half * 1.15))),
          width: size.half * 2, height: size.half * 2,
        };
        const name = `${special}-${sky}-${size.width}x${size.height}${light ? '-light' : ''}`;
        const shots: string[] = [];
        let now = 0;
        for (const moment of MOMENTS[special]) {
          // Single steps, so the loose puffs of every tick are let go and drawn.
          await page.evaluate((n) => {
            for (let i = 0; i < n; i++) window.__tarpit!.step!(1);
          }, moment - now);
          now = moment;
          await page.waitForTimeout(120);
          const shot = join(dir, `${name}-${moment}.png`);
          await page.screenshot({ path: shot, clip });
          shots.push(shot);
          // The whole screen once, with the effect at its fullest.
          if (moment === MOMENTS[special][2]) {
            const whole = join(dir, `${name}-whole.png`);
            await page.screenshot({ path: whole, scale: 'css' });
            ffmpeg('-i', whole, '-q:v', '3', join(output, `play-${name}.jpg`));
          }
        }
        ffmpeg(...shots.flatMap((shot) => ['-i', shot]), '-filter_complex', `hstack=inputs=${shots.length}`, '-q:v', '3', join(output, `${name}.jpg`));
        await context.close();
        console.log(name);
      }
    }
  }
} finally {
  await rm(dir, { recursive: true, force: true });
  await server.close();
  await browser.close();
}
