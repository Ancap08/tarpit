import { expect, test, type Page } from '@playwright/test';
import { BOARD_CELLS, BOARDS_3D, openLook3d, PASS_TAPS } from './look3d';
import { tap, tapCell } from './phone';

// Milestone 63, the floating layout (?layout=a): a phone on its side in the
// 3D look with the new interface. The scene is behind the whole page, the
// board takes the canvas's width and the controls are plates in the four
// corners. Three pages: an iPhone 14 with no browser bars (844 x 390, the
// game kept inside its safe areas), Safari with its bars (782 x 360), and
// Safari on its side with the tab bar showing (844 x 300, the shortest).
// This file runs in the look3d project (one worker), so it sets the phone
// itself, as look3d-boards-phone.spec.ts does.

interface Phone { name: string; viewport: { width: number; height: number }; safe: { left: number; right: number; bottom: number } }
const PHONES: Phone[] = [
  { name: '844 x 390', viewport: { width: 844, height: 390 }, safe: { left: 47, right: 47, bottom: 21 } },
  { name: '782 x 360', viewport: { width: 782, height: 360 }, safe: { left: 0, right: 0, bottom: 0 } },
  { name: '844 x 300', viewport: { width: 844, height: 300 }, safe: { left: 47, right: 47, bottom: 21 } },
];

type Rect = { x: number; y: number; width: number; height: number };
const overlap = (a: Rect, b: Rect) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** Headless Chromium has no notch: the page's own safe-area rule (index.html, #game) is given the phone's figures. */
async function open(page: Page, phone: Phone, query: string): Promise<void> {
  await page.setViewportSize(phone.viewport);
  await page.addInitScript((safe) => {
    const style = document.createElement('style');
    style.textContent = `#game{left:${safe.left}px !important;right:${safe.right}px !important;bottom:${safe.bottom}px !important}`;
    document.addEventListener('DOMContentLoaded', () => document.head.append(style));
  }, phone.safe);
  await openLook3d(page, `test=1&ui=new&layout=a${query}`);
}

/** The layout, the canvas's box on the page, every control, and every cell's square, in canvas px. */
function measure(page: Page) {
  return page.evaluate(() => {
    const api = window.__tarpit!;
    const scene = api.game.scene.getScene('game') as unknown as {
      boardLayout: { width: number; height: number; map: Rect; frame?: Rect; scene: Rect; cellRect(cell: { col: number; row: number }): Rect; camera: { project(p: { x: number; y: number }, height?: number): { x: number; y: number } } };
    };
    type Rect = { x: number; y: number; width: number; height: number };
    const layout = scene.boardLayout;
    const cells: Rect[] = [];
    for (let col = 0; col < 30; col++) for (let row = 0; row < 15; row++) cells.push(layout.cellRect({ col, row }));
    const box = api.game.canvas.getBoundingClientRect();
    const drawn = document.querySelector<HTMLCanvasElement>('canvas[data-look="3d"]')!.getBoundingClientRect();
    return {
      floating: !!layout.frame, width: layout.width, height: layout.height, map: layout.map, cells,
      canvas: { x: box.left, y: box.top, width: box.width, height: box.height },
      drawn: { x: drawn.left, y: drawn.top, width: drawn.width, height: drawn.height },
      rects: api.uiRects() as Record<string, Rect>,
      // A figure 70 px tall on each cell of the far row: its cell's square, raised to its head.
      figures: Array.from({ length: 30 }, (_, col) => {
        const cell = layout.cellRect({ col, row: 0 }), head = layout.camera.project({ x: col * 32 + 16, y: 16 }, 70).y;
        return { x: cell.x, y: head, width: cell.width, height: cell.y + cell.height - head };
      }),
      // What a tower card shows: its picture's size and its price.
      cards: ((bar: { buttons: { labelObjects: { text: string; visible: boolean }[] }[]; portraits?: { displayWidth: number; displayHeight: number }[] }) =>
        bar.buttons.map((button, i) => ({
          price: button.labelObjects[0].visible ? button.labelObjects[0].text : '',
          art: bar.portraits ? Math.max(bar.portraits[i].displayWidth, bar.portraits[i].displayHeight) : 0,
        })))((scene as unknown as { hud: { bar: never } }).hud.bar),
      css: box.width / api.game.scale.width,
    };
  });
}

test.use({ deviceScaleFactor: 2, hasTouch: true, isMobile: true });

