import { expect, type Page } from '@playwright/test';
import type Phaser from 'phaser';
import type { GameScene } from '../src/game/GameScene';
import { buildableCells, cellFromKey, CITADEL_FIVE, CITADEL_FOUR, CITADEL_THREE, CITADEL_TWO, CITADEL_TWO_WALL_SPOTS, type Cell, type MapDef } from '../src/sim';
import { KEEP_LEVELS } from '../src/sim/keepLevels';
import { api, mapPress, press } from './campaign';
import { through } from './actThreePass';
import { onScreen } from './campaignScreens';
import { waitForFirstScreen } from './title';

// Step T1 of the citadel's tiers: level 32 (Feather Beds) on tier two's own
// board, reached through the campaign with every earlier level won. Step T2:
// levels 33 and 34 on tiers three and four, by the same helpers (TIERS); step T3: level 35 on tier five.

export const TIER_TWO_LEVEL = KEEP_LEVELS[1];
/** An open cell on the berm at the wall's foot, one on the middle shelf, one on the yard shelf inside the wall, and a wall spot. */
export const OPEN_BERM = { col: 20, row: 7 };
export const OPEN_SHELF = { col: 3, row: 12 };
export const OPEN_YARD = { col: 14, row: 1 };
export const WALL_SPOT = CITADEL_TWO_WALL_SPOTS[1];
/** Cells no tower may stand on: the bank between the berm and the shelf, the ravine, the keep's ward. */
export const REFUSED = [{ col: 3, row: 10 }, { col: 27, row: 9 }, { col: 9, row: 1 }];

/** One upper tier's level for the browser tests: its board, the cells they build on, and its pillow window's stretch. */
export interface TierCase {
  id: 32 | 33 | 34 | 35;
  map: MapDef;
  /** Open ground on the berm, the middle shelf and the yard shelf, and a wall spot no tax holds. */
  berm: Cell; shelf: Cell; yard: Cell; spot: Cell;
  /** Cells no tower may stand on: a bank, a ravine, the keep's ward. */
  refused: readonly Cell[];
  /** A distance on window 0's road (the west road) inside its stretch. */
  window: number;
  /** The wall spots a tax holds: its buttons stand on them. */
  taxed: readonly Cell[];
}

export const TIERS: Readonly<Record<32 | 33 | 34 | 35, TierCase>> = {
  32: { id: 32, map: CITADEL_TWO, berm: OPEN_BERM, shelf: OPEN_SHELF, yard: OPEN_YARD, spot: WALL_SPOT, refused: REFUSED, window: 1300, taxed: [] },
  33: { id: 33, map: CITADEL_THREE, berm: { col: 5, row: 9 }, shelf: { col: 23, row: 12 }, yard: { col: 14, row: 1 }, spot: { col: 13, row: 6 },
    refused: [{ col: 12, row: 10 }, { col: 14, row: 12 }, { col: 9, row: 1 }], window: 1000, taxed: [{ col: 10, row: 6 }, { col: 19, row: 6 }] },
  34: { id: 34, map: CITADEL_FOUR, berm: { col: 8, row: 8 }, shelf: { col: 15, row: 12 }, yard: { col: 25, row: 3 }, spot: { col: 16, row: 6 },
    refused: [{ col: 8, row: 10 }, { col: 2, row: 9 }, { col: 15, row: 1 }], window: 1000, taxed: [{ col: 19, row: 6 }] },
  // Window 0's stretch is the siege ramp (992 to 1,360 px of the west road).
  35: { id: 35, map: CITADEL_FIVE, berm: { col: 12, row: 8 }, shelf: { col: 14, row: 12 }, yard: { col: 14, row: 1 }, spot: { col: 13, row: 6 },
    refused: [{ col: 5, row: 10 }, { col: 28, row: 9 }, { col: 9, row: 1 }], window: 1150, taxed: [] },
};

