// Step F1 of the citadel's finishing batch: the cameras of levels 32 to 35
// (tierCameras.ts). In every layout each tier's picture keeps the yard behind
// the gate, the keep to its roof and the gate on the canvas and clear of the
// controls; the yard is drawn deeper than the shared board cameras drew it on
// a page wider than it is tall, and no smaller upright; the queue before the
// gate is no sliver; and upright the gate plate and Repair find a place clear
// of every open cell and of both roads, ends and all, which the shared
// portrait camera did not leave on levels 33 and 35. The taps, the roads in
// sight and the window buttons are tested in tiers.test.ts and tierTwo.test.ts.
import { describe, expect, it } from 'vitest';
import {
  buildableCells, CELL, cellFromKey, pathLength, positionAlongPath, roadIds, roadPath, TIER_BOARDS, type Cell, type Point, type Rect, type TierMapId,
} from '../../../sim';
import { KEEP_LEVELS } from '../../../sim/keepLevels';
import { cleanPortrait, CLEAN_LANDSCAPE, floatingControls, floatingLandscape, type Layout } from '../../layout';
import { cleanBossBarGeometry } from '../../ui/bossBar';
import { gateObstacles, gateRoom, gateSizes, placeGate, type GateAvoid } from '../../ui/gatePlace';
import { BOARD_CAMERA, BoardCamera, Layout3d, PORTRAIT_CAMERA, type CameraSpec } from '../camera';
import { viewOf } from './board';
import { fitView } from './sideways';
import { TIER_LANDSCAPE, TIER_UPRIGHT, uprightGateRoom } from './tierCameras';
import { tierView } from './tiers';

const IDS: readonly TierMapId[] = ['citadel2', 'citadel3', 'citadel4', 'citadel5'];
const LEVEL: Record<TierMapId, number> = { citadel2: 32, citadel3: 33, citadel4: 34, citadel5: 35 };

/** The layouts the tiers are played in, as GameScene makes them (upright: the new interface's portrait layout). */
const LAYOUTS: [string, Layout, number][] = [
  // Name, layout, CSS px per canvas px on that page.
  ['desktop 1280 x 800', CLEAN_LANDSCAPE, 1280 / 960],
  ['sideways 844 x 390', floatingLandscape({ width: 844, height: 390 }), 844 / floatingLandscape({ width: 844, height: 390 }).width],
  ['sideways 667 x 375', floatingLandscape({ width: 667, height: 375 }), 667 / floatingLandscape({ width: 667, height: 375 }).width],
  ['sideways 870 x 300 (Safari with its tab bar)', floatingLandscape({ width: 870, height: 300 }), 870 / floatingLandscape({ width: 870, height: 300 }).width],
  ['upright 390 x 844', cleanPortrait({ width: 390, height: 844 }, false), 390 / cleanPortrait({ width: 390, height: 844 }, false).width],
  ['upright 390 x 664', cleanPortrait({ width: 390, height: 664 }, false), 390 / cleanPortrait({ width: 390, height: 664 }, false).width],
];

const seen = (id: TierMapId, base: Layout): Layout3d => {
  const { spec, view } = viewOf(id, base, null);
  return new Layout3d(base, base.map, spec, undefined, tierView(id).relief, view);
};
/** The picture the shared board cameras gave before step F1: fitted on a phone on its side, the map box elsewhere. */
const shared = (id: TierMapId, base: Layout): BoardCamera => base.kind === 'landscape'
  ? new BoardCamera(BOARD_CAMERA, base.frame ? fitView(BOARD_CAMERA, base, tierView(id).keep) : base.map)
  : new BoardCamera(PORTRAIT_CAMERA, base.map);

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
/** The yard's depth on the canvas: from the wall's inner face at the gate to the keep's ward, on the plateau. */
const yardDepth = (cam: BoardCamera, id: TierMapId) => {
  const g = TIER_BOARDS[id].gate;
  return dist(cam.project({ x: g.x, y: 192 }, 96), cam.project({ x: g.x, y: 104 }, 96));
};
/** The last 60 px of the main road before the gate on the canvas: where the queue at the gate stands. */
const queueLength = (cam: BoardCamera, id: TierMapId) => {
  const board = TIER_BOARDS[id], tier = tierView(id), p = positionAlongPath(board.map, board.gateDistance - 60);
  return dist(cam.project(p, tier.heightAt(p.x, p.y)), cam.project(board.gate, tier.heightAt(board.gate.x, board.gate.y)));
};

