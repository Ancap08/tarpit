// Citadel C5 follow-up: level 31 on a phone on its side, under review. The
// owner found the shared landscape camera (camera.ts BOARD_CAMERA, made for
// flat boards) gives half the screen to the wall and the ravine, runs the road
// off the right edge, and on a short page (Safari with its tab bar, about
// 870 x 300 CSS px) loses the east bastion above the top. Three cameras of
// the citadel's own are put to him beside today's, chosen in the address with
// `&lcam=a|b|c|d` (docs/review/citadel-c5/README.md, "Sideways cameras"):
// read once, stored nowhere, and only for level 31 on a phone on its side
// (the floating layout). The desktop and tablets keep the shared camera.
//
// Each candidate is a fixed camera (place, aim and lens) and one fit rule,
// fitSideways(): its picture is scaled and placed on the canvas as large as it
// can be while every build cell, the tower standing on it, the whole road and
// the gatehouse's top are on the canvas and clear of the corner plates, the
// dock and the gate plate's place above the tower cards. The same rule serves
// every page size; on a short page it draws the picture smaller instead of
// cutting its top. No three.js here, so it is unit tested (sideways.test.ts).
import { CELL, CITADEL_PATH, type Point, type Rect } from '../../../sim';
import { floatingControls, type Layout } from '../../layout';
import { gateSizes } from '../../ui/gatePlace';
import { BOARD_CAMERA, BoardCamera, type CameraSpec } from '../camera';
import { CITADEL_CELLS, GATE, GATEHOUSE, heightAt, PLATEAU } from './relief';

export type SidewaysName = 'a' | 'b' | 'c' | 'd';

export interface SidewaysCandidate {
  /** What it is, for the review. */
  note: string;
  spec: CameraSpec;
}

/** The haze keeps its place against the camera's distance to what it looks at, as BOARD_CAMERA's does. */
function hazed(fov: number, position: CameraSpec['position'], target: CameraSpec['target']): CameraSpec {
  const reach = (s: Pick<CameraSpec, 'position' | 'target'>) => Math.hypot(s.position.x - s.target.x, s.position.y - s.target.y, s.position.z - s.target.z);
  const k = reach({ position, target }) / reach(BOARD_CAMERA);
  return { fov, position, target, haze: { near: Math.round(BOARD_CAMERA.haze.near * k), far: Math.round(BOARD_CAMERA.haze.far * k) } };
}

/**
 * `a` is today's shared camera (BOARD_CAMERA, framed as every board is); these are the others. Found by a
 * search over tilt (33 to 52 degrees), turn (6 degrees west to 9 east), lens (18 to 36 degrees) and aim,
 * keeping the cameras that pass the checks in relief.test.ts and sideways.test.ts at 844 x 390, 870 x 300,
 * 932 x 430 and 667 x 375, and whose rays past the art (view.ts citadelSight) hide no cell top or road the grey
 * relief shows and see the yard's road from no further past the gate than today's camera (94.8 px). Lower
 * than 37 degrees the yard's houses and wall hide the yard's road to 220 px past the gate or more.
 */
export const SIDEWAYS_CANDIDATES: Record<Exclude<SidewaysName, 'a'>, SidewaysCandidate> = {
  b: { note: "today's lens (36 degrees) a little higher (39 degrees up), turned 6 degrees to look up the road", spec: hazed(36, { x: 507, y: 872, z: 1290 }, { x: 620, y: 0, z: 220 }) },
  c: { note: 'about as low (36 degrees up) through a long lens (18 degrees), from the south: the largest cells', spec: hazed(18, { x: 600, y: 1670, z: 2598 }, { x: 660, y: 0, z: 300 }) },
  d: { note: "about the upright camera's tilt and lens (51 degrees up, 18 degree lens), turned 3 degrees", spec: hazed(18, { x: 566, y: 2208, z: 2086 }, { x: 660, y: 0, z: 300 }) },
};

/** The candidate asked for by `&lcam=`: one of b, c and d, else a (today's camera) for none or an unknown value. */
export function sidewaysName(asked: string | null): SidewaysName {
  return asked === 'b' || asked === 'c' || asked === 'd' ? asked : 'a';
}

