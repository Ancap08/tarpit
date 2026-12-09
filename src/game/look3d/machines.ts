// Milestone 61b: towers that are machines of rigid parts (the Cannon, the
// Mortar, the Tar Pit, the Fire Pot, and the Musketeer's stand until its
// figure is made), and their shots in flight.
//
// A machine turns to its target, readies, fires and settles; its shot leaves
// early enough to land on the tick the sim fires (lookahead.ts). What each
// machine is, which of its parts move and how, is in tables.ts: there is no
// branch here on a tower's name. Nothing in the per-tick and per-frame paths
// makes a new object.
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { contactPatch, TOWER_CONTACT } from './contact';
import { CELL, cellKey, TOWER_DEFS, type Cell, type GameState, type Shot, type TowerType } from '../../sim';
import type { Look3dAssets } from './assets';
import { clipsFor, release, scrub, shadows, type Clips } from './figures';
import type { BoardFx } from './fx';
import type { ComingShot } from './lookahead';
import { MACHINE_KINDS, SHOT_KINDS, type MachineKind, type MachineMove, type ShotKind } from './tables';

/** Ticks a shot that missed lies where it fell. */
const MISS_TICKS = 40;
const NEVER = -1e9;

/** What the machines need to know of the enemies the view draws. */
export interface Targets {
  /** The live enemy nearest (x, y) within `range`, or null. */
  nearest(x: number, y: number, range: number): { x: number; y: number } | null;
  /** Where a shot at enemy `id`, aimed by the sim at (toX, toY), strikes: on the ground under it, or at its chest. */
  strike(id: number, toX: number, toY: number, ground: boolean, out: THREE.Vector3): THREE.Vector3;
  /** Where a road starts: a new tower looks that way. */
  start: { x: number; y: number };
  /** The ground's height at board point (x, y): a machine on a high cell stands on its slab (milestone 70, rise.ts). */
  lift(x: number, y: number): number;
}

interface Moving {
  move: MachineMove;
  node: THREE.Object3D;
  rest: number;
}

interface Machine {
  key: number;
  type: TowerType;
  kind: MachineKind;
  root: THREE.Group;
  turn: THREE.Object3D | null;
  muzzle: THREE.Object3D | null;
  moving: Moving[];
  lively: THREE.Object3D[];
  trim: THREE.Object3D[];
  /** The figure that works it, when the tables give it one and its model was fetched. */
  crew: (Clips & { root: THREE.Object3D }) | null;
  yaw: number;
  aim: number;
  /** The next shot known to be coming. */
  coming: boolean;
  leave: number;
  land: number;
  toX: number;
  toY: number;
  targetId: number;
  splash: number;
  /**
   * Shots known to be coming after that one, soonest first: the view sees as
   * far ahead as its slowest shot needs, which is further than a quick
   * machine's firing interval.
   */
  later: Pending[];
  lastLeave: number;
  seen: number;
  level: number;
}

interface Pending {
  land: number;
  toX: number;
  toY: number;
  targetId: number;
  splash: number;
}

interface Flight {
  kind: MachineKind;
  shot: ShotKind;
  holder: THREE.Group;
  from: THREE.Vector3;
  to: THREE.Vector3;
  leave: number;
  land: number;
  key: number;
  splash: number;
  rise: number;
  due: boolean;
  hit: boolean;
  settled: boolean;
  landed: boolean;
  trailed: number;
}

function yawTo(dx: number, dy: number): number {
  return Math.atan2(-dx, -dy);
}

function turnToward(from: number, to: number, most: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return from + Math.max(-most, Math.min(most, d));
}

const clamp01 = (n: number): number => Math.max(0, Math.min(1, n));

/** How far a `kick` is out, `since` ticks after the shot left: out in two ticks, back by `settle`. */
export function kickAt(since: number, settle: number): number {
  if (since < 0 || since >= settle) return 0;
  if (since < 2) return since / 2;
  const u = (since - 2) / (settle - 2);
  return (1 - u) * (1 - u);
}