/** The canvas the picture's kept things must be in, and the controls they must not be under, for a layout. */
function roomOf(base: Layout): { inside: Rect; covers: [string, Rect][] } {
  if (base.frame) {
    const f = floatingControls(base);
    return { inside: { x: 0, y: 0, width: base.width, height: f.cardsPlate.y }, covers: [['gold and lives', f.stats], ['mute and pause', f.topPlate]] };
  }
  // Desktop and upright: the map box, between the header and the dock (upright, taps are taken only in it).
  return { inside: base.map, covers: [] };
}

/** The yard's far end and what stands there: the yard shelf's open cells beyond the gate, the keep's roof, the road's end with a walker on it, and the gate. */
function yardMarks(id: TierMapId): { name: string; p: Point; h: number }[] {
  const tier = tierView(id), board = TIER_BOARDS[id], out: { name: string; p: Point; h: number }[] = [];
  buildableCells(board.map).forEach((ok, key) => {
    const c = cellFromKey(key);
    if (!ok || c.row >= 6) return;
    const p = { x: (c.col + 0.5) * CELL, y: (c.row + 0.5) * CELL };
    out.push({ name: `yard cell ${c.col},${c.row}`, p, h: tier.heightAt(p.x, p.y) });
  });
  const k = tier.keepDoor;
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) out.push({ name: `keep roof ${dx},${dy}`, p: { x: k.c.x + (dx * k.width) / 2, y: k.c.y + (dy * k.depth) / 2 }, h: k.base + k.height });
  const end = board.map.path.at(-1)!;
  out.push({ name: 'the road\'s end, a walker\'s head', p: end, h: tier.heightAt(end.x, end.y) + 40 });
  out.push({ name: 'the gate', p: board.gate, h: tier.heightAt(board.gate.x, board.gate.y) });
  out.push({ name: 'the gate leaf\'s top', p: board.gate, h: tier.heightAt(board.gate.x, board.gate.y) + tier.gate.height });
  return out;
}

/** What the gate plate and Repair keep clear of, as GameScene.citadelGateAvoid() gives it in the 3D look. */
function avoidOf(id: TierMapId, l: Layout3d): GateAvoid {
  const map = TIER_BOARDS[id].map;
  const cells: Cell[] = buildableCells(map).flatMap((ok, key) => ok ? [cellFromKey(key)] : []);
  const others = cells.map((cell) => {
    const foot = l.cellRect(cell), centre = { x: cell.col * CELL + CELL / 2, y: cell.row * CELL + CELL / 2 };
    const top = l.camera.project(centre, l.heightAt(centre) + 75);
    return { x: foot.x - foot.width * 0.2, y: top.y, width: foot.width * 1.4, height: foot.y + foot.height - top.y };
  });
  const controls = (KEEP_LEVELS.find((level) => level.id === LEVEL[id])!.windows ?? []).map((w) => {
    const p = l.toScreen(w.position), width = l.turned ? 154 : 116, height = l.turned ? 96 : 80;
    return { x: Math.max(0, Math.min(l.width - width, p.x - width / 2)), y: Math.max(0, Math.min(l.height - height, p.y - height / 2)), width, height };
  });
  const otherRoads = (map.otherRoads ?? []).map((r) => [...r.approach, map.path[r.joinIndex]]);
  return { ends: [map.path[0], map.path.at(-1)!], cells, others, controls, road: map.path, otherRoads, fewest: true };
}

