// Milestone 63, part c: pictures of the town in each of its conditions, and
// of the Wolf before and after it was recoloured. Run after `npm run build`
// and after scripts/art/m63CastReview.ts (the Wolf's "after" views are cut
// from its enemy strips; the "before" strips are given with --wolf-before):
//
//   PW_PORT=4173 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m63TownReview.ts [--wolf-before DIR]
//
// Headless Chromium on this Mac's GPU (ANGLE on Metal).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Browser, type Page } from '@playwright/test';
import { preview } from 'vite';
import { FFMPEG } from './m60Tools.ts';

const port = Number(process.env.PW_PORT);
assert.ok(Number.isInteger(port) && port > 0, 'Set PW_PORT to a dedicated preview port.');
const origin = `http://127.0.0.1:${port}`;
const output = 'docs/review/m63-town', cast = 'docs/review/m63-cast';
const CELLS = [{ col: 3, row: 5 }, { col: 6, row: 4 }, { col: 11, row: 5 }, { col: 14, row: 9 }, { col: 19, row: 10 }, { col: 22, row: 8 }];
const SIZES = [{ width: 1280, height: 800, dpr: 2 }, { width: 844, height: 390, dpr: 3 }, { width: 390, height: 844, dpr: 3 }];
const GPU = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'];
/** The town's conditions, and the most lives at which each shows. */
const WORN = [['untouched', 20], ['scuffed', 15], ['battered', 8], ['taken', 0]] as const;
type Size = typeof SIZES[number];
type Sky = 'day' | 'night';

const ffmpeg = (...args: string[]) => execFileSync(FFMPEG, ['-y', '-loglevel', 'error', ...args]);
const name = (size: Size) => `${size.width}x${size.height}`;

async function withPage<T>(browser: Browser, size: Size, work: (page: Page) => Promise<T>): Promise<T> {
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.dpr });
  try {
    return await work(await context.newPage());
  } finally {
    await context.close();
  }
}

async function open(page: Page, query: string, sky: Sky): Promise<void> {
  await page.goto(`${origin}/?test=1&look=3d${query}${sky === 'night' ? '&sky=night' : ''}`);
  await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 60_000 });
}

/** A square of the page round the town: the board's last cells, where its flag and people stand. */
async function town(page: Page, half: number): Promise<{ x: number; y: number; width: number; height: number }> {
  const p = await page.evaluate(() => {
    const api = window.__tarpit!, path = api.state!().map.path, exit = path[path.length - 1];
    return api.cellToPage(Math.floor((exit.x - 50) / 32), Math.floor((exit.y - 20) / 32));
  });
  const size = page.viewportSize()!;
  return { x: Math.max(0, Math.min(size.width - half * 2, Math.round(p.x - half))), y: Math.max(0, Math.min(size.height - half * 2, Math.round(p.y - half * 1.2))), width: half * 2, height: half * 2 };
}

async function stills(browser: Browser, dir: string): Promise<void> {
  for (const sky of ['day', 'night'] as const) {
    for (const size of SIZES) {
      const half = size.width > 1000 ? 110 : 62;
      // Nothing is built: the collectors get through, and the town is pictured as its lives fall.
      await withPage(browser, size, async (page) => {
        await open(page, '&enemies=all', sky);
        for (const [condition, lives] of WORN) {
          const seen = await page.evaluate((lives) => {
            const api = window.__tarpit!;
            const scene = api.game.scene.getScene('game') as unknown as { advance(n: number, redraw: boolean): void };
            if (api.state!().phase === 'setup' && lives < 20) api.startWave!();
            for (let i = 0; i < 9000 && api.state!().lives > lives && api.state!().phase === 'wave'; i++) scene.advance(1, false);
            // A moment for the flag to slide, the smoke to rise and a sack to be in the air.
            scene.advance(lives < 20 ? 70 : 0, false);
            api.step!(1);
            return api.look3dCast!()!.town.condition;
          }, lives);
          assert.equal(seen, condition);
          await page.waitForTimeout(250);
          await page.screenshot({ path: join(dir, `${condition}-${sky}-${name(size)}.png`), clip: await town(page, half) });
          if (condition === 'battered') await page.screenshot({ path: join(dir, `play-${sky}-${name(size)}.png`), scale: 'css' });
        }
      });
      // The same waves, well defended: a win.
      await withPage(browser, size, async (page) => {
        await open(page, '&enemies=all', sky);
        await page.evaluate((cells) => {
          const api = window.__tarpit!;
          const scene = api.game.scene.getScene('game') as unknown as { advance(n: number, redraw: boolean): void };
          for (const cell of cells) {
            for (const [dc, dr] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
              if (!api.buildAt!(cell.col + dc, cell.row + dr, 'musketeer').ok) continue;
              api.upgradeAt!(cell.col + dc, cell.row + dr);
              api.upgradeAt!(cell.col + dc, cell.row + dr, 'A');
            }
          }
          for (let wave = 0; wave < 40 && api.state!().phase === 'setup'; wave++) {
            api.startWave!();
            for (let i = 0; i < 20_000 && api.state!().phase === 'wave'; i++) scene.advance(1, false);
          }
          if (api.state!().phase !== 'won') throw new Error(`the game was ${api.state!().phase}`);
          scene.advance(20, false);
          api.step!(1);
        }, CELLS);
        await page.waitForTimeout(250);
        await page.screenshot({ path: join(dir, `won-${sky}-${name(size)}.png`), clip: await town(page, half) });
      });
    }
  }
}

const dir = await mkdtemp(join(tmpdir(), 'm63-town-'));
await mkdir(output, { recursive: true });
const running = await fetch(origin).then((reply) => reply.ok, () => false);
const server = running ? null : await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port, strictPort: true } });
try {
  const browser = await chromium.launch({ args: GPU });
  try {
    await stills(browser, dir);
    const states = [...WORN.map(([condition]) => condition), 'won'];
    for (const size of SIZES) {
      for (const sky of ['day', 'night']) {
        ffmpeg(...states.flatMap((state) => ['-i', join(dir, `${state}-${sky}-${name(size)}.png`)]),
          '-filter_complex', `hstack=inputs=${states.length}`, join(output, `town-${sky}-${name(size)}-untouched-scuffed-battered-taken-won.png`));
        ffmpeg('-i', join(dir, `play-${sky}-${name(size)}.png`), '-q:v', '3', join(output, `play-battered-${sky}-${name(size)}.jpg`));
      }
    }
  } finally {
    await browser.close();
  }
  // The Wolf: the second square of each enemy strip, before (left) and after.
  const at = process.argv.indexOf('--wolf-before'), before = at > 0 ? process.argv[at + 1] : '';
  if (before) {
    for (const size of SIZES.slice(1)) {
      for (const sky of ['day', 'night']) {
        const strip = `enemies-${sky}-${name(size)}.png`;
        if (!existsSync(join(before, strip))) continue;
        ffmpeg('-i', join(before, strip), '-i', join(cast, strip), '-filter_complex', '[0]crop=ih:ih:ih:0[a];[1]crop=ih:ih:ih:0[b];[a][b]hstack=inputs=2',
          join(output, `wolf-before-after-${sky}-${name(size)}.png`));
      }
    }
  }
} finally {
  await server?.close();
  await rm(dir, { recursive: true, force: true });
}
