// Step F1 of the citadel's finishing batch (docs/SCOPE-v5.md): the cameras of
// levels 32 to 35 (the citadel's tiers two to five) in the 3D look. Until
// now they were seen through the shared board cameras, made for flat boards:
// sideways and on the desktop the yard behind the wall was a thin band at the
// top of the picture with the keep cut off ("you can't really see much past
// the gate", the owner), and upright the picture was small, hazy and had the
// gate plate over the second road's mouth.
//
// Level 31's sideways camera (sideways.ts, PR 83) is the model: a fixed camera
// through a long lens, and one fit rule that scales and places its picture as
// large as it can be while everything the player needs is on the canvas and
// clear of the controls. Here there are two cameras, one for a page wider
// than it is tall (a phone on its side and the desktop) and one upright, and
// the fit rule is given the room each layout leaves:
//
// - On a phone on its side: level 31's rule (fitView), between the top plates
//   and the dock, clear of the gate plate's place at the bottom left.
// - On the desktop and a tablet (no frame): inside the map box, clear of the
//   gate plate and Repair side by side in its top right corner, over the
//   castle's east end.
// - Upright: inside the map box (only there are taps taken), below the header
//   and above the dock, clear of the gate plate and Repair stacked in the
//   bottom right corner, over the castle's east end where no tower stands and
//   no road runs on any tier. So the pair finds that corner clear of every
//   open cell and of both roads.
//
// What is kept in sight is the tier's own list (tierRelief.ts keep: each open
// cell and the tower on it, every road and a walker's head in the yard) and,
// new here, the keep and the houses whole to their roofs. No three.js here,
// so it is unit tested (tierCameras.test.ts).
import type { Rect, TierMapId } from '../../../sim';
import type { Layout } from '../../layout';
import { gateSizes } from '../../ui/gatePlace';
import { BOARD_CAMERA, BoardCamera, PORTRAIT_CAMERA, type CameraSpec } from '../camera';
import { HOUSE } from './tierRelief';
import { fitView, type Keep } from './sideways';
import { tierView } from './tiers';

/** The haze keeps its place against the camera's distance to what it looks at, as level 31's sideways camera's does. */
function hazed(base: CameraSpec, fov: number, position: CameraSpec['position'], target: CameraSpec['target']): CameraSpec {
  const reach = (s: Pick<CameraSpec, 'position' | 'target'>) => Math.hypot(s.position.x - s.target.x, s.position.y - s.target.y, s.position.z - s.target.z);
  const k = reach({ position, target }) / reach(base);
  return { fov, position, target, haze: { near: Math.round(base.haze.near * k), far: Math.round(base.haze.far * k) } };
}

/**
 * The tiers' camera on a page wider than it is tall (a phone on its side, the desktop, a tablet): from the south, 54
 * degrees above the horizon, through an 18 degree lens (level 31's sideways camera: 36 and 18; the shared board
 * camera: 35 and 36). The long lens draws the far rows nearly as large as the near ones, and the higher eye opens the
 * yard behind the wall: fitted to the canvas, the yard from the wall to the ward is drawn 1.3 to 1.6 times as deep
 * as the shared camera drew it on a phone on its side and 1.7 to 1.8 times on the desktop (tierCameras.test.ts), the
 * keep stands whole, and the queue at the gate, which runs toward the camera, gets rows that can be told apart.
 * Chosen from a search over 36 to 60 degrees, 14 to 36 degree lenses and a turn of up to 6 degrees: the yard's drawn
 * size grows with the height of the eye; a turn costs a sixth of it; 54 keeps the walls and the tiers' steps read as
 * height rather than as a map.
 */
export const TIER_LANDSCAPE: CameraSpec = hazed(BOARD_CAMERA, 18, { x: 480, y: 3167, z: 2541 }, { x: 480, y: 0, z: 240 });

/**
 * The tiers' camera upright: from the east, looking back along the board as every upright camera does, 65 degrees
 * above the horizon through a 20 degree lens (the shared portrait camera: 60 and 26; level 31's: 49 and 20).
 * Upright the picture is held to the map box's 480 px width (only there are taps taken) and its height, so no camera
 * draws the yard much larger than the shared one did; what this one adds is the fit, which draws the board's length
 * over the whole map box and keeps the gate pair's corner clear. Its height is a balance of two measured limits: lower
 * than about 63 degrees the siege ramp's landing on level 35 hides the centre of cell (13, 7); higher than about 67 a
 * walker at the keep's door is drawn under 10 px tall at 390 x 844 (e2e/look3d-citadel-two-yard.spec.ts), while
 * level 34's Quartering chip gets its room along the wall from the height (tierCameras.test.ts, the 3D chip test).
 */
export const TIER_UPRIGHT: CameraSpec = hazed(PORTRAIT_CAMERA, 20, { x: 2158, y: 3598, z: 240 }, { x: 480, y: 0, z: 240 });

/** What a tier's picture keeps in sight: the tier's list, and the keep and the houses to their roofs. */
export function tierKeep(id: TierMapId): readonly Keep[] {
  const tier = tierView(id), out: Keep[] = [...tier.keep];
  const k = tier.keepDoor;
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) out.push({ x: k.c.x + (dx * k.width) / 2, y: k.c.y + (dy * k.depth) / 2, h: k.base + k.height, m: 2 });
  for (const h of tier.board.houses) {
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) out.push({ x: h.x + (dx * HOUSE.width) / 2, y: h.y + (dy * HOUSE.depth) / 2, h: tier.wall.top - 16 + HOUSE.wall + HOUSE.ridge, m: 2 });
  }
  return out;
}

