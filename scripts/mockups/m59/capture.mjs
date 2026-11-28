// Capture level 21 (look 3, live) and level 20 at phone and wide sizes,
// plus page positions of the path, build sites and gate for compositing.
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire('/Users/protoned/Projects/tarpit-ui/package.json');
const { chromium } = require('playwright');
const OUT = '/private/tmp/claude-501/-Users-protoned/c0dcae6c-ea91-4dc4-979d-6ec1a8878bf2/scratchpad/m59-research/captures';
fs.mkdirSync(OUT, { recursive: true });
const base = 'http://127.0.0.1:4579';
const sizes = [
  { name: '390x656', width: 390, height: 656, dpr: 2, mobile: true },
  { name: '1280x800', width: 1280, height: 800, dpr: 1, mobile: false },
];
const browser = await chromium.launch();
async function ready(page) {
  await page.waitForFunction(() => window.__tarpit && window.__tarpit.scene() === 'game', null, { timeout: 30000 });
  await page.waitForTimeout(1500);
}
async function geometry(page) {
  return page.evaluate(() => {
    const t = window.__tarpit; const s = t.state();
    const map = s.map;
    const toPage = p => t.worldToPage(p.x, p.y);
    const out = { layout: t.layout(), path: (map.path || []).map(toPage), sites: [], gate: null, uiRects: t.uiRects() };
    const cell = map.cellSize || 30;
    for (const site of (map.buildSites || [])) out.sites.push({ ...t.cellToPage(site.col, site.row), col: site.col, row: site.row });
    if (s.gate) out.gate = { ...s.gate, page: toPage({ x: s.gate.x ?? s.gate.pos?.x ?? 0, y: s.gate.y ?? s.gate.pos?.y ?? 0 }) };
    out.enemies = s.enemies.map(e => ({ type: e.type, page: toPage(e.pos || e) }));
    out.canvas = (() => { const c = document.querySelector('canvas').getBoundingClientRect(); return { x: c.left, y: c.top, w: c.width, h: c.height }; })();
    out.gateRaw = s.gate ? Object.fromEntries(Object.entries(s.gate).filter(([, v]) => typeof v !== 'object')) : null;
    return out;
  });
}
for (const size of sizes) {
  const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.dpr, isMobile: size.mobile, hasTouch: size.mobile });
  const page = await ctx.newPage();
  for (const ui of ['new', 'old']) {
    await page.goto(`${base}/?test=1&ui=${ui}&owner=1&keep=21`);
    await ready(page);
    await page.screenshot({ path: `${OUT}/l21-look3-${ui}-${size.name}-setup.png` });
    const g0 = await geometry(page);
    fs.writeFileSync(`${OUT}/l21-${ui}-${size.name}-setup.json`, JSON.stringify(g0, null, 1));
    await page.evaluate(() => window.__tarpit.startWave());
    await page.evaluate(() => window.__tarpit.step(60 * 40));
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${OUT}/l21-look3-${ui}-${size.name}-wave.png` });
    const g1 = await geometry(page);
    fs.writeFileSync(`${OUT}/l21-${ui}-${size.name}-wave.json`, JSON.stringify(g1, null, 1));
  }
  await page.goto(`${base}/?test=1&ui=new&owner=1`);
  await page.waitForFunction(() => window.__tarpit && window.__tarpit.scene() !== '', null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.__tarpit.startLevel(20));
  await ready(page);
  await page.screenshot({ path: `${OUT}/l20-new-${size.name}-setup.png` });
  for (const lvl of [22]) { break;
    await page.goto(`${base}/?test=1&ui=new&owner=1&keep=${lvl}`);
    await ready(page);
    await page.screenshot({ path: `${OUT}/l${lvl}-look1-new-${size.name}-setup.png` });
  }
  await ctx.close();
}
await browser.close();
console.log('done');