/** A board point at a height, and how far (canvas px) it is kept from an edge or a plate. */
interface Keep { x: number; y: number; h: number; m: number }

/** What the fit keeps on the canvas and clear: each cell's centre and corners, the tower on it, the road every 16 px, the gatehouse's top. */
const KEEP: readonly Keep[] = (() => {
  const out: Keep[] = [];
  for (const { cell, height } of CITADEL_CELLS) {
    const x = (cell.col + 0.5) * CELL, y = (cell.row + 0.5) * CELL;
    for (const [dx, dy] of [[0, 0], [-16, -16], [16, -16], [-16, 16], [16, 16]]) out.push({ x: x + dx, y: y + dy, h: height, m: 6 });
    // A tower's top, as the gate plate's test stands it (GameScene.citadelGateAvoid keeps 75 px).
    out.push({ x, y, h: height + 60, m: 2 });
  }
  for (let i = 1; i < CITADEL_PATH.length; i++) {
    const a = CITADEL_PATH[i - 1], b = CITADEL_PATH[i], n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 16);
    for (let k = i === 1 ? 0 : 1; k <= n; k++) {
      const p: Point = { x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n };
      out.push({ ...p, h: heightAt(p.x, p.y), m: 10 });
    }
  }
  out.push({ ...GATE, h: PLATEAU + GATEHOUSE.height, m: 2 });
  return out;
})();

/** The picture's shape: as the shared layout's frame, twice as wide as it is high. */
const ASPECT = 2;

/**
 * The camera's view rect on a floating layout's canvas for `spec`: its picture
 * as large as the canvas allows with every KEEP point on the canvas, below the
 * gold and lives plate and the mute and pause plate where it is under them,
 * above the dock (the tower cards, the Next line, Special, Start Wave and the
 * speed button) and clear of the place the gate plate and Repair take above
 * the tower cards (gatePlace.ts, its bottom-left corner). Of the places the
 * largest picture fits, the middle one across.
 */
export function fitSideways(spec: CameraSpec, layout: Layout): Rect {
  const unit = new BoardCamera(spec, { x: 0, y: 0, width: ASPECT, height: 1 });
  const pts = KEEP.map((k) => { const s = unit.project(k, k.h); return { u: s.x / ASPECT, v: s.y, m: k.m }; });
  const f = floatingControls(layout);
  const W = layout.width, dock = f.cardsPlate.y;
  const g = gateSizes(layout, true, true);
  const gateTop = layout.map.y + layout.map.height - 8 - g.height, gateRight = g.left + g.width + g.gap + g.repairWidth;
  const u0 = Math.min(...pts.map((q) => q.u)), u1 = Math.max(...pts.map((q) => q.u));
  const STEPS = 40;
  /** The view rect of width `vw`, or null where no place across fits it. */
  const place = (vw: number): Rect | null => {
    const vh = vw / ASPECT, span = (u1 - u0) * vw;
    if (span > W - 16) return null;
    const fits: Rect[] = [];
    for (let k = 0; k <= STEPS; k++) {
      const vx = 8 + ((W - 16 - span) * k) / STEPS - u0 * vw;
      let lo = -Infinity, hi = Infinity;
      for (const q of pts) {
        const x = vx + q.u * vw, y = q.v * vh;
        let top = q.m, bottom = dock - q.m;
        for (const r of [f.stats, f.topPlate]) if (x > r.x - q.m && x < r.x + r.width + q.m) top = Math.max(top, r.y + r.height + q.m);
        if (x < gateRight + q.m) bottom = Math.min(bottom, gateTop - q.m);
        lo = Math.max(lo, top - y);
        hi = Math.min(hi, bottom - y);
      }
      // As low as it fits: the picture's foot on the dock, as the shared frame's is.
      if (lo <= hi) fits.push({ x: vx, y: hi, width: vw, height: vh });
    }
    return fits.length ? fits[Math.floor((fits.length - 1) / 2)] : null;
  };
  let best: Rect | null = null, lo = 10, hi = 20 * W;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2, r = place(mid);
    if (r) { best = r; lo = mid; } else hi = mid;
  }
  return best ?? layout.frame ?? layout.map;
}
