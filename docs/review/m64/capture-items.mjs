// Milestone 64 evidence for items 3 to 8:
//   node docs/review/m64/capture-items.mjs [new-url] [old-url]
// `new-url` serves this branch's build (default http://localhost:4176/);
// `old-url`, if given, serves a build of the step 1 commit (a5a5acc) and
// adds a "before" row to each strip. Writes frame strips at 390 x 844 and
// 844 x 390 with ?ui=new into this folder, and the refusal knock's waveform
// beside the two notes it stands in for. Real play (no ?test=1), device
// scale 2; the times under the frames are measured around each screenshot,
// so they are accurate to about 15 ms, not exact.
//
// What the script does by hand and what it sets directly is said in each
// strip's title. Gold, the charge and the reward offer are set through the
// scene, because waiting for a real wave to produce them would take minutes.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const OUT = dirname(fileURLToPath(import.meta.url));
const NEW = process.argv[2] ?? 'http://localhost:4176/';
const OLD = process.argv[3];
const ONLY = process.argv[4]?.split(',');
const SIZES = [{ width: 390, height: 844 }, { width: 844, height: 390 }];
const SCALE = 2;
const BUILDS = [...(OLD ? [{ label: process.argv[5] ?? 'before (step 1)', base: OLD }] : []), { label: 'after', base: NEW }];

const browser = await chromium.launch();

async function open(base, size, look, reduce = false) {
  const context = await browser.newContext({ viewport: size, deviceScaleFactor: SCALE, hasTouch: true, isMobile: true, reducedMotion: reduce ? 'reduce' : 'no-preference' });
  const page = await context.newPage();
  page.on('pageerror', error => console.log('PAGE ERROR', error.message));
  await page.goto(`${base}?ui=new&look=${look}`);
  if (look === '3d') {
    // The 3D look opens straight on its own scenario (Meadow, Longbow only).
    await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 90_000 });
  } else {
    await page.waitForFunction(() => window.__tarpit?.titleReady?.() && !!window.__tarpit.uiRects()['title:freePlay']);
    await page.evaluate(() => {
      localStorage.setItem('tarpit.seenBroadsides', JSON.stringify(['opening', 'secondAct', 'ending']));
      window.__tarpit.setTipsEnabled?.(false);
    });
    await tap(page, await centre(page, 'title:freePlay'));
    await page.waitForFunction(() => window.__tarpit?.titleReady?.() && !!window.__tarpit.uiRects()['title:play']);
    await page.waitForTimeout(400);
    await tap(page, await centre(page, 'title:play'));
  }
  await page.waitForFunction(() => window.__tarpit?.game.scene.isActive('game') && window.__tarpit.uiRects()['bar:musketeer'] !== undefined);
  await page.waitForTimeout(900);
  return { context, page };
}

/** Run `f(scene, arg)` in the page. */
const scene = (page, f, arg) => page.evaluate(({ src, arg }) =>
  new Function('scene', 'arg', `return (${src})(scene, arg);`)(window.__tarpit.game.scene.getScene('game'), arg), { src: f.toString(), arg });

const centre = (page, key) => page.evaluate((key) => {
  const t = window.__tarpit;
  const r = t.uiRects()[key];
  return t.canvasToPage(r.x + r.width / 2, r.y + r.height / 2);
}, key);

/** A canvas rect as a page clip, padded and kept inside the page. */
const clipOf = (page, rect, pad, size) => page.evaluate(([r, pad, size]) => {
  const t = window.__tarpit;
  const a = t.canvasToPage(r.x, r.y), b = t.canvasToPage(r.x + r.width, r.y + r.height);
  const x = Math.max(0, a.x - pad), y = Math.max(0, a.y - pad);
  return { x, y, width: Math.min(size.width, b.x + pad) - x, height: Math.min(size.height, b.y + pad) - y };
}, [rect, pad, size]);

const around = (p, w, h, size) => {
  const x = Math.max(0, Math.min(size.width - w, p.x - w / 2)), y = Math.max(0, Math.min(size.height - h, p.y - h / 2));
  return { x, y, width: w, height: h };
};