for (const phone of PHONES) {
  for (const board of BOARDS_3D) {
    test(`${phone.name}, ${board}: the board fills the width and no control is over a cell or a safe area`, async ({ page }) => {
      await open(page, phone, `&board=${board}`);
      const m = await measure(page);
      expect(m.floating).toBe(true);
      // The canvas fills the page inside the safe areas; the scene is behind the whole page.
      const { width, height } = phone.viewport, safe = phone.safe;
      expect(m.canvas.x).toBeGreaterThanOrEqual(safe.left - 0.5);
      expect(m.canvas.x + m.canvas.width).toBeLessThanOrEqual(width - safe.right + 0.5);
      expect(m.canvas.y + m.canvas.height).toBeLessThanOrEqual(height - safe.bottom + 0.5);
      expect(m.canvas.width).toBeGreaterThan(width - safe.left - safe.right - 2);
      expect(m.drawn.x).toBeLessThanOrEqual(0.5);
      expect(m.drawn.y).toBeLessThanOrEqual(0.5);
      expect(m.drawn.x + m.drawn.width).toBeGreaterThanOrEqual(width - 0.5);
      expect(m.drawn.y + m.drawn.height).toBeGreaterThanOrEqual(height - 0.5);
      // The board's near row spans the canvas (its cells' squares, a little inside the board's own edge).
      const left = Math.min(...m.cells.map((c) => c.x)), right = Math.max(...m.cells.map((c) => c.x + c.width));
      expect(left).toBeGreaterThanOrEqual(0);
      expect(right).toBeLessThanOrEqual(m.width);
      expect((right - left) / m.width).toBeGreaterThan(0.9); // the board is drawn at 0.95 of the width, for room at the top
      // Every cell is on the part of the canvas the board is played on, and no control is over one.
      const controls = Object.entries(m.rects);
      expect(controls.map(([key]) => key)).toEqual(expect.arrayContaining(['gold', 'startWave', 'speed', 'special', 'mute', 'pause', 'bar:longbow', 'bar:firepot',
        'plate:stats', 'plate:corner', 'plate:towers', 'plate:wave', 'plate:next']));
      for (const cell of m.cells) {
        expect(cell.y).toBeGreaterThanOrEqual(0);
        expect(cell.y + cell.height).toBeLessThanOrEqual(m.rects['plate:towers'].y + 0.5);
        for (const [key, rect] of controls) expect(overlap(cell, rect), `${key} over a cell`).toBe(false);
      }
      // Every control is on the canvas, so inside the safe areas.
      for (const [key, rect] of controls) {
        expect(rect.x, key).toBeGreaterThanOrEqual(0);
        expect(rect.y, key).toBeGreaterThanOrEqual(0);
        expect(rect.x + rect.width, key).toBeLessThanOrEqual(m.width);
        expect(rect.y + rect.height, key).toBeLessThanOrEqual(m.height);
      }
      // The tower cards are in the bottom left corner and the wave controls in the bottom right; the middle of the bottom edge is clear.
      expect(m.rects['bar:firepot'].x + m.rects['bar:firepot'].width).toBeLessThan(m.width / 2);
      expect(m.rects.special.x).toBeGreaterThan(m.width / 2);
      expect(m.rects.special.x - (m.rects['bar:firepot'].x + m.rects['bar:firepot'].width)).toBeGreaterThan(m.width * 0.25);
      // The stats are in the top left corner, mute and pause in the top right, and the "Next" tag between the two bottom plates.
      expect(m.rects['plate:stats'].x + m.rects['plate:stats'].width).toBeLessThan(m.width * 0.17);
      expect(m.rects.mute.x).toBeGreaterThan(m.width * 0.83);
      expect(m.rects['plate:next'].x).toBeGreaterThan(m.rects['plate:towers'].x + m.rects['plate:towers'].width);
      expect(m.rects['plate:next'].x + m.rects['plate:next'].width).toBeLessThan(m.rects['plate:wave'].x);
      // A tall figure on the far row stands clear of the corner plates.
      for (const figure of m.figures) for (const key of ['plate:stats', 'plate:corner']) expect(overlap(figure, m.rects[key]), `a far-row figure behind ${key}`).toBe(false);
      // Everything tapped is at least 44 CSS px on its smaller side; Start Wave is the largest of the wave controls.
      const side = (key: string) => Math.min(m.rects[key].width, m.rects[key].height) * m.css;
      for (const key of ['mute', 'pause', 'special', 'startWave', 'speed', ...Object.keys(m.rects).filter((name) => name.startsWith('bar:'))]) expect(side(key), key).toBeGreaterThanOrEqual(44);
      const area = (key: string) => m.rects[key].width * m.rects[key].height;
      expect(area('startWave')).toBeGreaterThan(1.4 * area('special'));
      expect(area('startWave')).toBeGreaterThan(1.4 * area('speed'));
      // Each tower card shows its price, and a picture more than half the card's height.
      for (const card of m.cards) {
        expect(card.price).toMatch(/^\d+$/);
        expect(card.art).toBeGreaterThan(0.5 * m.rects['bar:musketeer'].height);
      }
    });
  }

  test(`${phone.name}: taps build on the far and near rows, and every panel opens on the canvas`, async ({ page }) => {
    // The project draws in software, about a frame a second at this size, and every tap waits for a frame.
    test.setTimeout(360_000);
    // The scenario with all six towers: it also has a Special to open.
    await open(page, phone, '&towers=all');
    const far = { col: 12, row: 0 }, near = { col: 14, row: 14 };
    await tap(page, 'bar:longbow');
    for (const cell of [far, near]) {
      // The first tap shows the tower on the cell; the second places it.
      await tapCell(page, cell);
      await tapCell(page, cell);
    }
    expect((await page.evaluate(() => window.__tarpit!.state!().towers.map((tower) => tower.cell))).sort((a, b) => a.row - b.row)).toEqual([far, near]);
    await page.keyboard.press('Escape');
    const size = await page.evaluate(() => ({ width: window.__tarpit!.game.scale.width, height: window.__tarpit!.game.scale.height }));
    const onCanvas = (rects: Record<string, Rect>, prefix: string) => {
      const found = Object.entries(rects).filter(([key]) => key.startsWith(prefix));
      expect(found.length, prefix).toBeGreaterThan(0);
      for (const [key, r] of found) {
        expect(r.x, key).toBeGreaterThanOrEqual(0);
        expect(r.y, key).toBeGreaterThanOrEqual(0);
        expect(r.x + r.width, key).toBeLessThanOrEqual(size.width);
        expect(r.y + r.height, key).toBeLessThanOrEqual(size.height);
      }
      return Object.fromEntries(found);
    };
    const rects = () => page.evaluate(() => window.__tarpit!.uiRects() as Record<string, Rect>);
    // The tower panel, for a tower on the far row and one on the near row.
    for (const cell of [far, near]) {
      await tapCell(page, cell);
      await page.waitForFunction(() => window.__tarpit!.uiRects()['panel:close'] !== undefined);
      onCanvas(await rects(), 'panel:');
      await tap(page, 'panel:close');
      await page.waitForFunction(() => window.__tarpit!.uiRects()['panel:close'] === undefined);
    }
    // The Special menu (it opens with a charge in hand and a wave under way).
    await page.evaluate(() => {
      window.__tarpit!.startWave!();
      window.__tarpit!.step!(30);
    });
    await tap(page, 'special');
    await page.evaluate(() => window.__tarpit!.step!(1));
    const special = await page.evaluate(() => ({ menu: window.__tarpit!.ui!().special.menuOpen, phase: window.__tarpit!.state!().phase, charges: window.__tarpit!.state!().specialCharges }));
    expect(special, JSON.stringify(special)).toMatchObject({ menu: true });
    await page.waitForFunction(() => Object.keys(window.__tarpit!.uiRects()).some((key) => key.startsWith('special:')));
    onCanvas(await rects(), 'special:');
    await tap(page, 'special');
    // Pause.
    await tap(page, 'pause');
    await page.waitForFunction(() => window.__tarpit!.uiRects()['pause:resume'] !== undefined);
    onCanvas(await rects(), 'pause:');
    await tap(page, 'pause:resume');
    await page.waitForFunction(() => window.__tarpit!.uiRects()['pause:resume'] === undefined);
    // The reward cards, and the reward once it is held: beside the status plate's readouts, not over them.
    await page.evaluate(() => {
      (window.__tarpit!.game.scene.getScene('game') as unknown as { state: { pendingBoon: unknown } }).state.pendingBoon = { wave: 5, options: ['longBarrels', 'keenArrows', 'warChest'] };
      window.__tarpit!.step!(1);
    });
    await page.waitForFunction(() => window.__tarpit!.uiRects()['reward:keenArrows'] !== undefined);
    onCanvas(await rects(), 'reward:');
    await tap(page, 'reward:keenArrows');
    await page.waitForFunction(() => window.__tarpit!.uiRects()['boon:keenArrows'] !== undefined);
    const held = await rects();
    const boon = onCanvas(held, 'boon:')['boon:keenArrows'];
    for (const [key, rect] of Object.entries(held)) if (key !== 'boon:keenArrows') expect(overlap(boon, rect), `the held reward over ${key}`).toBe(false);
    // It is over no cell either.
    const cells = (await measure(page)).cells;
    for (const cell of cells) expect(overlap(cell, boon), 'the held reward over a cell').toBe(false);
  });
}