/** The level's card, then the board. `query` picks the look (Classic by default; '' with a stored 3D look). */
export async function openTierTwo(page: Page, touch = false, query = '&look=classic', tier: TierCase = TIERS[32]): Promise<void> {
  await page.goto(`/?test=1&act3=1${query}`);
  await waitForFirstScreen(page, { showStory: true });
  await page.evaluate(progress => {
    localStorage.setItem('tarpit.seenBroadsides', '["opening","secondAct","ending"]');
    localStorage.setItem('tarpit.seenSiegeBroadsides', '["thirdAct","fourthAct"]');
    localStorage.setItem('tarpit.seenSiegeTips', '[31,32,33,34,35]');
    window.__tarpit!.setCampaignProgress!(progress);
  }, through(tier.id - 1));
  await press(page, 'title:campaign', touch);
  await onScreen(page, 'levelMap');
  if (!(await api(page, t => t.levelStops().some(stop => stop.id === 31)))) {
    await press(page, 'title:act:4', touch);
    await onScreen(page, 'levelMap');
  }
  await press(page, `title:stop:${tier.id}`, touch);
  await onScreen(page, 'levelCard');
  await press(page, 'title:play', touch);
  await onScreen(page, 'game');
  expect(await api(page, t => {
    const s = t.state();
    return { id: s.level!.id, map: s.map.id, gate: !!s.gate, windows: s.windows?.length ?? 0, gold: s.gold };
  })).toEqual({ id: tier.id, map: tier.map.id, gate: true, windows: 2, gold: KEEP_LEVELS.find(level => level.id === tier.id)!.startGold });
}

/**
 * With the Longbow picked, build by click or tap (two taps on touch: the first arms the cell, the second
 * builds) on an open cell of the berm, one of the middle shelf and a wall spot; the refused cells take
 * nothing. By touch a tap on a refused cell may be helped to the nearest open one, as on levels 1 to 30
 * (touchAssist.ts); a click is never helped, but in the 3D look it takes the cell the ray meets first, which
 * for a point aimed at down in the ravine can be other open ground. Gold is topped up: the rules' prices are not under test here.
 */
export async function buildOnShapedGround(page: Page, touch = false, look3d = false, tier: TierCase = TIERS[32]): Promise<void> {
  const { berm: OPEN_BERM, shelf: OPEN_SHELF, yard: OPEN_YARD, spot: WALL_SPOT, refused: REFUSED } = tier;
  await api(page, t => { t.state().gold = 5000; });
  await press(page, 'bar:longbow', touch);
  const build = async (cell: { col: number; row: number }) => {
    await mapPress(page, cell.col, cell.row, touch);
    if (touch) await mapPress(page, cell.col, cell.row, touch);
  };
  for (const cell of [OPEN_BERM, OPEN_SHELF, OPEN_YARD, WALL_SPOT, ...REFUSED]) await build(cell);
  if (!touch) await page.keyboard.press('Escape');
  const key = (c: { col: number; row: number }) => `${c.col},${c.row}`;
  const towers = await api(page, t => t.state().towers.map(tower => ({ ...tower.cell })));
  const wanted = [OPEN_BERM, OPEN_SHELF, OPEN_YARD, WALL_SPOT].map(key);
  // Classic by mouse takes exactly these; by touch the assist, and in 3D the first-hit rule, may have put a refused tap on an open cell.
  if (touch || look3d) expect(towers.map(key)).toEqual(expect.arrayContaining(wanted));
  else expect(towers.map(key).sort()).toEqual(wanted.sort());
  for (const cell of REFUSED) expect(towers.map(key)).not.toContain(key(cell));
  // The wall spot is high ground (its range bonus is pinned in src/sim/citadelTwo.test.ts).
  expect(await api(page, t => t.state().map.highSites!.map(c => `${c.col},${c.row}`))).toContain(key(WALL_SPOT));
}

/** What each control covers: the open cells any part of which (centre, or a point 10% in from a corner) lies under it. */
export type Coverage = { gate: string[]; repair: string[]; windows: string[]; other: string[]; problems: string[] };
/** Each tier's open cells, by its own board. */
const openOf = (map: MapDef) => buildableCells(map).flatMap((ok, key) => ok ? [cellFromKey(key)] : []);

