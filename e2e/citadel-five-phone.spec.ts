import { expect, test, type Page } from '@playwright/test';
import { GATE_TEXT } from '../src/game/names';
import { KEEP_MARKER } from '../src/sim';
import { KEEP_FIRST_LEVEL, KEEP_LEVELS } from '../src/sim/keepLevels';
import { api, press } from './campaign';
import { onScreen } from './campaignScreens';
import { checkLabel } from './hudButtonLabels';
import { waitForGame } from './painted';

// Citadel step T3 fix round, tier five (level 35) by touch: Repair in both looks, the owner's ?keep= link on the
// upper tiers, and the result and pause screens at four sizes. The siege verifier cases (siege-verifier-cases.ts)
// cover the siege controls on 32 to 35.

const FINALE = KEEP_LEVELS.find(level => level.id === 35)!;

async function openTier(page: Page, query: string): Promise<void> {
  await page.goto(`/?test=1&${query}`);
  await waitForGame(page);
  await page.waitForFunction(() => window.__tarpit!.state?.()?.level !== undefined);
}

for (const look of ['classic', '3d'] as const) {
  test(`level 35: Repair by touch mends the gate for its price, ${look === '3d' ? '3D' : 'Classic'}`, async ({ page }) => {
    test.setTimeout(120_000);
    await openTier(page, `keep=35&look=${look}`);
    if (look === '3d') await page.waitForFunction(() => (window.__tarpit!.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 90_000 });
    expect(await page.evaluate(() => window.__tarpit!.state!().map.id)).toBe('citadel5');
    expect(await page.evaluate(() => !!window.__tarpit!.look3d?.())).toBe(look === '3d');
    await page.evaluate(() => {
      const api = window.__tarpit!, state = api.state!();
      state.gate!.hp = Math.floor(state.gate!.maxHp / 2);
      state.gold = 1000;
      api.step!(0);
    });
    const { repairCost, repairHp } = FINALE.gate;
    await checkLabel(page, 'repair', GATE_TEXT.repair(repairCost));
    const before = await page.evaluate(() => { const s = window.__tarpit!.state!(); return { hp: s.gate!.hp, gold: s.gold }; });
    await press(page, 'repair', true);
    const after = await page.evaluate(() => { const s = window.__tarpit!.state!(); return { hp: s.gate!.hp, gold: s.gold, bought: !!s.boughtRepair }; });
    expect(after).toEqual({ hp: before.hp + repairHp, gold: before.gold - repairCost, bought: true });
    // Still damaged, so Repair stays offered, quoted for the damage left (gate.ts repairStatus); level 35's feat
    // (Unbroken) adds no warning.
    const quote = await page.locator('.repair-action').textContent();
    expect(quote).toMatch(/^Repair \d+$/);
    expect(Number(quote!.split(' ')[1])).toBeLessThanOrEqual(repairCost);
    await checkLabel(page, 'repair', quote!);
  });
}

// Levels 1 to 30 won, saved with the marker for the Keep's numbers (a save without it is read as an older one, whose
// Keep was numbered from 26: campaignProgress.ts).
const PUBLIC = { v: 2, stars: Object.fromEntries(Array.from({ length: 30 }, (_, i) => [i + 1, 3])), [KEEP_MARKER]: KEEP_FIRST_LEVEL };

for (const id of [32, 33, 34]) {
  test(`?owner=1&keep=${id} opens level ${id} on its tier`, async ({ page }) => {
    await openTier(page, `owner=1&keep=${id}`);
    const level = KEEP_LEVELS.find(level => level.id === id)!;
    expect(await page.evaluate(() => { const s = window.__tarpit!.state!(); return [s.level!.id, s.map.id, s.wave, s.phase]; }))
      .toEqual([id, level.map, 0, 'setup']);
  });
}

test('?owner=1&keep=35 opens the finale on tier five; a win saves to the owner\'s record only', async ({ page }) => {
  await page.addInitScript((save) => { if (!localStorage.getItem('tarpit.campaign')) localStorage.setItem('tarpit.campaign', save); }, JSON.stringify(PUBLIC));
  await openTier(page, 'owner=1&keep=35');
  expect(await page.evaluate(() => { const s = window.__tarpit!.state!(); return [s.level!.id, s.map.id]; })).toEqual([35, 'citadel5']);
  // The last wave called and every one of its walkers spent: the rules end the level, and the scene records it.
  await page.evaluate(() => {
    const t = window.__tarpit!, s = t.state!();
    s.wave = s.level!.waves.length - 1;
    t.startWave!();
    s.spawnedPerGroup = s.level!.waves[s.wave - 1].groups.map(group => group.count);
    s.enemies = [];
    t.step!(2);
  });
  await onScreen(page, 'result');
  expect(await api(page, t => t.campaignResult())).toMatchObject({ levelId: 35, stars: 3 });
  const saved = JSON.parse((await page.evaluate(() => localStorage.getItem('tarpit.campaign')))!);
  expect(saved).toEqual({ ...PUBLIC, ownerStars: { 35: 3 } });
});

