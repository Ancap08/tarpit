import { expect, test, type Page } from '@playwright/test';
import { MAX_VOICES } from '../src/game/audio/mixer';
import { MUTE_TEXT } from '../src/game/names';
import { audio, count } from './sound';
import { finishDrawing, openLook3d, SPIKE_CELLS } from './look3d';

// A page closed with software drawing still queued blocks the next page's load in the same worker (look3d.ts
// finishDrawing; CI run 48163296337: the Powder Keg test after the horde test). Runs after a failure too.
test.afterEach(({ page }) => finishDrawing(page));

// Milestone 72: sound and mute, and the horde caps, in the 3D look. The sound
// engine plays only on a live page (test mode makes no audio context), so
// these open ?look=3d&perf=1 (the live loop, with the horde hook) and give the
// page its first gesture. CI draws the 3D look in software, under a frame a
// second: nothing here waits on time or counts frames, and the horde is
// driven by advance() on a clock the test moves itself (see the horde test).
// Mirrors e2e/sound.spec.ts (Classic). Runs in the look3d project.

type Scene = {
  state: { gold: number; lives: number; phase: string; enemies: unknown[]; level?: { allowedTowers: string[]; allowedSpecials: string[] }; specialCharges: number; specialRechargeTicks: number };
  useSpecialAt(type: string, x: number, y: number): { ok: boolean };
  build(c: { col: number; row: number }, t: string): { ok: boolean };
  startWave(): { ok: boolean };
  spawnHorde(n: number): boolean;
  advance(n: number, redraw?: boolean): void;
  /** Private: the effects, which make the hit, impact and death sounds as their projectiles land (their own clock, moved by update()). */
  fx: { advanceClock(ms: number, speed: number): void; update(state: Scene['state']): void };
};

/** The live 3D page, past its first gesture, with gold and lives to spare. */
async function openSound(page: Page): Promise<void> {
  await openLook3d(page, 'perf=1&ui=new');
  // A click in the corner is the first gesture: it creates the audio context.
  await page.mouse.click(2, 2);
  await page.waitForFunction(() => window.__tarpit!.audio().context === 'running', undefined, { timeout: 30_000 });
  await page.evaluate(() => {
    const scene = window.__tarpit!.game.scene.getScene('game') as unknown as Scene;
    scene.state.gold = 1e5;
    scene.state.lives = 1e5;
  });
}

const build = (page: Page, cell: { col: number; row: number }) => page.evaluate((c) =>
  (window.__tarpit!.game.scene.getScene('game') as unknown as Scene).build(c, 'longbow').ok, cell);

// Timeout: the first frame can take a minute in CI's software drawing (up to 90 s), and the test then draws a
// handful more (two towers); waits of 30 s at most. 12 s in software on a Mac; 240 s is 20x that.
test('the 3D look makes sound, and mute stops new sounds at once and is stored', async ({ page }) => {
  test.setTimeout(240_000);
  await openSound(page);
  expect(await audio(page)).toMatchObject({ enabled: true, muted: false, label: MUTE_TEXT.on });
  expect(await build(page, SPIKE_CELLS[0])).toBe(true);
  expect(await count(page, 'requested', 'place')).toBe(1);
  await page.waitForFunction(() => (window.__tarpit!.audio().played.place ?? 0) === 1, undefined, { timeout: 30_000 });

  await page.evaluate(() => window.__tarpit!.setMuted(true));
  expect(await audio(page)).toMatchObject({ muted: true, label: MUTE_TEXT.off, voices: 0 });
  expect(await page.evaluate(() => localStorage.getItem('tarpit.muted'))).toBe('1');
  expect(await build(page, SPIKE_CELLS[1])).toBe(true);
  expect(await count(page, 'requested', 'place')).toBe(2);
  expect(await count(page, 'played', 'place')).toBe(1);

  // The M key toggles it, as in the other looks.
  await page.keyboard.press('m');
  expect(await audio(page)).toMatchObject({ muted: false, label: MUTE_TEXT.on });
  expect(await page.evaluate(() => localStorage.getItem('tarpit.muted'))).toBe('0');
  await page.keyboard.press('M');
  expect((await audio(page)).muted).toBe(true);
});

