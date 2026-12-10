// Citadel C5 follow-up: level 31's sideways cameras under review (sideways.ts).
// `&lcam=` picks the camera on level 31 on a phone on its side and changes
// nothing else: on the desktop and tablets, upright, on another board, with a
// bad value or none, the camera is the one the page has without it, and `a` is
// today's picture exactly. Each candidate, fitted by fitSideways() at each
// phone size, keeps every cell, the tower on it, the road and the gatehouse on
// the canvas and clear of the plates; the gate plate and Repair find a place
// clear of every cell, tower and the road; the yard's road is in sight at
// least as far as today's camera sees it; and the cells are drawn larger than
// today's. The per-view tap, road and gate checks run in relief.test.ts.
import { describe, expect, it } from 'vitest';
import { CELL, CITADEL, CITADEL_PATH, type Point, type Rect } from '../../../sim';
import { cleanPortrait, CLEAN_LANDSCAPE, floatingControls, floatingLandscape, type Layout } from '../../layout';
import { gateClashes, gateObstacles, gateRoom, gateSizes, placeGate } from '../../ui/gatePlace';
import { BOARD_CAMERA, Layout3d } from '../camera';
import { BOARDS } from '../tables';
import { CITADEL_UPRIGHT, viewOf } from './board';
import { CITADEL_CELLS, CITADEL_RELIEF, GATE, GATEHOUSE, heightAt, hit, PLATEAU } from './relief';
import { fitSideways, SIDEWAYS_CANDIDATES, sidewaysName } from './sideways';

const SIDEWAYS = floatingLandscape({ width: 844, height: 390 });
const VIEWS: Record<'desktop' | 'sideways' | 'upright', Layout> = {
  desktop: CLEAN_LANDSCAPE,
  sideways: SIDEWAYS,
  upright: cleanPortrait({ width: 390, height: 844 }, false, true),
};
const ASKED = ['', '?lcam=a', '?lcam=b', '?lcam=c', '?lcam=d', '?lcam=zzz', '?lcam=', '?lcam=B', '?level=31&lcam=c&test=1&owner=1'];
/** The phones on their side the candidates are fitted to: the owner's, his Safari with its tab bar, a larger and a smaller one. */
const PAGES = [{ width: 844, height: 390 }, { width: 870, height: 300 }, { width: 932, height: 430 }, { width: 667, height: 375 }];
const NAMES = Object.keys(SIDEWAYS_CANDIDATES) as (keyof typeof SIDEWAYS_CANDIDATES)[];

/** The layout index.ts build() gives `base` for the address `search`. */
function seen(id: string, base: Layout, search: string, camera: string | null = null): Layout3d {
  const { spec, view } = viewOf(id, base, camera, sidewaysName(new URLSearchParams(search).get('lcam')));
  return new Layout3d(base, base.map, spec, undefined, id === 'citadel' ? CITADEL_RELIEF : undefined, view);
}

/** Where the camera puts three board points on the canvas: the same picture puts them in the same place. */
const picture = (l: Layout3d): number[] => [{ x: 180, y: 34 }, { x: 590, y: 222 }, { x: 960, y: 424 }].flatMap((p) => { const q = l.toScreen(p); return [q.x, q.y]; });

const centre = (cell: { col: number; row: number }): Point => ({ x: (cell.col + 0.5) * CELL, y: (cell.row + 0.5) * CELL });
const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** True when the ground at `p` is the first thing a ray from the camera to it meets. */
function inSight(eye: { x: number; y: number; z: number }, p: Point): boolean {
  const h = heightAt(p.x, p.y);
  const met = hit(eye, { x: p.x - eye.x, y: h - eye.y, z: p.y - eye.z });
  return !!met && Math.hypot(met.x - p.x, met.y - p.y) < 1.5 && Math.abs(met.height - h) < 1.5;
}