/**
 * The cells under the controls, by footprint: a cell counts as covered when its centre or any of four points 10% in
 * from its corners lies under the control on the page (each at the ground's height there, in 3D). Also: each window
 * button is whole on the page and overlaps neither the gate plate nor Repair, and the gate pair covers neither end of
 * the road. Call in setup.
 */
export async function coverage(page: Page, tier: TierCase = TIERS[32]): Promise<Coverage> {
  const open = openOf(tier.map);
  return page.evaluate(({ open, taxed }) => {
    const t = window.__tarpit!;
    const rects = t.uiRects() as Record<string, { x: number; y: number; width: number; height: number } | undefined>;
    const s = t.state!();
    const out: Coverage = { gate: [], repair: [], windows: [], other: [], problems: [] };
    const keys = Object.keys(rects).filter(k => k === 'gate' || k === 'repair' || k.startsWith('window:'));
    // Step T2: the tax's buttons stand on their own wall spots and the Old Keep's road signs; neither may cover any other open cell.
    const others = Object.keys(rects).filter(k => k.startsWith('wallSite') || k.startsWith('road:'));
    if (keys.filter(k => k.startsWith('window:')).length !== 2) out.problems.push(`windows: ${keys.join()}`);
    if (!keys.includes('gate') || !keys.includes('repair')) out.problems.push(`gate pair: ${keys.join()}`);
    const page = (r: { x: number; y: number; width: number; height: number }) => {
      const a = t.canvasToPage(r.x, r.y), b = t.canvasToPage(r.x + r.width, r.y + r.height);
      return { x0: a.x, y0: a.y, x1: b.x, y1: b.y };
    };
    const inside = (b: { x0: number; y0: number; x1: number; y1: number }, p: { x: number; y: number }) => p.x > b.x0 && p.x < b.x1 && p.y > b.y0 && p.y < b.y1;
    const feet = open.map(({ col, row }) => ({
      name: `${col},${row}`,
      points: [[16, 16], [3.2, 3.2], [28.8, 3.2], [3.2, 28.8], [28.8, 28.8]].map(([dx, dy]) => t.worldToPage(col * 32 + dx, row * 32 + dy)),
    }));
    for (const w of keys.filter(k => k.startsWith('window:'))) {
      const q = page(rects[w]!);
      if (q.x0 < 0 || q.y0 < 0 || q.x1 > innerWidth || q.y1 > innerHeight) out.problems.push(`${w} leaves the page`);
      for (const a of ['gate', 'repair']) {
        if (!rects[a]) continue;
        const p = page(rects[a]!);
        if (p.x0 < q.x1 && q.x0 < p.x1 && p.y0 < q.y1 && q.y0 < p.y1) out.problems.push(`${a} overlaps ${w}`);
      }
    }
    for (const key of others) {
      const box = page(rects[key]!);
      for (const cell of feet) if (!taxed.includes(cell.name) && cell.points.some(p => inside(box, p))) out.other.push(`${key}@${cell.name}`);
    }
    for (const key of keys) {
      const box = page(rects[key]!);
      const list = key === 'gate' ? out.gate : key === 'repair' ? out.repair : out.windows;
      for (const cell of feet) if (cell.points.some(p => inside(box, p))) list.push(cell.name);
      if (key === 'gate' || key === 'repair') {
        for (const [i, p] of [s.map.path[0], s.map.path.at(-1)!].entries()) if (inside(box, t.worldToPage(p.x, p.y))) out.problems.push(`${key} covers the road ${i ? 'end' : 'start'}`);
      }
    }
    return out;
  }, { open, taxed: tier.taxed.map(c => `${c.col},${c.row}`) });
}

/**
 * What the controls still cover by footprint, `look widthxheight` (look classic, classic-new or 3d). After the reshape
 * (2026-12-10, e2e/look3d-citadel-two-cover.spec.ts) nothing, in every layout and look: the castle keeps the gate
 * plate's and Repair's corners and the houses' window buttons off the open cells.
 */
export const STILL_COVERED: Record<string, { gate: string[]; repair: string[] }> = {};

/**
 * The controls clear the board as the T1 fix round asks: no problem from coverage(), no window button over any
 * part of an open cell, and the gate plate and Repair over exactly what STILL_COVERED lists for the look at this page's size (none if absent).
 */
