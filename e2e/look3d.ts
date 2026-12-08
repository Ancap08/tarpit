import type { Page } from '@playwright/test';
import { SPIKE_LEVEL } from '../src/game/look3d/scenario';
import type { LevelDef } from '../src/sim';

/** The build cells both looks use: beside the trail, in range of it. */
export const SPIKE_CELLS = [{ col: 3, row: 5 }, { col: 6, row: 4 }, { col: 11, row: 5 }, { col: 14, row: 9 }, { col: 19, row: 10 }, { col: 22, row: 8 }];

/** The boards the 3D look draws, and six build cells beside each one's road (each board's own `cells`, src/game/look3d/boards). */
export const BOARD_CELLS = {
  meadow: SPIKE_CELLS,
  riverbend: [{ col: 3, row: 10 }, { col: 10, row: 6 }, { col: 12, row: 4 }, { col: 17, row: 4 }, { col: 19, row: 7 }, { col: 24, row: 10 }],
  switchback: [{ col: 4, row: 4 }, { col: 12, row: 4 }, { col: 12, row: 7 }, { col: 15, row: 7 }, { col: 14, row: 10 }, { col: 22, row: 10 }],
  // Milestone 70: the Mountain Pass, a campaign board (?board=pass). Beside the road, on the shelf, on the crest, the gorge's west bank, beside the tarn, past the gorge.
  pass: [{ col: 4, row: 6 }, { col: 12, row: 4 }, { col: 15, row: 1 }, { col: 21, row: 6 }, { col: 20, row: 10 }, { col: 24, row: 11 }],
};
/**
 * Milestone 70: one of each kind of cell on the Pass a tap must reach, beyond its six. The raised crest
 * (row 1, cols 11 to 21, 51 px high) at its west end's lowest step (17 px), its second step (34 px), its
 * middle and its east end's lowest step; the shelf west of the climb; beside the tarn on its west and
 * north shores; and the gorge's west bank beside the road down it.
 */
export const PASS_TAPS = [
  { col: 11, row: 1 }, { col: 12, row: 1 }, { col: 17, row: 1 }, { col: 21, row: 1 },
  { col: 6, row: 6 }, { col: 12, row: 7 }, { col: 16, row: 5 }, { col: 21, row: 9 },
];
/**
 * The build cells the exit cottage stands in front of, seen from the landscape camera
 * (src/game/look3d/boards/boards.test.ts holds the same list against the kit's own triangles).
 */
export const BEHIND_THE_COTTAGE = {
  meadow: [{ col: 28, row: 3 }, { col: 29, row: 1 }, { col: 29, row: 3 }],
  riverbend: [{ col: 28, row: 9 }, { col: 29, row: 7 }, { col: 29, row: 9 }],
  switchback: [{ col: 28, row: 9 }, { col: 29, row: 7 }, { col: 29, row: 9 }],
  // On the Pass the cottage hides no cell: the gorge's east wall and the south-east corner are crag.
  pass: [],
};
export type Board3d = keyof typeof BOARD_CELLS;
export const BOARDS_3D = Object.keys(BOARD_CELLS) as Board3d[];

/** Open the 3D look (?look=3d goes straight to the spike's scenario; &board= picks its board) and wait for its first frame. */
export async function openLook3d(page: Page, query = 'test=1'): Promise<void> {
  await page.goto(`/?${query}&look=3d`);
  await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 60_000 });
}

/** Open Classic on the same scenario (or `fixture`) and board, started with the fixture itself. */
export async function openClassicSpike(page: Page, board: Board3d = 'meadow', fixture: LevelDef = SPIKE_LEVEL): Promise<void> {
  await page.goto('/?test=1&look=classic');
  await page.waitForFunction(() => window.__tarpit?.titleReady?.());
  await page.evaluate((level) => new Promise<void>((resolve) => {
    const game = window.__tarpit!.game;
    game.scene.getScene('game').events.once('create', () => resolve());
    game.scene.getScene('title').scene.start('game', { difficulty: 'normal', level });
  }), { ...fixture, map: board } as unknown as Record<string, unknown>);
}

/** Pick the Longbow on the bar and click a cell, through the look's own cellToPage. */
export async function placeLongbow(page: Page, cell: { col: number; row: number }): Promise<void> {
  const points = await page.evaluate(({ col, row }) => {
    const api = window.__tarpit!;
    const bar = api.uiRects()['bar:longbow'];
    return { bar: api.canvasToPage(bar.x + bar.width / 2, bar.y + bar.height / 2), cell: api.cellToPage(col, row) };
  }, cell);
  const picked = await page.evaluate(() => window.__tarpit!.ui!().pick);
  if (picked !== 'longbow') await page.mouse.click(points.bar.x, points.bar.y);
  await page.mouse.click(points.cell.x, points.cell.y);
}

/**
 * In live play with ?perf=1 (no test mode), make the 3D look's speed gauge see every drawn
 * frame as 10 ms long: a fast device, whatever renders this test. Call it at
 * the first frame, inside the gauge's warm-up, so a slow test runner cannot
 * step the look down on its own.
 */
export async function fastFrames(page: Page): Promise<void> {
  await page.evaluate(() => window.__tarpit!.look3dFrameGap!(10));
}

/**
 * In live play with ?perf=1 (no test mode), make the 3D look's speed gauge see every drawn
 * frame as 400 ms long, far past its slowest limit (57 ms) and short of a
 * page coming back from the background (1 s), and wait for the light setting.
 * A gauge window is 2 s, so the two steps take about 30 drawn frames. Returns
 * what was drawn, in order, noted every frame. The frames are counted, not
 * timed, so the steps are the same on a GPU and in software.
 */
export async function stepDownBySlowFrames(page: Page): Promise<string[]> {
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as unknown as { seen: string[] }).seen = seen;
    const note = () => {
      const view = window.__tarpit!.look3d!();
      if (view) {
        const now = `${view.quality}${view.graded ? ' graded' : ''}`;
        if (seen[seen.length - 1] !== now) seen.push(now);
      }
      requestAnimationFrame(note);
    };
    note();
    window.__tarpit!.look3dFrameGap!(400);
  });
  await page.waitForFunction(() => window.__tarpit!.look3d!()!.quality === 'light', undefined, { timeout: 60_000, polling: 'raf' });
  return page.evaluate(() => {
    window.__tarpit!.look3dFrameGap!(null);
    return (window as unknown as { seen: string[] }).seen;
  });
}
