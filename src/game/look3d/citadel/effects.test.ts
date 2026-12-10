// Citadel step C3, the verifier's must-fix (docs/review/citadel-c3/
// verify-sonnet-c3-2026-12-09.md, finding 1): every effect placed on the
// citadel stands on its ground. For each Special (the Keg, the Tar Barrel,
// the Fire Arrows, the Guards' and the Barricade's aim), each mark a shot
// leaves, the puffs, the tar on those wading and the Barricade's pieces, the
// test poses the effects at a point on the low road, a terrace, the bridge
// and the yard on the plateau, and samples the height each is drawn at
// against the relief (relief.ts heightAt). A mark on the ground is laid on
// it a little over the ground everywhere, and never past a step from its
// middle (so never over the ravine or up a wall).
//
// The tower's reach, the selection ring, the cell mark, the guards, the
// barrier and the shots are posed by the view: e2e/look3d-citadel.spec.ts.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SPECIAL_DEFS, type Enemy, type GameState, type Zone } from '../../../sim';
import type { Look3dAssets } from '../assets';
import { Blockers } from '../blockers';
import { Drape, overGround, type Ground } from '../drape';
import { BoardFx, type EnemySpot } from '../fx';
import { KEG, TAR_POOL, VOLLEY, barrelPlace } from '../specials';
import { FEATHERS } from '../feathers';
import { SHOT_KINDS } from '../tables';
import { heightAt } from './relief';

const ground: Ground = heightAt;
const assets = { models: {} } as unknown as Look3dAssets;

/** On the road: the low road, the first terrace, the bridge over the ravine, the yard inside the wall. */
const PLACES = [
  { name: 'low road', x: 700, y: 424, height: 0 },
  { name: 'terrace', x: 700, y: 320, height: 24 },
  { name: 'bridge', x: 700, y: 222, height: 48 },
  { name: 'plateau', x: 290, y: 44, height: 48 },
] as const;

type Mesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
interface Inside {
  marks: { mesh: Mesh; born: number; life: number }[];
  puff: Float32Array;
  aimFill: Mesh;
  aimEdge: Mesh;
  aimPlaces: Mesh[];
  aimWall: THREE.Object3D;
  aimNo: THREE.Object3D;
  specials: {
    zones: Map<number, { pool?: Mesh; rim?: Mesh; sheen?: Mesh[]; char?: Mesh; light?: Mesh; edge?: Mesh; barrel?: THREE.Object3D; sack?: THREE.Object3D; group: THREE.Group }>;
    debris: THREE.InstancedMesh; arrows: THREE.InstancedMesh; flames: THREE.InstancedMesh; blaze: THREE.InstancedMesh; wall: THREE.InstancedMesh;
    feathers: THREE.InstancedMesh; boots: THREE.InstancedMesh; strands: THREE.InstancedMesh; tunics: THREE.InstancedMesh;
  };
}

function board(withGround = true): { scene: THREE.Scene; fx: BoardFx; inside: Inside } {
  const scene = new THREE.Scene();
  const fx = new BoardFx(scene, assets, false, { x: 960, y: 34, height: 580 }, ground, withGround ? ground : null);
  return { scene, fx, inside: fx as unknown as Inside };
}

function game(zones: Zone[] = [], enemies: Partial<Enemy>[] = [], tick = 1000): GameState {
  return { tick, zones, enemies, towers: [], blockers: [], events: [] } as unknown as GameState;
}

/**
 * True when the ground steps on the straight way from (ax, az) to (bx, bz): a rise of over 3 px from one
 * point 2 px along to the next (the ramps rise 1.3 at most; the lowest step, a terrace's lip, 24). The test's
 * own numbers, not drape.ts's.
 */
function stepBetween(ax: number, az: number, bx: number, bz: number): boolean {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 2);
  let before = ground(ax, az);
  for (let i = 1; i <= n; i++) {
    const h = ground(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n);
    if (Math.abs(h - before) > 3) return true;
    before = h;
  }
  return false;
}

/** A mark laid on the ground: every vertex drawn `low` to `high` over the ground under it, none past a step from (cx, cz); how far it reaches. */
function laid(what: string, mesh: Mesh, cx: number, cz: number, low: number, high: number): number {
  const points = overGround(mesh, ground);
  expect(points.length, `${what}: nothing drawn`).toBeGreaterThan(0);
  let far = 0;
  const wrong: string[] = [];
  for (const p of points) {
    if (p.over < low || p.over > high) wrong.push(`${what} at ${p.x.toFixed(1)},${p.z.toFixed(1)}: ${p.over.toFixed(2)} over the ground`);
    else if (stepBetween(cx, cz, p.x, p.z)) wrong.push(`${what} at ${p.x.toFixed(1)},${p.z.toFixed(1)}: past a step from its middle (ground ${ground(p.x, p.z).toFixed(1)} vs ${ground(cx, cz).toFixed(1)})`);
    far = Math.max(far, Math.hypot(p.x - cx, p.z - cz));
  }
  expect(wrong.slice(0, 5), `${wrong.length} wrong`).toEqual([]);
  return far;
}

