import { expect, test, type Page } from '@playwright/test';
import { openLook3d, SPIKE_CELLS } from './look3d';
import { tap, tapCell } from './phone';

// Milestone 76: the upright phone's controls in timber, brass and parchment,
// behind the review switch &upright=timber (3D look, new interface). With
// the switch the same controls are in the same places at the same sizes as
// without it, inside the canvas; none covers a cell that today's does not;
// every tap target is at least 44 CSS px and every word at least 11.1 CSS
// px, the held reward's detail at least 13. Checked in play, with a tower's
// panel open, paused, with a reward held and its detail open, and with a
// reward offered. This file runs in the look3d project, so it sets the
// phone's size and touch itself.

type Rect = { x: number; y: number; width: number; height: number };
const PHONES = [{ width: 390, height: 844 }, { width: 360, height: 640 }, { width: 430, height: 932 }];
const TAP_MIN_CSS = 44;
const TEXT_MIN_CSS = 11.1;
const DETAIL_MIN_CSS = 13;
/** Rects that are not tapped: the Gold readout (its tap is a cheat) and the build bar's tally. */
const NOT_TAPPED = new Set(['gold']);

const overlap = (a: Rect, b: Rect) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const inside = (outer: Rect, inner: Rect) => inner.x >= outer.x - 0.5 && inner.y >= outer.y - 0.5 &&
  inner.x + inner.width <= outer.x + outer.width + 0.5 && inner.y + inner.height <= outer.y + outer.height + 0.5;

test.use({ deviceScaleFactor: 2, hasTouch: true, isMobile: true });

async function open(page: Page, viewport: { width: number; height: number }, timber: boolean): Promise<void> {
  await page.setViewportSize(viewport);
  await openLook3d(page, `test=1&ui=new${timber ? '&upright=timber' : ''}`);
  await page.waitForFunction(() => window.__tarpit?.layout() === 'portrait' && window.__tarpit.uiRects()['bar:longbow'] !== undefined, undefined, { timeout: 30_000 });
}

/** Every control's rect, every cell's square, every visible word's CSS px size, in canvas px; whether the timber is on. */
function measure(page: Page) {
  return page.evaluate(() => {
    const api = window.__tarpit!;
    type Rect = { x: number; y: number; width: number; height: number };
    type Node = { type: string; visible: boolean; alpha: number; list?: Node[]; text?: string; scaleX: number; style?: { fontSize: string | number }; name: string; getBounds?(): Rect };
    const scene = api.game.scene.getScene('game') as unknown as {
      boardLayout: { width: number; height: number; cellRect(cell: { col: number; row: number }): Rect };
      hud: { m: { timber?: boolean } };
      held: { tooltip: string | null; name: Node; effect: Node };
      children: { list: Node[] };
    };
    const layout = scene.boardLayout;
    const cells: Rect[] = [];
    for (let col = 0; col < 30; col++) for (let row = 0; row < 15; row++) cells.push(layout.cellRect({ col, row }));
    const css = api.game.canvas.getBoundingClientRect().width / api.game.scale.width;
    const texts: { text: string; css: number; name: string }[] = [];
    const walk = (nodes: Node[], scale: number) => {
      for (const node of nodes) {
        if (!node.visible || node.alpha === 0) continue;
        if (node.list) walk(node.list, scale * node.scaleX);
        else if (node.type === 'Text' && node.text) texts.push({ text: node.text, name: node.name, css: parseFloat(String(node.style!.fontSize)) * node.scaleX * scale * css });
      }
    };
    walk(scene.children.list, 1);
    const detail = scene.held.tooltip === null ? [] : [scene.held.name, scene.held.effect].map(t => parseFloat(String(t.style!.fontSize)) * css);
    return {
      timber: !!scene.hud.m.timber, css, cells, texts, detail,
      canvas: { x: 0, y: 0, width: api.game.scale.width, height: api.game.scale.height },
      rects: api.uiRects() as Record<string, Rect>,
    };
  });
}

