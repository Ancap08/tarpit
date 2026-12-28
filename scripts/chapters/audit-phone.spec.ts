import { expect, test, type Locator, type Page } from '@playwright/test';
import { api, press } from '../../e2e/campaign';
import { onScreen } from '../../e2e/campaignScreens';
import { collectTexts, measureContrast, type TextRecord } from '../../e2e/m55cAudit';
import { CHAPTER_TEXT } from '../../src/game/names';

interface Box { x: number; y: number; w: number; h: number }
type PaintedText = Pick<TextRecord, 'text' | 'fs' | 'bold' | 'contrast'>;
interface DomText extends PaintedText, Box { rgb: number[] }

test.use({ reducedMotion: 'reduce' });

const screens = [
  { act: 5, first: 36, level: 37, name: CHAPTER_TEXT.market.name, picks: ['#cannon', '#longbow'] },
  { act: 6, first: 46, level: 49, name: CHAPTER_TEXT.bonfire.name, picks: ['#forward', '#reverse'] },
  { act: 7, first: 56, level: 62, name: CHAPTER_TEXT.refund.name, picks: ['#upper', '#lower'] },
];

const contrastFloor = (text: PaintedText) => text.fs >= 24 || (text.bold && text.fs >= 18.66) ? 3 : 4.5;

function checkBounds(page: Page, name: string, targets: Record<string, Box>, texts: (Box & { text: string })[]) {
  const { width, height } = page.viewportSize()!;
  const epsilon = 0.5;
  const outside = ({ x, y, w, h }: Box) =>
    x < -epsilon || y < -epsilon || x + w > width + epsilon || y + h > height + epsilon;
  const controls = Object.entries(targets);
  expect.soft(controls.filter(([, r]) => Math.min(r.w, r.h) < 43.95).map(([key, r]) =>
    `${key} (${r.w.toFixed(1)} × ${r.h.toFixed(1)})`), `${name}: controls below 44 CSS px`).toEqual([]);
  expect.soft(controls.filter(([, r]) => outside(r)).map(([key]) => key), `${name}: controls outside viewport`).toEqual([]);
  expect.soft(texts.filter(outside).map(t => t.text), `${name}: text outside viewport`).toEqual([]);
  const overlap = controls.flatMap(([label, a], i) => controls.slice(i + 1).flatMap(([other, b]) =>
    Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > epsilon &&
    Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > epsilon ? [`${label} / ${other}`] : []));
  expect.soft(overlap, `${name}: overlapping controls`).toEqual([]);
}

function checkContrast(name: string, texts: PaintedText[]) {
  const low = texts.filter(t => t.contrast !== undefined && t.contrast < contrastFloor(t))
    .map(t => `${t.text} (${t.contrast!.toFixed(2)}:1, needs ${contrastFloor(t)}:1)`);
  expect.soft(low, `${name}: text contrast`).toEqual([]);
  expect.soft(texts.filter(t => t.contrast !== undefined).length, `${name}: rendered text samples`).toBeGreaterThan(0);
}

async function auditMap(page: Page, decoder: Page, name: string, first: number) {
  const { texts, targets } = await collectTexts(page);
  const controls = Object.fromEntries(Object.entries(targets)
    .filter(([key]) => /^title:(stop:|act:|back$)/.test(key)));
  const stops = Object.keys(controls).filter(key => key.startsWith('title:stop:'));
  expect(stops).toEqual(Array.from({ length: 10 }, (_, i) => `title:stop:${first + i}`));
  expect(Object.keys(controls).filter(key => key.startsWith('title:act:'))).toHaveLength(4);
  expect(texts.some(t => t.text === name)).toBe(true);
  checkBounds(page, name, controls, texts);
  const dpr = await page.evaluate(() => devicePixelRatio);
  checkContrast(name, await measureContrast(page, decoder, texts, dpr));
}