export async function expectControlsClear(page: Page, look: 'classic' | 'classic-new' | '3d', tier: TierCase = TIERS[32]): Promise<Coverage> {
  const size = page.viewportSize()!, key = `${tier.id === 32 ? '' : `${tier.id} `}${look} ${size.width}x${size.height}`;
  const c = await coverage(page, tier);
  console.log(`COVER ${key} gate=${c.gate.length} repair=${c.repair.length} windows=${c.windows.length} other=${c.other.length} | gate ${c.gate.join(' ')} | repair ${c.repair.join(' ')} | windows ${c.windows.join(' ')} | other ${c.other.join(' ')} | problems ${c.problems.join('; ')}`);
  const remains = STILL_COVERED[key] ?? { gate: [], repair: [] };
  expect(c.problems).toEqual([]);
  expect(c.windows, 'window buttons over open cells').toEqual([]);
  expect(c.other, 'tax buttons or road signs over open cells').toEqual([]);
  expect(c.repair, 'Repair over open cells').toEqual(remains.repair);
  expect(c.gate, 'the gate plate over open cells').toEqual(remains.gate);
  return c;
}

/**
 * The pillow windows work: in a wave, with a walker on window 0's stretch of the road, pressing its button
 * feathers it, and a second press of the spent window does nothing. The walkers are put there by the test hook;
 * the presses are real clicks or taps.
 */
export async function shakeAPillowWindow(page: Page, touch = false, tier: TierCase = TIERS[32]): Promise<void> {
  const at = tier.window;
  await press(page, 'startWave', touch);
  await api(page, t => {
    for (let i = 0; i < 40 && !t.state().enemies.length; i++) t.step(15);
  });
  expect(await api(page, t => t.state().enemies.length)).toBeGreaterThan(0);
  await page.evaluate(at => {
    const s = window.__tarpit!.state!();
    for (const enemy of s.enemies) Object.assign(enemy, { road: 'west', distance: at });
  }, at);
  const before = await api(page, t => t.state().enemies.filter(e => e.feathered).length);
  await press(page, 'window:0', touch);
  const after = await api(page, t => t.state().enemies.filter(e => e.feathered).length);
  expect(before).toBe(0);
  expect(after).toBeGreaterThan(0);
  // A second press of the spent window does nothing, with fresh walkers on its stretch (step T1 fix round).
  const spent = await page.evaluate(at => {
    const s = window.__tarpit!.state!();
    for (const enemy of s.enemies) { Object.assign(enemy, { road: 'west', distance: at }); delete enemy.feathered; }
    return { used: s.windows!.map(w => w.used), gold: s.gold };
  }, at);
  expect(spent.used).toEqual([true, false]);
  await press(page, 'window:0', touch);
  const again = await api(page, t => {
    const s = t.state();
    return { used: s.windows!.map(w => w.used), gold: s.gold, feathered: s.enemies.filter(e => e.feathered).length };
  });
  expect(again).toEqual({ ...spent, feathered: 0 });
}

/** Review stills are written only when asked for; a plain run leaves the folder alone. Level 35's go to t4/ since step T4 moved its roads. */
export async function stillTwo(page: Page, name: string, tier: TierCase = TIERS[32]): Promise<void> {
  if (!process.env.CITADEL_REVIEW) return;
  const { width, height } = page.viewportSize()!;
  await page.waitForTimeout(300);
  const where = tier.id === 32 ? 'docs/review/citadel-tiers/t1/' : `docs/review/citadel-tiers/${tier.id === 35 ? 't4' : 't2'}/${tier.id}-`;
  await page.screenshot({ path: `${where}${name}-${width}x${height}.png` });
}

/**
 * Step T2: before the first wave the next-wave line names each road's groups (the which-road notice, docs/SCOPE-v5.md
 * "Which road"), on the page and whole; on a tier with two roads both are named.
 */
