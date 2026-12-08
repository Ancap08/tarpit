import { expect, test, type Page } from '@playwright/test';
import { MAX_VOICES } from '../src/game/audio/mixer';
import { MUTE_TEXT } from '../src/game/names';
import { audio, count } from './sound';
import { openLook3d, SPIKE_CELLS } from './look3d';

// Milestone 72: sound and mute, and the horde caps, in the 3D look. The sound
// engine plays only on a live page (test mode makes no audio context), so
// these open ?look=3d&perf=1 (the live loop, with the horde hook) and give the
// page its first gesture. CI draws the 3D look in software, under a frame a
// second: nothing here waits on time or counts frames, and the horde is
// driven in one burst by advance() rather than measured per second of play.
// Mirrors e2e/sound.spec.ts (Classic). Runs in the look3d project.

type Scene = {
  state: { gold: number; lives: number; phase: string; enemies: unknown[] };
  build(c: { col: number; row: number }, t: string): { ok: boolean };
  startWave(): { ok: boolean };
  spawnHorde(n: number): boolean;
  advance(n: number, redraw?: boolean): void;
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

// Timeout: the first frame can take a minute in CI's software drawing, and the
// test then draws a handful more (one tower).
test('the 3D look makes sound, and mute stops new sounds at once and is stored', async ({ page }) => {
  test.setTimeout(120_000);
  await openSound(page);
  expect(await audio(page)).toMatchObject({ enabled: true, muted: false, label: MUTE_TEXT.on });
  expect(await build(page, SPIKE_CELLS[0])).toBe(true);
  expect(await count(page, 'requested', 'place')).toBe(1);
  await page.waitForFunction(() => (window.__tarpit!.audio().played.place ?? 0) === 1);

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

// Timeout: one burst of 600 ticks with 25 towers and a 120-enemy horde, then a
// few frames; the burst is CPU work, not frames, so software drawing matters little.
test('a 120-enemy horde in the 3D look stays under the voice cap and is thinned', async ({ page }) => {
  test.setTimeout(120_000);
  await openSound(page);
  const result = await page.evaluate(() => {
    const scene = window.__tarpit!.game.scene.getScene('game') as unknown as Scene;
    let built = 0;
    for (let row = 1; row < 15 && built < 25; row += 2) {
      for (let col = 1; col < 30 && built < 25; col += 2) if (scene.build({ col, row }, 'longbow').ok) built += 1;
    }
    scene.spawnHorde(120);
    scene.startWave();
    const before = window.__tarpit!.audio();
    const voices: number[] = [];
    for (let i = 0; i < 12; i++) {
      scene.advance(50, false);
      voices.push(window.__tarpit!.audio().voices);
    }
    return { built, voices, before, after: window.__tarpit!.audio(), enemies: scene.state.enemies.length };
  });
  expect(result.built).toBeGreaterThan(10);
  expect(result.enemies).toBeGreaterThanOrEqual(40);
  expect(Math.max(...result.voices)).toBeGreaterThan(0);
  expect(Math.max(...result.voices)).toBeLessThanOrEqual(MAX_VOICES);
  const sum = (a: Record<string, number>) => Object.values(a).reduce((s, v) => s + v, 0);
  const requested = sum(result.after.requested) - sum(result.before.requested);
  const played = sum(result.after.played) - sum(result.before.played);
  const thinned = sum(result.after.thinned) - sum(result.before.thinned);
  expect(thinned).toBeGreaterThan(0);
  expect(played).toBeLessThan(requested);
});
