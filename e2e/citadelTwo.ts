import { expect, type Page } from '@playwright/test';
import { buildableCells, cellFromKey, CITADEL_TWO, CITADEL_TWO_WALL_SPOTS } from '../src/sim';
import { KEEP_LEVELS } from '../src/sim/keepLevels';
import { api, mapPress, press } from './campaign';
import { through } from './actThreePass';
import { onScreen } from './campaignScreens';
import { waitForFirstScreen } from './title';

// Step T1 of the citadel's tiers: level 32 (Feather Beds) on tier two's own
// board, reached through the campaign with every earlier level won.

export const TIER_TWO_LEVEL = KEEP_LEVELS[1];
/** An open cell on the berm beside the road, one on the middle shelf, and a wall spot. */
export const OPEN_BERM = { col: 14, row: 4 };
export const OPEN_SHELF = { col: 10, row: 9 };
export const WALL_SPOT = CITADEL_TWO_WALL_SPOTS[1];
/** Cells no tower may stand on: the bank between the berm and the shelf, the ravine, the castle. */
export const REFUSED = [{ col: 10, row: 7 }, { col: 25, row: 9 }, { col: 10, row: 1 }];

/** Level 32's card, then the board. `query` picks the look (Classic by default; '' with a stored 3D look). */
export async function openTierTwo(page: Page, touch = false, query = '&look=classic'): Promise<void> {
  await page.goto(`/?test=1&act3=1${query}`);
  await waitForFirstScreen(page, { showStory: true });
  await page.evaluate(progress => {
    localStorage.setItem('tarpit.seenBroadsides', '["opening","secondAct","ending"]');
    localStorage.setItem('tarpit.seenSiegeBroadsides', '["thirdAct","fourthAct"]');
    localStorage.setItem('tarpit.seenSiegeTips', '[31,32]');
    window.__tarpit!.setCampaignProgress!(progress);
  }, through(31));
  await press(page, 'title:campaign', touch);
  await onScreen(page, 'levelMap');
  await press(page, 'title:stop:32', touch);
  await onScreen(page, 'levelCard');
  await press(page, 'title:play', touch);
  await onScreen(page, 'game');
  expect(await api(page, t => {
    const s = t.state();
    return { id: s.level!.id, map: s.map.id, gate: !!s.gate, windows: s.windows?.length ?? 0, gold: s.gold };
  })).toEqual({ id: 32, map: 'citadel2', gate: true, windows: 2, gold: TIER_TWO_LEVEL.startGold });
}

/**
 * With the Longbow picked, build by click or tap (two taps on touch: the first arms the cell, the second
 * builds) on an open cell of the berm, one of the middle shelf and a wall spot; the refused cells take
 * nothing. By touch, and in the 3D look by mouse, a tap on a refused cell may be helped to the nearest open
 * one, as on levels 1 to 30 (touchAssist.ts). Gold is topped up: the rules' prices are not under test here.
 */
export async function buildOnShapedGround(page: Page, touch = false, look3d = false): Promise<void> {
  await api(page, t => { t.state().gold = 5000; });
  await press(page, 'bar:longbow', touch);
  const build = async (cell: { col: number; row: number }) => {
    await mapPress(page, cell.col, cell.row, touch);
    if (touch) await mapPress(page, cell.col, cell.row, touch);
  };
  for (const cell of [OPEN_BERM, OPEN_SHELF, WALL_SPOT, ...REFUSED]) await build(cell);
  if (!touch) await page.keyboard.press('Escape');
  const key = (c: { col: number; row: number }) => `${c.col},${c.row}`;
  const towers = await api(page, t => t.state().towers.map(tower => ({ ...tower.cell })));
  const wanted = [OPEN_BERM, OPEN_SHELF, WALL_SPOT].map(key);
  // Classic by mouse takes exactly these; elsewhere the assist may have helped a refused tap to an open cell.
  if (touch || look3d) expect(towers.map(key)).toEqual(expect.arrayContaining(wanted));
  else expect(towers.map(key).sort()).toEqual(wanted.sort());
  for (const cell of REFUSED) expect(towers.map(key)).not.toContain(key(cell));
  // The wall spot is high ground (its range bonus is pinned in src/sim/citadelTwo.test.ts).
  expect(await api(page, t => t.state().map.highSites!.map(c => `${c.col},${c.row}`))).toContain(key(WALL_SPOT));
}