for (const id of [32, 33, 34, 35]) {
  test(`plain ?keep=${id} (no owner=1): a win saves nothing`, async ({ page }) => {
    await page.addInitScript(() => { if (!localStorage.getItem('tarpit.campaign')) localStorage.setItem('tarpit.campaign', '{"v":2,"stars":{}}'); });
    await openTier(page, `keep=${id}`);
    await page.evaluate(() => {
      const t = window.__tarpit!, s = t.state!();
      s.wave = s.level!.waves.length - 1;
      t.startWave!();
      s.spawnedPerGroup = s.level!.waves[s.wave - 1].groups.map(group => group.count);
      s.enemies = [];
      t.step!(2);
    });
    await onScreen(page, 'result');
    expect(await api(page, t => t.campaignResult())).toMatchObject({ levelId: id, stars: 3 });
    await page.evaluate(() => window.__tarpit!.step!(1));
    expect(await page.evaluate(() => [localStorage.getItem('tarpit.campaign'), localStorage.getItem('tarpit.ownerMode')]))
      .toEqual(['{"v":2,"stars":{}}', null]);
  });
}

// The four sizes the Keep's screens are checked at (actThree.ts actThreeFit).
const SIZES = [{ width: 390, height: 664 }, { width: 390, height: 844 }, { width: 1024, height: 768 }, { width: 960, height: 580 }];

/** Every visible text of the scene on the canvas and at least 11 CSS px, and every button of `keys` on it and 44 px across. */
async function expectFits(page: Page, keys: string[]): Promise<void> {
  const out = await page.evaluate((keys) => {
    const t = window.__tarpit!;
    const scene = t.game.scene.getScene(t.scene!());
    const fit = t.game.canvas.getBoundingClientRect().width / t.game.canvas.width;
    const { width, height } = t.game.scale;
    const texts = scene.children.list.flatMap((object) => {
      if (object.type !== 'Text') return [];
      const label = object as Phaser.GameObjects.Text;
      if (!label.visible || !label.text.trim() || label.alpha === 0) return [];
      const b = label.getBounds();
      return [{ text: label.text, size: parseFloat(String(label.style.fontSize)) * fit * Math.min(label.scaleX, label.scaleY),
        inside: b.left >= -1 && b.top >= -1 && b.right <= width + 1 && b.bottom <= height + 1 }];
    });
    const rects = t.uiRects() as Record<string, { x: number; y: number; width: number; height: number }>;
    const buttons = keys.map((key) => {
      const r = rects[key];
      return { key, found: !!r, inside: !!r && r.x >= 0 && r.y >= 0 && r.x + r.width <= width && r.y + r.height <= height,
        across: r ? Math.min(r.width, r.height) * fit : 0 };
    });
    return { texts, buttons };
  }, keys);
  for (const t of out.texts) {
    expect(t.inside, `${t.text} on the canvas`).toBe(true);
    expect(t.size, `${t.text} CSS size`).toBeGreaterThanOrEqual(11);
  }
  for (const b of out.buttons) {
    expect(b.found && b.inside, `${b.key} on the canvas`).toBe(true);
    expect(b.across, `${b.key} touch size`).toBeGreaterThanOrEqual(44);
  }
}

for (const size of SIZES) {
  test(`level 35: the pause and result screens fit ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize(size);
    await openTier(page, 'keep=35&look=classic');
    await press(page, 'pause', true);
    await page.waitForFunction(() => window.__tarpit!.paused());
    await expectFits(page, ['pause:resume', 'pause:restart']);
    await press(page, 'pause:resume', true);
    await page.waitForFunction(() => !window.__tarpit!.paused());
    for (const outcome of ['won', 'lost'] as const) {
      if (outcome === 'lost') await openTier(page, 'keep=35&look=classic');
      await page.evaluate((outcome) => {
        const t = window.__tarpit!, s = t.state!();
        s.wave = outcome === 'won' ? s.level!.waves.length : 3;
        s.lives = outcome === 'won' ? 20 : 0;
        s.phase = outcome;
        t.step!(0);
      }, outcome);
      await onScreen(page, 'result');
      const buttons = await page.evaluate(() => Object.keys(window.__tarpit!.uiRects()).filter((key) => ['playAgain', 'menu', 'next'].includes(key)));
      expect(buttons.length, `${outcome}: the result's buttons`).toBeGreaterThan(0);
      await expectFits(page, buttons);
    }
  });
}
