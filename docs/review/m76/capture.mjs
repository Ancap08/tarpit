// Milestone 76 pictures: `node docs/review/m76/capture.mjs [base-url]` against
// a served build (default http://localhost:4176/). The real game in the 3D
// look (?test=1&ui=new&look=3d, the review scenario) on the Mac's GPU, at
// 390 x 844, 360 x 640 and 430 x 932, today's upright screen and the same
// screen with &upright=timber, in play, with a tower's panel open, with its
// upgrade choices, paused, with a reward held and its detail open, and with a
// reward offered; and the sideways controls at 844 x 390 (layout A). Writes
// the single pictures and the sheet into this folder.
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const OUT = dirname(fileURLToPath(import.meta.url));
const BASE = process.argv[2] ?? 'http://localhost:4176/';
const UPRIGHT = [{ width: 390, height: 844 }, { width: 360, height: 640 }, { width: 430, height: 932 }];
const SIDEWAYS = { width: 844, height: 390 };
const STATES = ['play', 'tower', 'choices', 'paused', 'held', 'offer'];
const CAPTIONS = {
  play: 'In play', tower: 'A tower selected', choices: 'Its upgrade choices', paused: 'Paused',
  held: 'A reward held, its detail open', offer: 'A reward offered',
};
/** The review scenario's build cells (e2e/look3d.ts SPIKE_CELLS). */
const CELLS = [{ col: 3, row: 5 }, { col: 6, row: 4 }, { col: 11, row: 5 }];

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu'] });

async function shoot(size, query, state, file) {
  const context = await browser.newContext({ viewport: size, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(`${BASE}?test=1&ui=new&look=3d${query}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 90_000 });
  const api = (fn, arg) => page.evaluate(fn, arg);
  const centre = (key) => api((key) => {
    const t = window.__tarpit, r = t.uiRects()[key];
    return t.canvasToPage(r.x + r.width / 2, r.y + r.height / 2);
  }, key);
  const tap = async (p) => page.touchscreen.tap(p.x, p.y);
  // Three Longbows, the first upgraded; 240 gold.
  await api((cells) => {
    const t = window.__tarpit;
    t.state().gold = 900;
    for (const c of cells) t.buildAt(c.col, c.row, 'longbow');
    t.upgradeAt(cells[0].col, cells[0].row);
    t.state().gold = 240;
    t.step(0);
  }, CELLS);
  if (state === 'play') await api(() => { const t = window.__tarpit; t.startWave(); t.step(60 * 9); });
  else if (state === 'tower' || state === 'choices') {
    // For the choices only: the review scenario caps towers at level 2, so the cap is lifted to show the level-3 choices.
    if (state === 'choices') await api(() => { const t = window.__tarpit, s = t.state(); s.level = { ...s.level, maxTowerLevel: 3 }; s.gold = 120; t.step(0); });
    await tap(await api((c) => window.__tarpit.cellToPage(c.col, c.row), CELLS[0]));
    await page.waitForFunction(() => window.__tarpit.uiRects()['panel:sell'] !== undefined);
  } else if (state === 'paused') {
    await tap(await centre('pause'));
    await page.waitForFunction(() => window.__tarpit.uiRects()['pause:resume'] !== undefined);
  } else if (state === 'held') {
    await api(() => { const t = window.__tarpit; t.state().boons = ['longBarrels', 'stickyTar']; t.step(0); });
    await tap(await centre('boon:stickyTar'));
  } else if (state === 'offer') {
    await api(() => { const t = window.__tarpit; t.state().pendingBoon = { wave: 2, options: ['longBarrels', 'keenArrows', 'warChest'] }; t.step(0); });
  }
  // Panels slide in on the real clock; give them time to settle before the picture.
  await page.waitForTimeout(700);
  await page.screenshot({ path: join(OUT, file), type: 'jpeg', quality: 80 });
  await context.close();
}

const name = (look, state, size) => `${look}-${state}-${size.width}x${size.height}.jpg`;
for (const size of UPRIGHT) {
  for (const state of STATES) {
    await shoot(size, '', state, name('today', state, size));
    await shoot(size, '&upright=timber', state, name('timber', state, size));
  }
}
for (const state of STATES) await shoot(SIDEWAYS, '&layout=a', state, name('sideways', state, SIDEWAYS));

// The sheet: one column a phone can scroll, each state today beside timber at 390 x 844, then the
// other two sizes, then the sideways controls beside the upright ones.
const img = (file, width) => `<img src="data:image/jpeg;base64,${readFileSync(join(OUT, file)).toString('base64')}" style="width:${width}px">`;
const pair = (state, size, width) => `<div class="row"><figure>${img(name('today', state, size), width)}<figcaption>Today</figcaption></figure>
  <figure>${img(name('timber', state, size), width)}<figcaption>Timber</figcaption></figure></div>`;
const sections = [
  ...STATES.map(state => `<h2>${CAPTIONS[state]}, 390 x 844</h2>${pair(state, UPRIGHT[0], 380)}`),
  `<h2>In play, 360 x 640 and 430 x 932 (today, timber)</h2><div class="row">${UPRIGHT.slice(1).flatMap(size =>
    ['today', 'timber'].map(look => `<figure>${img(name(look, 'play', size), 185)}<figcaption>${size.width} x ${size.height}, ${look}</figcaption></figure>`)).join('')}</div>`,
  ...['play', 'choices'].map(state => `<h2>${CAPTIONS[state]}: sideways (844 x 390, as shipped) and upright in timber</h2>
    <div class="row"><figure>${img(name('sideways', state, SIDEWAYS), 780)}</figure></div>
    <div class="row" style="margin-top:10px"><figure>${img(name('timber', state, UPRIGHT[0]), 380)}</figure></div>`),
];
const page = await browser.newPage({ deviceScaleFactor: 1, viewport: { width: 800, height: 800 } });
await page.setContent(`<body style="margin:0;background:#1f1a14;color:#f7e7bd;font:22px system-ui">
  <div id="s" style="width:780px;padding:10px">
  <h1 style="font-size:30px;margin:6px 0 4px">Milestone 76: the upright phone in timber and brass</h1>
  <p style="margin:0 0 10px;color:#cdbb9f">Left: today. Right: with the review switch &amp;upright=timber. Same controls, same places, same sizes.</p>
  ${sections.join('\n')}</div>
  <style>h2{font-size:24px;margin:18px 0 6px}.row{display:flex;gap:10px}figure{margin:0}img{display:block;border:1px solid #7a5a2c}
  figcaption{font-size:18px;color:#cdbb9f;padding-top:3px}</style></body>`);
await page.locator('#s').screenshot({ path: join(OUT, 'upright-timber-sheet.jpg'), type: 'jpeg', quality: 74 });
await browser.close();