/**
 * The pillow windows' buttons cover no open cell's centre (on the page) and do not overlap the gate plate or
 * Repair; the gate plate and Repair cover neither end of the road and at most `gateCells` open cells' centres (where towers may stand almost
 * anywhere no corner is clear of them: gatePlace.ts takes the one covering the fewest). Returns the cells
 * the gate pair covers. Call in setup.
 */
export async function expectControlsClear(page: Page, gateCells = 0): Promise<string[]> {
  const open = buildableCells(CITADEL_TWO).flatMap((ok, key) => ok ? [cellFromKey(key)] : []);
  const clashes = await page.evaluate((open) => {
    const t = window.__tarpit!;
    const rects = t.uiRects() as Record<string, { x: number; y: number; width: number; height: number } | undefined>;
    const s = t.state!();
    const out: string[] = [];
    const keys = Object.keys(rects).filter(k => k === 'gate' || k === 'repair' || k.startsWith('window:'));
    if (keys.filter(k => k.startsWith('window:')).length !== 2) out.push(`windows: ${keys.join()}`);
    const page = (r: { x: number; y: number; width: number; height: number }) => {
      const a = t.canvasToPage(r.x, r.y), b = t.canvasToPage(r.x + r.width, r.y + r.height);
      return { x0: a.x, y0: a.y, x1: b.x, y1: b.y };
    };
    const spots: { name: string; c: { x: number; y: number } }[] = [];
    for (const { col, row } of open) spots.push({ name: `cell ${col},${row}`, c: t.cellToPage(col, row) });
    for (const [i, p] of [s.map.path[0], s.map.path.at(-1)!].entries()) spots.push({ name: i ? 'road end' : 'road start', c: t.worldToPage(p.x, p.y) });
    // Each window's button is whole on the page.
    for (const w of keys.filter(k => k.startsWith('window:'))) {
      const q = page(rects[w]!);
      if (q.x0 < 0 || q.y0 < 0 || q.x1 > innerWidth || q.y1 > innerHeight) out.push(`${w} leaves the page`);
    }
    for (const a of keys.filter(k => k === 'gate' || k === 'repair')) for (const w of keys.filter(k => k.startsWith('window:'))) {
      const p = page(rects[a]!), q = page(rects[w]!);
      if (p.x0 < q.x1 && q.x0 < p.x1 && p.y0 < q.y1 && q.y0 < p.y1) out.push(`${a} covers ${w}`);
    }
    for (const key of keys) {
      const box = page(rects[key]!);
      for (const spot of spots) if (spot.c.x > box.x0 && spot.c.x < box.x1 && spot.c.y > box.y0 && spot.c.y < box.y1) out.push(`${key} covers ${spot.name}`);
    }
    return out;
  }, open);
  const pair = (c: string) => (c.startsWith('gate ') || c.startsWith('repair ')) && !c.includes('window');
  expect(clashes.filter(c => !pair(c) || c.includes('road'))).toEqual([]);
  const covered = [...new Set(clashes.filter(pair).map(c => c.replace(/^\w+ covers /, '')))];
  expect(covered.length, covered.join(' ')).toBeLessThanOrEqual(gateCells);
  return covered;
}

/**
 * The pillow windows work: in a wave, with a walker on window 0's stretch of the road, pressing its button
 * feathers it. The walker is put there by the test hook; the press is a real click or tap.
 */
export async function shakeAPillowWindow(page: Page, touch = false): Promise<void> {
  await press(page, 'startWave', touch);
  await api(page, t => {
    for (let i = 0; i < 40 && !t.state().enemies.length; i++) t.step(15);
  });
  expect(await api(page, t => t.state().enemies.length)).toBeGreaterThan(0);
  await api(page, t => {
    const s = t.state();
    for (const enemy of s.enemies) enemy.distance = 760;
  });
  const before = await api(page, t => t.state().enemies.filter(e => e.feathered).length);
  await press(page, 'window:0', touch);
  const after = await api(page, t => t.state().enemies.filter(e => e.feathered).length);
  expect(before).toBe(0);
  expect(after).toBeGreaterThan(0);
}

/** Review stills are written only when asked for; a plain run leaves the folder alone. */
export async function stillTwo(page: Page, name: string): Promise<void> {
  if (!process.env.CITADEL_REVIEW) return;
  const { width, height } = page.viewportSize()!;
  await page.waitForTimeout(300);
  await page.screenshot({ path: `docs/review/citadel-tiers/t1/${name}-${width}x${height}.png` });
}
