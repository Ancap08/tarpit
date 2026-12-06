// Milestone 64 evidence: `node docs/review/m64/capture.mjs [base-url]` against a
// served build (default http://localhost:4176/). Writes frame strips and
// short clips of the press and of the placement dust at 390 x 844 and
// 844 x 390 with ?ui=new, and a picture of each new sound's waveform beside
// an existing one, into this folder. Real play (no ?test=1), so the times
// printed under the frames are measured, not exact. Needs ffmpeg for the clips.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const OUT = dirname(fileURLToPath(import.meta.url));
const BASE = process.argv[2] ?? 'http://localhost:4176/';
const SIZES = [{ width: 390, height: 844 }, { width: 844, height: 390 }];
const SCALE = 2;

const browser = await chromium.launch();

async function open(size, look, video) {
  const context = await browser.newContext({
    viewport: size, deviceScaleFactor: SCALE, hasTouch: true, isMobile: true,
    ...(video ? { recordVideo: { dir: video, size } } : {}),
  });
  const page = await context.newPage();
  await page.goto(`${BASE}?ui=new&look=${look}`);
  await page.waitForFunction(() => window.__tarpit?.titleReady?.() && !!window.__tarpit.uiRects()['title:freePlay']);
  await page.evaluate(() => {
    localStorage.setItem('tarpit.seenBroadsides', JSON.stringify(['opening', 'secondAct', 'ending']));
    window.__tarpit.setTipsEnabled?.(false);
  });
  await tap(page, await centre(page, 'title:freePlay'));
  await page.waitForFunction(() => window.__tarpit?.titleReady?.() && !!window.__tarpit.uiRects()['title:play']);
  await page.waitForTimeout(400);
  await tap(page, await centre(page, 'title:play'));
  await page.waitForFunction(() => window.__tarpit?.game.scene.isActive('game') && window.__tarpit.uiRects()['bar:musketeer'] !== undefined);
  await page.waitForTimeout(900);
  return { context, page, touch: await context.newCDPSession(page) };
}

const centre = (page, key) => page.evaluate((key) => {
  const t = window.__tarpit;
  const r = t.uiRects()[key];
  return t.canvasToPage(r.x + r.width / 2, r.y + r.height / 2);
}, key);

const box = (page, key, pad) => page.evaluate(([key, pad]) => {
  const t = window.__tarpit;
  const r = t.uiRects()[key];
  const a = t.canvasToPage(r.x, r.y), b = t.canvasToPage(r.x + r.width, r.y + r.height);
  return { x: Math.max(0, a.x - pad), y: Math.max(0, a.y - pad), width: b.x - a.x + 2 * pad, height: b.y - a.y + 2 * pad };
}, [key, pad]);

const tap = (page, p) => page.touchscreen.tap(p.x, p.y);
const finger = (touch, type, p) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: p.x, y: p.y }] });

/** Screenshots of `clip` as fast as they come until `ms` has passed since `from`. */
async function burst(page, clip, from, ms, frames, label) {
  while (Date.now() - from < ms) {
    const at = Date.now();
    const png = await page.screenshot({ clip });
    frames.push({ png, caption: `${label} +${Math.round((at + Date.now()) / 2 - from)} ms` });
  }
}

async function strip(name, title, frames, pick) {
  const chosen = pick ? pick.map(i => frames[Math.min(frames.length - 1, i)]) : frames;
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  const cells = chosen.map(f => `<figure><img src="data:image/png;base64,${f.png.toString('base64')}"><figcaption>${f.caption}</figcaption></figure>`).join('');
  await page.setContent(`<body style="margin:0;background:#11292b;color:#effcf8;font:14px system-ui"><div id="s" style="display:inline-block;padding:12px">
    <div style="font-weight:600;margin-bottom:8px">${title}</div><div style="display:flex;gap:8px;align-items:flex-end">${cells}</div></div>
    <style>figure{margin:0}img{display:block;zoom:${1 / SCALE};border:1px solid #557773}figcaption{padding-top:4px;font-size:12px;color:#b9d4ce}</style>`);
  await page.locator('#s').screenshot({ path: join(OUT, name) });
  await page.close();
}

function clip(dir, name, startS, lengthS) {
  const webm = readdirSync(dir).find(f => f.endsWith('.webm'));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(startS), '-t', String(lengthS), '-i', join(dir, webm),
    '-an', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(OUT, name)]);
  rmSync(dir, { recursive: true });
}

