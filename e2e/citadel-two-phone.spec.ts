import { expect, test } from '@playwright/test';
import { api } from './campaign';
import { watch } from './actThreePass';
import { platformWideFactor, useWideFontMetrics } from './campaignFont';
import { buildOnShapedGround, expectControlsClear, expectWallSpotTax, expectTaxPriceShown, expectWhichRoadShown, openTierTwo, shakeAPillowWindow, stillTwo, TIERS } from './citadelTwo';

// Step T1 of the citadel's tiers on a phone (touch), upright and on its side, in Classic: level 32 takes
// towers by tap on open ground and on a wall spot, refuses the bank, the ravine and the castle, and its
// pillow windows feather walkers.

// Step T2: levels 33 and 34 the same, with the which-road notice and the wall spots' tax.
for (const tier of Object.values(TIERS)) for (const [width, height] of [[390, 844], [844, 390], [667, 375]] as const) {
  test(`level ${tier.id} on ${tier.id === 32 ? 'tier two' : 'its tier'} in Classic by touch at ${width} x ${height}`, async ({ page }) => {
    const errors = watch(page);
    await page.setViewportSize({ width, height });
    await openTierTwo(page, true, '&look=classic', tier);
    expect(await api(page, t => t.layout())).toBe(width < height ? 'portrait' : 'landscape');
    // No control covers an open cell (citadelTwo.ts STILL_COVERED is empty after the reshape).
    await expectControlsClear(page, 'classic', tier);
    await expectWhichRoadShown(page, tier);
    await expectTaxPriceShown(page, tier);
    await stillTwo(page, 'classic-setup', tier);
    await buildOnShapedGround(page, true, false, tier);
    await expectWallSpotTax(page, tier, true);
    await stillTwo(page, 'classic-built', tier);
    await shakeAPillowWindow(page, true, tier);
    expect(errors).toEqual([]);
  });
}

// Citadel T4 CI fix (pull request 86): upright, level 34's Classic chip was a cell wide and its "Pay / 80" sat 1.5
// units from the chip's edge at macOS widths; Linux's wider glyphs put it over the edge. With text this platform's
// widths and far wider, the price stays inside the drawn chip with the device gutter (2 CSS px) each side, at 9 CSS px or more.
for (const factor of [platformWideFactor, 1.25, 1.6]) for (const [width, height] of [[390, 664], [390, 844]] as const) {
  test(`level 34's Quartering price fits its Classic chip at ${width} x ${height} with text ${factor.toFixed(2)} times as wide`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await useWideFontMetrics(page, factor);
    await openTierTwo(page, true, '&look=classic', TIERS[34]);
    const chips = await page.evaluate(() => {
      const t = window.__tarpit!;
      const scene = t.game.scene.getScene('game');
      const fit = t.game.canvas.getBoundingClientRect().width / t.game.canvas.width;
      const sites = (scene['siegeControls' as keyof typeof scene] as unknown as {
        sites: { rect: { x: number; y: number; width: number; height: number }; labelObjects: Phaser.GameObjects.Text[] }[] }).sites;
      return sites.map(({ rect, labelObjects: [label] }) => {
        const b = label.getBounds();
        return { text: label.visible ? label.text : '', css: parseFloat(String(label.style.fontSize)) * label.scaleY * fit,
          left: (b.x - rect.x) * fit, right: (rect.x + rect.width - b.right) * fit,
          top: (b.y - rect.y) * fit, bottom: (rect.y + rect.height - b.bottom) * fit, labelWidth: b.width * fit };
      });
    });
    expect(chips).toHaveLength(1);
    const [chip] = chips;
    expect(chip.text, 'the chip shows its price').toBe('Pay\n80');
    expect(chip.labelWidth, 'the label has width').toBeGreaterThan(10);
    expect(chip.css, 'the price in CSS px').toBeGreaterThanOrEqual(9);
    expect(Math.min(chip.left, chip.right), `gutter beside the price ${JSON.stringify(chip)}`).toBeGreaterThanOrEqual(2 - 0.01);
    expect(Math.min(chip.top, chip.bottom), `room over and under the price ${JSON.stringify(chip)}`).toBeGreaterThanOrEqual(0);
  });
}