const tap = (page, p) => page.touchscreen.tap(p.x, p.y);

/** Screenshots of `clip` as fast as they come until `ms` has passed since `from`. */
async function burst(page, clip, from, ms, frames, label) {
  while (Date.now() - from < ms) {
    const at = Date.now();
    const png = await page.screenshot({ clip });
    frames.push({ png, at: (at + Date.now()) / 2 - from, caption: `${label} +${Math.round((at + Date.now()) / 2 - from)} ms` });
  }
  return frames;
}

/** About `n` frames spread over the run, the first and last always kept. */
const spread = (frames, n) => frames.length <= n ? frames : Array.from({ length: n }, (_, i) => frames[Math.round(i * (frames.length - 1) / (n - 1))]);

async function strip(name, title, rows) {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  const body = rows.map(({ label, frames }) => `<div class="label">${label}</div><div class="row">${frames.map(f =>
    `<figure><img src="data:image/png;base64,${f.png.toString('base64')}"><figcaption>${f.caption}</figcaption></figure>`).join('')}</div>`).join('');
  await page.setContent(`<body style="margin:0;background:#11292b;color:#effcf8;font:14px system-ui"><div id="s" style="display:inline-block;padding:12px">
    <div style="font-weight:600;margin-bottom:4px">${title}</div>${body}</div>
    <style>.row{display:flex;gap:8px;align-items:flex-end}.label{margin:8px 0 4px;color:#aaf1d9;font-size:12px;font-weight:600}
    figure{margin:0}img{display:block;zoom:${1 / SCALE};border:1px solid #557773}figcaption{padding-top:4px;font-size:12px;color:#b9d4ce}</style>`);
  await page.locator('#s').screenshot({ path: join(OUT, name) });
  await page.close();
  console.log('wrote', name);
}

/** One item: `run(page, size, base)` returns its frames for one build; a strip with a row for each build. */
async function item(id, name, title, look, size, run, reduce = false) {
  if (ONLY && !ONLY.includes(id)) return;
  const rows = [];
  for (const { label, base } of BUILDS) {
    const { context, page } = await open(base, size, look, reduce);
    try {
      rows.push({ label, frames: await run(page, size, base === NEW) });
    } catch (error) {
      console.log('FAILED', name, label, error.message.split('\n')[0]);
    }
    await context.close();
  }
  if (rows.length) await strip(name, title, rows);
}