// Milestone 70: on the Pass every kind of cell takes a tap in the floating layout too: the raised crest's
// steps and middle, the shelf, the tarn's shores and the gorge's bank. Nothing on the Pass hides a cell.
for (const phone of PHONES) {
  test(`${phone.name}, pass: taps build on each kind of cell`, async ({ page }) => {
    test.setTimeout(360_000);
    await open(page, phone, '&board=pass');
    expect(await page.evaluate(() => window.__tarpit!.look3d!()!)).toMatchObject({ hiders: 0, hiddenCells: 0 });
    const cells = [...BOARD_CELLS.pass, ...PASS_TAPS];
    await page.evaluate(() => window.__tarpit!.cheatGold!());
    await tap(page, 'bar:longbow');
    for (const cell of cells) {
      await tapCell(page, cell);
      await tapCell(page, cell);
    }
    const built = await page.evaluate(() => window.__tarpit!.state!().towers.map((tower) => tower.cell));
    const order = (a: { col: number; row: number }, b: { col: number; row: number }) => a.col - b.col || a.row - b.row;
    expect(built.sort(order)).toEqual([...cells].sort(order));
  });
}

test('without ?layout=a a phone on its side keeps the letterboxed layout', async ({ page }) => {
  await page.setViewportSize(PHONES[1].viewport);
  await openLook3d(page, 'test=1&ui=new');
  const m = await measure(page);
  expect(m.floating).toBe(false);
  expect({ width: m.width, height: m.height }).toEqual({ width: 960, height: 676 });
});