/** The road every 2 px with its distance past the gate (negative before it). */
const ROAD: { p: Point; d: number }[] = (() => {
  const out: { p: Point; d: number }[] = [];
  let run = 0, gate = 0;
  for (let i = 1; i < CITADEL_PATH.length; i++) {
    const a = CITADEL_PATH[i - 1], b = CITADEL_PATH[i], len = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(len / 2);
    for (let k = 0; k < n; k++) out.push({ p: { x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n }, d: run + (len * k) / n });
    run += len;
    if (b.x === GATE.x && b.y === GATE.y) gate = run;
  }
  return out.map((r) => ({ ...r, d: r.d - gate }));
})();

/** How far past the gate the yard's road is in sight from: the furthest hidden sample. */
const yardSeenFrom = (eye: { x: number; y: number; z: number }) => Math.max(0, ...ROAD.filter((r) => r.d > 0 && !inSight(eye, r.p)).map((r) => r.d));

/** The smallest build cell on the canvas, canvas px across. */
const smallestCell = (l: Layout3d) => Math.min(...CITADEL_CELLS.map(({ cell }) => l.cellRect(cell).width));

/** The space each tower is drawn in, as GameScene.citadelGateAvoid() keeps it clear. */
function towers(l: Layout3d): Rect[] {
  return CITADEL.buildSites!.map((cell) => {
    const foot = l.cellRect(cell), c = centre(cell);
    const top = l.camera.project(c, heightAt(c.x, c.y) + 75);
    return { x: foot.x - foot.width * 0.2, y: top.y, width: foot.width * 1.4, height: foot.y + foot.height - top.y };
  });
}

describe('citadel C5: &lcam= picks level 31\'s camera on a phone on its side and nothing else', () => {
  it('reads b, c and d; anything else is a', () => {
    for (const asked of ['b', 'c', 'd'] as const) expect(sidewaysName(asked)).toBe(asked);
    for (const asked of [null, '', 'a', 'A', 'B', 'zzz', 'e', ' b']) expect(sidewaysName(asked), String(asked)).toBe('a');
  });

  it('a, a bad value or none: today\'s camera and the shared frame, the same picture', () => {
    const today = new Layout3d(SIDEWAYS, SIDEWAYS.map, BOARD_CAMERA, undefined, CITADEL_RELIEF);
    for (const search of ['', '?lcam=a', '?lcam=zzz', '?lcam=', '?lcam=B']) {
      const l = seen('citadel', SIDEWAYS, search);
      expect(l.camera.spec, search).toBe(BOARD_CAMERA);
      expect(l.camera.view, search).toBe(SIDEWAYS.frame);
      expect(picture(l), search).toEqual(picture(today));
    }
  });

  it.each(NAMES)('%s: its own camera, fitted to the canvas, a different picture; the interface\'s frame is kept', (name) => {
    const l = seen('citadel', SIDEWAYS, `?test=1&lcam=${name}`);
    expect(l.camera.spec).toBe(SIDEWAYS_CANDIDATES[name].spec);
    expect(l.camera.view).toEqual(fitSideways(SIDEWAYS_CANDIDATES[name].spec, SIDEWAYS));
    expect(l.frame).toBe(SIDEWAYS.frame);
    expect(picture(l)).not.toEqual(picture(seen('citadel', SIDEWAYS, '')));
  });

  it('the desktop and tablets (no floating frame) and upright keep their camera, whatever &lcam= says', () => {
    for (const search of ASKED) {
      expect(seen('citadel', VIEWS.desktop, search).camera.spec, search).toBe(BOARD_CAMERA);
      expect(seen('citadel', VIEWS.desktop, search).camera.view, search).toBe(VIEWS.desktop.map);
      expect(seen('citadel', VIEWS.upright, search).camera.spec, search).toBe(CITADEL_UPRIGHT);
    }
    // ?camera= (the shared landscape candidates) still works on the desktop, and &lcam= does not change it.
    expect(seen('citadel', VIEWS.desktop, '?lcam=c', 'c').camera.spec).toEqual(seen('citadel', VIEWS.desktop, '', 'c').camera.spec);
  });

  it.each(Object.keys(BOARDS))('%s: every view is the board\'s own camera and frame, whatever &lcam= says', (id) => {
    for (const [view, layout] of Object.entries(VIEWS)) {
      const board = BOARDS[id]!, own = layout.kind === 'landscape' ? board.cameras.landscape : board.cameras.portrait;
      for (const search of ASKED) {
        const l = seen(id, layout, search);
        expect(l.camera.spec, `${view} ${search}`).toBe(own);
        expect(l.camera.view, `${view} ${search}`).toBe(layout.frame ?? layout.map);
      }
    }
  });
});

