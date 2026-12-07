import { expect, test, type Page } from '@playwright/test';
import { openLook3d } from './look3d';

// Verifier (milestone 70b): the floating layout's Layout3d.onMap now also holds a tap on a slab above the map box.
// It must not hold a point of any control, and must hold no point above the box that is not on a slab.
const PHONES = [
  { name: '844 x 390', viewport: { width: 844, height: 390 }, safe: { left: 47, right: 47, bottom: 21 } },
  { name: '782 x 360', viewport: { width: 782, height: 360 }, safe: { left: 0, right: 0, bottom: 0 } },
  { name: '844 x 300', viewport: { width: 844, height: 300 }, safe: { left: 47, right: 47, bottom: 21 } },
];

async function open(page: Page, phone: (typeof PHONES)[number], query: string): Promise<void> {
  await page.setViewportSize(phone.viewport);
  await page.addInitScript((safe) => {
    const style = document.createElement('style');
    style.textContent = `#game{left:${safe.left}px !important;right:${safe.right}px !important;bottom:${safe.bottom}px !important}`;
    document.addEventListener('DOMContentLoaded', () => document.head.append(style));
  }, phone.safe);
  await openLook3d(page, `test=1&ui=new&layout=a${query}`);
}

test.use({ deviceScaleFactor: 2, hasTouch: true, isMobile: true });

for (const phone of PHONES) {
  for (const board of ['pass', 'meadow']) {
    test(`${phone.name}, ${board}: onMap above the box`, async ({ page }) => {
      test.setTimeout(120_000);
      await open(page, phone, `&board=${board}`);
      const r = await page.evaluate(() => {
        const api = window.__tarpit!;
        type Rect = { x: number; y: number; width: number; height: number };
        const scene = api.game.scene.getScene('game') as unknown as {
          boardLayout: { width: number; height: number; map: Rect; onMap(x: number, y: number): boolean; cellAt(x: number, y: number): unknown; slabAt?(p: { x: number; y: number }): unknown };
        };
        const L = scene.boardLayout;
        const rects = Object.entries(api.uiRects() as Record<string, Rect>);
        let aboveOn = 0, aboveOnNoSlab = 0, aboveCells = 0, controlOnMapAbove = 0, controlCellAbove = 0, belowDiff = 0;
        const hits: string[] = [];
        for (let y = 0; y < L.height; y += 1) for (let x = 0; x < L.width; x += 1) {
          const on = L.onMap(x, y), cell = L.cellAt(x, y), slab = L.slabAt ? L.slabAt({ x, y }) : null;
          const ctl = rects.find(([, r]) => x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height);
          if (y < L.map.y) {
            if (on) { aboveOn++; if (!slab) aboveOnNoSlab++; }
            if (cell) aboveCells++;
            if (ctl && on) { controlOnMapAbove++; if (hits.length < 5) hits.push(ctl[0] + '@' + x + ',' + y); }
            if (ctl && cell) controlCellAbove++;
          }
        }
        return { map: L.map, aboveOn, aboveOnNoSlab, aboveCells, controlOnMapAbove, controlCellAbove, hits, controls: rects.map(([k, rc]) => k + ':' + Math.round(rc.x) + ',' + Math.round(rc.y) + ',' + Math.round(rc.width) + 'x' + Math.round(rc.height)).join(' ') };
      });
      console.log(JSON.stringify({ phone: phone.name, board, ...r }));
      expect(r.aboveOnNoSlab).toBe(0);
      if (board !== 'pass') expect(r.aboveOn).toBe(0);
      expect(r.controlOnMapAbove, JSON.stringify(r.hits)).toBe(0);
    });
  }
}
