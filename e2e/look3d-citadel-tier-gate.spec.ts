import { expect, test, type Page } from '@playwright/test';
import { waitForGame } from './painted';

// Citadel step T3 fix round: in the 3D look the gate of each upper tier (32 to 35) shows whole, damaged and fallen
// apart, with level 31's stages (look3d/citadel/gate.ts): darker as it is broken, and when it falls it lies out over
// the road in front of the passage, so the passage opens. Read from the drawn leaf and from the picture at the gate.

type Drawn = { stage: number; fallen: number; outward: boolean };
const drawn = (page: Page) => page.evaluate(() => (window.__tarpit!.look3d!() as unknown as { gate: Drawn | null }).gate);

/** The mean colour (0-255 per channel) over the passage: a box over the gate's point, where the leaf stands. */
async function passage(page: Page): Promise<number[]> {
  const png = (await page.screenshot()).toString('base64');
  return page.evaluate(async (png) => {
    const t = window.__tarpit!, gate = t.state!().gate!, at = t.worldToPage(gate.x, gate.y);
    const image = new Image();
    image.src = `data:image/png;base64,${png}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(image, 0, 0);
    const data = ctx.getImageData(Math.round(at.x - 10), Math.round(at.y - 24), 20, 20).data;
    const sum = [0, 0, 0];
    for (let i = 0; i < data.length; i += 4) for (let c = 0; c < 3; c++) sum[c] += data[i + c];
    return sum.map((v) => Math.round(v / (data.length / 4)));
  }, png);
}

async function setGate(page: Page, fraction: number): Promise<void> {
  await page.evaluate((f) => {
    const api = window.__tarpit!, gate = api.state!().gate!;
    gate.hp = Math.round(gate.maxHp * f);
    gate.fallen = f === 0;
    api.step!(0);
  }, fraction);
}

for (const id of [32, 33, 34, 35]) {
  test(`level ${id}: the 3D gate shows whole, damaged and fallen apart`, async ({ page }) => {
    await page.goto(`/?test=1&keep=${id}&look=3d`);
    await waitForGame(page);
    await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 2, undefined, { timeout: 90_000 });
    expect(await drawn(page)).toEqual({ stage: 0, fallen: 0, outward: true });
    const whole = await passage(page);
    await setGate(page, 0.3);
    await page.waitForFunction(() => (window.__tarpit!.look3d!() as unknown as { gate: Drawn }).gate.stage === 2);
    await page.waitForTimeout(200);
    const broken = await passage(page);
    await setGate(page, 0);
    // The fall takes 0.6 s of drawn frames.
    await page.waitForFunction(() => (window.__tarpit!.look3d!() as unknown as { gate: Drawn }).gate.fallen === 1, undefined, { timeout: 30_000 });
    await page.waitForTimeout(200);
    expect(await drawn(page)).toEqual({ stage: 3, fallen: 1, outward: true });
    const fallen = await passage(page);
    const gap = (a: number[], b: number[]) => Math.max(...a.map((v, c) => Math.abs(v - b[c])));
    test.info().annotations.push({ type: 'passage colour', description: JSON.stringify({ whole, broken, fallen }) });
    // Damaged: the timber darkens. Fallen: the leaf is gone from the passage and the ground beyond shows.
    expect(broken.reduce((a, b) => a + b), 'darker when broken').toBeLessThan(whole.reduce((a, b) => a + b) - 30);
    expect(gap(fallen, whole), 'the passage changes when the gate falls').toBeGreaterThan(40);
    expect(gap(fallen, broken), 'fallen differs from broken').toBeGreaterThan(40);
    // No timber left in the passage (the timber's blue is under 40 whole, 0 to 10 broken): the leaf lies out on the road.
    expect(Math.min(...fallen), 'the passage is open, not dark timber').toBeGreaterThan(90);
  });
}