for (const size of SIZES) {
  const tag = `${size.width}x${size.height}`;

  // Item 3a: a tower refused by a cell. A mouse click on the trail with the Musketeer picked
  // (a finger's tap on the trail snaps to the nearest free cell instead, so it is not refused).
  for (const look of ['painted', '3d']) {
    await item('deny', `deny-cell-${look}-${tag}.png`, `"Can't build here": a click on the trail with a tower picked, ${look}, ${tag}`, look, size, async (page, size) => {
      await tap(page, await centre(page, look === '3d' ? 'bar:longbow' : 'bar:musketeer'));
      await page.waitForTimeout(400);
      const at = await page.evaluate(() => {
        const point = window.__tarpit.game.scene.getScene('game').state.map.path[1];
        return window.__tarpit.worldToPage(point.x, point.y);
      });
      const area = around(at, 130, 110, size);
      const frames = [{ png: await page.screenshot({ clip: area }), caption: 'before' }];
      await page.mouse.click(at.x, at.y);
      await burst(page, area, Date.now(), 460, frames, 'click');
      return spread(frames, 8);
    });
  }

  // Item 3b: a tap on a card the gold cannot buy (the Mortar at the start), the card and then the Gold number.
  for (const [part, key, pad] of [['card', 'bar:mortar', 14], ['gold', 'gold', 10]]) {
    await item('deny', `deny-${part}-${tag}.png`, `A tap on the Mortar's card with 100 gold: the ${part === 'card' ? 'card' : 'Gold number'}, painted, ${tag}`, 'painted', size, async (page, size) => {
      const area = await clipOf(page, await page.evaluate(key => window.__tarpit.uiRects()[key], key), pad, size);
      const frames = [{ png: await page.screenshot({ clip: area }), caption: 'before' }];
      await tap(page, await centre(page, 'bar:mortar'));
      await burst(page, area, Date.now(), 380, frames, 'tap');
      return spread(frames, 8);
    });
  }

  // Item 4: the Gold number. The script adds 100 gold, then takes 60 away.
  await item('gold', `gold-${tag}.png`, `Gold counts to its figure: 100 to 200, then 200 to 140 (set by the script), painted, ${tag}`, 'painted', size, async (page, size) => {
    const area = await clipOf(page, await page.evaluate(() => window.__tarpit.uiRects().gold), 8, size);
    const frames = [{ png: await page.screenshot({ clip: area }), caption: 'before' }];
    await scene(page, s => { s.state.gold = 200; });
    await burst(page, area, Date.now(), 520, frames, 'gain');
    const up = spread(frames, 6);
    await page.waitForTimeout(300);
    const fall = [];
    await scene(page, s => { s.state.gold = 140; });
    await burst(page, area, Date.now(), 460, fall, 'spend');
    return [...up, ...spread(fall, 5)];
  });

  // Item 5: the Start Wave pulse, 1.2 s after a tower stands with nothing picked.
  // In the 3D look a screenshot takes most of a second, so its frames fall at
  // scattered points of the 1.4 s cycle. The last strip is Reduce Motion.
  for (const [look, reduce] of [['painted', false], ['3d', false], ['painted', true]]) {
    const file = `pulse-${look === '3d' ? '3d-' : ''}${reduce ? 'still-' : ''}${tag}.png`;
    await item('pulse', file, `Start Wave pulse: a tower stands, nothing is picked, nothing touched for 1.2 s; ${look}${reduce ? ', Reduce Motion' : ''}, ${tag}`, look, size, async (page, size) => {
      const area = await clipOf(page, await page.evaluate(() => window.__tarpit.uiRects().startWave), 28, size);
      await scene(page, (s, arg) => { s.state.gold = 1000; return s.build(arg.cell, arg.type); }, look === '3d' ? { cell: { col: 22, row: 8 }, type: 'longbow' } : { cell: { col: 7, row: 5 }, type: 'musketeer' });
      const built = Date.now();
      await page.waitForTimeout(1150);
      const frames = await burst(page, area, built, look === '3d' ? 9000 : 2700, [], 'built');
      const out = spread(frames, 10);
      // A touch on the grass stops it.
      const grass = await page.evaluate(() => window.__tarpit.cellToPage(2, 2));
      await page.waitForFunction(() => window.__tarpit.game.scene.getScene('game').hud.pulsing !== false, undefined, { timeout: 4000 }).catch(() => undefined);
      await tap(page, grass);
      await page.waitForTimeout(60);
      // Not in the 3D look: a screenshot there takes longer than the 1.2 s wait, so the pulse is back before it lands.
      if (look !== '3d') out.push({ png: await page.screenshot({ clip: area }), caption: 'after a touch' });
      return out;
    }, reduce);
  }

  // Item 6: the Special button. The script starts a wave, empties the charge and gives it 2 s to come back.
  await item('special', `special-${tag}.png`, `Special recharging over 2 s (set by the script), then ready; painted, ${tag}`, 'painted', size, async (page, size) => {
    const area = await clipOf(page, await page.evaluate(() => window.__tarpit.uiRects().special), 10, size);
    await scene(page, s => {
      s.build({ col: 7, row: 5 }, 'musketeer');
      s.startWave();
      s.state.specialCharges = 0;
      s.state.specialRechargeTicks = 120;
      window.__readyAt = 0;
      s.events.on('postupdate', () => { if (!window.__readyAt && s.state.specialCharges > 0) window.__readyAt = Date.now(); });
    });
    const began = Date.now();
    const frames = await burst(page, area, began, 2700, [], 'wait');
    const ready = (await page.evaluate(() => window.__readyAt)) - began;
    // The wait spread out, then the 420 ms after the charge came back, timed from that moment.
    const after = frames.filter(f => f.at >= ready && f.at < ready + 420).map(f => ({ ...f, caption: `ready +${Math.round(f.at - ready)} ms` }));
    return [...spread(frames.filter(f => f.at < ready), 5), ...spread(after, 6)];
  });

  // Item 7: the panels. Each is opened once to learn where it is, closed, then opened and closed again for the frames.
  await item('panels', `panel-tower-${tag}.png`, `Tower panel in (a tap on the tower) and out (a tap on its close button), painted, ${tag}`, 'painted', size, async (page, size) => {
    await scene(page, s => s.build({ col: 7, row: 5 }, 'musketeer'));
    const cell = await page.evaluate(() => window.__tarpit.cellToPage(7, 5));
    await tap(page, cell);
    await page.waitForTimeout(500);
    const area = await clipOf(page, await scene(page, s => s.panel.rect), 22, size);
    await tap(page, await centre(page, 'panel:close'));
    await page.waitForTimeout(500);
    await tap(page, cell);
    const frames = spread(await burst(page, area, Date.now(), 260, [], 'in'), 5);
    await page.waitForTimeout(300);
    await tap(page, await centre(page, 'panel:close'));
    return [...frames, ...spread(await burst(page, area, Date.now(), 200, [], 'out'), 4)];
  });

  await item('panels', `panel-confirm-${tag}.png`, `Build confirm in (a tap on a free cell with the Musketeer picked) and out (a tap on Build), painted, ${tag}`, 'painted', size, async (page, size) => {
    await tap(page, await centre(page, 'bar:musketeer'));
    await page.waitForTimeout(300);
    const cell = await page.evaluate(() => window.__tarpit.cellToPage(7, 5));
    await tap(page, cell);
    await page.waitForTimeout(500);
    const area = await clipOf(page, await page.evaluate(() => window.__tarpit.uiRects().buildConfirm), 24, size);
    // Arm another cell and come back, so the confirm opens again where it was.
    await tap(page, await centre(page, 'bar:musketeer'));
    await page.waitForTimeout(400);
    await tap(page, await centre(page, 'bar:musketeer'));
    await page.waitForTimeout(300);
    await tap(page, cell);
    const frames = spread(await burst(page, area, Date.now(), 260, [], 'in'), 5);
    await page.waitForTimeout(300);
    await tap(page, await centre(page, 'buildConfirm'));
    return [...frames, ...spread(await burst(page, area, Date.now(), 200, [], 'out'), 4)];
  });

  await item('panels', `panel-pause-${tag}.png`, `Pause panel in (a tap on Pause) and out (a tap on Resume), painted, ${tag}`, 'painted', size, async (page, size) => {
    await tap(page, await centre(page, 'pause'));
    await page.waitForTimeout(500);
    const rects = await page.evaluate(() => window.__tarpit.uiRects());
    const a = rects['pause:resume'], b = rects['pause:menu'];
    const box = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y) - 110, width: Math.max(a.x + a.width, b.x + b.width) - Math.min(a.x, b.x), height: Math.max(a.y + a.height, b.y + b.height) - Math.min(a.y, b.y) + 110 };
    const area = await clipOf(page, box, 30, size);
    await tap(page, await centre(page, 'pause:resume'));
    await page.waitForTimeout(500);
    await tap(page, await centre(page, 'pause'));
    const frames = spread(await burst(page, area, Date.now(), 280, [], 'in'), 5);
    await page.waitForTimeout(300);
    await tap(page, await centre(page, 'pause:resume'));
    return [...frames, ...spread(await burst(page, area, Date.now(), 220, [], 'out'), 4)];
  });

  await item('panels', `panel-reward-${tag}.png`, `Reward cards in (an offer set by the script) and out (a tap on the middle card), painted, ${tag}`, 'painted', size, async (page, size) => {
    const offer = s => { s.state.pendingBoon = { wave: 5, options: ['longBarrels', 'keenArrows', 'warChest'] }; };
    await scene(page, offer);
    await page.waitForFunction(() => window.__tarpit.uiRects()['reward:warChest'] !== undefined);
    await page.waitForTimeout(500);
    const rects = await page.evaluate(() => window.__tarpit.uiRects());
    const a = rects['reward:longBarrels'], b = rects['reward:warChest'];
    const box = { x: a.x, y: a.y - 70, width: b.x + b.width - a.x, height: b.y + b.height - a.y + 70 };
    const area = await clipOf(page, box, 20, size);
    await scene(page, s => { s.state.pendingBoon = null; });
    await page.waitForTimeout(500);
    await scene(page, offer);
    const frames = spread(await burst(page, area, Date.now(), 300, [], 'in'), 5);
    await page.waitForTimeout(300);
    await tap(page, await centre(page, 'reward:keenArrows'));
    return [...frames, ...spread(await burst(page, area, Date.now(), 240, [], 'out'), 4)];
  });

  await item('panels', `panel-special-${tag}.png`, `Special menu in (a tap on Special in wave 6, set by the script) and out (a second tap), painted, ${tag}`, 'painted', size, async (page, size) => {
    await scene(page, s => {
      s.build({ col: 7, row: 5 }, 'musketeer');
      s.state.wave = 5;
      s.state.lives = 1000;
      s.startWave();
    });
    await page.waitForTimeout(600);
    await tap(page, await centre(page, 'special'));
    await page.waitForTimeout(500);
    const box = await scene(page, s => s.hud.specialMenuRect);
    if (!box) throw new Error('the Special menu did not open (one special goes straight to aiming)');
    const area = await clipOf(page, box, 20, size);
    await tap(page, await centre(page, 'special'));
    await page.waitForTimeout(500);
    await tap(page, await centre(page, 'special'));
    const frames = spread(await burst(page, area, Date.now(), 260, [], 'in'), 5);
    await page.waitForTimeout(300);
    await tap(page, await centre(page, 'special'));
    return [...frames, ...spread(await burst(page, area, Date.now(), 200, [], 'out'), 4)];
  });

  // Item 8: a build-site marker with a tower built on its cell (through the scene, with gold from the script).
  for (const look of ['3d', 'painted']) {
    await item('markers', `marker-${look}-${tag}.png`, `A tower built on a cell that carries a build-site marker, then sold; ${look}, ${tag}`, look, size, async (page, size) => {
      // The same cell in both builds: the first buildable one the markers' rule picks.
      const cell = look === '3d' ? { col: 22, row: 8 } : { col: 9, row: 5 };
      const at = await page.evaluate(({ col, row }) => window.__tarpit.cellToPage(col, row), cell);
      const area = around(at, 130, 130, size);
      const frames = [{ png: await page.screenshot({ clip: area }), caption: 'empty cell' }];
      const built = await scene(page, (s, arg) => { s.state.gold = 1000; return s.build(arg.cell, arg.type).ok; }, { cell, type: look === '3d' ? 'longbow' : 'musketeer' });
      if (!built) throw new Error(`could not build on ${cell.col},${cell.row}`);
      await burst(page, area, Date.now(), look === '3d' ? 1400 : 240, frames, 'built');
      await page.waitForTimeout(look === '3d' ? 1500 : 500);
      frames.push({ png: await page.screenshot({ clip: area }), caption: 'tower standing' });
      const kept = spread(frames, 6);
      await scene(page, (s, cell) => s.sell(cell), cell);
      await page.waitForTimeout(look === '3d' ? 1500 : 400);
      kept.push({ png: await page.screenshot({ clip: area }), caption: 'sold' });
      return kept;
    });
  }
}

