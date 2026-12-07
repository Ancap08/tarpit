// Milestone 63, the Barricade and the Guards in the 3D look: strips of the
// Barricade dropping in, chipped by blows, cracking at three quarters, a half
// and a quarter of its health and leaving splinters, and of the Guards
// marching in and saluting as they stand down. 1280 x 800 and 844 x 390, by
// day and at night, and the Barricade's on the light setting too; and the
// whole 844 x 390 screen with both on the road (`in-play-<sky>`). Run after
// `npm run build`:
//
//   PW_PORT=4173 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m63BlockersReview.ts
//
// PW_DIST names a build other than `dist`, PW_OUT a folder other than the
// review folder; `--quick` makes the 1280 x 800 day strips only; ONLY=<text>
// makes only the pictures whose name has that text.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { preview } from 'vite';
import { FFMPEG } from './m60Tools.ts';

const port = Number(process.env.PW_PORT);
assert.ok(Number.isInteger(port) && port > 0, 'Set PW_PORT to a dedicated preview port.');
const output = process.env.PW_OUT ?? 'docs/review/m63-specials', quick = process.argv.includes('--quick');
const only = (name: string) => !process.env.ONLY || name.includes(process.env.ONLY);
const SIZES = [{ width: 1280, height: 800, dpr: 2, half: 130 }, { width: 844, height: 390, dpr: 3, half: 80 }].slice(0, quick ? 1 : 2);
const ffmpeg = (...args: string[]) => execFileSync(FFMPEG, ['-y', '-loglevel', 'error', ...args]);
type Scene = { advance(n: number, redraw: boolean): void; state: { blockers: { kind: string; hp: number; maxHp: number; ticksLeft?: number }[] } };
/** Each strip: what is done before each picture. `step` plays ticks; `hp` sets the Barricade's health share; `leave` ends the Guards' time. */
type Move = { step: number; hp?: number; leave?: boolean; untilBroken?: boolean; untilHit?: boolean };
const STRIPS: Record<string, { special: 'barricade' | 'guards'; moves: Move[] }> = {
  'barricade-drop': { special: 'barricade', moves: [{ step: 2 }, { step: 4 }, { step: 3 }, { step: 3 }, { step: 20 }] },
  'barricade-cracks': { special: 'barricade', moves: [{ step: 30 }, { step: 1, hp: 0.7 }, { step: 1, hp: 0.45 }, { step: 1, hp: 0.2 }, { step: 0, hp: 0.001, untilBroken: true }, { step: 12 }, { step: 200 }] },
  'barricade-hit': { special: 'barricade', moves: [{ step: 0, untilHit: true }, { step: 3 }, { step: 4 }, { step: 5 }, { step: 6 }] },
  'guards-march': { special: 'guards', moves: [{ step: 2 }, { step: 6 }, { step: 6 }, { step: 6 }, { step: 12 }] },
  'guards-salute': { special: 'guards', moves: [{ step: 40 }, { step: 6, leave: true }, { step: 8 }, { step: 10 }, { step: 16 }, { step: 16 }] },
};

/** A page at `size`: by day, at night, or by day on the light setting. */
async function open(size: (typeof SIZES)[number], sky: string) {
  const page = await browser.newPage({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.dpr });
  await page.goto(`http://127.0.0.1:${port}/?test=1&look=3d&towers=all${sky === 'night' ? '&sky=night' : ''}`);
  await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 60_000 });
  if (sky === 'light') await page.evaluate(() => window.__tarpit!.look3dQuality!('light'));
  return page;
}

