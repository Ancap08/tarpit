// Milestone 63, three styles for the floating layout's controls, as MOCK-UPS
// for Kyle to choose from: pictures only, nothing here is built. Each is the
// real 3D scene at 844 x 390 (photographed from the game with the interface
// hidden) with the controls of the floating layout redrawn over it in HTML,
// at the places the game puts them (?layout=a). Run after `npm run build`:
//
//   PW_PORT=4174 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m63Styles.ts
//
// The towers on the cards are the game's own pictures: in styles A and C the
// interface's card art, cut from the game; in style B the 3D towers standing
// on the board, cut from the scene. Everything else is drawn here with CSS
// and SVG. No file is downloaded and nothing is added to the game.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { preview } from 'vite';

const port = Number(process.env.PW_PORT);
assert.ok(Number.isInteger(port) && port > 0, 'Set PW_PORT to a dedicated preview port.');
const origin = `http://127.0.0.1:${port}`;
const output = process.env.M63_OUT ?? 'docs/review/m63-landscape';
const SCREEN = { width: 844, height: 390, safe: { left: 47, right: 47, bottom: 21 } };
const CELLS = [{ col: 3, row: 5 }, { col: 6, row: 4 }, { col: 11, row: 5 }, { col: 14, row: 9 }, { col: 19, row: 10 }, { col: 22, row: 8 }];
const TOWERS = ['musketeer', 'cannon', 'tarpit', 'longbow', 'mortar', 'firepot'];
const GPU = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'];

interface Box { x: number; y: number; width: number; height: number }
const png = (bytes: Buffer): string => `data:image/png;base64,${bytes.toString('base64')}`;
const at = (r: Box, grow = 0): string => `left:${(r.x - grow).toFixed(1)}px;top:${(r.y - grow).toFixed(1)}px;width:${(r.width + 2 * grow).toFixed(1)}px;height:${(r.height + 2 * grow).toFixed(1)}px;`;
/** A piece of a full-page picture, shown `width` x `height` CSS px. */
const cut = (image: string, from: Box, width: number, height: number): string => {
  const sx = width / from.width, sy = height / from.height;
  return `display:block;flex:none;width:${width.toFixed(1)}px;height:${height.toFixed(1)}px;background:url(${image}) ${(-from.x * sx).toFixed(1)}px ${(-from.y * sy).toFixed(1)}px / ${(SCREEN.width * sx).toFixed(1)}px ${(SCREEN.height * sy).toFixed(1)}px no-repeat;`;
};

const ICON = {
  coin: (c: string) => `<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.6" fill="${c}"/><circle cx="8" cy="8" r="4.3" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="1.2"/></svg>`,
  heart: (c: string) => `<svg viewBox="0 0 16 16"><path d="M8 14 2.2 8.2a3.4 3.4 0 0 1 4.8-4.8L8 4.4l1-1a3.4 3.4 0 0 1 4.8 4.8z" fill="${c}"/></svg>`,
  flag: (c: string) => `<svg viewBox="0 0 16 16"><path d="M3.2 1.5v13" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/><path d="M4 2.4h8.6l-2.2 2.9 2.2 2.9H4z" fill="${c}"/></svg>`,
  bolt: (c: string) => `<svg viewBox="0 0 16 16"><path d="M9.4 1 3 9.2h4L6.4 15 13 6.6H8.8z" fill="${c}"/></svg>`,
  play: (c: string) => `<svg viewBox="0 0 16 16"><path d="M4.2 2.4v11.2L13.4 8z" fill="${c}"/></svg>`,
  pause: (c: string) => `<svg viewBox="0 0 16 16"><rect x="3.4" y="2.6" width="3.2" height="10.8" rx="1" fill="${c}"/><rect x="9.4" y="2.6" width="3.2" height="10.8" rx="1" fill="${c}"/></svg>`,
  sound: (c: string) => `<svg viewBox="0 0 16 16"><path d="M2 6h2.6L8 3v10L4.6 10H2z" fill="${c}"/><path d="M10.2 5.6a3.4 3.4 0 0 1 0 4.8M12 3.8a6 6 0 0 1 0 8.4" fill="none" stroke="${c}" stroke-width="1.4" stroke-linecap="round"/></svg>`,
};