export async function expectWhichRoadShown(page: Page, tier: TierCase): Promise<string> {
  const shown = await page.evaluate(() => {
    const t = window.__tarpit!;
    const next = t.hudText!().next;
    const scene = t.game.scene.getScene('game');
    const label = scene.children.list.find(child => child.type === 'Text' && (child as Phaser.GameObjects.Text).visible
      && (child as Phaser.GameObjects.Text).text === next) as Phaser.GameObjects.Text | undefined;
    const box = label?.getBounds();
    if (!box) return { next, onPage: false };
    const a = t.canvasToPage(box.x, box.y), b = t.canvasToPage(box.right, box.bottom);
    return { next, onPage: a.x >= 0 && a.y >= 0 && b.x <= innerWidth && b.y <= innerHeight };
  });
  expect(shown.onPage, shown.next).toBe(true);
  if (tier.map.otherRoads?.length) expect(shown.next).toMatch(/^Next: (East \d+ [A-Za-z]+.* · West \d+|West \d+ [A-Za-z]+.* · East \d+)/);
  return shown.next;
}

/**
 * Step T2: the tax acts on wall spots. Level 33's Royal Survey closes its two spots, each marked by a lock on it;
 * level 34's Quartering closes its spot until the coin chip on it is pressed, and the spot then takes a tower.
 */
export async function expectWallSpotTax(page: Page, tier: TierCase, touch = false): Promise<void> {
  if (!tier.taxed.length) return;
  const marks = await page.evaluate((taxed) => {
    const t = window.__tarpit!, rects = t.uiRects() as Record<string, { x: number; y: number; width: number; height: number }>;
    return taxed.map((c, i) => {
      const r = rects[i ? `wallSite:${i}` : 'wallSite'];
      if (!r) return false;
      const a = t.canvasToPage(r.x, r.y), b = t.canvasToPage(r.x + r.width, r.y + r.height), p = t.worldToPage(c.col * 32 + 16, c.row * 32 + 16);
      return p.x > a.x && p.x < b.x && p.y > a.y && p.y < b.y;
    });
  }, tier.taxed);
  expect(marks, 'each taxed spot\'s mark stands on it').toEqual(tier.taxed.map(() => true));
  for (const c of tier.taxed) {
    expect(await page.evaluate(c => window.__tarpit!.buildAt!(c.col, c.row, 'musketeer').ok, c), `${c.col},${c.row} closed`).toBe(false);
  }
  if (tier.id !== 34) return;
  await page.evaluate(() => { window.__tarpit!.state!().gold = 1000; window.__tarpit!.step!(0); });
  await page.waitForTimeout(100);
  await press(page, 'wallSite', touch);
  const site = tier.taxed[0];
  expect(await page.evaluate(c => window.__tarpit!.buildAt!(c.col, c.row, 'musketeer').ok, site), 'the paid spot takes a tower').toBe(true);
}

/** The visible text on each tax chip ('' where a label is hidden because it does not fit), and its box in page pixels. */
export async function taxChipText(page: Page): Promise<{ text: string; font: number; box: { x: number; y: number; width: number; height: number } }[]> {
  return page.evaluate(() => {
    const t = window.__tarpit!;
    const scene = t.game.scene.getScene('game') as GameScene;
    const sites = (scene['siegeControls'] as unknown as { sites: { labelObjects: Phaser.GameObjects.Text[]; rect: { x: number; y: number; width: number; height: number } }[] }).sites;
    return sites.map(site => {
      const text = site.labelObjects.filter(label => label.visible && label.text).map(label => label.text).join(' ');
      const a = t.canvasToPage(site.rect.x, site.rect.y), b = t.canvasToPage(site.rect.x + site.rect.width, site.rect.y + site.rect.height);
      const fit = (b.x - a.x) / site.rect.width;
      const font = Math.max(0, ...site.labelObjects.filter(label => label.visible && label.text).map(label => label.height * label.scaleY * fit));
      return { text, font, box: { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y } };
    });
  });
}

/**
 * A Quartering chip shows its price before it is pressed, in a readable size (step T2 verification). The Royal
 * Survey's marks are not paid off, so they show no price: one mark per surveyed spot, with no number on it (F4).
 */