/** Every road's points every 6 px, ends included, that lie under `r` (with `pad` px around it). */
function roadsUnder(id: TierMapId, l: Layout3d, r: Rect, pad: number): string[] {
  const map = TIER_BOARDS[id].map, out: string[] = [];
  for (const road of roadIds(map)) {
    const path = roadPath(map, road), length = pathLength(path);
    for (let d = 0; d <= length; d += 6) {
      const s = l.toScreen(positionAlongPath(path, Math.min(d, length)));
      if (s.x > r.x - pad && s.x < r.x + r.width + pad && s.y > r.y - pad && s.y < r.y + r.height + pad) out.push(`${road ?? 'main'} ${d}`);
    }
  }
  return out;
}

describe('step F1: the tiers\' cameras', () => {
  it('are their own in every layout, and the picture is fitted to it', () => {
    for (const id of IDS) for (const [name, base] of LAYOUTS) {
      const l = seen(id, base);
      expect(l.camera.spec, `${id} ${name}`).toBe(base.kind === 'landscape' ? TIER_LANDSCAPE : TIER_UPRIGHT);
      expect(l.camera.view, `${id} ${name}`).not.toEqual(base.frame ?? base.map);
    }
  });

  for (const id of IDS) for (const [name, base, css] of LAYOUTS) {
    describe(`level ${LEVEL[id]}, ${name}`, () => {
      const l = seen(id, base), before = shared(id, base);

      it('keeps the yard\'s far cells, the keep to its roof, the road\'s end and the gate on the canvas, under no control', () => {
        const { inside, covers } = roomOf(base), bad: string[] = [];
        for (const { name: what, p, h } of yardMarks(id)) {
          const s = l.camera.project(p, h);
          if (!(s.x > inside.x && s.x < inside.x + inside.width && s.y > inside.y && s.y < inside.y + inside.height)) bad.push(`${what} outside ${JSON.stringify(s)}`);
          for (const [k, r] of covers) if (s.x > r.x && s.x < r.x + r.width && s.y > r.y && s.y < r.y + r.height) bad.push(`${what} under ${k}`);
        }
        expect(bad).toEqual([]);
        // The test can fail: the shared camera's picture on the owner's phone on its side (844 x 390) cut the keep's roof off the canvas.
        if (name.startsWith('sideways 844') && id === 'citadel3') {
          const roof = yardMarks(id).filter((m) => m.name.startsWith('keep roof')).map((m) => before.project(m.p, m.h));
          expect(roof.some((s) => s.y < 0)).toBe(true);
        }
      });

      it(base.kind === 'landscape' ? 'draws the yard at least a quarter deeper than the shared camera did' : 'draws the yard no smaller than the shared camera did', () => {
        const now = yardDepth(l.camera, id), was = yardDepth(before, id);
        expect(now / was).toBeGreaterThanOrEqual(base.kind === 'landscape' ? 1.25 : 0.97);
        // On the page: at least 30 CSS px from the wall to the ward (the queue's rows need room too).
        expect(now * css).toBeGreaterThan(30);
      });

      it('draws the queue\'s 60 px before the gate at least 15 CSS px long (no sliver)', () => {
        expect(queueLength(l.camera, id) * css).toBeGreaterThan(15);
      });
    });
  }

  it('level 35 keeps the King’s health clear of the gate in desktop battles', () => {
    const l = seen('citadel5', CLEAN_LANDSCAPE), avoid = avoidOf('citadel5', l);
    const { plate } = placeGate(l, gateSizes(l, true, true), avoid);
    const { bar } = cleanBossBarGeometry(l, avoid.ends[0]);
    expect(plate.x).toBeGreaterThan(bar.x + bar.width);
    expect(plate.x + plate.width).toBeLessThanOrEqual(l.width);
  });

  for (const id of IDS) for (const [name, base] of LAYOUTS.filter(([, b]) => b.kind === 'portrait')) {
    it(`level ${LEVEL[id]}, ${name}: the gate plate and Repair stand clear of every open cell, both roads and their ends`, () => {
      const l = seen(id, base), avoid = avoidOf(id, l), place = placeGate(l, gateSizes(l, true, true), avoid), room = gateRoom(place);
      const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
      expect(gateObstacles(l, avoid, true).filter((b) => overlaps(room, b))).toEqual([]);
      expect(roadsUnder(id, l, room, 10)).toEqual([]);
      // On the two-road tiers it is the room the fit keeps for it: stacked in the bottom right corner.
      if (avoid.otherRoads!.length) {
        expect(place.corner).toBe(7);
        const kept = uprightGateRoom(base);
        expect(room.x >= kept.x && room.y >= kept.y && room.x + room.width <= kept.x + kept.width && room.y + room.height <= kept.y + kept.height).toBe(true);
      }
    });
  }

  // Finishing batch, follow-up to F1: level 35 upright pinned on its own, road by road. The gate plate and Repair (their
  // shared room, 10 px round it) cover no point of the west road and none of the east road, in each upright layout;
  // and the shared portrait camera's place, which F1 replaced, does cover the east road, so that check is not vacuous
  // (an earlier mutation was not caught by the tests above, which pool both roads).
  for (const [name, base] of LAYOUTS.filter(([, b]) => b.kind === 'portrait')) {
    it(`level 35, ${name}: the gate plate stands clear of the west road and of the east road`, () => {
      const id = 'citadel5', map = TIER_BOARDS[id].map, l = seen(id, base), avoid = avoidOf(id, l);
      const room = gateRoom(placeGate(l, gateSizes(l, true, true), avoid));
      const under = roadsUnder(id, l, room, 10);
      expect(roadIds(map).length).toBe(2);
      for (const road of roadIds(map)) expect(under.filter((u) => u.startsWith(`${road ?? 'main'} `)), road ?? 'main').toEqual([]);
      // With the shared portrait camera (before F1) the same placement puts the plate over the east road itself.
      const old = new Layout3d(base, base.map, PORTRAIT_CAMERA, undefined, tierView(id).relief);
      const before = gateRoom(placeGate(old, gateSizes(old, true, true), avoidOf(id, old)));
      const other = roadIds(map).find((r) => r !== map.mainRoad)!;
      expect(roadsUnder(id, old, before, 10).filter((u) => u.startsWith(`${other} `)).length, 'the east road under the plate before F1').toBeGreaterThan(0);
    });
  }

  it('upright, the camera looks down at 65 degrees through a 20 degree lens; sideways at 54 through 18', () => {
    const elevation = (s: CameraSpec) => {
      const dx = s.position.x - s.target.x, dy = s.position.y - s.target.y, dz = s.position.z - s.target.z;
      return (Math.atan2(dy, Math.hypot(dx, dz)) * 180) / Math.PI;
    };
    expect(elevation(TIER_UPRIGHT)).toBeCloseTo(65, 0);
    expect(TIER_UPRIGHT.fov).toBe(20);
    expect(elevation(TIER_LANDSCAPE)).toBeCloseTo(54, 0);
    expect(TIER_LANDSCAPE.fov).toBe(18);
  });

  it('upright, the shared portrait camera left no such place on levels 33 and 35 (what the test above catches)', () => {
    for (const id of ['citadel3', 'citadel5'] as const) {
      const base = LAYOUTS[4][1], spec: CameraSpec = PORTRAIT_CAMERA;
      const l = new Layout3d(base, base.map, spec, undefined, tierView(id).relief);
      const room = gateRoom(placeGate(l, gateSizes(l, true, true), avoidOf(id, l)));
      expect(roadsUnder(id, l, room, 10).length, id).toBeGreaterThan(0);
    }
  });
});