/** How far the fit keeps what it keeps from the gate pair's place, beyond each point's own margin. */
const CLEAR = 16;

/** Room for a picture: the canvas area its kept points must stay inside, and rects they must stay above. */
interface Room { x0: number; x1: number; y0: number; y1: number; below: readonly Rect[]; over?: readonly Rect[] }

/**
 * The view rect of `spec`, of shape `aspect` (width over height), as large as `room` allows with every `keep` point
 * inside it, above each rect of `room.below` and below each of `room.over` where it is over or under it; of the places
 * across that fit, the middle one, and
 * as low as it fits.
 */
function fitInto(spec: CameraSpec, keep: readonly Keep[], room: Room, aspect: number): Rect | null {
  const unit = new BoardCamera(spec, { x: 0, y: 0, width: aspect, height: 1 });
  const pts = keep.map((k) => { const s = unit.project(k, k.h); return { u: s.x / aspect, v: s.y, m: k.m }; });
  const u0 = Math.min(...pts.map((q) => q.u)), u1 = Math.max(...pts.map((q) => q.u));
  const STEPS = 40;
  const place = (vw: number): Rect | null => {
    const vh = vw / aspect, span = (u1 - u0) * vw, across = room.x1 - room.x0;
    if (span > across) return null;
    const fits: Rect[] = [];
    for (let k = 0; k <= STEPS; k++) {
      const vx = room.x0 + ((across - span) * k) / STEPS - u0 * vw;
      let lo = -Infinity, hi = Infinity;
      for (const q of pts) {
        const x = vx + q.u * vw, y = q.v * vh;
        if (x < room.x0 + q.m - 1e-6 || x > room.x1 - q.m + 1e-6) { lo = Infinity; break; }
        let bottom = room.y1 - q.m, top = room.y0 + q.m;
        for (const r of room.below) if (x > r.x - q.m && x < r.x + r.width + q.m) bottom = Math.min(bottom, r.y - q.m);
        for (const r of room.over ?? []) if (x > r.x - q.m && x < r.x + r.width + q.m) top = Math.max(top, r.y + r.height + q.m);
        lo = Math.max(lo, top - y);
        hi = Math.min(hi, bottom - y);
      }
      if (lo <= hi) fits.push({ x: vx, y: hi, width: vw, height: vh });
    }
    return fits.length ? fits[Math.floor((fits.length - 1) / 2)] : null;
  };
  let best: Rect | null = null, lo = 10, hi = 40 * (room.x1 - room.x0);
  for (let i = 0; i < 48; i++) {
    const mid = (lo + hi) / 2, r = place(mid);
    if (r) { best = r; lo = mid; } else hi = mid;
  }
  return best;
}

/**
 * Upright: where the gate plate and Repair stand, stacked in the map box's bottom right corner (gatePlace.ts,
 * place 7), with the space gatePlace keeps around them.
 */
export function uprightGateRoom(layout: Layout): Rect {
  const s = gateSizes(layout, true, true), m = layout.map;
  const inset = s.left - Math.min(s.left, m.x), across = Math.max(s.width, s.repairWidth), tall = s.height + s.gap + s.repairHeight;
  // gatePlace keeps 4 px from what it avoids, and a road's centre line 18 px (scaled as a cell there) from its edge.
  return { x: m.x + m.width - inset - across - CLEAR, y: m.y + m.height - 8 - tall - CLEAR, width: across + 2 * CLEAR, height: tall + 2 * CLEAR };
}

/**
 * On the desktop and a tablet: where the gate plate and Repair stand side by side in the map box's top right corner
 * (gatePlace.ts, place 2), over the castle's east end, with the space gatePlace keeps around them.
 */
export function desktopGateRoom(layout: Layout): Rect {
  const s = gateSizes(layout, true, true), m = layout.map;
  const inset = s.left - Math.min(s.left, m.x), across = s.width + s.gap + s.repairWidth;
  return { x: m.x + m.width - inset - across - CLEAR, y: s.top - CLEAR, width: across + 2 * CLEAR, height: Math.max(s.height, s.repairHeight) + 2 * CLEAR };
}

/** The view rect of `spec` for tier `id` in `layout`, by the room the layout leaves (see the top of this file), or null where nothing fits. */
export function fitTier(spec: CameraSpec, id: TierMapId, layout: Layout): Rect | null {
  const keep = tierKeep(id), m = layout.map;
  if (layout.kind === 'landscape') {
    if (layout.frame) return fitView(spec, layout, keep);
    return fitInto(spec, keep, { x0: m.x + 8, x1: m.x + m.width - 8, y0: m.y + 8, y1: m.y + m.height - 8, below: [], over: [desktopGateRoom(layout)] }, 2);
  }
  const room: Room = { x0: m.x, x1: m.x + m.width, y0: m.y + 4, y1: m.y + m.height - 4, below: [uprightGateRoom(layout)] };
  return fitInto(spec, keep, room, m.width / m.height);
}

/** The tier's picture in `layout`: its camera and its view rect (board.ts viewOf). */
export function tierPicture(id: TierMapId, layout: Layout): { spec: CameraSpec; view: Rect } {
  const spec = layout.kind === 'landscape' ? TIER_LANDSCAPE : TIER_UPRIGHT;
  return { spec, view: fitTier(spec, id, layout) ?? layout.frame ?? layout.map };
}