await mkdir(output, { recursive: true });
const server = await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port, strictPort: true } });
const browser = await chromium.launch({ args: GPU });
try {
  const context = await browser.newContext({ viewport: { width: SCREEN.width, height: SCREEN.height }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  // Headless Chromium has no notch: the page's own safe-area rule (index.html, #game) is given the phone's figures.
  await page.addInitScript((safe) => {
    const style = document.createElement('style');
    style.textContent = `#game{left:${safe.left}px !important;right:${safe.right}px !important;bottom:${safe.bottom}px !important}`;
    document.addEventListener('DOMContentLoaded', () => document.head.append(style));
  }, SCREEN.safe);
  await page.goto(`${origin}/?look=3d&ui=new&towers=all&layout=a`);
  await page.waitForFunction(() => window.__tarpit?.game.scene.isActive('game') && !!window.__tarpit.uiRects().startWave, undefined, { timeout: 60_000 });
  await page.evaluate(() => window.__tarpit!.setMuted(true));
  await page.waitForTimeout(600);
  const spots: { x: number; y: number }[] = [];
  for (const [i, cell] of CELLS.entries()) {
    const card = await page.evaluate((key) => {
      const api = window.__tarpit!, r = api.uiRects()[key];
      return api.canvasToPage(r.x + r.width / 2, r.y + r.height / 2);
    }, `bar:${TOWERS[i]}`);
    await page.mouse.click(card.x, card.y);
    const p = await page.evaluate(({ col, row }) => window.__tarpit!.cellToPage(col, row), cell);
    await page.mouse.click(p.x, p.y);
    spots.push(p);
    await page.waitForTimeout(60);
    await page.keyboard.press('Escape');
  }
  const measured = await page.evaluate(() => {
    const api = window.__tarpit!;
    const rects: Record<string, { x: number; y: number; width: number; height: number }> = {};
    for (const [key, r] of Object.entries(api.uiRects())) {
      const p = api.canvasToPage(r.x, r.y), q = api.canvasToPage(r.x + r.width, r.y + r.height);
      rects[key] = { x: p.x, y: p.y, width: q.x - p.x, height: q.y - p.y };
    }
    return { rects };
  });
  const r = measured.rects;
  for (const key of ['plate:stats', 'plate:corner', 'plate:towers', 'plate:wave', 'mute', 'pause', 'special', 'startWave', 'speed', ...TOWERS.map((t) => `bar:${t}`)]) assert.ok(r[key], `no ${key}: is the floating layout on?`);
  await page.mouse.move(420, 200);
  await page.waitForTimeout(300);
  const withUi = png(await page.screenshot({ scale: 'css' }));
  // Ten seconds into wave 1, then the scene alone.
  await page.mouse.click(r.startWave.x + r.startWave.width / 2, r.startWave.y + r.startWave.height / 2);
  await page.mouse.move(420, 200);
  await page.waitForTimeout(10_000);
  await page.addStyleTag({ content: 'canvas:not([data-look="3d"]){visibility:hidden !important}' });
  await page.waitForTimeout(200);
  const scene = png(await page.screenshot({ scale: 'css' }));
  await context.close();

  const PRICE: Record<string, number> = { musketeer: 50, cannon: 80, tarpit: 60, longbow: 40, mortar: 110, firepot: 70 };
  const cards = TOWERS.map((type) => r[`bar:${type}`]);
  /** The interface's own card art (the upper part of each card), and the 3D tower standing on the board. */
  const art = (i: number, w: number, h: number) => cut(withUi, { x: cards[i].x + 5, y: cards[i].y + 1.5, width: cards[i].width - 10, height: cards[i].height * 0.6 }, w, h);
  const model = (i: number, w: number, h: number) => cut(scene, { x: spots[i].x - 19, y: spots[i].y - 40, width: 38, height: 38 * h / w }, w, h);
  // 1500 gold less one of each tower.
  const gold = '1090', lives = '20', wave = '1/8', next = 'Next: 12 Grunt, 4 Runner';
  const pips = (on: string, off: string) => Array.from({ length: 8 }, (_, i) => `<i style="background:${i === 0 ? on : off}"></i>`).join('');
  const stats = r['plate:stats'], middle = { x: r['plate:towers'].x + r['plate:towers'].width + 8, y: r['plate:towers'].y, width: r['plate:wave'].x - r['plate:towers'].x - r['plate:towers'].width - 16, height: r['plate:towers'].height };

  // A: the dark glass of today, tidied: one radius, one type scale, filled icons.
  const A = `
    <div class="a glass" style="${at(stats)}">
      <div class="row"><span class="ic">${ICON.coin('#ffd27a')}</span><b class="gold">${gold}</b><span class="ic gap">${ICON.heart('#ff8f9a')}</span><b>${lives}</b></div>
      <div class="row"><span class="ic">${ICON.flag('#8fe6c8')}</span><b>${wave}</b><span class="pips">${pips('#8fe6c8', 'rgba(143,230,200,.25)')}</span></div>
    </div>
    <div class="a glass btn" style="${at(r.mute, -2)}">${ICON.sound('#e6f4ef')}</div>
    <div class="a glass btn" style="${at(r.pause, -2)}">${ICON.pause('#e6f4ef')}</div>
    <div class="a glass" style="${at(r['plate:towers'])}"></div>
    ${cards.map((c, i) => `<div class="a card" style="${at(c, -1)}"><span style="${art(i, c.width - 12, c.height * 0.6)}"></span><em><span class="ic">${ICON.coin('#ffd27a')}</span>${PRICE[TOWERS[i]]}</em></div>`).join('')}
    <div class="a glass" style="${at(r['plate:wave'])}"></div>
    <div class="a key" style="${at(r.special, -1)}"><span class="ic big">${ICON.bolt('#ffd27a')}</span><small>Special</small></div>
    <div class="a key go" style="${at(r.startWave, -1)}"><span class="ic">${ICON.play('#12332d')}</span>Start Wave</div>
    <div class="a key" style="${at(r.speed, -1)}"><b>1×</b></div>
    <div class="a glass tag" style="left:${middle.x}px;top:${middle.y + 12}px;">${next}</div>`;

  // B: materials from the world: timber, brass, parchment, a painted banner; the 3D towers as portraits.
  const B = `
    <div class="b timber" style="${at(stats, 1)}">
      <div class="row"><span class="chip"><span class="ic">${ICON.coin('#b8862b')}</span>${gold}</span><span class="chip"><span class="ic">${ICON.heart('#a8322a')}</span>${lives}</span></div>
      <div class="row"><span class="chip wide"><span class="ic">${ICON.flag('#2f5d43')}</span>Wave ${wave}</span></div>
    </div>
    <div class="b iron" style="${at(r.mute, -3)}">${ICON.sound('#f0dfb4')}</div>
    <div class="b iron" style="${at(r.pause, -3)}">${ICON.pause('#f0dfb4')}</div>
    <div class="b timber" style="${at(r['plate:towers'], 1)}"></div>
    ${cards.map((c, i) => `<div class="b port" style="${at(c, -1.5)}"><span style="${model(i, c.width - 9, c.height - 19)}"></span><em>${PRICE[TOWERS[i]]}</em></div>`).join('')}
    <div class="b iron" style="${at({ x: r.special.x + (r.special.width - r.special.height) / 2, y: r.special.y, width: r.special.height, height: r.special.height }, -1)}"><span class="ic big">${ICON.bolt('#f3cf6a')}</span></div>
    <div class="b banner" style="${at(r.startWave, 1)}"><span>Start Wave</span></div>
    <div class="b iron" style="${at({ x: r.speed.x + (r.speed.width - r.speed.height) / 2, y: r.speed.y, width: r.speed.height, height: r.speed.height }, -1)}"><b>1×</b></div>
    <div class="b scroll" style="left:${middle.x}px;top:${middle.y + 11}px;">${next}</div>`;

  // C: minimal: no plates; bare chips with a soft shadow; round tower buttons.
  const round = (c: Box, d: number): Box => ({ x: c.x + (c.width - d) / 2, y: c.y + (c.height - d) / 2 - 3, width: d, height: d });
  const C = `
    <div class="c bare" style="left:${stats.x + 4}px;top:${stats.y + 6}px;">
      <span><span class="ic">${ICON.coin('#ffd27a')}</span><b class="gold">${gold}</b></span><span><span class="ic">${ICON.heart('#ff8f9a')}</span><b>${lives}</b></span><span><span class="ic">${ICON.flag('#b8f5de')}</span><b>${wave}</b></span>
    </div>
    <div class="c ghost" style="${at(r.mute, -6)}">${ICON.sound('#fff')}</div>
    <div class="c ghost" style="${at(r.pause, -6)}">${ICON.pause('#fff')}</div>
    ${cards.map((c, i) => `<div class="c disc" style="${at(round(c, 40))}"><span style="${art(i, 34, 34 * (c.height * 0.6) / (c.width - 10))}"></span></div><div class="c cost" style="left:${c.x}px;top:${c.y + c.height - 10}px;width:${c.width}px;">${PRICE[TOWERS[i]]}</div>`).join('')}
    <div class="c ghost" style="${at({ x: r.special.x + (r.special.width - 40) / 2, y: r.special.y + 2.5, width: 40, height: 40 })}">${ICON.bolt('#ffd27a')}</div>
    <div class="c pill" style="${at(r.startWave, -3)}"><span class="ic">${ICON.play('#12332d')}</span>Start Wave</div>
    <div class="c ghost" style="${at({ x: r.speed.x + (r.speed.width - 40) / 2, y: r.speed.y + 2.5, width: 40, height: 40 })}"><b>1×</b></div>
    <div class="c bare small" style="left:${middle.x + 4}px;top:${middle.y + 15}px;">${next}</div>`;

  const frame = (title: string, note: string, body: string) => `<section><h2>${title}</h2><p>${note}</p><div class="f">${body}</div></section>`;
  const html = `<!doctype html><meta charset="utf-8"><style>
    body{margin:0;padding:18px 22px 26px;background:#101314;color:#e9e6dc;font:14px/1.45 -apple-system,system-ui,"Segoe UI",sans-serif;width:${SCREEN.width}px}
    h1{font-size:19px;margin:0 0 4px} h2{font-size:15px;margin:20px 0 2px} p{margin:0 0 8px;color:#b9b6ab;font-size:12.5px}
    .f{position:relative;width:${SCREEN.width}px;height:${SCREEN.height}px;overflow:hidden;background:url(${scene}) 0 0 / ${SCREEN.width}px ${SCREEN.height}px}
    .f>div{position:absolute;box-sizing:border-box}
    .ic{display:inline-block;width:13px;height:13px;vertical-align:-2px;margin-right:3px}.ic svg,.btn svg,.iron>svg,.ghost>svg{display:block;width:100%;height:100%}
    .ic.big{width:17px;height:17px;margin:0}.ic.gap{margin-left:9px}
    /* A */
    .glass{background:rgba(16,36,38,.80);border:1px solid rgba(150,205,195,.30);border-radius:10px;backdrop-filter:blur(5px)}
    .a{font:600 14px/1 -apple-system,system-ui,sans-serif;color:#eef7f3;font-variant-numeric:tabular-nums}
    .a .row{display:flex;align-items:center;height:16px;margin:4.5px 8px 0}.a .gold{color:#ffd98a}
    .pips{display:flex;gap:2px;margin-left:8px}.pips i{width:5px;height:5px;border-radius:1.5px}
    .a.btn{padding:11px}
    .a.card{border-radius:8px;background:#22403f;border:1px solid rgba(150,205,195,.22);display:flex;flex-direction:column;align-items:center;overflow:hidden}
    .a.card>span:first-child{margin-top:1px}.a.card em{font:600 11.5px/1 -apple-system,system-ui,sans-serif;font-style:normal;color:#ffd98a;margin-top:1.5px;display:flex;align-items:center}
    .a.card em .ic{width:9px;height:9px;margin-right:2.5px}
    .a.key{border-radius:8px;background:#22403f;border:1px solid rgba(150,205,195,.22);display:flex;align-items:center;justify-content:center;flex-direction:column;gap:3px}
    .a.key small{font:600 11px/1 -apple-system,system-ui,sans-serif;color:#cfe3dc}
    .a.key.go{white-space:nowrap;flex-direction:row;gap:2px;background:#9be8cf;border-color:#c9f6e6;color:#12332d;font-size:15.5px;font-weight:700}
    .a.tag{padding:5px 9px;font-size:11.5px;font-weight:500;color:#cfe3dc;border-radius:8px;white-space:nowrap}
    /* B */
    .timber{border-radius:6px;background:repeating-linear-gradient(91deg,rgba(0,0,0,.13) 0 1px,rgba(255,220,160,.05) 1px 2px,transparent 2px 9px),linear-gradient(180deg,#86592f,#5e3b1e);box-shadow:0 0 0 1.5px #d2aa52,0 0 0 3px #4a3212,0 3px 5px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,225,170,.25)}
    .b{font:700 13px/1 Georgia,"Iowan Old Style",serif;color:#3a2913;font-variant-numeric:lining-nums}
    .b .row{display:flex;gap:4px;margin:4px 5px 0}
    .chip{display:flex;align-items:center;height:13px;padding:1px 5px;border-radius:2.5px;background:linear-gradient(180deg,#f3e6c3,#e2cf9f);box-shadow:inset 0 0 0 1px rgba(90,60,20,.35),0 1px 1px rgba(0,0,0,.4);flex:1}
    .chip .ic{width:10px;height:10px}.chip.wide{font-size:11.5px}
    .iron{border-radius:50%;background:radial-gradient(circle at 35% 30%,#6b6f73,#2c2f33 70%);box-shadow:0 0 0 2px #d2aa52,0 0 0 3.2px #4a3212,0 3px 5px rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;color:#f0dfb4;padding:9px}
    .iron b{font:700 14px/1 Georgia,serif}.iron .ic.big{width:20px;height:20px}
    .b.port{border-radius:4px;box-shadow:0 0 0 1.5px #d2aa52,0 0 0 2.6px #4a3212;overflow:hidden;background:#33492a}
    .b.port>span{margin:0 auto;filter:saturate(1.05)}
    .b.port em{position:absolute;left:0;right:0;bottom:0;height:15px;display:flex;align-items:center;justify-content:center;font:700 11.5px/1 Georgia,serif;font-style:normal;color:#3a2913;background:linear-gradient(180deg,#f3e6c3,#e0cc9a);box-shadow:0 -1px 0 #8a6a2c}
    .banner{filter:drop-shadow(0 3px 3px rgba(0,0,0,.55))}
    .banner span{position:absolute;inset:3px 0;display:flex;align-items:center;justify-content:center;background:linear-gradient(180deg,#b63a2f,#8d241d);clip-path:polygon(0 0,100% 0,94% 50%,100% 100%,0 100%,6% 50%);color:#f7e7bd;font:700 15px/1 Georgia,serif;font-variant:small-caps;letter-spacing:.6px;text-shadow:0 1px 0 rgba(0,0,0,.4);box-shadow:inset 0 3px 0 #e0b95a,inset 0 -3px 0 #e0b95a}
    .scroll{padding:5px 12px;font:italic 600 11.5px/1 Georgia,serif;color:#3a2913;background:linear-gradient(180deg,#f3e6c3,#dfca97);border-radius:2px;box-shadow:0 0 0 1px rgba(90,60,20,.5),0 2px 4px rgba(0,0,0,.5);white-space:nowrap}
    /* C */
    .c{font:650 14.5px/1 -apple-system,system-ui,sans-serif;color:#fff;font-variant-numeric:tabular-nums}
    .bare{display:flex;gap:12px;text-shadow:0 1px 2px rgba(0,0,0,.85),0 0 6px rgba(0,0,0,.55);white-space:nowrap}.bare .ic{filter:drop-shadow(0 1px 2px rgba(0,0,0,.8))}
    .bare .gold{color:#ffe09a}.bare.small{font-size:11.5px;font-weight:500}
    .ghost{border-radius:50%;background:rgba(12,26,28,.42);box-shadow:0 1px 4px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;padding:10px;backdrop-filter:blur(3px)}
    .ghost b{font-size:13px}
    .disc{border-radius:50%;background:#22403f;box-shadow:0 0 0 1.5px rgba(255,255,255,.35),0 2px 5px rgba(0,0,0,.45);overflow:hidden;display:flex;align-items:center;justify-content:center}
    
    .cost{text-align:center;font-size:11px;color:#ffe09a;text-shadow:0 1px 2px rgba(0,0,0,.9),0 0 5px rgba(0,0,0,.6)}
    .pill{white-space:nowrap;border-radius:22px;background:#9be8cf;color:#12332d;font-weight:700;font-size:15px;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,.4)}
  </style>
  <h1>Milestone 63: three styles for the controls (mock-ups, 844 x 390)</h1>
  <p>Pictures only: none of these is built. The scene is the game's own, ten seconds into wave 1; the controls are redrawn at the places the floating layout puts them. Health bars and build-site markers belong to the interface's canvas and are not shown.</p>
  ${frame('A. Dark glass, tidied', 'Today\'s material with one corner radius, one type scale, filled icons and a coin beside each price.', A)}
  ${frame('B. Materials from the world', 'Timber plates edged in brass, numbers on parchment, iron buttons, a painted Start Wave banner; the towers on the cards are the 3D models.', B)}
  ${frame('C. Minimal', 'No plates: stats as bare figures with a soft shadow, round tower buttons, a single pill for Start Wave.', C)}`;
  const sheet = await browser.newPage({ viewport: { width: SCREEN.width + 44, height: 900 }, deviceScaleFactor: 2 });
  await sheet.setContent(html);
  await sheet.screenshot({ path: join(output, 'styles-844x390-sheet.jpg'), fullPage: true, type: 'jpeg', quality: 88, scale: 'device' });
  console.log(`wrote ${join(output, 'styles-844x390-sheet.jpg')}`);
} finally {
  await browser.close();
  await server.close();
}
