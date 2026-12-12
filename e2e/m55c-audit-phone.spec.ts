import { expect, test, type Page } from '@playwright/test';
import { press } from './campaign';
import { collectTexts, measureContrast, type TextRecord } from './m55cAudit';
import { waitForFirstScreen } from './title';
import { onScreen } from './campaignScreens';
import { openTierTwo, TIERS } from './citadelTwo';
import { openCitadel } from './citadel';
import { CAMPAIGN_ACTS, levelAct } from '../src/game/ui/campaignMap';
import { ACT_THREE_IDS, keepId, FINALE, NO_OLD_KEEP, OLD_KEEP_LEVEL } from './campaignOrder';

// Milestone 55c verifier. Everything is enumerated from the live scene at the
// primary phone size (390 x 656, Safari with its bars, DPR 3, ?ui=new), not
// from a list of known controls:
//   - every visible text is at least 11 CSS px,
//   - every registered target is at least 44 CSS px in its smaller side,
//   - every text has 4.5:1 against the pixels actually behind it
//     (18.66 px bold or 24 px and over: 3:1).
test.use({ viewport: { width: 390, height: 656 } });

const sizeFloor = 11;
const targetFloor = 44;

async function audit(page: Page, decoder: Page, name: string, options: { skipTexts?: RegExp } = {}) {
  const { texts, targets } = await collectTexts(page);
  const dpr = await page.evaluate(() => window.devicePixelRatio);
  const measured = await measureContrast(page, decoder, texts, dpr);
  const live = measured.filter((t: TextRecord) => !options.skipTexts?.test(t.text));
  const small = live.filter(t => t.fs < sizeFloor).map(t => `${t.text} ${t.fs.toFixed(2)}px`);
  const low = live.filter(t => (t.glyph ?? 0) > 3 && t.contrast !== undefined).filter(t => {
    const large = t.fs >= 24 || (t.fs >= 18.66 && t.bold);
    return t.contrast! < (large ? 3 : 4.5);
  }).map(t => `${t.text} ${t.contrast!.toFixed(2)}:1 at ${t.fs.toFixed(1)}px`);
  const tight = Object.entries(targets)
    .filter(([key]) => key !== 'gold')
    .filter(([, r]) => Math.min(r.w, r.h) < targetFloor - 0.05)
    .map(([key, r]) => `${key} ${r.w.toFixed(1)}x${r.h.toFixed(1)}`);
  expect.soft(small, `${name}: text under ${sizeFloor} CSS px`).toEqual([]);
  expect.soft(low, `${name}: text under its contrast floor`).toEqual([]);
  expect.soft(tight, `${name}: targets under ${targetFloor} CSS px`).toEqual([]);
  expect(texts.length, `${name}: found text to audit`).toBeGreaterThan(3);
}

test.beforeEach(async ({ context }) => {
  // The PNG decoder page lives in the same context so it shares nothing with the game.
  await context.newPage();
});

test('paper screens: type floor, target floor and contrast of all text', async ({ page, context }) => {
  const decoder = context.pages().find(p => p !== page)!;
  await decoder.goto('about:blank');
  await page.addInitScript(() => localStorage.setItem('tarpit.seenSiegeBroadsides', '["thirdAct","fourthAct","siegeEnding"]'));
  await page.goto('/?test=1&ui=new&owner=1');
  await waitForFirstScreen(page, { showTips: true });
  await audit(page, decoder, 'title');
  await press(page, 'title:freePlay', true);
  await onScreen(page, 'freePlay');
  await audit(page, decoder, 'free play choices');
  await press(page, 'title:back', true);
  await onScreen(page, 'first');
  await press(page, 'title:campaign', true);
  await onScreen(page, 'levelMap');
  const goAct = async (act: number) => {
    if (await page.evaluate(key => !!window.__tarpit!.uiRects()[key], `title:act:${act}`)) await press(page, `title:act:${act}`, true);
    await page.waitForFunction(() => window.__tarpit?.titleReady() && window.__tarpit.screen?.() === 'levelMap', null, { timeout: 5000 }).catch(async () => { throw new Error(`not on the map after act ${act}: screen=${await page.evaluate(() => window.__tarpit!.screen?.())} keys=${await page.evaluate(() => Object.keys(window.__tarpit!.uiRects()).join())}`); });
  };
  for (const act of CAMPAIGN_ACTS) {
    await goAct(act);
    await audit(page, decoder, `level map act ${act}`);
  }
  for (const id of [1, 11, ACT_THREE_IDS[0], keepId(5)]) {
    await goAct(levelAct(id));
    await press(page, `title:stop:${id}`, true);
    await onScreen(page, 'levelCard');
    await audit(page, decoder, `level ${id} card`);
    await press(page, 'title:back', true);
    await onScreen(page, 'levelMap');
  }
});