const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const server = await preview({ preview: { port, strictPort: true, host: '127.0.0.1' }, build: { outDir: process.env.PW_DIST ?? 'dist' }, logLevel: 'silent' });
const dir = await mkdtemp(join(tmpdir(), 'm63-blockers-'));
await mkdir(output, { recursive: true });
try {
  for (const [name, strip] of Object.entries(STRIPS)) {
    if (!only(name)) continue;
    for (const sky of quick ? ['day'] : strip.special === 'barricade' ? ['day', 'night', 'light'] : ['day', 'night']) {
      for (const size of SIZES) {
        const page = await open(size, sky);
        const at = await page.evaluate((special) => {
          const api = window.__tarpit!;
          const scene = api.game.scene.getScene('game') as unknown as Scene;
          api.startWave!();
          // The middle of the road's third stretch, with the first enemies a little short of it.
          const path = api.state!().map.path, spot = { x: (path[2].x + path[3].x) / 2, y: (path[2].y + path[3].y) / 2 };
          let far = Math.hypot(spot.x - path[2].x, spot.y - path[2].y);
          for (let i = 1; i <= 2; i++) far += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
          for (let i = 0; i < 6000 && !api.state!().enemies.some((enemy) => enemy.distance >= far - 110); i++) scene.advance(1, false);
          api.step!(1);
          const used = api.useSpecialAt!(special, spot.x, spot.y);
          if (!used.ok) throw new Error(`${special} was refused: ${JSON.stringify(used)}`);
          return api.cellToPage(Math.floor(spot.x / 32), Math.floor(spot.y / 32));
        }, strip.special);
        const clip = {
          x: Math.max(0, Math.min(size.width - size.half * 2, Math.round(at.x - size.half))),
          y: Math.max(0, Math.min(size.height - size.half * 2, Math.round(at.y - size.half * 1.2))),
          width: size.half * 2, height: size.half * 2,
        };
        const shots: string[] = [];
        for (const [i, move] of strip.moves.entries()) {
          await page.evaluate((move) => {
            const api = window.__tarpit!;
            const scene = api.game.scene.getScene('game') as unknown as Scene;
            for (const blocker of scene.state.blockers) {
              // The rig's own hand on the sim's state, to show a health or a time the game would reach by play.
              if (move.hp !== undefined && blocker.kind === 'barricade') blocker.hp = blocker.maxHp * move.hp;
              if (move.leave && blocker.kind === 'guard') blocker.ticksLeft = 1;
            }
            for (let k = 0; k < move.step; k++) api.step!(1);
            // Until an enemy's blow lands (it knocks chips off), and a tick on.
            if (move.untilHit) {
              for (let k = 0; k < 900 && (api.look3dCast!()!.blockers.chips ?? 0) === 0; k++) api.step!(1);
              api.step!(1);
            }
            // Until the enemy's next blow breaks it, and two ticks on.
            if (move.untilBroken) {
              for (let k = 0; k < 600 && scene.state.blockers.some((blocker) => blocker.kind === 'barricade'); k++) api.step!(1);
              api.step!(1);
              api.step!(1);
            }
          }, move);
          await page.waitForTimeout(120);
          const shot = join(dir, `${name}-${i}.png`);
          await page.screenshot({ path: shot, clip });
          shots.push(shot);
        }
        const file = `${name}-${sky}-${size.width}x${size.height}`;
        ffmpeg(...shots.flatMap((shot) => ['-i', shot]), '-filter_complex', `hstack=inputs=${shots.length},scale='min(2400,iw)':-2`, '-q:v', '4', join(output, `${file}.jpg`));
        await page.close();
        console.log(file);
      }
    }
  }
  // The whole phone screen: the Barricade on the road's fourth stretch (it runs down the screen on the Meadow, so the
  // barrier is seen face on), struck and at 45% of its health, and the Guards a stretch nearer the town, with their bar.
  for (const sky of quick || !only('in-play') ? [] : ['day', 'night', 'light']) {
    const size = SIZES[SIZES.length - 1], page = await open(size, sky);
    await page.evaluate(() => {
      const api = window.__tarpit!;
      const scene = api.game.scene.getScene('game') as unknown as Scene;
      api.startWave!();
      const path = api.state!().map.path, mid = (i: number) => ({ x: (path[i].x + path[i + 1].x) / 2, y: (path[i].y + path[i + 1].y) / 2 });
      const wall = mid(3), men = mid(Math.min(4, path.length - 2));
      const state = scene.state as unknown as { specialCharges: number; lastSpecialTick?: number; specialRechargeTicks: number };
      const use = (type: 'barricade' | 'guards', at: { x: number; y: number }) => {
        // The rig's own charge, as the browser tests give it: a wave gives one.
        state.specialCharges = 1;
        state.lastSpecialTick = -1;
        state.specialRechargeTicks = 0;
        return api.useSpecialAt!(type, at.x, at.y);
      };
      const used = [use('barricade', wall), use('guards', men)];
      if (!used.every((one) => one.ok)) throw new Error(`a blocker was refused: ${JSON.stringify(used)}`);
      for (let k = 0; k < 900 && (api.look3dCast!()!.blockers.chips ?? 0) === 0; k++) api.step!(1);
      for (const blocker of scene.state.blockers) if (blocker.kind === 'barricade') blocker.hp = blocker.maxHp * 0.45;
      api.step!(2);
    });
    await page.waitForTimeout(150);
    const file = `in-play-${sky}-${size.width}x${size.height}.jpg`;
    await page.screenshot({ path: join(output, file), type: 'jpeg', quality: 80 });
    await page.close();
    console.log(file);
  }
  // While aiming: the Guards' four places, the Barricade snapped to the road, and each refused off the road with the reason.
  for (const sky of !only('aim') ? [] : quick ? ['day'] : ['day', 'night']) {
    for (const size of SIZES) {
      const page = await open(size, sky);
      const spots = await page.evaluate(() => {
        const api = window.__tarpit!;
        api.startWave!();
        api.step!(1);
        const path = api.state!().map.path, on = { x: (path[2].x + path[3].x) / 2, y: (path[2].y + path[3].y) / 2 };
        const page = (p: { x: number; y: number }) => api.cellToPage(Math.floor(p.x / 32), Math.floor(p.y / 32));
        // Off the road: three cells to the side of the same point.
        return { on: page(on), off: page({ x: on.x + (path[3].y === path[2].y ? 0 : 100), y: on.y + (path[3].y === path[2].y ? 100 : 0) }) };
      });
      const shots: string[] = [];
      for (const [special, where] of [['guards', 'on'], ['barricade', 'on'], ['guards', 'off'], ['barricade', 'off']] as const) {
        const at = spots[where];
        await page.evaluate((special) => (window.__tarpit!.game.scene.getScene('game') as unknown as { selectSpecial(type: string): void }).selectSpecial(special), special);
        await page.mouse.move(at.x, at.y);
        await page.evaluate(() => window.__tarpit!.step!(1));
        await page.waitForTimeout(150);
        const clip = {
          x: Math.max(0, Math.min(size.width - size.half * 2, Math.round(spots.on.x - size.half))),
          y: Math.max(0, Math.min(size.height - size.half * 2, Math.round(spots.on.y - size.half * 0.9))),
          width: size.half * 2, height: size.half * 2,
        };
        const shot = join(dir, `aim-${special}-${where}.png`);
        await page.screenshot({ path: shot, clip });
        shots.push(shot);
      }
      const file = `aim-on-the-road-${sky}-${size.width}x${size.height}`;
      ffmpeg(...shots.flatMap((shot) => ['-i', shot]), '-filter_complex', `hstack=inputs=${shots.length},scale='min(2400,iw)':-2`, '-q:v', '4', join(output, `${file}.jpg`));
      await page.close();
      console.log(file);
    }
  }
} finally {
  await rm(dir, { recursive: true, force: true });
  await server.close();
  await browser.close();
}