/** The states the controls are seen in. Each leaves the page in the state named. */
const STATES: { name: string; enter: (page: Page) => Promise<void> }[] = [
  { name: 'in play', enter: async (page) => {
    await page.evaluate((cells) => {
      const t = window.__tarpit!;
      for (const c of cells.slice(0, 3)) t.buildAt!(c.col, c.row, 'longbow');
      t.startWave!();
      t.step!(60 * 5);
    }, SPIKE_CELLS);
  } },
  { name: 'a tower selected', enter: async (page) => {
    await page.evaluate((c) => { window.__tarpit!.buildAt!(c.col, c.row, 'longbow'); window.__tarpit!.step!(0); }, SPIKE_CELLS[0]);
    await tapCell(page, SPIKE_CELLS[0]);
    await page.waitForFunction(() => window.__tarpit!.uiRects()['panel:sell'] !== undefined, undefined, { timeout: 10_000 });
  } },
  { name: 'paused', enter: async (page) => {
    await tap(page, 'pause');
    await page.waitForFunction(() => window.__tarpit!.uiRects()['pause:resume'] !== undefined, undefined, { timeout: 10_000 });
  } },
  { name: 'a reward held, its detail open', enter: async (page) => {
    await page.evaluate(() => { const t = window.__tarpit!; t.state!().boons = ['longBarrels', 'stickyTar']; t.step!(0); });
    await page.waitForFunction(() => window.__tarpit!.uiRects()['boon:stickyTar'] !== undefined, undefined, { timeout: 10_000 });
    await tap(page, 'boon:stickyTar');
    await page.waitForFunction(() => (window.__tarpit!.game.scene.getScene('game') as unknown as { held: { tooltip: string | null } }).held.tooltip !== null, undefined, { timeout: 10_000 });
  } },
  { name: 'a reward offered', enter: async (page) => {
    await page.evaluate(() => { const t = window.__tarpit!; t.state!().pendingBoon = { wave: 2, options: ['longBarrels', 'keenArrows', 'warChest'] }; t.step!(0); });
    await page.waitForFunction(() => window.__tarpit!.uiRects()['reward:warChest'] !== undefined, undefined, { timeout: 10_000 });
  } },
];

for (const viewport of PHONES) {
  const size = `${viewport.width} x ${viewport.height}`;

  test(`${size}: the switch keeps every control, its place and its size`, async ({ page }) => {
    await open(page, viewport, false);
    const today = await measure(page);
    await open(page, viewport, true);
    const timber = await measure(page);
    expect(today.timber, 'no timber without the switch').toBe(false);
    expect(timber.timber, 'timber with the switch').toBe(true);
    expect(Object.keys(timber.rects).sort()).toEqual(Object.keys(today.rects).sort());
    for (const [key, rect] of Object.entries(timber.rects)) {
      for (const side of ['x', 'y', 'width', 'height'] as const) expect(rect[side], `${key} ${side}`).toBeCloseTo(today.rects[key][side], 1);
    }
  });

  for (const state of STATES) {
    test(`${size}, ${state.name}: in the canvas, over no new cell, large enough to tap and to read`, async ({ page }, info) => {
      await open(page, viewport, false);
      await state.enter(page);
      const today = await measure(page);
      await open(page, viewport, true);
      await state.enter(page);
      const m = await measure(page);
      expect(m.timber).toBe(true);
      const covered = (rects: Record<string, Rect>, cells: Rect[]) => new Set(Object.entries(rects)
        .flatMap(([key, rect]) => cells.flatMap((cell, i) => overlap(cell, rect) ? [`${key}:${i}`] : [])));
      const before = covered(today.rects, today.cells);
      for (const hit of covered(m.rects, m.cells)) expect(before.has(hit), `${hit} covers a cell today's control does not`).toBe(true);
      let smallestTap = Infinity;
      for (const [key, rect] of Object.entries(m.rects)) {
        expect(inside(m.canvas, rect), `${key} inside the canvas`).toBe(true);
        if (NOT_TAPPED.has(key)) continue;
        const side = Math.min(rect.width, rect.height) * m.css;
        smallestTap = Math.min(smallestTap, side);
        expect(side, `${key} tap target in CSS px`).toBeGreaterThanOrEqual(TAP_MIN_CSS);
      }
      let smallestText = Infinity;
      for (const t of m.texts) {
        smallestText = Math.min(smallestText, t.css);
        expect(t.css, `“${t.text}” (${t.name}) in CSS px`).toBeGreaterThanOrEqual(TEXT_MIN_CSS - 0.01);
      }
      for (const px of m.detail) expect(px, 'held reward detail text in CSS px').toBeGreaterThanOrEqual(DETAIL_MIN_CSS - 0.01);
      info.annotations.push({ type: 'smallest', description: `${size} ${state.name}: tap ${smallestTap.toFixed(1)} CSS px, text ${smallestText.toFixed(1)} CSS px` });
    });
  }
}
