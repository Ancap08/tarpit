import { expect, test, type Page } from '@playwright/test';
import { openLook3d, SPIKE_CELLS } from './look3d';
import { collectTexts, measureContrast, type TextRecord } from './m55cAudit';
import { tapCell } from './phone';

// Milestone 76: the words on the tower panel's parchment buttons, measured against the pixels actually drawn
// behind each one (m55cAudit.measureContrast), not against colour constants. Upright on the timber phone and
// sideways (layout A), in each state the panel has: the first upgrade you cannot afford,
// the two upgrade choices you can afford, the same choices you cannot (dimmed, with "Not enough gold"), and a
// tower at its top level. Every word is at least 4.5:1 (3:1 at 24 CSS px, or 18.66 bold); the title and price
// of a disabled button, a disabled state, at least 3:1. This file runs in the look3d project.

type Box = { x: number; y: number; width: number; height: number };
type Cell = { col: number; row: number };
const PAGES = [{ width: 390, height: 844, query: '' }, { width: 844, height: 390, query: '&layout=a' }];
const CELL = SPIKE_CELLS[0];

test.use({ deviceScaleFactor: 2, hasTouch: true, isMobile: true });

/** The panel's rect and its disabled buttons' rects, in page CSS px. */
function panelBoxes(page: Page) {
  return page.evaluate(() => {
    const t = window.__tarpit!;
    const toPage = (r: { x: number; y: number; width: number; height: number }) => {
      const a = t.canvasToPage(r.x, r.y), b = t.canvasToPage(r.x + r.width, r.y + r.height);
      return { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y };
    };
    type Panel = { rect: Box | null; parchment: boolean; allButtons: { isEnabled: boolean; rect: Box }[] };
    const panel = (t.game.scene.getScene('game') as unknown as { panel: Panel }).panel;
    const shown = Object.values(t.uiRects()).map(r => `${r.x},${r.y}`);
    return {
      parchment: panel.parchment,
      panel: toPage(panel.rect!),
      disabled: panel.allButtons.filter(b => !b.isEnabled && shown.includes(`${b.rect.x},${b.rect.y}`)).map(b => toPage(b.rect)),
    };
  });
}

const centreIn = (t: TextRecord, b: Box) => {
  const x = t.x + t.w / 2, y = t.y + t.h / 2;
  return x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height;
};

async function audit(page: Page, decoder: Page, name: string): Promise<string[]> {
  const boxes = await panelBoxes(page);
  expect(boxes.parchment, `${name}: the panel is drawn on parchment`).toBe(true);
  const { texts } = await collectTexts(page);
  const words = texts.filter(t => centreIn(t, boxes.panel));
  const dpr = await page.evaluate(() => window.devicePixelRatio);
  const measured = await measureContrast(page, decoder, words, dpr);
  const report: string[] = [];
  for (const t of measured) {
    if ((t.glyph ?? 0) <= 3 || t.contrast === undefined) continue;
    const large = t.fs >= 24 || (t.fs >= 18.66 && t.bold);
    // A disabled button's own label: its title and price. The words under it that explain why are held to 4.5:1.
    const label = boxes.disabled.some(b => centreIn(t, b)) && t.color === '#62584a';
    const floor = large || label ? 3 : 4.5;
    report.push(`${t.text} ${t.contrast.toFixed(2)}:1 (${t.color})`);
    expect.soft(t.contrast, `${name}: “${t.text}” (${t.color}, ${t.fs.toFixed(1)} CSS px) against its button`).toBeGreaterThanOrEqual(floor);
  }
  expect(measured.length, `${name}: found the panel's words`).toBeGreaterThan(3);
  return report;
}

async function open(page: Page, setup: (cell: Cell) => void, ready: string): Promise<void> {
  await page.evaluate(setup, CELL);
  await tapCell(page, CELL);
  await page.waitForFunction(key => !!window.__tarpit!.uiRects()[key], ready, { timeout: 10_000 });
  // The panel slides in on the real clock; measure it where it comes to rest.
  await page.waitForFunction(() => {
    const t = window.__tarpit!;
    const r = t.uiRects()['panel:close'];
    const w = window as unknown as { __panelAt?: string };
    const at = `${r.x},${r.y}`;
    const still = w.__panelAt === at;
    w.__panelAt = at;
    return still;
  }, undefined, { timeout: 10_000, polling: 200 });
}

async function close(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__tarpit!.uiRects()['panel:close'], undefined, { timeout: 10_000 });
}

for (const size of PAGES) {
  test(`${size.width} x ${size.height}: the tower panel's words against their parchment, every state`, async ({ page, context }, info) => {
    test.setTimeout(120_000);
    const decoder = await context.newPage();
    await decoder.goto('about:blank');
    await page.setViewportSize({ width: size.width, height: size.height });
    await openLook3d(page, `test=1&ui=new${size.query}`);
    await page.waitForFunction(() => window.__tarpit!.uiRects()['bar:longbow'] !== undefined, undefined, { timeout: 30_000 });
    // The review scenario caps towers at level 2; lift the cap so the level-3 choices and the top level show.
    await page.evaluate((c) => {
      const t = window.__tarpit!, s = t.state!();
      s.level = { ...s.level!, maxTowerLevel: 3 };
      s.gold = 900;
      t.buildAt!(c.col, c.row, 'longbow');
      s.gold = 0;
      t.step!(0);
    }, CELL);
    const results: string[] = [];
    await open(page, () => {}, 'panel:upgrade');
    results.push(...await audit(page, decoder, `${size.width}x${size.height} first upgrade, cannot afford`));
    await close(page);
    await open(page, (c) => { const t = window.__tarpit!; t.state!().gold = 900; t.upgradeAt!(c.col, c.row); t.state!().gold = 900; t.step!(0); }, 'panel:path:A');
    results.push(...await audit(page, decoder, `${size.width}x${size.height} choices, can afford`));
    await close(page);
    await open(page, () => { const t = window.__tarpit!; t.state!().gold = 0; t.step!(0); }, 'panel:path:A');
    results.push(...await audit(page, decoder, `${size.width}x${size.height} choices, cannot afford`));
    await close(page);
    await open(page, (c) => { const t = window.__tarpit!; t.state!().gold = 900; t.upgradeAt!(c.col, c.row, 'A'); t.state!().gold = 0; t.step!(0); }, 'panel:sell');
    results.push(...await audit(page, decoder, `${size.width}x${size.height} top level`));
    info.annotations.push({ type: 'contrast', description: results.join('; ') });
    console.log(`${size.width}x${size.height}: ${results.join('; ')}`);
  });
}