describe('citadel C5: the sideways cameras under review', () => {
  const eyeToday = BOARD_CAMERA.position;

  it.each(NAMES)('%s sees the yard\'s road at least as far as today\'s camera does', (name) => {
    expect(yardSeenFrom(SIDEWAYS_CANDIDATES[name].spec.position)).toBeLessThanOrEqual(yardSeenFrom(eyeToday));
    // Before the gate nothing of the road is hidden.
    expect(ROAD.filter((r) => r.d < 0 && !inSight(SIDEWAYS_CANDIDATES[name].spec.position, r.p))).toEqual([]);
  });

  for (const page of PAGES) {
    describe(`${page.width} x ${page.height}`, () => {
      const base = floatingLandscape(page);
      const f = floatingControls(base);
      // Every plate of the sideways interface, and the dock's whole strip (the Next line is in its middle).
      const plates: [string, Rect][] = [['gold and lives', f.stats], ['mute and pause', f.topPlate], ['dock', { x: 0, y: f.cardsPlate.y, width: base.width, height: base.height - f.cardsPlate.y }]];

      it.each(NAMES)('%s: every cell, its tower, the road and the gatehouse are on the canvas and under no plate', (name) => {
        const l = seen('citadel', base, `?lcam=${name}`);
        const bad: string[] = [];
        const check = (what: string, s: Point) => {
          if (!(s.x >= 0 && s.x <= base.width && s.y >= 0 && s.y <= base.height)) bad.push(`${what} off the canvas`);
          for (const [k, r] of plates) if (s.x > r.x && s.x < r.x + r.width && s.y > r.y && s.y < r.y + r.height) bad.push(`${what} under ${k}`);
        };
        for (const { cell, height } of CITADEL_CELLS) {
          const c = centre(cell);
          for (const [dx, dy] of [[0, 0], [-16, -16], [16, -16], [-16, 16], [16, 16]]) check(`cell ${cell.col},${cell.row}`, l.camera.project({ x: c.x + dx, y: c.y + dy }, height));
          check(`tower on ${cell.col},${cell.row}`, l.camera.project(c, height + 60));
        }
        for (const r of ROAD) if (r.d < 0 || inSight(SIDEWAYS_CANDIDATES[name].spec.position, r.p)) check(`road ${Math.round(r.d)}`, l.toScreen(r.p));
        check('the gatehouse\'s top', l.camera.project(GATE, PLATEAU + GATEHOUSE.height));
        expect([...new Set(bad)]).toEqual([]);
      });

      it.each(NAMES)('%s: the gate plate and Repair clear every cell, tower, plate and the road', (name) => {
        const l = seen('citadel', base, `?lcam=${name}`);
        const avoid = { ends: [CITADEL_PATH[0], CITADEL_PATH.at(-1)!], cells: CITADEL.buildSites!, others: [...towers(l), f.stats, f.topPlate, f.cardsPlate, f.controlsPlate], road: CITADEL_PATH };
        expect(gateClashes(l, gateSizes(l, true, true), avoid)).toEqual([]);
        const room = gateRoom(placeGate(l, gateSizes(l, true, true), avoid));
        expect(gateObstacles(l, avoid, true).filter((b) => overlaps(room, b))).toEqual([]);
      });

      // On the short page today's camera draws its cells larger only by cutting the east bastion off the top.
      const short = page.height < 320;
      it.each(NAMES)(`%s draws the smallest cell ${short ? 'at least 0.85 of' : 'a fifth larger than'} today's camera at this size`, (name) => {
        const today = smallestCell(seen('citadel', base, ''));
        expect(smallestCell(seen('citadel', base, `?lcam=${name}`))).toBeGreaterThan(today * (short ? 0.85 : 1.2));
      });
    });
  }
});