for (const size of SIZES) {
  const tag = `${size.width}x${size.height}`;

  // The press: a quick tap (finger down about 40 ms) on a build-bar card, then on Start Wave.
  {
    const dir = mkdtempSync(join(tmpdir(), 'm64-'));
    const { context, page, touch } = await open(size, 'painted', dir);
    const began = Date.now();
    for (const key of ['bar:musketeer', 'speed']) {
      const p = await centre(page, key);
      const area = await box(page, key, 14);
      const frames = [{ png: await page.screenshot({ clip: area }), caption: 'at rest' }];
      await finger(touch, 'touchStart', p);
      const down = Date.now();
      await burst(page, area, down, 40, frames, 'down');
      await finger(touch, 'touchEnd', p);
      const up = Date.now();
      await burst(page, area, up, 420, frames, 'up');
      console.log(tag, key, 'finger down for', up - down, 'ms;', frames.length, 'frames');
      await strip(`press-${key.replace(':', '-')}-${tag}.png`, `Press, ${key}, ${tag}, ?ui=new: a tap of ${up - down} ms`, frames, null);
      await page.waitForTimeout(500);
    }
    // A slower run for the clip: three presses a beat apart.
    const from = (Date.now() - began) / 1000;
    for (const key of ['bar:longbow', 'bar:musketeer', 'speed', 'speed']) {
      const p = await centre(page, key);
      await finger(touch, 'touchStart', p);
      await page.waitForTimeout(70);
      await finger(touch, 'touchEnd', p);
      await page.waitForTimeout(600);
    }
    const length = (Date.now() - began) / 1000 - from;
    await context.close();
    clip(dir, `press-${tag}.mp4`, from + 1.2, length);
  }

  // The dust: pick the Musketeer, tap a free cell twice (arm, then build).
  for (const look of ['painted', 'classic']) {
    const dir = mkdtempSync(join(tmpdir(), 'm64-'));
    const { context, page } = await open(size, look, dir);
    const began = Date.now();
    await tap(page, await centre(page, 'bar:musketeer'));
    await page.waitForTimeout(300);
    const cell = await page.evaluate(() => window.__tarpit.cellToPage(7, 5));
    const area = { x: Math.max(0, cell.x - 60), y: Math.max(0, cell.y - 60), width: 120, height: 120 };
    await tap(page, cell);
    await page.waitForTimeout(300);
    const frames = [{ png: await page.screenshot({ clip: area }), caption: 'before' }];
    const confirm = await page.evaluate(() => window.__tarpit.uiRects().buildConfirm ?? null);
    const from = (Date.now() - began) / 1000;
    if (confirm) await tap(page, await centre(page, 'buildConfirm'));
    else await tap(page, cell);
    const placed = Date.now();
    await burst(page, area, placed, 520, frames, 'placed');
    const towers = await page.evaluate(() => window.__tarpit.game.scene.getScene('game').state.towers.length);
    const audio = await page.evaluate(() => window.__tarpit.audio().requested);
    console.log(tag, look, 'towers', towers, 'requested', JSON.stringify(audio), frames.length, 'frames');
    await strip(`dust-${look}-${tag}.png`, `Tower set down, ${look}, ${tag}, ?ui=new`, frames, null);
    await page.waitForTimeout(700);
    await context.close();
    if (look === 'painted') clip(dir, `dust-${tag}.mp4`, from + 1.0, 1.6);
    else rmSync(dir, { recursive: true });
  }
}

// The sounds: each new one beside the sound it stands in for, and a neighbour for scale.
{
  const page = await browser.newPage({ deviceScaleFactor: 2 });
  await page.goto(`${BASE}?test=1`);
  await page.waitForFunction(() => window.__tarpit?.audioLab !== undefined);
  const rows = [];
  for (const name of ['press', 'tap', 'place', 'build', 'impact.cannon', 'death.small']) {
    const stats = await page.evaluate(n => window.__tarpit.audioLab.render(n), name);
    const phone = await page.evaluate(n => window.__tarpit.audioLab.render(n, true), name);
    const samples = await page.evaluate(n => window.__tarpit.audioLab.samples(n), name);
    rows.push({ name, samples, length: stats.length, peak: stats.peak, loud: stats.loud, phone: phone.rms / stats.rms });
  }
  writeFileSync(join(OUT, 'sounds.json'), JSON.stringify(rows.map(({ name, length, peak, loud, phone }) => ({ name, length, peak, loud, phone })), null, 2) + '\n');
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
    const fresh = name === 'press' || name === 'place';
    return `<div class="row"><div class="what"><b>${name}</b>${fresh ? ' <i>new</i>' : ''}<br>length ${(length * 1000).toFixed(0)} ms<br>peak ${peak.toFixed(2)} of 1.0<br>loudness ${loud.toFixed(3)}<br>through a phone speaker ${(phone * 100).toFixed(0)}%</div>
      <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#0b1e20"/>
      <line x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}" stroke="#557773" stroke-width=".5"/>
      <line x1="0" x2="${W}" y1="${H / 2 - .9 * H / 2}" y2="${H / 2 - .9 * H / 2}" stroke="#ff8d8f" stroke-width=".5" stroke-dasharray="3 3"/>
      <line x1="0" x2="${W}" y1="${H / 2 + .9 * H / 2}" y2="${H / 2 + .9 * H / 2}" stroke="#ff8d8f" stroke-width=".5" stroke-dasharray="3 3"/>
      <line x1="${length / SPAN * W}" x2="${length / SPAN * W}" y1="0" y2="${H}" stroke="#ffda92" stroke-width="1"/>
      <path d="${d}" stroke="${fresh ? '#aaf1d9' : '#b9d4ce'}" stroke-width="1" fill="none"/></svg></div>`;
  }).join('');
  await page.setContent(`<body style="margin:0;background:#11292b;color:#effcf8;font:13px system-ui"><div id="s" style="display:inline-block;padding:14px">
    <div style="font-weight:600;font-size:15px">Milestone 64: the click and the thud beside existing sounds</div>
    <div style="color:#b9d4ce;margin:4px 0 10px">Each sound alone, before the limiter. Every box is ${SPAN * 1000} ms wide and full scale (-1 to 1) tall. Dashed red: the 0.9 headroom limit. Gold line: where the sound ends.<br>Loudness is the RMS of the loudest 50 ms (the project's level measure). "Through a phone speaker": the share of its RMS left after a 200 Hz high-pass.</div>
    ${svg}</div><style>.row{display:flex;gap:12px;align-items:center;margin-bottom:8px}.what{width:190px;line-height:1.35}i{color:#aaf1d9}</style>`);
  await page.locator('#s').screenshot({ path: join(OUT, 'sounds.png') });
  console.log(readFileSync(join(OUT, 'sounds.json'), 'utf8'));
}

await browser.close();