// The mixer's clock is performance.now() (audio/engine.ts), which barely moves while a script runs ticks in a
// burst: every sound name is then thinned by its own 50 ms window and the voice cap is never reached. So this
// test replaces performance.now with a clock it moves itself, one tick (1000 / 60 / SPEED ms) at a time, and runs the
// horde as if played in real time, its effects aging with it for the seconds below; a page's real clock is not waited on.
const HORDE_SECONDS = 3;
/** The speed it runs at: the 3x hold, as the Classic horde test also does. */
const SPEED = 3;
// Timeout: 25 towers, a 120-enemy horde and 540 ticks of CPU work. Each Powder Keg thrown (54 of them) draws
// a frame, which in CI's software drawing is most of the time: about 50 to 60 s on a Mac in software; with 90 Kegs it took 1.8 min on CI. 480 s (4x the 60 to 80 s it took on the Mac in software) leaves room for a slower runner.
test('a 120-enemy horde in the 3D look reaches the voice cap, is held to it and is thinned', async ({ page }) => {
  test.setTimeout(480_000);
  await openSound(page);
  const result = await page.evaluate(({ seconds, speed }) => {
    const scene = window.__tarpit!.game.scene.getScene('game') as unknown as Scene;
    // The review scenario allows only the Longbow; its few sounds never fill 16 voices. This test gives the
    // level every tower, as the Classic horde test plays, so the horde's shots, impacts and deaths are many.
    const types = ['musketeer', 'cannon', 'tarpit', 'longbow', 'mortar', 'firepot'];
    scene.state.level!.allowedTowers = types;
    scene.state.level!.allowedSpecials = ['keg'];
    let built = 0;
    for (let row = 1; row < 15 && built < 25; row += 2) {
      for (let col = 1; col < 30 && built < 25; col += 2) if (scene.build({ col, row }, types[built % types.length]).ok) built += 1;
    }
    scene.spawnHorde(120);
    scene.startWave();
    const real = performance.now.bind(performance);
    let now = real();
    performance.now = () => now;
    const before = window.__tarpit!.audio();
    const voices: number[] = [];
    try {
      for (let tick = 0; tick < seconds * 60 * speed; tick++) {
        now += 1000 / 60 / speed;
        // One tick as the live loop runs it, but with no drawing: the effects' clock, the tick, then the due effects.
        scene.fx.advanceClock(1000 / 60 / speed, speed);
        scene.advance(1, false);
        scene.fx.update(scene.state);
        // A Powder Keg every 10 ticks (55 ms at 3x): a stress, not play. Its sound ranks above the horde's ticks and shots and lasts long enough to fill the voices, so the cap has to refuse the rest.
        if (tick % 10 === 0) {
          scene.state.specialCharges = 1;
          scene.state.specialRechargeTicks = 0;
          scene.useSpecialAt('keg', 480, 240);
        }
        // Keep the horde 120 strong, as the Classic test does.
        if (scene.state.enemies.length < 120) scene.spawnHorde(120 - scene.state.enemies.length);
        voices.push(window.__tarpit!.audio().voices);
      }
    } finally {
      performance.now = real;
    }
    return { built, voices, before, after: window.__tarpit!.audio() };
  }, { seconds: HORDE_SECONDS, speed: SPEED });
  expect(result.built).toBeGreaterThan(10);
  const sum = (a: Record<string, number>) => Object.values(a).reduce((s, v) => s + v, 0);
  const delta = (kind: 'requested' | 'played' | 'thinned' | 'capped') => sum(result.after[kind]) - sum(result.before[kind]);
  console.log(`horde: requested ${delta('requested')}, played ${delta('played')}, thinned ${delta('thinned')}, capped ${delta('capped')}, max voices ${Math.max(...result.voices)}`);
  expect(Math.max(...result.voices)).toBeLessThanOrEqual(MAX_VOICES);
  // The horde fills the cap, and the cap refuses what would go past it.
  expect(Math.max(...result.voices)).toBe(MAX_VOICES);
  expect(delta('capped')).toBeGreaterThan(0);
  expect(delta('thinned')).toBeGreaterThan(0);
  expect(delta('played')).toBeLessThan(delta('requested'));
});
