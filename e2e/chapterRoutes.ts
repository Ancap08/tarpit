import { expect, type Locator, type Page } from '@playwright/test';

type TimedPlan = readonly (readonly [at: number, choice?: string])[];
type Delivery = readonly (readonly [send: number | null, special?: number])[];
type Move = readonly [at: number, selector: string];

interface WaveRoute {
  choice?: string;
  moves: readonly Move[];
}

interface ChapterClockWindow extends Window {
  __chapterFrame?: (elapsedMs: number) => void;
}

// The full-life solutions from the three chapter board tests, in campaign order.
const sail: readonly TimedPlan[] = [
  [[5], [6]],
  [[5, 'longbow'], [5]],
  [[6], [8], [12]],
  [[6, 'near'], [5, 'far'], [5, 'far']],
  [[5], [11.5], [12]],
  [[5], [7], [11]],
  [[5, 'airDeck'], [6, 'airShore'], [8, 'airDeck']],
  [[11, 'coupled'], [13, 'coupled'], [15, 'ashore']],
  [[7.5, 'short'], [9, 'short'], [12, 'long']],
  [[6, 'short'], [11, 'long'], [13, 'short']],
];

const fuse: readonly TimedPlan[] = [
  [[7.75], [8]],
  [[12.75], [7.25]],
  [[8.25], [15.25], [17.5]],
  [[9, 'forward'], [9, 'reverse'], [13.75, 'reverse']],
  [[10], [13.5], [16.5]],
  [[12.5, 'early'], [14.5, 'late'], [16, 'early']],
  [[13.75, 'reverse'], [7.5, 'reverse'], [9.5, 'reverse']],
  [[11.75, 'upper'], [8.75, 'lower'], [13.25, 'upper']],
  [[11.75, 'lower'], [15, 'upper'], [15.5, 'lower']],
  [[11.25, 'forward'], [14.75, 'reverse'], [21.5, 'reverse']],
];

const deliver: readonly Delivery[] = [
  [[null], [null]],
  [[null], [1]],
  [[1], [null], [1, 2.6]],
  [[null, 2.5], [null, 2.5], [null, 2.5]],
  [[1], [null], [1]],
  [[1.5, 3.5], [1.5, 3.5], [1.5, 3.5]],
  [[1], [1], [1, 6.5]], // Lower village
  [[1], [1, 3.5], [null, 8.5]],
  [[1], [1], [null, 4.5]], // Lower village
  [[1], [1, 4], [1, 12.5]],
];

/** Install before navigating. Only the chapter iframe uses manually scheduled frames. */
export async function prepareChapters(page: Page): Promise<void> {
  await page.addInitScript(() => {
    if (window.frameElement?.id !== 'chapter') return;

    let now = 0;
    let lastId = 0;
    const callbacks = new Map<number, FrameRequestCallback>();
    performance.now = () => now;
    window.requestAnimationFrame = callback => {
      const id = ++lastId;
      callbacks.set(id, callback);
      return id;
    };
    window.cancelAnimationFrame = id => {
      callbacks.delete(id);
    };
    (window as ChapterClockWindow).__chapterFrame = elapsedMs => {
      now += elapsedMs;
      for (const id of Array.from(callbacks.keys())) {
        const callback = callbacks.get(id);
        callbacks.delete(id);
        callback?.(now);
      }
    };
  });
}

function wavesFor(id: number): WaveRoute[] {
  if (id < 56) {
    const plan = id < 46 ? sail[id - 36] : fuse[id - 46];
    return plan.map(([at, choice]) => ({ choice, moves: [[at, '#action']] }));
  }

  return deliver[id - 56].map(([send, special], leg) => {
    const moves: Move[] = [];
    if (send !== null) moves.push([send, '#action']);
    if (special !== undefined) moves.push([special, '#block']);
    if (leg === 0 && (id === 62 || id === 64)) return { choice: 'lower', moves };
    return { moves };
  });
}

function stepFrames(action: Locator, ticks: number, stopAtWaveEnd = false): Promise<void> {
  return action.evaluate((button, { ticks, stopAtWaveEnd }) => {
    const frame = (window as ChapterClockWindow).__chapterFrame;
    if (!frame) throw new Error('Call prepareChapters before opening the chapter.');
    let remaining = ticks;
    do {
      // The real GameClock discards steps above this frame cap.
      const batch = Math.min(remaining, 20);
      frame(batch * (1000 / 60));
      remaining -= batch;
      const mode = button.dataset.mode;
      if (stopAtWaveEnd && (mode === 'start' || mode === 'next' || mode === 'again')) break;
    } while (remaining > 0);
  }, { ticks, stopAtWaveEnd });
}

/** Draw the current chapter without advancing its clock, or let a result animation settle. */
export function renderChapter(page: Page, seconds = 0): Promise<void> {
  return stepFrames(page.frameLocator('iframe#chapter').locator('#action'), Math.round(seconds * 60));
}

/** Complete the requested level from setup and leave its victory on screen. */
export async function playChapter(page: Page, id: number, touch: boolean): Promise<void> {
  if (!Number.isInteger(id) || id < 36 || id > 65) throw new Error(`No route for level ${id}.`);

  const chapter = page.frameLocator('iframe#chapter');
  const action = chapter.locator('#action');
  const press = (button: Locator) => touch ? button.tap() : button.click();
  await expect(chapter.locator('#act')).toContainText(new RegExp(`\\b${id}\\b`));
  await expect(action).toHaveAttribute('data-mode', 'start');

  const speed = chapter.locator('#speed');
  if (await speed.getAttribute('aria-pressed') === 'true') await press(speed);
  const waves = wavesFor(id);

  for (const [index, { choice, moves }] of waves.entries()) {
    if (choice) {
      const pick = chapter.locator(`#${choice}`);
      await press(pick);
      await expect(pick).toHaveAttribute('aria-pressed', 'true');
    }
    await stepFrames(action, 0);
    await press(action);

    let elapsed = 0;
    for (const [seconds, selector] of moves) {
      const target = Math.round(seconds * 60);
      await stepFrames(action, target - elapsed);
      await expect(action).not.toHaveAttribute('data-mode', /^(start|next|again)$/);
      await press(chapter.locator(selector));
      elapsed = target;
    }

    const mode = index + 1 === waves.length ? 'next' : 'start';
    await stepFrames(action, 80 * 60 - elapsed, true);
    await expect(action, `Level ${id}, wave ${index + 1}`).toHaveAttribute('data-mode', mode);
  }

  if (id === 45 || id === 55 || id === 65) await renderChapter(page, 2);
}