/** How far a `swing` is through, `until` ticks before the shot leaves (negative: after). */
export function swingAt(until: number, wind: number, settle: number): number {
  if (until > wind || -until >= settle) return 0;
  if (until >= 0) {
    const u = 1 - until / Math.max(1, wind);
    return u * u;
  }
  const u = -until / settle;
  return u < 0.25 ? 1 : 1 - (u - 0.25) / 0.75;
}

export class Machines {
  private readonly machines = new Map<number, Machine>();
  private readonly leavingNow: Machine[] = [];
  private readonly flights: Flight[] = [];
  private readonly spareFlights = new Map<ShotKind, Flight[]>();
  private readonly ghosts = new Map<MachineKind, Machine>();
  private ghost: Machine | null = null;
  private ghostCell = -1;
  private time = 0;
  private frame = 0;
  /** Shots since the view was made: landed on the sim's tick, shown after the fact, and never fired by the sim. */
  private readonly tally = { foreseen: 0, late: 0, missed: 0 };
  private readonly spare: Pending[] = [];
  private readonly v1 = new THREE.Vector3();
  private readonly v2 = new THREE.Vector3();

  constructor(
    private readonly scene: THREE.Scene,
    private readonly assets: Look3dAssets,
    private readonly fx: BoardFx,
    private readonly targets: Targets,
  ) {}

  /** The machine a tower of `type` is drawn as, when the tables have one and its model was fetched for this level. */
  private kindOf(type: TowerType): MachineKind | undefined {
    const kind = MACHINE_KINDS[type];
    return kind && this.assets.models[kind.model] ? kind : undefined;
  }

  private build(type: TowerType, kind: MachineKind, key: number, faint: boolean): Machine {
    const root = new THREE.Group();
    const source = this.assets.models[kind.model]?.scene.getObjectByName(kind.root);
    const body = source ? source.clone() : new THREE.Group();
    body.position.set(0, 0, 0);
    body.scale.setScalar(kind.scale);
    root.add(body);
    const find = (name: string | undefined) => (name ? body.getObjectByName(name) ?? null : null);
    const moving: Moving[] = [];
    for (const move of kind.moves) {
      const node = find(move.node);
      if (node) moving.push({ move, node, rest: move.how === 'slide' ? node.position[move.axis] : node.rotation[move.axis] });
    }
    const lively = (kind.lively?.nodes ?? []).map(find).filter((node): node is THREE.Object3D => !!node);
    const trim: THREE.Object3D[] = [];
    let crew: Machine['crew'] = null;
    const crewModel = kind.crew && this.assets.models[kind.crew.model], spot = find(kind.nodes.crew);
    if (kind.crew && crewModel && spot) {
      // On its spot, inside the machine's own scale: the figure is life size beside it and turns with it.
      const root = cloneSkinned(crewModel.scene);
      root.rotation.y = kind.crew.turn;
      spot.add(root);
      shadows(root, !faint, false);
      crew = { ...clipsFor(root, crewModel), root };
      scrub(crew, kind.crew.clips.idle, 0, 1);
      crew.mixer.update(0);
    }
    body.traverse((node) => {
      if (node.name.startsWith('L2_')) trim.push(node);
      if (!(node instanceof THREE.Mesh)) return;
      node.castShadow = !faint;
      node.receiveShadow = false;
      if (faint) {
        const material = (node.material as THREE.Material).clone();
        material.transparent = true;
        material.opacity = 0.6;
        material.depthWrite = false;
        node.material = material;
        node.renderOrder = 4;
      }
    });
    if (!faint) root.add(contactPatch(TOWER_CONTACT));
    this.scene.add(root);
    return {
      key, type, kind, root, turn: find(kind.nodes.turn), muzzle: find(kind.nodes.muzzle), moving, lively, trim, crew,
      yaw: 0, aim: 0, coming: false, leave: 0, land: 0, toX: 0, toY: 0, targetId: -1, splash: 0, later: [], lastLeave: NEVER, seen: -1, level: 0,
    };
  }