async function domLayout(root: Locator, sections: string) {
  return root.evaluate(async (root, sections) => {
    await document.fonts.ready;
    const frame = window.frameElement?.getBoundingClientRect();
    const position = (r: DOMRect): Box => ({
      x: r.x + (frame?.left ?? 0), y: r.y + (frame?.top ?? 0), w: r.width, h: r.height,
    });
    const targets: Record<string, Box> = {};
    const texts: DomText[] = [];
    const clipped: string[] = [];
    for (const section of root.querySelectorAll(sections)) {
      for (const button of section.querySelectorAll('button:enabled')) {
        if (!button.checkVisibility({ visibilityProperty: true }) || button.closest('[inert]')) continue;
        const key = button.id || button.getAttribute('aria-label') || button.textContent?.trim();
        if (key) targets[key] = position(button.getBoundingClientRect());
      }
      const walker = document.createTreeWalker(section, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node.textContent?.trim();
        const label = node.parentElement!;
        if (!text || !label.checkVisibility({ visibilityProperty: true }) || label.closest(':disabled,[aria-hidden=true]')) continue;
        const style = getComputedStyle(label);
        const rgb = (style.color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
        const range = new Range();
        range.selectNodeContents(node);
        const button = label.closest('button')?.getBoundingClientRect();
        for (const rect of range.getClientRects()) {
          if (!rect.width || !rect.height) continue;
          if (button && (rect.left < button.left - 0.5 || rect.right > button.right + 0.5 ||
                         rect.top < button.top - 0.5 || rect.bottom > button.bottom + 0.5)) clipped.push(text);
          texts.push({
            ...position(rect), text, rgb, fs: parseFloat(style.fontSize), bold: Number(style.fontWeight) >= 700,
          });
        }
      }
    }
    return { targets, texts, clipped };
  }, sections);
}

/** Like the canvas audit, sample the painted surface beneath the visible text. */
async function domContrast(page: Page, decoder: Page, root: Locator, texts: DomText[]) {
  const dpr = await page.evaluate(() => devicePixelRatio);
  const full = (await page.screenshot()).toString('base64');
  await root.evaluate(root => {
    const style = document.createElement('style');
    style.id = 'audit-hide-ink';
    style.textContent = '* { -webkit-text-fill-color: transparent !important; text-shadow: none !important; }';
    root.append(style);
  });
  let bare: string;
  try {
    bare = (await page.screenshot()).toString('base64');
  } finally {
    await root.evaluate(root => root.querySelector('#audit-hide-ink')?.remove());
  }
  return decoder.evaluate(async ({ full, bare, dpr, texts }) => {
    async function pixels(png: string) {
      const blob = await (await fetch('data:image/png;base64,' + png)).blob();
      const bmp = await createImageBitmap(blob);
      const ctx = new OffscreenCanvas(bmp.width, bmp.height).getContext('2d')!;
      ctx.drawImage(bmp, 0, 0);
      const result = ctx.getImageData(0, 0, bmp.width, bmp.height);
      bmp.close();
      return result;
    }
    function lum([r, g, b]: number[]) {
      const linear = (c: number) => c <= 10.31475 ? c / (255 * 12.92) : ((c / 255 + 0.055) / 1.055) ** 2.4;
      return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
    }
    const [ink, paper] = await Promise.all([pixels(full), pixels(bare)]);
    return texts.map(t => {
      const values: number[] = [];
      const fg = lum(t.rgb);
      const distance = (a: number[], b: number[]) => a.reduce((sum, c, index) => sum + Math.abs(c - b[index]), 0);
      for (let y = Math.max(0, Math.floor(t.y * dpr)); y < Math.min(ink.height, Math.ceil((t.y + t.h) * dpr)); y++) {
        for (let x = Math.max(0, Math.floor(t.x * dpr)); x < Math.min(ink.width, Math.ceil((t.x + t.w) * dpr)); x++) {
          const i = (y * ink.width + x) * 4;
          const painted = Array.from(ink.data.subarray(i, i + 3));
          const base = Array.from(paper.data.subarray(i, i + 3));
          // Ignore background changes and the outer antialiasing of the glyph.
          if (distance(painted, base) <= 6 || distance(painted, t.rgb) >= distance(base, t.rgb) / 2) continue;
          const bg = lum(base);
          values.push((Math.max(bg, fg) + 0.05) / (Math.min(bg, fg) + 0.05));
        }
      }
      values.sort((a, b) => a - b);
      return { ...t, contrast: values.length >= 3 ? values[Math.floor(values.length * 0.05)] : undefined };
    });
  }, { full, bare, dpr, texts });
}

async function auditDom(page: Page, decoder: Page, root: Locator, scope: string, name: string, controls: string[]) {
  const { targets, texts, clipped } = await domLayout(root, scope);
  for (const id of controls) expect(targets[id], `${name}: expected button #${id}`).toBeDefined();
  checkBounds(page, name, targets, texts);
  expect.soft(clipped, `${name}: labels extending beyond a button`).toEqual([]);
  const measured = await domContrast(page, decoder, root, texts);
  const sampled = new Set(measured.filter(t => t.contrast !== undefined).map(t => t.text));
  expect.soft([...new Set(texts.map(t => t.text))].filter(text => !sampled.has(text)),
    `${name}: visible labels without a contrast sample`).toEqual([]);
  checkContrast(name, measured);
}

for (const height of [844, 656]) {
  test(`chapter maps, intros and controls at 390×${height}`, async ({ page, context }) => {
    await page.setViewportSize({ width: 390, height });
    const decoder = await context.newPage();
    await decoder.goto('about:blank');
    await page.goto('/?test=1&owner=1&chapter=market&ui=new');
    await onScreen(page, 'levelMap');

    const frame = page.frameLocator('iframe#chapter');
    const root = frame.locator('html');
    for (const { act, first, level, name, picks } of screens) {
      await test.step(name, async () => {
        if (act !== 5) await press(page, `title:act:${act}`, true);
        await expect.poll(() => api(page, t => t.levelStops()?.[0]?.id)).toBe(first);
        await auditMap(page, decoder, name, first);
        await press(page, `title:stop:${level}`, true);
        await expect(frame.locator('#act')).toHaveText(CHAPTER_TEXT.level(level));
        const intro = frame.locator('dialog#chapter-intro:modal');
        await expect(intro).toBeVisible();
        await auditDom(page, decoder, root, '#chapter-intro', name + ' intro', ['chapter-continue']);
        await intro.locator('#chapter-continue').tap();
        await expect(intro).toBeHidden();

        const action = frame.locator('#action');
        await expect(action).toHaveAttribute('data-mode', 'start');
        for (const selector of picks) await expect(frame.locator(selector)).toBeVisible();
        const choice = frame.locator(picks[picks.length - 1]);
        await choice.tap();
        await expect(choice).toHaveAttribute('aria-pressed', 'true');
        await auditDom(page, decoder, root, 'header, footer', name + ' setup',
          ['browse', 'speed', 'pause', 'action', ...picks.map(selector => selector.slice(1)), ...(act === 5 ? [] : ['mute'])]);
        await frame.locator('#pause').tap();
        await expect(frame.locator('#curtain')).toBeVisible();
        await auditDom(page, decoder, root, '#curtain article', name + ' paused', ['resume', 'restart', 'levels']);
        await frame.locator('#levels').tap();
        await expect(page.locator('iframe#chapter')).toHaveCount(0);
        await onScreen(page, 'levelMap');
      });
    }
  });
}
