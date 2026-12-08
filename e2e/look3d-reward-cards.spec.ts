import { expect, test, type Page } from '@playwright/test';
import { BOONS, type BoonId } from '../src/sim';
import { openLook3d } from './look3d';

// Milestone 74: the reward cards of the new interface. On every page size,
// both ways up, in both review versions (?rewards=a, ?rewards=b), each card
// shows its reward's name and what it does, inside the card; a touch device
// shows no keyboard key boxes, and with a keyboard every box has its letter.
// The panel is opened with chosen rewards by setting the scene's
// state.pendingBoon in test mode (?test=1) and drawing a frame, as
// look3d-floating.spec.ts does. This file runs in the look3d project, so it
// sets the page's size and touch itself.

type Rect = { x: number; y: number; width: number; height: number };
interface Page3d { name: string; viewport: { width: number; height: number }; safe?: { left: number; right: number; bottom: number } }

const TOUCH_PAGES: Page3d[] = [
  { name: 'iPhone 844 x 390 inside its safe areas', viewport: { width: 844, height: 390 }, safe: { left: 47, right: 47, bottom: 21 } },
  { name: '844 x 390', viewport: { width: 844, height: 390 } },
  { name: 'Safari 844 x 340', viewport: { width: 844, height: 340 } },
  { name: 'Safari 782 x 360', viewport: { width: 782, height: 360 } },
  { name: '667 x 375', viewport: { width: 667, height: 375 } },
  { name: 'upright 390 x 844', viewport: { width: 390, height: 844 } },
  { name: 'tablet 1280 x 800', viewport: { width: 1280, height: 800 } },
];
const KEYBOARD_PAGES: Page3d[] = [
  { name: '844 x 390', viewport: { width: 844, height: 390 } },
  { name: '667 x 375', viewport: { width: 667, height: 375 } },
  { name: 'upright 390 x 844', viewport: { width: 390, height: 844 } },
  { name: '1280 x 800', viewport: { width: 1280, height: 800 } },
];

/** Every reward that can be offered, three to a panel. */
const ALL = Object.keys(BOONS) as BoonId[];
const OFFERS = [ALL.slice(0, 3), ALL.slice(3, 6), ALL.slice(6, 9)];
const inside = (outer: Rect, inner: Rect) => inner.x >= outer.x - 0.5 && inner.y >= outer.y - 0.5 &&
  inner.x + inner.width <= outer.x + outer.width + 0.5 && inner.y + inner.height <= outer.y + outer.height + 0.5;
const overlap = (a: Rect, b: Rect) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

async function open(page: Page, p: Page3d, style: 'a' | 'b'): Promise<void> {
  await page.setViewportSize(p.viewport);
  if (p.safe) {
    await page.addInitScript((safe) => {
      const css = document.createElement('style');
      css.textContent = `#game{left:${safe.left}px !important;right:${safe.right}px !important;bottom:${safe.bottom}px !important}`;
      document.addEventListener('DOMContentLoaded', () => document.head.append(css));
    }, p.safe);
  }
  await openLook3d(page, `test=1&ui=new&layout=a&rewards=${style}`);
}

/** Open the panel with these rewards and read what each card shows, in canvas px. */
function readPanel(page: Page, offer: BoonId[]) {
  return page.evaluate((offer) => {
    const t = window.__tarpit!;
    type Text = { text: string; visible: boolean; alpha: number; getBounds(): { x: number; y: number; width: number; height: number } };
    const scene = t.game.scene.getScene('game') as unknown as {
      state: { pendingBoon: unknown };
      reward: {
        style: string; title: Text; keys: { text: Text; box: Rect }[];
        cards: { name: Text; effect: Text; keyMark: { visible: boolean; commandBuffer: unknown[] }; keyText: Text }[];
      };
      layout: { width: number; height: number; frame?: Rect };
    };
    type Rect = { x: number; y: number; width: number; height: number };
    scene.state.pendingBoon = { wave: 15, options: offer };
    t.step!(0);
    const rects = t.uiRects() as Record<string, Rect>;
    const bounds = (text: Text) => { const b = text.getBounds(); return { x: b.x, y: b.y, width: b.width, height: b.height }; };
    const { reward } = scene;
    return {
      style: reward.style,
      floating: !!scene.layout.frame,
      canvas: { x: 0, y: 0, width: scene.layout.width, height: scene.layout.height },
      title: { text: reward.title.text, visible: reward.title.visible, box: bounds(reward.title) },
      cards: offer.map((id, i) => {
        const card = reward.cards[i];
        return {
          id, rect: rects[`reward:${id}`],
          name: { text: card.name.text, visible: card.name.visible, box: bounds(card.name) },
          effect: { text: card.effect.text, visible: card.effect.visible, box: bounds(card.effect) },
          // A key's box is drawn when its mark is visible and has drawing in it.
          keyDrawn: card.keyMark.visible && card.keyMark.commandBuffer.length > 0,
          key: { text: card.keyText.text, visible: card.keyText.visible, box: bounds(card.keyText) },
        };
      }),
      keys: reward.keys.map(({ text, box }) => ({ text: text.text, visible: text.visible, bounds: bounds(text), box })),
      controls: Object.entries(rects).filter(([key]) => !key.startsWith('reward:')),
    };
  }, offer);
}