  private machine(type: TowerType, kind: MachineKind, cell: Cell): Machine {
    const key = cellKey(cell);
    let machine = this.machines.get(key);
    if (machine && machine.kind === kind) return machine;
    if (machine) this.drop(machine);
    machine = this.build(type, kind, key, false);
    const x = cell.col * CELL + CELL / 2, y = cell.row * CELL + CELL / 2;
    machine.root.position.set(x, this.targets.lift(x, y), y);
    if (this.ghost && this.ghost.kind === kind && this.ghostCell === key) machine.yaw = machine.aim = this.ghost.yaw;
    else {
      // A new machine looks down the board, toward the road's start, or at an enemy already in range.
      const target = this.targets.nearest(x, y, TOWER_DEFS[type].base.range) ?? this.targets.start;
      machine.yaw = machine.aim = yawTo(target.x - x, target.y - y);
    }
    this.machines.set(key, machine);
    return machine;
  }

  /** Test hook: a machine of `type` on its own, at rest, for the contrast measure. The caller places and removes it. */
  specimen(type: TowerType): THREE.Object3D | null {
    const kind = this.kindOf(type);
    return kind ? this.build(type, kind, 0, false).root : null;
  }

  private drop(machine: Machine): void {
    machine.root.removeFromParent();
    if (machine.crew) release(machine.crew, machine.crew.root);
    if (machine.key < 0) {
      // The ghost's materials are its own.
      machine.root.traverse((node) => {
        if (node instanceof THREE.Mesh) (node.material as THREE.Material).dispose();
      });
    }
  }

  private flight(kind: MachineKind): Flight {
    const shot = SHOT_KINDS[kind.shot];
    const spare = this.spareFlights.get(shot)?.pop();
    if (spare) {
      spare.kind = kind;
      spare.holder.visible = true;
      return spare;
    }
    const holder = new THREE.Group();
    const model = this.assets.models[shot.model]?.scene.getObjectByName(shot.node);
    if (model) {
      const mesh = model.clone();
      mesh.position.set(0, 0, 0);
      // lookAt points +Z at where it is going; the model's nose is at -Z.
      mesh.rotation.set(0, Math.PI, 0);
      mesh.scale.setScalar(shot.scale);
      mesh.traverse((node) => {
        if (node instanceof THREE.Mesh) node.castShadow = true;
      });
      holder.add(mesh);
    }
    this.scene.add(holder);
    return {
      kind, shot, holder, from: new THREE.Vector3(), to: new THREE.Vector3(), leave: 0, land: 0, key: 0, splash: 0, rise: 0,
      due: false, hit: false, settled: false, landed: false, trailed: 0,
    };
  }

  /** The shot leaves the machine now and lands on `land`. */
  private launch(machine: Machine, toX: number, toY: number, targetId: number, splash: number, leave: number, land: number): Flight {
    const kind = machine.kind, at = machine.root.position;
    const dx = toX - at.x, dy = toY - at.z;
    const d = Math.hypot(dx, dy) || 1;
    machine.aim = yawTo(dx, dy);
    const flight = this.flight(kind);
    if (machine.muzzle) {
      // From the muzzle as the machine stands now.
      machine.root.updateWorldMatrix(true, true);
      machine.muzzle.getWorldPosition(flight.from);
    } else {
      const ahead = kind.muzzleAt.ahead * kind.scale;
      flight.from.set(at.x + (dx / d) * ahead, at.y + kind.muzzleAt.height * kind.scale, at.z + (dy / d) * ahead);
    }
    this.targets.strike(targetId, toX, toY, flight.shot.impact === 'blast', flight.to);
    flight.leave = leave;
    flight.land = land;
    flight.key = machine.key;
    flight.splash = splash;
    flight.rise = Math.max(kind.arc.min, Math.min(kind.arc.max, kind.arc.share * flight.from.distanceTo(flight.to)));
    flight.due = flight.hit = flight.settled = flight.landed = false;
    flight.trailed = leave;
    this.flights.push(flight);
    machine.lastLeave = leave;
    this.fx.muzzle(flight.from.x, flight.from.y, flight.from.z, dx / d, dy / d, kind.flash, kind.smoke);
    return flight;
  }