// The refusal knock beside the two notes it stands in for, and the click for scale.
if (!ONLY || ONLY.includes('sound')) {
  const page = await browser.newPage({ deviceScaleFactor: 2 });
  await page.goto(`${NEW}?test=1`);
  await page.waitForFunction(() => window.__tarpit?.audioLab !== undefined);
  const rows = [];
  for (const name of ['deny', 'refuse', 'press', 'place']) {
    const stats = await page.evaluate(n => window.__tarpit.audioLab.render(n), name);
    const phone = await page.evaluate(n => window.__tarpit.audioLab.render(n, true), name);
    const samples = await page.evaluate(n => window.__tarpit.audioLab.samples(n), name);
    rows.push({ name, samples, length: stats.length, peak: stats.peak, loud: stats.loud, phone: phone.rms / stats.rms });
  }
  writeFileSync(join(OUT, 'sounds-deny.json'), JSON.stringify(rows.map(({ name, length, peak, loud, phone }) => ({ name, length, peak, loud, phone })), null, 2) + '\n');
  const W = 620, H = 110, SPAN = 0.45, RATE = 22050;
  const svg = rows.map(({ name, samples, length, peak, loud, phone }) => {
    const n = Math.round(SPAN * RATE);
    let d = '';
    for (let x = 0; x < W; x++) {
      const a = Math.floor(x / W * n), b = Math.floor((x + 1) / W * n);
      let lo = 0, hi = 0;
      for (let i = a; i < b && i < samples.length; i++) { lo = Math.min(lo, samples[i]); hi = Math.max(hi, samples[i]); }
      d += `M${x} ${(H / 2 - hi * H / 2).toFixed(1)}V${(H / 2 - lo * H / 2 + .6).toFixed(1)}`;
    }
    const fresh = name === 'deny';
    return `<div class="row"><div class="what"><b>${name}</b>${fresh ? ' <i>new</i>' : ''}<br>length ${(length * 1000).toFixed(0)} ms<br>peak ${peak.toFixed(2)} of 1.0<br>loudness ${loud.toFixed(3)}<br>through a phone speaker ${(phone * 100).toFixed(0)}%</div>
      <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#0b1e20"/>
      <line x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}" stroke="#557773" stroke-width=".5"/>
      <line x1="0" x2="${W}" y1="${H / 2 - .9 * H / 2}" y2="${H / 2 - .9 * H / 2}" stroke="#ff8d8f" stroke-width=".5" stroke-dasharray="3 3"/>
      <line x1="0" x2="${W}" y1="${H / 2 + .9 * H / 2}" y2="${H / 2 + .9 * H / 2}" stroke="#ff8d8f" stroke-width=".5" stroke-dasharray="3 3"/>
      <line x1="${length / SPAN * W}" x2="${length / SPAN * W}" y1="0" y2="${H}" stroke="#ffda92" stroke-width="1"/>
      <path d="${d}" stroke="${fresh ? '#aaf1d9' : '#b9d4ce'}" stroke-width="1" fill="none"/></svg></div>`;
  }).join('');
  await page.setContent(`<body style="margin:0;background:#11292b;color:#effcf8;font:13px system-ui"><div id="s" style="display:inline-block;padding:14px">
    <div style="font-weight:600;font-size:15px">Milestone 64: the refusal knock beside the two notes it stands in for</div>
    <div style="color:#b9d4ce;margin:4px 0 10px">Each sound alone, before the limiter. Every box is ${SPAN * 1000} ms wide and full scale (-1 to 1) tall. Dashed red: the 0.9 headroom limit. Gold line: where the sound ends.<br>Loudness is the RMS of the loudest 50 ms (the project's level measure). "Through a phone speaker": the share of its RMS left after a 200 Hz high-pass.</div>
    ${svg}</div><style>.row{display:flex;gap:12px;align-items:center;margin-bottom:8px}.what{width:190px;line-height:1.35}i{color:#aaf1d9}</style>`);
  await page.locator('#s').screenshot({ path: join(OUT, 'sounds-deny.png') });
  console.log('wrote sounds-deny.png, sounds-deny.json');
}

await browser.close();