async function checkPanels(page: Page, style: 'a' | 'b', keyboard: boolean): Promise<void> {
  for (const offer of OFFERS) {
    const panel = await readPanel(page, offer);
    expect(panel.style).toBe(style);
    expect(panel.title.visible && panel.title.text.length > 0, 'the title shows').toBe(true);
    for (const card of panel.cards) {
      const where = `${card.id} (${offer.join(', ')})`;
      expect(card.rect, `${where} has a card`).toBeDefined();
      expect(inside(panel.canvas, card.rect), `${where} card on the canvas`).toBe(true);
      expect(overlap(card.rect, panel.title.box), `${where} card under the title`).toBe(false);
      for (const part of [card.name, card.effect]) {
        expect(part.visible && part.text.length > 0, `${where} shows “${part.text}”`).toBe(true);
        expect(inside(card.rect, part.box), `${where} “${part.text}” inside its card`).toBe(true);
      }
      if (keyboard) {
        expect(card.keyDrawn, `${where} key box drawn`).toBe(true);
        expect(card.key.visible && card.key.text.length > 0, `${where} key letter shown`).toBe(true);
        expect(overlap(card.key.box, card.name.box) || overlap(card.key.box, card.effect.box), `${where} key over the text`).toBe(false);
      } else {
        expect(card.keyDrawn, `${where} key box on a touch device`).toBe(false);
        expect(card.key.visible, `${where} key letter on a touch device`).toBe(false);
      }
      // The cards are clear of the controls behind them.
      for (const [key, rect] of panel.controls) expect(overlap(card.rect, rect), `${where} card over ${key}`).toBe(false);
    }
    for (const [i, a] of panel.cards.entries()) {
      for (const b of panel.cards.slice(i + 1)) expect(overlap(a.rect, b.rect), `${a.id} and ${b.id} overlap`).toBe(false);
    }
    // Never a key box without its letter: every key listed shows its letter inside its box.
    expect(panel.keys.length).toBe(keyboard ? 3 : 0);
    for (const key of panel.keys) {
      expect(key.visible && key.text.length > 0, `key “${key.text}” shown`).toBe(true);
      expect(inside(key.box, key.bounds), `key “${key.text}” inside its box`).toBe(true);
    }
  }
}

test.describe('touch', () => {
  test.use({ deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  for (const style of ['a', 'b'] as const) {
    for (const p of TOUCH_PAGES) {
      test(`version ${style.toUpperCase()}, ${p.name}: every reward says what it does and no key box shows`, async ({ page }) => {
        await open(page, p, style);
        await checkPanels(page, style, false);
      });
    }
  }
});

test.describe('keyboard', () => {
  test.use({ deviceScaleFactor: 1, hasTouch: false, isMobile: false });
  for (const style of ['a', 'b'] as const) {
    for (const p of KEYBOARD_PAGES) {
      test(`version ${style.toUpperCase()}, ${p.name}: every reward says what it does and each key box has its letter`, async ({ page }) => {
        await open(page, p, style);
        await checkPanels(page, style, true);
      });
    }
  }
});

/** The overlay the new interface draws its controls on, read at page point (x, y). */
function inkAt(page: Page, x: number, y: number) {
  return page.evaluate(({ x, y }) => {
    const ink = document.querySelector<HTMLCanvasElement>('canvas[data-interface-ink]')!;
    const box = ink.getBoundingClientRect();
    const px = ink.getContext('2d')!.getImageData(Math.round((x - box.left) * ink.width / box.width), Math.round((y - box.top) * ink.height / box.height), 1, 1).data;
    return [px[0], px[1], px[2]];
  }, { x, y });
}

for (const style of ['a', 'b'] as const) {
  test(`version ${style.toUpperCase()}: a card held down looks pressed, and picks its reward when let go`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 844, height: 390 } });
    const page = await context.newPage();
    await openLook3d(page, `test=1&ui=new&layout=a&rewards=${style}`);
    const card = (await readPanel(page, OFFERS[0])).cards[1];
    const points = await page.evaluate((r) => {
      const t = window.__tarpit!;
      // The middle of the card, and a point on its parchment near its lower right corner.
      return { press: t.canvasToPage(r.x + r.width / 2, r.y + r.height / 2), sheet: t.canvasToPage(r.x + r.width - 34, r.y + r.height - 24) };
    }, card.rect);
    await page.mouse.move(points.press.x, points.press.y);
    const up = await inkAt(page, points.sheet.x, points.sheet.y);
    await page.mouse.down();
    await page.evaluate(() => new Promise(requestAnimationFrame));
    const down = await inkAt(page, points.sheet.x, points.sheet.y);
    expect(Math.max(...up.map((c, i) => Math.abs(c - down[i]))), `parchment ${up} pressed ${down}`).toBeGreaterThan(8);
    await page.mouse.up();
    expect(await page.evaluate(() => window.__tarpit!.state!().boons)).toEqual([card.id]);
    await context.close();
  });
}

test('a touch device shows the keys once a key is pressed', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await openLook3d(page, 'test=1&ui=new&layout=a');
  expect((await readPanel(page, OFFERS[0])).keys).toHaveLength(0);
  // A key that picks nothing (Shift) shows the keys and leaves the panel up.
  await page.keyboard.press('Shift');
  const panel = await readPanel(page, OFFERS[0]);
  expect(panel.keys.map(key => key.text)).toEqual(['1', '2', '3']);
  for (const card of panel.cards) expect(card.keyDrawn && card.key.visible).toBe(true);
  await context.close();
});