  /** Call after every sim tick with the shots newly known to be coming. */
  afterTick(state: GameState, coming: readonly ComingShot[]): void {
    const now = state.tick;
    for (const shot of coming) {
      const kind = this.kindOf(shot.tower);
      if (!kind) continue;
      const machine = this.machine(shot.tower, kind, shot.cell);
      // A remade future replaces what was known from this shot's tick on.
      const later = machine.later;
      while (later.length && later[later.length - 1].land >= shot.tick) this.spare.push(later.pop()!);
      if (machine.coming && machine.land >= shot.tick) machine.coming = false;
      const next = this.spare.pop() ?? { land: 0, toX: 0, toY: 0, targetId: -1, splash: 0 };
      next.land = shot.tick;
      next.toX = shot.to.x;
      next.toY = shot.to.y;
      next.targetId = shot.targetId;
      next.splash = shot.splashRadius ?? 0;
      later.push(next);
    }
    for (const machine of this.machines.values()) {
      if (!machine.coming) this.take(machine);
      if (!machine.coming || now < machine.leave) continue;
      machine.coming = false;
      if (machine.land > now) this.launch(machine, machine.toX, machine.toY, machine.targetId, machine.splash, now, machine.land);
      this.take(machine);
    }
    // Shots due now either struck (the sim fired that shot) or missed (the player changed the future).
    for (const flight of this.flights) flight.due = !flight.settled && flight.land <= now;
    for (const shot of state.shots) this.fired(shot, now);
    for (const flight of this.flights) {
      if (!flight.due) continue;
      flight.settled = true;
      if (!flight.hit) this.tally.missed++;
    }
  }

  /** The machine turns to the soonest shot it knows is coming. */
  private take(machine: Machine): void {
    const next = machine.later.shift();
    if (!next) return;
    machine.coming = true;
    machine.land = next.land;
    machine.leave = next.land - machine.kind.flightTicks;
    machine.toX = next.toX;
    machine.toY = next.toY;
    machine.targetId = next.targetId;
    machine.splash = next.splash;
    machine.aim = yawTo(next.toX - machine.root.position.x, next.toY - machine.root.position.z);
    this.spare.push(next);
  }

  private fired(shot: Shot, now: number): void {
    const kind = this.kindOf(shot.tower);
    if (!kind) return;
    const key = cellKey(shot.cell);
    for (const flight of this.flights) {
      if (flight.due && !flight.hit && flight.key === key) {
        flight.hit = true;
        this.tally.foreseen++;
        // The blast is as wide as the sim made it.
        flight.splash = shot.splashRadius ?? flight.splash;
        return;
      }
    }
    // Not foreseen (a tower just placed fires at once): the shot is shown leaving now.
    const machine = this.machine(shot.tower, kind, shot.cell);
    if (machine.coming && machine.land === now) machine.coming = false;
    this.tally.late++;
    this.launch(machine, shot.to.x, shot.to.y, shot.targetId, shot.splashRadius ?? 0, now, now + kind.lateFlightTicks).hit = true;
  }