test('a tablet and a desktop keep the letterboxed layout with ?layout=a', async ({ page }) => {
  for (const viewport of [{ width: 1024, height: 768 }, { width: 1280, height: 800 }]) {
    await page.setViewportSize(viewport);
    await openLook3d(page, 'test=1&ui=new&layout=a');
    const m = await measure(page);
    expect(m.floating, `${viewport.width} x ${viewport.height}`).toBe(false);
    expect({ width: m.width, height: m.height }).toEqual({ width: 960, height: 676 });
  }
});

test('the old interface, and portrait, are not floated by ?layout=a', async ({ page }) => {
  await page.setViewportSize(PHONES[1].viewport);
  await openLook3d(page, 'test=1&layout=a');
  expect((await measure(page)).floating).toBe(false);
  await page.setViewportSize({ width: 390, height: 844 });
  await openLook3d(page, 'test=1&ui=new&layout=a');
  expect((await measure(page)).floating).toBe(false);
});

test('floating: a slow device loses bloom and the grade before the full setting', async ({ page }) => {
  // Live play (no test mode), the processor held to a quarter of its speed, as look3d-part-a.spec.ts does for the letterboxed layout.
  const client = await page.context().newCDPSession(page);
  await page.setViewportSize(PHONES[1].viewport);
  await page.goto('/?look=3d&ui=new&layout=a');
  await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 60_000 });
  expect(await page.evaluate(() => window.__tarpit!.look3d!()!)).toMatchObject({ quality: 'full', graded: true });
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as unknown as { seen: string[] }).seen = seen;
    setInterval(() => {
      const view = window.__tarpit!.look3d!()!, now = `${view.quality}${view.graded ? ' graded' : ''}`;
      if (seen[seen.length - 1] !== now) seen.push(now);
    }, 250);
  });
  await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.waitForFunction(() => window.__tarpit!.look3d!()!.quality === 'light', undefined, { timeout: 90_000, polling: 1000 });
  await client.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual(['full graded', 'full', 'light']);
});