const instance = (mesh: THREE.InstancedMesh, i: number) => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(mesh.instanceMatrix.array, i * 16));

/** Every puff let go at time `t`: drawn no lower than the ground under it (it is held over the ground where it was let go), and not far over it. */
function puffsBorn(inside: Inside, t: number, what: string, high = 120): number {
  const p = inside.puff, wrong: string[] = [];
  let n = 0;
  for (let o = 0; o < p.length; o += 16) {
    if (p[o + 6] !== t) continue;
    n++;
    const over = Math.max(0.5 + p[o + 15], p[o + 1]) - ground(p[o], p[o + 2]);
    if (over < 0 || over > high) wrong.push(`${what} puff at ${p[o].toFixed(0)},${p[o + 2].toFixed(0)}: ${over.toFixed(1)} over the ground`);
    // It never falls below the ground where it was let go.
    expect(p[o + 15]).toBeCloseTo(ground(p[o], p[o + 2]), 3);
  }
  expect(wrong.slice(0, 5)).toEqual([]);
  return n;
}

describe('citadel C3: every effect stands on the citadel\'s ground', () => {
  it('the four places are on the road at the heights named', () => {
    for (const place of PLACES) expect(ground(place.x, place.y), place.name).toBe(place.height);
  });

  it.each(PLACES)('$name: the Keg\'s flash, ring and scorch are laid on the ground to the first step; its fire, smoke and pieces start on it', (place) => {
    const { fx, inside } = board();
    const t = 1000, radius = SPECIAL_DEFS.keg.radius;
    fx.begin(t);
    fx.onEvents([{ kind: 'special', type: 'keg', x: place.x, y: place.y, radius, hits: 0 }]);
    expect(puffsBorn(inside, t, 'keg')).toBeGreaterThan(0);
    // The marks at their full size (the ring at KEG.ring, the glows and scorch grown).
    fx.pose(game(), t + KEG.ring, () => null);
    const marks = inside.marks.filter((mark) => mark.mesh.visible && t + KEG.ring - mark.born < mark.life);
    // The two glows, the ring and the scorch; the white flash is gone by now.
    expect(marks.length).toBe(3);
    for (const mark of marks) {
      const far = laid(`keg mark`, mark.mesh, place.x, place.y, 1.2, 1.4);
      // It reaches out along the road at least half its radius (the bridge is narrow across, long along).
      expect(far).toBeGreaterThan(radius * 0.5);
    }
    // The pieces, thrown and lying: on the ground under each (or a little over, in the air).
    for (const age of [20, 60]) {
      fx.pose(game(), t + age, () => null);
      for (let i = 0; i < inside.specials.debris.count; i++) {
        const at = instance(inside.specials.debris, i);
        // Not thrown (its scale 0) or not this blast's.
        if (new THREE.Vector3().setFromMatrixScale(new THREE.Matrix4().fromArray(inside.specials.debris.instanceMatrix.array, i * 16)).x < 0.01) continue;
        if (Math.hypot(at.x - place.x, at.z - place.y) > radius * 1.2) continue;
        expect(at.y - ground(at.x, at.z), `piece ${i} at ${age}`).toBeGreaterThanOrEqual(-0.01);
        expect(at.y - ground(at.x, at.z), `piece ${i} at ${age}`).toBeLessThan(120);
      }
    }
  });

  it.each(PLACES)('$name: the Tar Barrel\'s barrel lands, splashes and pools on the ground, the pool stopping at a step', (place) => {
    const { fx, inside } = board();
    const ticks = SPECIAL_DEFS.tarBarrel.zoneTicks, radius = SPECIAL_DEFS.tarBarrel.radius, tick = 1000;
    const zone = (age: number): Zone => ({ id: 3, type: 'tarBarrel', x: place.x, y: place.y, radius, ticksLeft: ticks - age });
    const enemy: Partial<Enemy> = { id: 7, slowTicksLeft: 0, specialSlowTicksLeft: 40 };
    const spot: EnemySpot = { x: place.x + 3, y: place.y, altitude: ground(place.x + 3, place.y), girth: 6, height: 20, ground: ground(place.x + 3, place.y) };
    let splashed = 0;
    for (let age = 0; age <= 90; age++) {
      fx.begin(tick + age);
      fx.pose(game([zone(age)], [enemy], tick + age), tick + age, (id) => (id === 7 ? spot : null));
      const view = inside.specials.zones.get(3)!;
      if (age === TAR_POOL.flight - 1) {
        // The barrel just before it lands: as high over the ground at the point aimed at as over the flat boards' ground.
        const flat = { x: 0, y: 0, z: 0 };
        barrelPlace(age, 960 - place.x, 34 - place.y, flat);
        expect(view.barrel!.visible).toBe(true);
        expect(view.barrel!.position.y - ground(place.x, place.y)).toBeCloseTo(flat.y, 5);
      }
      if (age === TAR_POOL.flight) splashed = puffsBorn(inside, tick + age, 'splash');
      if (age === FEATHERS.burst) expect(puffsBorn(inside, tick + age, 'sack')).toBeGreaterThan(0);
    }
    expect(splashed).toBeGreaterThan(0);
    const view = inside.specials.zones.get(3)!;
    // The pool and its rim, all spread: laid on the ground to the first step.
    expect(laid('pool', view.pool!, place.x, place.y, 1.1, 1.2)).toBeGreaterThan(radius * 0.5);
    laid('rim', view.rim!, place.x, place.y, 1.2, 1.3);
    for (const sheen of view.sheen!.filter((mesh) => mesh.visible)) {
      const at = sheen.getWorldPosition(new THREE.Vector3());
      expect(at.y - ground(at.x, at.z)).toBeCloseTo(1.35, 5);
    }
    // The tar on the feet of one wading it, and the feathers lying and stuck: on the ground under them.
    expect(inside.specials.boots.count).toBe(1);
    expect(instance(inside.specials.boots, 0).y - spot.ground).toBeCloseTo(0.8, 5);
    for (let i = 0; i < inside.specials.feathers.count; i++) {
      const at = instance(inside.specials.feathers, i);
      expect(at.y - ground(at.x, at.z), `feather ${i}`).toBeGreaterThan(-1);
    }
  });

  it.each(PLACES)('$name: the Fire Arrows strike, burn and char the ground, laid to the first step', (place) => {
    const { fx, inside } = board();
    const ticks = SPECIAL_DEFS.fireArrows.zoneTicks, radius = SPECIAL_DEFS.fireArrows.radius, tick = 1000;
    const zone = (age: number): Zone => ({ id: 5, type: 'fireArrows', x: place.x, y: place.y, radius, ticksLeft: ticks - age });
    let struck = 0;
    for (let age = 0; age <= 90; age++) {
      fx.begin(tick + age);
      fx.pose(game([zone(age)], [], tick + age), tick + age, () => null);
      if (age >= VOLLEY.flight && age <= VOLLEY.land + 6) struck += puffsBorn(inside, tick + age, 'arrow');
      if (age === VOLLEY.blaze + 10) {
        // The great flame stands on the ground at the middle.
        for (let i = 0; i < inside.specials.blaze.count; i++) expect(instance(inside.specials.blaze, i).y - ground(place.x, place.y)).toBeCloseTo(1, 5);
      }
    }
    expect(struck).toBeGreaterThan(0);
    // Every arrow that struck stands in the ground where it landed; its flame burns on that ground.
    const s = inside.specials;
    expect(s.arrows.count).toBeGreaterThan(0);
    for (let i = 0; i < s.flames.count; i++) {
      const flame = instance(s.flames, i), arrow = instance(s.arrows, i);
      expect(flame.y - ground(flame.x - 2, flame.z + 1), `flame ${i}`).toBeCloseTo(1, 4);
      expect(arrow.y - ground(arrow.x, arrow.z), `arrow ${i}`).toBeGreaterThan(-2.5);
      expect(arrow.y - ground(arrow.x, arrow.z), `arrow ${i}`).toBeLessThan(1);
    }
    const view = s.zones.get(5)!;
    expect(laid('burnt ground', view.char!, place.x, place.y, 1.1, 1.2)).toBeGreaterThan(radius * 0.5);
    laid('its light', view.light!, place.x, place.y, 1.3, 1.4);
    laid('its edge', view.edge!, place.x, place.y, 1.1, 1.2);
    // The archers on the town side stand on their ground.
    for (let i = 0; i < s.tunics.count; i++) {
      const at = instance(s.tunics, i);
      expect(at.y).toBe(ground(at.x, at.z));
    }
  });

  it.each(PLACES)('$name: the aiming circles of the Keg, the Tar Barrel and the Fire Arrows, and the Guards\' and the Barricade\'s marks, lie on the ground', (place) => {
    const { fx, inside } = board();
    for (const type of ['keg', 'tarBarrel', 'fireArrows'] as const) {
      const radius = SPECIAL_DEFS[type].radius;
      fx.aim({ type, x: place.x, y: place.y, radius });
      expect(laid(`${type} aim`, inside.aimFill, place.x, place.y, 1.5, 1.7)).toBeGreaterThan(radius * 0.5);
      laid(`${type} aim edge`, inside.aimEdge, place.x, place.y, 1.5, 1.7);
    }
    const places = [0, 1, 2, 3].map((i) => ({ x: place.x + (i - 1.5) * 8, y: place.y }));
    fx.aim({ type: 'guards', x: place.x, y: place.y, radius: 0, ok: true, places });
    for (const mark of inside.aimPlaces.filter((m) => m.visible)) expect(mark.position.y - ground(mark.position.x, mark.position.z)).toBeCloseTo(1.7, 5);
    fx.aim({ type: 'barricade', x: place.x, y: place.y, radius: 0, ok: true, places: [{ x: place.x, y: place.y, angle: 0 }] });
    expect(inside.aimWall.position.y).toBe(place.height);
    fx.aim({ type: 'barricade', x: place.x, y: place.y, radius: 0, ok: false, reason: null });
    expect(inside.aimNo.position.y - place.height).toBeCloseTo(1.8, 5);
  });

  it.each(PLACES)('$name: a shot\'s blast, tar and fire marks and puffs, and the dust a miss kicks up, are on the ground', (place) => {
    const { fx, inside } = board();
    const t = 1000, h = ground(place.x, place.y);
    fx.begin(t);
    const blast = Object.values(SHOT_KINDS).find((kind) => kind.impact === 'blast')!;
    const tar = Object.values(SHOT_KINDS).find((kind) => kind.impact === 'tar')!;
    const fire = Object.values(SHOT_KINDS).find((kind) => kind.impact === 'fire')!;
    fx.impact(blast, place.x, h + 1, place.y, 40);
    fx.impact(tar, place.x, h + 1, place.y, 0);
    fx.impact(fire, place.x, h + 1, place.y, 0);
    fx.dust(place.x, place.y, 6);
    expect(puffsBorn(inside, t, 'impact')).toBeGreaterThan(0);
    fx.pose(game(), t + 6, () => null);
    // The blast's flash, fill and ring and the tar's spot.
    const marks = inside.marks.filter((mark) => mark.mesh.visible && t + 6 - mark.born < mark.life);
    expect(marks.length).toBe(4);
    for (const mark of marks) laid('shot mark', mark.mesh, place.x, place.y, 1.2, 1.4);
  });

  it.each(PLACES)('$name: the Barricade\'s chips and splinters fall to the ground', (place) => {
    const { scene, fx } = board();
    const blockers = new Blockers(scene, assets, fx, ground);
    const inside = blockers as unknown as { chips: THREE.InstancedMesh; splinters: THREE.InstancedMesh };
    const tick = 1000;
    blockers.onEvents([{ kind: 'blockerHit', x: place.x, y: place.y, damage: 1 } as never, { kind: 'blockerBreak', x: place.x, y: place.y, angle: 0 } as never], game([], [], tick));
    blockers.pose(game([], [], tick), tick + 4);
    expect(inside.chips.count + inside.splinters.count).toBeGreaterThan(0);
    for (const mesh of [inside.chips, inside.splinters]) {
      for (let i = 0; i < mesh.count; i++) {
        const at = instance(mesh, i);
        // Each starts at the barrier and falls to the road at the barrier's foot.
        expect(at.y - place.height, `piece ${i}`).toBeGreaterThan(0);
      }
    }
    blockers.pose(game([], [], tick), tick + 60);
    for (let i = 0; i < inside.splinters.count; i++) expect(instance(inside.splinters, i).y - place.height).toBeCloseTo(1, 1);
  });

  it('a mark over the ravine\'s edge stops at it: none is drawn down in the ravine or hanging over it', () => {
    // On the bridge, 20 px from its side: across the bridge the ground drops into the ravine within the radius.
    const drape = new Drape('disc', 48, 8);
    const mesh = new THREE.Mesh(drape.geometry);
    mesh.position.set(700, 1.3, 222);
    mesh.scale.setScalar(90);
    drape.lay(ground, 700, 222, 90, 90, 0, true);
    const points = overGround(mesh, ground);
    expect(points.every((p) => ground(p.x, p.z) > 40)).toBe(true);
    // Unclipped (a tower's reach), it is not cut at the step: it runs on down to the lower ground past it, laid
    // on it. (Since C5 it leaves out the triangles that would stand up the step's face.)
    drape.lay(ground, 700, 222, 90, 90, 0, false);
    const unclipped = overGround(mesh, ground);
    expect(Math.min(...unclipped.map((p) => ground(p.x, p.z)))).toBeLessThan(40);
    expect(unclipped.every((p) => Math.abs(p.over - 1.3) < 0.01)).toBe(true);
  });

  it('a tower\'s reach laid over a terrace\'s lip draws no triangle up the lip\'s face (C5: the saw teeth)', () => {
    // The Fire Pot's cell (24, 8) on the top terrace, its reach as the view lays it (96 spokes, 24 rings).
    const drape = new Drape('disc', 96, 24);
    const mesh = new THREE.Mesh(drape.geometry);
    const x = 24 * 32 + 16, z = 8 * 32 + 16, radius = 130;
    mesh.position.set(x, 1, z);
    mesh.scale.set(radius, 1, radius);
    drape.lay(ground, x, z, radius, 1, 1, false);
    mesh.updateWorldMatrix(true, false);
    const position = drape.geometry.getAttribute('position'), index = drape.geometry.getIndex()!;
    const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    let steep = 0, kept = 0, low = 0;
    for (let i = 0; i < index.count; i += 3) {
      for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(position, index.getX(i + k)).applyMatrix4(mesh.matrixWorld);
      const ys = v.map((p) => p.y), rise = Math.max(...ys) - Math.min(...ys);
      const flat = (a: THREE.Vector3, b: THREE.Vector3) => Math.hypot(a.x - b.x, a.z - b.z);
      const across = Math.max(flat(v[0], v[1]), flat(v[1], v[2]), flat(v[2], v[0]));
      kept++;
      if (rise > 3 && rise > across) steep++;
      if (Math.max(...ys) < 30) low++;
    }
    expect(steep).toBe(0);
    // It still covers the ground below the terrace, and most of its own.
    expect(low).toBeGreaterThan(100);
    expect(kept).toBeGreaterThan(96 * 24 * 2 * 0.8);
  });

  it('a tower\'s reach edge laid over a cliff draws no piece down its face (C5 recheck: the bar down the ravine)', () => {
    // The wall-foot cells by the ravine (13, 5) and (16, 2), and the Fire Pot's terrace cell (24, 8), at several reaches;
    // the edge as the view lays it (a band of 96 pieces from 0.985 of the radius, unclipped).
    for (const [col, row] of [[13, 5], [16, 2], [24, 8]]) {
      for (const radius of [100, 130, 170, 220]) {
        const drape = new Drape('band', 96, 1, 0.985);
        const x = col * 32 + 16, z = row * 32 + 16;
        drape.lay(ground, x, z, radius, 1, 1, false);
        const p = drape.geometry.getAttribute('position');
        let steep = 0, kept = 0;
        for (let s = 0; s < 96; s++) {
          const c = [0, 1, 2, 3].map((k) => new THREE.Vector3().fromBufferAttribute(p, s * 4 + k).multiply(new THREE.Vector3(radius, 1, radius)));
          let rise = 0, across = 0;
          for (const a of c) for (const b of c) { rise = Math.max(rise, a.y - b.y); across = Math.max(across, Math.hypot(a.x - b.x, a.z - b.z)); }
          if (across === 0 && rise === 0) continue;
          kept++;
          if (rise > 3 && rise > across) steep++;
        }
        expect(steep, `${col},${row} radius ${radius}`).toBe(0);
        expect(kept, `${col},${row} radius ${radius}`).toBeGreaterThan(48);
      }
    }
  });

  it('on the flat boards nothing is laid: the marks keep their own flat shapes and heights', () => {
    const { fx, inside } = board(false);
    const t = 1000;
    fx.begin(t);
    fx.onEvents([{ kind: 'special', type: 'keg', x: 500, y: 300, radius: 90, hits: 0 }]);
    fx.pose(game(), t + KEG.ring, () => null);
    const marks = inside.marks.filter((mark) => mark.mesh.visible && t + KEG.ring - mark.born < mark.life);
    expect(marks.map((mark) => mark.mesh.geometry.type).sort()).toEqual(['PlaneGeometry', 'PlaneGeometry', 'RingGeometry']);
    for (const mark of marks) expect(mark.mesh.position.y).toBe(1.3);
    fx.aim({ type: 'keg', x: 500, y: 300, radius: 90 });
    expect(inside.aimFill.geometry.type).toBe('CircleGeometry');
    expect(inside.aimEdge.geometry.type).toBe('RingGeometry');
  });
});