export async function expectTaxPriceShown(page: Page, tier: TierCase): Promise<void> {
  const level = KEEP_LEVELS.find(level => level.id === tier.id)!;
  if (level.wallSiteTax?.kind === 'royalSurvey') {
    const marks = await taxChipText(page);
    expect(marks.length, 'one mark per surveyed spot').toBe(level.wallSiteTax.sites.length);
    for (const mark of marks) expect(mark.text, 'a Survey mark shows no price').not.toMatch(/\d/);
    return;
  }
  if (level.wallSiteTax?.kind !== 'quartering') return;
  const chips = await taxChipText(page);
  expect(chips.length).toBe(1);
  expect(chips[0].text.replace(/\s+/g, ' '), 'the chip shows the price').toContain(String(level.wallSiteTax.price));
  expect(chips[0].font, 'the price in CSS px').toBeGreaterThanOrEqual(9);
}

/**
 * Step T4 fix round: where each tax chip takes taps, measured on the page. Every chip's tap area is at least 44 CSS px
 * both ways (`short` names the one open finding, with the least it may measure), and it holds no open cell's centre,
 * no point of the gate's passage through the wall (a tap there aims a Special at the road) and no other control.
 */
export async function expectTaxChipReach(page: Page, tier: TierCase, short?: { height: number; below: number }): Promise<{ width: number; height: number }[]> {
  const level = KEEP_LEVELS.find(level => level.id === tier.id)!;
  const tax = level.wallSiteTax!;
  const sites = tax.kind === 'royalSurvey' ? tax.sites : [tax.site];
  const open = buildableCells(tier.map).flatMap((ok, key) => ok ? [cellFromKey(key)] : [])
    .filter(c => !sites.some(s => s.col === c.col && s.row === c.row));
  const found = await page.evaluate(({ count, open }) => {
    const t = window.__tarpit!;
    const scene = t.game.scene.getScene('game') as GameScene;
    const rects = t.uiRects();
    const layout = scene.boardLayout, state = t.state!(), CELL = 32;
    const inside = (r: { x: number; y: number; width: number; height: number }, p: { x: number; y: number }) =>
      p.x > r.x && p.x < r.x + r.width && p.y > r.y && p.y < r.y + r.height;
    return Array.from({ length: count }, (_, i) => {
      const key = i ? `wallSite:${i}` : 'wallSite', r = rects[key];
      const a = t.canvasToPage(r.x, r.y), b = t.canvasToPage(r.x + r.width, r.y + r.height);
      const cells = open.filter(c => inside(r, layout.toScreen({ x: (c.col + .5) * CELL, y: (c.row + .5) * CELL }))).map(c => `${c.col},${c.row}`);
      const gate = state.gate!, passage: string[] = [];
      for (let dx = -24; dx <= 24; dx += 8) for (const dy of [4, 16, 28]) {
        const p = layout.toScreen({ x: gate.x + dx, y: Math.floor(gate.y / CELL) * CELL + dy });
        if (inside(r, p)) passage.push(`${dx},${dy}`);
      }
      const others = Object.entries(rects).filter(([k, o]) => k !== key &&
        r.x < o.x + o.width && r.x + r.width > o.x && r.y < o.y + o.height && r.y + r.height > o.y).map(([k]) => k);
      return { key, width: b.x - a.x, height: b.y - a.y, cells, passage, others };
    });
  }, { count: sites.length, open });
  for (const chip of found) {
    expect(chip.width, `${chip.key} tap width`).toBeGreaterThanOrEqual(44);
    expect(chip.height, `${chip.key} tap height`).toBeGreaterThanOrEqual(short ? short.height : 44);
    // A pinned shortfall is two-sided (F4): if the chip grows past its pin, the pin must be updated or removed.
    if (short) expect(chip.height, `${chip.key} tap height under its pin's ceiling`).toBeLessThan(short.below);
    expect(chip.cells, `${chip.key} over open cells`).toEqual([]);
    expect(chip.passage, `${chip.key} over the gate's passage`).toEqual([]);
    expect(chip.others, `${chip.key} over other controls`).toEqual([]);
  }
  return found.map(({ width, height }) => ({ width, height }));
}