  /** Place every machine and shot for `state` at time `t` (ticks); `dt` ticks have passed since the last frame. */
  pose(state: GameState, t: number, dt: number): void {
    this.time = t;
    const frame = ++this.frame;
    for (const tower of state.towers) {
      const kind = this.kindOf(tower.type);
      if (!kind) continue;
      const machine = this.machine(tower.type, kind, tower.cell);
      machine.seen = frame;
      machine.level = tower.path ? 3 : tower.upgraded ? 2 : 1;
    }
    for (const [key, machine] of this.machines) {
      if (machine.seen === frame) this.poseMachine(machine, t, dt, this.fx.towerScale(key));
      else {
        // Sold or moved away: it shrinks out if it was sold.
        this.machines.delete(key);
        if (this.fx.leaving(key)) this.leavingNow.push(machine);
        else this.drop(machine);
      }
    }
    for (let i = this.leavingNow.length - 1; i >= 0; i--) {
      const machine = this.leavingNow[i];
      if (this.fx.leaving(machine.key) && !this.machines.has(machine.key)) this.poseMachine(machine, t, dt, this.fx.towerScale(machine.key));
      else {
        this.drop(machine);
        this.leavingNow.splice(i, 1);
      }
    }

    for (let i = this.flights.length - 1; i >= 0; i--) {
      const flight = this.flights[i], shot = flight.shot;
      const f = clamp01((t - flight.leave) / Math.max(1, flight.land - flight.leave));
      if (f >= 1 && !flight.landed && (flight.hit || flight.settled)) {
        flight.landed = true;
        // It lands where the sim's shot struck; a miss thuds into the ground.
        if (flight.hit) this.fx.impact(shot, flight.to.x, flight.to.y, flight.to.z, flight.splash);
        else this.fx.dust(flight.to.x, flight.to.z, 4);
      }
      if ((flight.landed && flight.hit) || t > flight.land + MISS_TICKS || t < flight.leave - 1) {
        flight.holder.visible = false;
        let spare = this.spareFlights.get(shot);
        if (!spare) this.spareFlights.set(shot, spare = []);
        spare.push(flight);
        this.flights.splice(i, 1);
        continue;
      }
      const spot = this.along(flight, f, this.v1);
      // A miss lies on the ground where it fell (raised or uneven ground: on its top).
      if (f >= 1) spot.y = 2 + this.targets.lift(spot.x, spot.z);
      flight.holder.position.copy(spot);
      if (f < 1) {
        flight.holder.lookAt(this.along(flight, Math.min(1.02, f + 0.04), this.v2));
        if (shot.tumble) flight.holder.rotateX((t - flight.leave) * shot.tumble);
        if (shot.trail && t - flight.trailed >= shot.trail.every) {
          flight.trailed = t;
          this.fx.puffAt(spot.x, spot.y, spot.z, 0, 0.05, 0, shot.trail.colour, shot.trail.size, 0.4, 16);
        }
      }
    }
  }

  private along(flight: Flight, u: number, out: THREE.Vector3): THREE.Vector3 {
    return out.lerpVectors(flight.from, flight.to, u).setY(flight.from.y + (flight.to.y - flight.from.y) * u + flight.rise * 4 * u * (1 - u));
  }