for (const id of [1, 11, 20]) {
  test(`level ${id} in the new interface: type, targets and contrast at 390x656`, async ({ page, context }) => {
    const decoder = context.pages().find(p => p !== page)!;
    await decoder.goto('about:blank');
    await page.goto('/?test=1&ui=new&look=classic&owner=1');
    await waitForFirstScreen(page);
    await page.evaluate(id => window.__tarpit!.startLevel!(id), id);
    await onScreen(page, 'game');
    await page.waitForTimeout(500);
    await page.evaluate(() => {
      const t = window.__tarpit!;
      t.state!().gold = 4000;
      const types = ['musketeer', 'cannon', 'tarpit', 'longbow'] as const;
      let n = 0;
      for (let col = 1; col < 29 && n < 4; col++) for (let row = 0; row < 15 && n < 4; row++) {
        if (t.buildAt!(col, row, types[n]).ok) { n++; row += 2; col++; }
      }
      t.startWave!(); t.step!(240); t.spawnHorde!(20); t.step!(30);
    });
    // Damage numbers are transient and carry a dark stroke the glyph sampler cannot see.
    await audit(page, decoder, `level ${id} mid-wave`, { skipTexts: /^[−-]\d+$/ });
  });
}

// The Old Keep level's siege screen, if any: since step T3 every Keep level is on the citadel's tiers (level 35 is
// audited on tier five below) and the exhibition (?keep=1) has the older interface, so this skips.
test('Old Keep level: type, targets and contrast at 390x656', async ({ page, context }) => {
  test.skip(OLD_KEEP_LEVEL === undefined, NO_OLD_KEEP);
  const decoder = context.pages().find(p => p !== page)!;
  await decoder.goto('about:blank');
  await page.goto(`/?test=1&ui=new&keep=${OLD_KEEP_LEVEL}`);
  await onScreen(page, 'game');
  await page.waitForTimeout(1500);
  await audit(page, decoder, `keep ${OLD_KEEP_LEVEL} setup`);
});

// Level 32 on the citadel's tier two (step T1 fix round): its setup, and a wave with both pillow windows lit.
// Until F4 three labels were left out here, as known: Start Wave 4.48:1 at 12.5 px (on every level), and a full
// gate's unused Repair, its label 1.37:1 and its warning 1.60:1 on the parchment plaque. F4 gives the plaque its
// parchment inks and the red banner a lighter cream; every text is audited.
test('level 32 (Feather Beds): type, targets and contrast at 390x656', async ({ page, context }) => {
  const decoder = context.pages().find(p => p !== page)!;
  await decoder.goto('about:blank');
  await openTierTwo(page, true, '&look=classic&ui=new');
  await page.waitForTimeout(1500);
  await audit(page, decoder, 'level 32 setup');
  await page.evaluate(() => {
    const t = window.__tarpit!;
    t.startWave!();
    t.step!(60);
  });
  await page.waitForTimeout(500);
  await audit(page, decoder, 'level 32 wave');
});

// Level 35 on tier five (step T3).
test(`level ${FINALE} (Citadel V): type, targets and contrast at 390x656`, async ({ page, context }) => {
  const decoder = context.pages().find(p => p !== page)!;
  await decoder.goto('about:blank');
  await openTierTwo(page, true, '&look=classic&ui=new', TIERS[35]);
  await page.waitForTimeout(1500);
  await audit(page, decoder, `level ${FINALE} setup`);
});

// F4: level 31 in the 3D look, where its open items were measured: the setup with a full gate's unused Repair and its
// warning, and with the gold short of the Repair's price.
test('level 31 in the 3D look: type, targets and contrast at 390x656, Repair unused and unaffordable', async ({ page, context }) => {
  // Two full audits of the 3D look: CI's software renderer needs more than the default 30 s for the screenshots.
  test.setTimeout(180_000);
  const decoder = context.pages().find(p => p !== page)!;
  await decoder.goto('about:blank');
  await page.addInitScript(() => localStorage.setItem('tarpit.look', '3d'));
  await openCitadel(page, true, '&ui=new');
  await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 90_000 });
  await page.waitForTimeout(1500);
  await audit(page, decoder, 'level 31 3D setup');
  await page.evaluate(() => {
    const t = window.__tarpit!, s = t.state!();
    s.gate!.hp = Math.floor(s.gate!.maxHp / 2);
    s.gold = s.level!.gate!.repairCost - 1;
    t.step!(0);
  });
  await page.waitForTimeout(500);
  await audit(page, decoder, 'level 31 3D, Repair unaffordable');
});

test('Old Keep road banners show the approaching groups without tap targets', async ({ page }) => {
  // The siege screens' road banners: the citadel's tiers show the ordinary next-wave line instead.
  test.skip(OLD_KEEP_LEVEL === undefined, NO_OLD_KEEP);
  for (const id of [OLD_KEEP_LEVEL]) {
    await page.goto(`/?test=1&ui=new&keep=${id}`);
    await onScreen(page, 'game');
    const { texts, targets } = await collectTexts(page);
    const headings = texts.filter(({ text }) => /^(East|West) road$/.test(text)).map(({ text }) => text);
    expect(headings).toEqual(['East road', 'West road']);
    expect(Object.keys(targets).filter(key => key.startsWith('road:'))).toEqual([]);
  }
});
