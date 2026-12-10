// Citadel C5 follow-up: level 31's sideways camera (sideways.ts), the owner's
// choice (c, 2026-12-09). On a phone on its side (the floating layout, which
// has a frame) level 31 is seen through it whatever `&lcam=` says; on the
// desktop and tablets, upright and on another board the camera is the one the
// page has, and `&lcam=` changes nothing anywhere. Fitted by fitSideways() at
// each phone size, it keeps every cell, the tower on it, the road and the
// gatehouse on the canvas and clear of the plates; the gate plate and Repair
// find a place clear of every cell, tower and the road; the yard's road is in
// sight at least as far as the shared camera sees it; and the cells are drawn
// larger than the shared camera draws them. The per-view tap, road and gate
// checks run in relief.test.ts.
import { describe, expect, it } from 'vitest';
import { CELL, CITADEL, CITADEL_PATH, type Point, type Rect } from '../../../sim';
import { cleanPortrait, CLEAN_LANDSCAPE, floatingControls, floatingLandscape, type Layout } from '../../layout';
import { gateClashes, gateObstacles, gateRoom, gateSizes, placeGate } from '../../ui/gatePlace';
import { BOARD_CAMERA, Layout3d } from '../camera';
import { BOARDS } from '../tables';
import { CITADEL_UPRIGHT, viewOf } from './board';
import { CITADEL_CELLS, CITADEL_RELIEF, GATE, GATEHOUSE, heightAt, hit, PLATEAU } from './relief';
import { fitSideways, SIDEWAYS_CAMERA } from './sideways';

const SIDEWAYS = floatingLandscape({ width: 844, height: 390 });
const VIEWS: Record<'desktop' | 'sideways' | 'upright', Layout> = {
  desktop: CLEAN_LANDSCAPE,
  sideways: SIDEWAYS,
  upright: cleanPortrait({ width: 390, height: 844 }, false, true),
};
/** The phones on their side the camera is fitted to: the owner's, his Safari with its tab bar, a larger and a smaller one. */
const PAGES = [{ width: 844, height: 390 }, { width: 870, height: 300 }, { width: 932, height: 430 }, { width: 667, height: 375 }];

/** The layout index.ts build() gives `base`. Nothing in the address is read here: `&lcam=` is gone (e2e/look3d-citadel.spec.ts loads the game with it). */
function seen(id: string, base: Layout, camera: string | null = null): Layout3d {
  const { spec, view } = viewOf(id, base, camera);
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

describe('citadel C5: level 31\'s camera on a phone on its side, and nothing else', () => {
  /** Today's shared camera, framed as every landscape board is: what the sideways camera replaced. */
  const shared = new Layout3d(SIDEWAYS, SIDEWAYS.map, BOARD_CAMERA, undefined, CITADEL_RELIEF);

  it('is its own camera, fitted to the canvas, a different picture from the shared one; the interface\'s frame is kept', () => {
    const l = seen('citadel', SIDEWAYS);
    expect(l.camera.spec).toBe(SIDEWAYS_CAMERA);
    expect(l.camera.view).toEqual(fitSideways(SIDEWAYS_CAMERA, SIDEWAYS));
    expect(l.frame).toBe(SIDEWAYS.frame);
    expect(picture(seen('citadel', SIDEWAYS))).not.toEqual(picture(shared));
  });

  it('is c: 36 degrees up, an 18 degree lens, from the south', () => {
    expect(SIDEWAYS_CAMERA).toMatchObject({ fov: 18, position: { x: 600, y: 1670, z: 2598 }, target: { x: 660, y: 0, z: 300 } });
  });

  it('the desktop and tablets (no floating frame) and upright keep their camera', () => {
    expect(seen('citadel', VIEWS.desktop).camera.spec).toBe(BOARD_CAMERA);
    expect(seen('citadel', VIEWS.desktop).camera.view).toBe(VIEWS.desktop.map);
    expect(seen('citadel', VIEWS.upright).camera.spec).toBe(CITADEL_UPRIGHT);
    // ?camera= (the shared landscape candidates) still works on the desktop.
    expect(seen('citadel', VIEWS.desktop, 'c').camera.spec).not.toBe(BOARD_CAMERA);
  });

  it.each(Object.keys(BOARDS).filter((id) => id !== 'citadel'))('%s: every view is the board\'s own camera and frame', (id) => {
    for (const [view, layout] of Object.entries(VIEWS)) {
      const board = BOARDS[id]!, own = layout.kind === 'landscape' ? board.cameras.landscape : board.cameras.portrait;
      const l = seen(id, layout);
      expect(l.camera.spec, view).toBe(own);
      expect(l.camera.view, view).toBe(layout.frame ?? layout.map);
    }
  });
});

describe('citadel C5: the sideways camera', () => {
  const eyeToday = BOARD_CAMERA.position;

  it('sees the yard\'s road at least as far as the shared camera does', () => {
    expect(yardSeenFrom(SIDEWAYS_CAMERA.position)).toBeLessThanOrEqual(yardSeenFrom(eyeToday));
    // Before the gate nothing of the road is hidden.
    expect(ROAD.filter((r) => r.d < 0 && !inSight(SIDEWAYS_CAMERA.position, r.p))).toEqual([]);
  });

  for (const page of PAGES) {
    describe(`${page.width} x ${page.height}`, () => {
      const base = floatingLandscape(page);
      const f = floatingControls(base);
      // Every plate of the sideways interface, and the dock's whole strip (the Next line is in its middle).
      const plates: [string, Rect][] = [['gold and lives', f.stats], ['mute and pause', f.topPlate], ['dock', { x: 0, y: f.cardsPlate.y, width: base.width, height: base.height - f.cardsPlate.y }]];

      it('every cell, its tower, the road and the gatehouse are on the canvas and under no plate', () => {
        const l = seen('citadel', base);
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
        for (const r of ROAD) if (r.d < 0 || inSight(SIDEWAYS_CAMERA.position, r.p)) check(`road ${Math.round(r.d)}`, l.toScreen(r.p));
        check('the gatehouse\'s top', l.camera.project(GATE, PLATEAU + GATEHOUSE.height));
        expect([...new Set(bad)]).toEqual([]);
      });

      it('the gate plate and Repair clear every cell, tower, plate and the road', () => {
        const l = seen('citadel', base);
        const avoid = { ends: [CITADEL_PATH[0], CITADEL_PATH.at(-1)!], cells: CITADEL.buildSites!, others: [...towers(l), f.stats, f.topPlate, f.cardsPlate, f.controlsPlate], road: CITADEL_PATH };
        expect(gateClashes(l, gateSizes(l, true, true), avoid)).toEqual([]);
        const room = gateRoom(placeGate(l, gateSizes(l, true, true), avoid));
        expect(gateObstacles(l, avoid, true).filter((b) => overlaps(room, b))).toEqual([]);
      });

      // On the short page the shared camera draws its cells larger only by cutting the east bastion off the top.
      const short = page.height < 320;
      it(`draws the smallest cell ${short ? 'at least 0.85 of' : 'a fifth larger than'} the shared camera's at this size`, () => {
        const shared = smallestCell(new Layout3d(base, base.map, BOARD_CAMERA, undefined, CITADEL_RELIEF));
        expect(smallestCell(seen('citadel', base))).toBeGreaterThan(shared * (short ? 0.85 : 1.2));
      });
    });
  }
});