  private poseMachine(machine: Machine, t: number, dt: number, scale: number): void {
    const kind = machine.kind;
    machine.yaw = turnToward(machine.yaw, machine.aim, kind.turn * dt);
    if (machine.turn) machine.turn.rotation.y = machine.yaw;
    machine.root.scale.setScalar(scale);
    for (const trim of machine.trim) trim.visible = machine.level >= 2;
    // A swing builds toward the coming shot, or returns from the last one; a kick follows the last one.
    const since = t - machine.lastLeave;
    const until = machine.coming ? machine.leave - t : -since;
    const swing = swingAt(until, kind.windTicks, kind.settleTicks);
    const kick = kickAt(since, kind.settleTicks);
    for (const { move, node, rest } of machine.moving) {
      const value = rest + move.by * (move.when === 'kick' ? kick : swing);
      if (move.how === 'slide') node.position[move.axis] = value;
      else node.rotation[move.axis] = value;
    }
    if (machine.crew && kind.crew) {
      // The gunner leans in so the match touches as the shot leaves, flinches from the blast, and is at ease again.
      const crew = kind.crew, clips = machine.crew;
      const at = machine.coming && until <= crew.touchTick ? crew.touchTick - until : crew.touchTick + since;
      const firing = at >= 0 && at < crew.fireTicks;
      const length = clips.actions.get(crew.clips.idle)?.getClip().duration ?? 2;
      scrub(clips, crew.clips.idle, (((t + machine.key * 13) / 60) % length) / length, firing ? 0 : 1);
      scrub(clips, crew.clips.fire, firing ? at / crew.fireTicks : 0, firing ? 1 : 0);
      clips.mixer.update(0);
    }
    if (kind.lively) {
      for (let i = 0; i < machine.lively.length; i++) {
        const node = machine.lively[i], phase = t / 60 + machine.key * 0.37 + i * 1.9;
        if (kind.lively.how === 'bubble') {
          // It swells, pops and starts again.
          const u = (phase * (0.5 + i * 0.13)) % 1;
          node.scale.setScalar(u < 0.85 ? 0.35 + 0.9 * (u / 0.85) : 1.25 * (1 - (u - 0.85) / 0.15));
        } else {
          // Flames flicker, and flare as it readies and fires.
          const flicker = 1 + 0.16 * Math.sin(phase * 9.1) + 0.08 * Math.sin(phase * 23.3);
          node.scale.set(1 + 0.06 * Math.sin(phase * 13.7), flicker * (1 + 0.5 * swing), 1 + 0.06 * Math.cos(phase * 11.3));
          node.rotation.z = 0.06 * Math.sin(phase * 5.3);
        }
      }
    }
  }

  /** The machine being placed, faint, on `cell` (or none). Returns true when it drew one. */
  mark(type: TowerType | null, cell: Cell | null, ok: boolean, dt: number): boolean {
    const kind = type ? this.kindOf(type) : undefined;
    let ghost: Machine | null = null;
    if (type && kind && cell && ok) {
      ghost = this.ghosts.get(kind) ?? null;
      if (!ghost) this.ghosts.set(kind, ghost = this.build(type, kind, -1, true));
      const x = cell.col * CELL + CELL / 2, y = cell.row * CELL + CELL / 2;
      const key = cellKey(cell);
      const target = this.targets.nearest(x, y, TOWER_DEFS[type].base.range);
      const toward = target ?? this.targets.start;
      ghost.aim = yawTo(toward.x - x, toward.y - y);
      if (ghost !== this.ghost || key !== this.ghostCell) ghost.yaw = ghost.aim;
      this.ghostCell = key;
      ghost.root.position.set(x, this.targets.lift(x, y), y);
      ghost.level = 1;
      this.poseMachine(ghost, this.time, dt, 1);
    } else this.ghostCell = -1;
    if (this.ghost && this.ghost !== ghost) this.ghost.root.visible = false;
    if (ghost) ghost.root.visible = true;
    this.ghost = ghost;
    return !!ghost;
  }

  /** Test hook. */
  counts(): { machines: number; crews: number; shots: number; ghost: TowerType | null; yaws: Record<number, number>; moved: Record<number, number>; trimmed: number; foreseen: number; late: number; missed: number } {
    const yaws: Record<number, number> = {}, moved: Record<number, number> = {};
    for (const [key, machine] of this.machines) {
      yaws[key] = machine.yaw;
      moved[key] = machine.moving.reduce((most, { move, node, rest }) =>
        Math.max(most, Math.abs((move.how === 'slide' ? node.position[move.axis] : node.rotation[move.axis]) - rest)), 0);
    }
    const trimmed = [...this.machines.values()].filter((machine) => machine.trim.some((trim) => trim.visible)).length;
    return { machines: this.machines.size, crews: [...this.machines.values()].filter((machine) => machine.crew).length, shots: this.flights.length, ghost: this.ghost?.type ?? null, yaws, moved, trimmed, ...this.tally };
  }

  destroy(): void {
    for (const ghost of this.ghosts.values()) this.drop(ghost);
    for (const machine of [...this.machines.values(), ...this.leavingNow]) if (machine.crew) release(machine.crew, machine.crew.root);
  }
}
