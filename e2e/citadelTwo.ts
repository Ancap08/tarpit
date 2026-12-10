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
 * nothing. By touch a tap on a refused cell may be helped to the nearest open one, as on levels 1 to 30
 * (touchAssist.ts); a click is never helped, but in the 3D look it takes the cell the ray meets first, which
 * for a point aimed at down in the ravine can be other open ground. Gold is topped up: the rules' prices are not under test here.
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
  // Classic by mouse takes exactly these; by touch the assist, and in 3D the first-hit rule, may have put a refused tap on an open cell.
  if (touch || look3d) expect(towers.map(key)).toEqual(expect.arrayContaining(wanted));
  else expect(towers.map(key).sort()).toEqual(wanted.sort());
  for (const cell of REFUSED) expect(towers.map(key)).not.toContain(key(cell));
  // The wall spot is high ground (its range bonus is pinned in src/sim/citadelTwo.test.ts).
  expect(await api(page, t => t.state().map.highSites!.map(c => `${c.col},${c.row}`))).toContain(key(WALL_SPOT));
}

/** What each control covers: the open cells any part of which (centre, or a point 10% in from a corner) lies under it. */
export type Coverage = { gate: string[]; repair: string[]; windows: string[]; other: string[]; problems: string[] };

/**
 * The cells under the controls, by footprint: a cell counts as covered when its centre or any of four points 10% in
 * from its corners lies under the control on the page (each at the ground's height there, in 3D). Also: each window
 * button is whole on the page and overlaps neither the gate plate nor Repair, and the gate pair covers neither end of
 * the road. Call in setup.
 */
export async function coverage(page: Page): Promise<Coverage> {
  const open = buildableCells(CITADEL_TWO).flatMap((ok, key) => ok ? [cellFromKey(key)] : []);
  return page.evaluate((open) => {
    const t = window.__tarpit!;
    const rects = t.uiRects() as Record<string, { x: number; y: number; width: number; height: number } | undefined>;
    const s = t.state!();
    const out: Coverage = { gate: [], repair: [], windows: [], other: [], problems: [] };
    const keys = Object.keys(rects).filter(k => k === 'gate' || k === 'repair' || k.startsWith('window:'));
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
    for (const key of keys) {
      const box = page(rects[key]!);
      const list = key === 'gate' ? out.gate : key === 'repair' ? out.repair : out.windows;
      for (const cell of feet) if (cell.points.some(p => inside(box, p))) list.push(cell.name);
      if (key === 'gate' || key === 'repair') {
        for (const [i, p] of [s.map.path[0], s.map.path.at(-1)!].entries()) if (inside(box, t.worldToPage(p.x, p.y))) out.problems.push(`${key} covers the road ${i ? 'end' : 'start'}`);
      }
    }
    return out;
  }, open);
}

/**
 * What the controls still cover by footprint, `look widthxheight` (look classic, classic-new or 3d), measured on
 * 2026-12-10 (e2e/look3d-citadel-two-cover.spec.ts). Upright in Classic no corner of the board leaves Repair clear of
 * open cells (gatePlace.ts takes the place covering the fewest); in the 3D look at 844 x 390 the gate plate takes one
 * wall spot. Every layout not listed: none.
 */
export const STILL_COVERED: Record<string, { gate: string[]; repair: string[] }> = {
  'classic 390x844': { gate: ['25,4', '26,4', '27,4', '27,5', '27,6'], repair: ['27,4', '28,4', '29,4', '27,5', '28,5', '29,5', '27,6', '28,6', '29,6'] },
  'classic 390x656': { gate: ['25,4', '26,4', '27,4', '27,5', '27,6'], repair: ['27,4', '28,4', '29,4', '27,5', '28,5', '29,5', '27,6', '28,6', '29,6'] },
  'classic-new 390x844': {
    gate: ['27,8', '28,8', '29,8', '27,9', '28,9', '29,9', '27,10', '28,10', '29,10', '27,11', '28,11', '29,11', '27,13', '28,13', '29,13', '27,14', '28,14', '29,14'],
    repair: ['26,4', '27,4', '28,4', '29,4', '27,5', '28,5', '29,5', '27,6', '28,6', '29,6', '27,8', '28,8', '29,8'],
  },
  'classic-new 390x656': {
    gate: ['2,13', '3,13', '4,13', '5,13', '2,14', '3,14', '4,14', '5,14'],
    repair: ['5,9', '6,9', '7,9', '8,9', '5,13', '6,13', '7,13', '8,13', '5,14', '6,14', '7,14', '8,14'],
  },
  '3d 844x390': { gate: ['22,3'], repair: [] },
};

/**
 * The controls clear the board as the T1 fix round asks: no problem from coverage(), no window button over any
 * part of an open cell, and the gate plate and Repair over exactly what STILL_COVERED lists for the look at this page's size (none if absent).
 */
export async function expectControlsClear(page: Page, look: 'classic' | 'classic-new' | '3d'): Promise<Coverage> {
  const size = page.viewportSize()!, key = `${look} ${size.width}x${size.height}`;
  const c = await coverage(page);
  console.log(`COVER ${key} gate=${c.gate.length} repair=${c.repair.length} windows=${c.windows.length} | gate ${c.gate.join(' ')} | repair ${c.repair.join(' ')} | windows ${c.windows.join(' ')} | problems ${c.problems.join('; ')}`);
  const remains = STILL_COVERED[key] ?? { gate: [], repair: [] };
  expect(c.problems).toEqual([]);
  expect(c.windows, 'window buttons over open cells').toEqual([]);
  expect(c.repair, 'Repair over open cells').toEqual(remains.repair);
  expect(c.gate, 'the gate plate over open cells').toEqual(remains.gate);
  return c;
}

/**
 * The pillow windows work: in a wave, with a walker on window 0's stretch of the road, pressing its button
 * feathers it, and a second press of the spent window does nothing. The walkers are put there by the test hook;
 * the presses are real clicks or taps.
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
  // A second press of the spent window does nothing, with fresh walkers on its stretch (step T1 fix round).
  const spent = await api(page, t => {
    const s = t.state();
    for (const enemy of s.enemies) { enemy.distance = 760; delete enemy.feathered; }
    return { used: s.windows!.map(w => w.used), gold: s.gold };
  });
  expect(spent.used).toEqual([true, false]);
  await press(page, 'window:0', touch);
  const again = await api(page, t => {
    const s = t.state();
    return { used: s.windows!.map(w => w.used), gold: s.gold, feathered: s.enemies.filter(e => e.feathered).length };
  });
  expect(again).toEqual({ ...spent, feathered: 0 });
}

/** Review stills are written only when asked for; a plain run leaves the folder alone. */
export async function stillTwo(page: Page, name: string): Promise<void> {
  if (!process.env.CITADEL_REVIEW) return;
  const { width, height } = page.viewportSize()!;
  await page.waitForTimeout(300);
  await page.screenshot({ path: `docs/review/citadel-tiers/t1/${name}-${width}x${height}.png` });
}
