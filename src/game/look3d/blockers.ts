// Milestone 63: what stands on the road. The Guards (four soldiers who hold
// the enemy, strike, fall, or stand down when their time is up) and the
// Barricade (a barrier that shudders under blows and lies wrecked a moment
// after it breaks). What each is drawn from is in tables.ts. Nothing in the
// per-frame path makes a new object.
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { MAP_HEIGHT, MAP_WIDTH, type GameEvent, type GameState } from '../../sim';
import type { Look3dAssets } from './assets';
import { contactPatch } from './contact';
import { clipsFor, release, scrub, shadows, yawTo, type Clips } from './figures';
import type { BoardFx } from './fx';
import { GUARD_FOOT, guardSpot } from './guardFile';
import { BARRIER_KIND, GUARD_KIND } from './tables';

const NEVER = -1e9;
const GUARD_CONTACT = GUARD_FOOT;

type Spot = { x: number; y: number; angle: number };

export { guardSpot };

/** How far a struck barrier leans, `since` ticks after the blow: a quick shudder that dies away. */
export function barrierLean(since: number): number {
  if (since < 0 || since >= BARRIER_KIND.shakeTicks) return 0;
  const u = since / BARRIER_KIND.shakeTicks;
  return BARRIER_KIND.shake * (1 - u) * Math.cos(u * Math.PI * 3);
}

/** The Barricade, in ticks and sim px: it drops `fall` px in `drop` ticks, lands with a beat of `beat` ticks, and its splinters fly `flight` ticks and lie until `splinters`. */
export const BARRIER_SHOW = { drop: 8, fall: 34, beat: 8, squash: 0.2, splinters: 480, flight: 22, pieces: 18, reach: 30 } as const;
/** The Guards, in ticks and sim px: they march `from` px up the road in `march` ticks; standing down, they hold the salute (spear upright, the middle of the Leave clip) for `salute` ticks. */
export const GUARD_SHOW = { march: 20, from: 64, stride: 9, swing: 0.36, salute: 24, saluteAt: 0.5 } as const;

/** How high the barrier is, `since` ticks after it was placed: it drops in, quickening. */
export function barrierDrop(since: number): number {
  if (since < 0 || since >= BARRIER_SHOW.drop) return 0;
  const u = since / BARRIER_SHOW.drop;
  return BARRIER_SHOW.fall * (1 - u * u);
}

/** How tall the barrier stands (a share of its height) as it lands: squashed for a beat, then itself. */
export function barrierBeat(since: number): number {
  const u = (since - BARRIER_SHOW.drop) / BARRIER_SHOW.beat;
  return u < 0 || u >= 1 ? 1 : 1 - BARRIER_SHOW.squash * Math.sin(Math.PI * u) * (1 - u);
}

/** The cracks a barrier shows at `hp` of `maxHp`: none above two thirds, one set to a third, both below. */
export function barrierCracks(hp: number, maxHp: number): 0 | 1 | 2 {
  const share = maxHp > 0 ? hp / maxHp : 1;
  return share > 2 / 3 ? 0 : share > 1 / 3 ? 1 : 2;
}

/**
 * How far through the Leave clip a guard is, `since` ticks after he stood
 * down (0 to 1): to the salute, held there `salute` ticks, then on.
 * `leaveTicks` is the clip's own time.
 */
export function guardLeave(since: number, leaveTicks: number, salute: number = GUARD_SHOW.salute): number {
  const to = leaveTicks * GUARD_SHOW.saluteAt;
  if (since <= to) return Math.max(0, since / leaveTicks);
  return since <= to + salute ? GUARD_SHOW.saluteAt : Math.min(1, (since - salute) / leaveTicks);
}

/** How far down the road from his place a guard still is, `since` ticks after he came (sim px): he marches in. */
export function guardMarch(since: number): number {
  if (since < 0 || since >= GUARD_SHOW.march) return 0;
  const u = since / GUARD_SHOW.march;
  return GUARD_SHOW.from * (1 - u) * (1 - u * 0.35);
}

const jot = (seed: number): number => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Splinter `i` of a broken barrier `since` ticks after it broke, from the break: thrown a little way, then lying; `scale` 0 once gone. */
export function splinterPlace(seed: number, i: number, since: number, out: { x: number; y: number; z: number; spin: number; scale: number }): typeof out {
  const a = jot(seed + i * 3.7) * Math.PI * 2, far = BARRIER_SHOW.reach * (0.25 + 0.75 * jot(seed + i * 5.3)), up = 9 + 9 * jot(seed + i * 9.1);
  const u = Math.max(0, Math.min(1, since / BARRIER_SHOW.flight));
  out.x = Math.cos(a) * far * u;
  out.z = Math.sin(a) * far * u;
  out.y = up * 4 * u * (1 - u);
  out.spin = u * (2 + 4 * jot(seed + i));
  out.scale = since < 0 || since >= BARRIER_SHOW.splinters ? 0 : Math.min(1, (BARRIER_SHOW.splinters - since) / 40);
  return out;
}

interface GuardFigure extends Clips {
  id: number;
  root: THREE.Object3D;
  /** The tick of his last blow, and how he is leaving (if he is) since when. */
  struckAt: number;
  leaving: 'fall' | 'leave' | null;
  since: number;
  seen: number;
  /** The tick he came (he marches in from then), and his legs, swung by hand over the clip as he marches. */
  cameAt: number;
  legs: { bone: THREE.Object3D; base: THREE.Quaternion; posed: THREE.Quaternion }[];
}

export class Blockers {
  private readonly guards = new Map<number, GuardFigure>();
  private readonly going: GuardFigure[] = [];
  private readonly spare: GuardFigure[] = [];
  private template: THREE.Object3D | null = null;
  private barrier: THREE.Object3D | null = null;
  private wreck: THREE.Object3D | null = null;
  private hitAt = NEVER;
  private brokeAt = NEVER;
  private frame = 0;
  private now = 0;
  private readonly spot = { x: 0, y: 0 };
  /** Reduce-motion is on (view.ts): nothing drops, marches or salutes. */
  calm = false;
  // The Barricade's drop, cracks and splinters. All of it is made here, at load.
  private placedAt = NEVER;
  private placedKey = '';
  private dusted = true;
  private readonly cracks: THREE.Group[] = [];
  private readonly splinters: THREE.InstancedMesh;
  private readonly broke = { x: 0, z: 0, seed: 0 };
  private readonly piecePlace = { x: 0, y: 0, z: 0, spin: 0, scale: 0 };
  private readonly matrix = new THREE.Matrix4();
  private readonly at = new THREE.Vector3();
  private readonly size = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly axis = new THREE.Vector3();
  /**
   * Copies of the barrier, the wreck and a crack, sharing their materials, drawn too small to see for a few frames at
   * load and after a change of setting (warm()), so the first Barricade, its first crack and its breaking make no new
   * shader in play (the cracks' took up to 180 ms on this Mac).
   */
  private readonly warmers = new THREE.Group();
  private warming = 0;
  private warmSplinter = false;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly assets: Look3dAssets,
    private readonly fx: BoardFx,
  ) {
    this.splinters = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.22, 0.2), new THREE.MeshLambertMaterial({ color: 0x8a6a42 }), BARRIER_SHOW.pieces);
    this.splinters.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.splinters.frustumCulled = false;
    this.splinters.castShadow = true;
    this.splinters.count = 0;
    scene.add(this.splinters);
    this.barrier = this.piece(BARRIER_KIND.node);
    this.wreck = this.piece(BARRIER_KIND.broken);
    if (this.barrier) this.crack(this.barrier);
    // The barrier's copy carries its cracks: every part of the copies is shown while they warm.
    for (const piece of [this.barrier, this.wreck]) if (piece) this.warmers.add(piece.clone());
    this.warmers.traverse((node) => {
      node.visible = true;
    });
    this.warmers.position.set(MAP_WIDTH / 2, 1, MAP_HEIGHT / 2);
    this.warmers.scale.setScalar(0.01);
    this.warmers.visible = false;
    scene.add(this.warmers);
    this.warm();
  }

  /** Draw every piece of the Barricade, too small to see, for the next three frames. */
  warm(): void {
    this.warming = 3;
  }

  private poseWarm(): void {
    const on = this.warming > 0;
    if (on) this.warming--;
    this.warmers.visible = on;
    this.warmSplinter = on && this.splinters.count === 0;
    if (this.warmSplinter) {
      this.splinters.count = 1;
      this.matrix.compose(this.at.set(MAP_WIDTH / 2, 1, MAP_HEIGHT / 2), this.turn.identity(), this.size.setScalar(0.0001));
      this.splinters.setMatrixAt(0, this.matrix);
      this.splinters.instanceMatrix.needsUpdate = true;
    }
  }

  /** The cracks on the barrier's two faces: dark jagged lines, the first set from two thirds of its health and the second from one third. */
  private crack(barrier: THREE.Object3D): void {
    const box = new THREE.Box3().setFromObject(barrier), wide = box.max.x - box.min.x, tall = box.max.y - box.min.y;
    const material = new THREE.MeshBasicMaterial({ color: 0x1c120a }), bar = new THREE.BoxGeometry(1, 1, 1);
    // Each line as points across the face: [share of the width from its middle, share of the height].
    const lines: [number, number][][][] = [
      [[[-0.22, 1], [-0.16, 0.7], [-0.24, 0.45], [-0.15, 0.12]], [[-0.16, 0.7], [-0.05, 0.6]]],
      [[[0.2, 1], [0.27, 0.72], [0.17, 0.5], [0.25, 0.2], [0.19, 0]], [[0.17, 0.5], [0.05, 0.42]], [[-0.38, 0.85], [-0.33, 0.55], [-0.4, 0.3]]],
    ];
    for (const set of lines) {
      const group = new THREE.Group();
      for (const face of [box.max.z + 0.3, box.min.z - 0.3]) {
        for (const line of set) {
          for (let i = 1; i < line.length; i++) {
            const ax = line[i - 1][0] * wide, ay = box.min.y + line[i - 1][1] * tall, bx = line[i][0] * wide, by = box.min.y + line[i][1] * tall;
            const piece = new THREE.Mesh(bar, material);
            piece.position.set((ax + bx) / 2, (ay + by) / 2, face);
            piece.rotation.z = Math.atan2(by - ay, bx - ax);
            piece.scale.set(Math.hypot(bx - ax, by - ay) + tall * 0.03, tall * 0.045, 0.6);
            group.add(piece);
          }
        }
      }
      group.visible = false;
      barrier.add(group);
      this.cracks.push(group);

    }
  }

  /** True when this level's Guards and Barricade are drawn here (their model was fetched), so the flat ones are not. */
  get drawn(): { guards: boolean; barricade: boolean } {
    return { guards: !!this.assets.models[GUARD_KIND.model], barricade: !!this.assets.models[BARRIER_KIND.model] };
  }

  private guard(id: number): GuardFigure | null {
    const model = this.assets.models[GUARD_KIND.model];
    if (!model) return null;
    let figure = this.spare.pop();
    if (figure) figure.root.visible = true;
    else {
      if (!this.template) {
        // The model's file holds the barrier too: a guard is its rig alone.
        const whole = cloneSkinned(model.scene);
        for (const child of [...whole.children]) if (child.name !== GUARD_KIND.rig) child.removeFromParent();
        this.template = whole;
      }
      const root = cloneSkinned(this.template);
      root.scale.setScalar(GUARD_KIND.scale);
      shadows(root, true, false);
      root.add(contactPatch(GUARD_KIND.scale * GUARD_CONTACT, GUARD_KIND.scale));
      this.scene.add(root);
      const legs = ['Thigh.L', 'Thigh.R'].map((name) => root.getObjectByName(name) ?? root.getObjectByName(name.replace('.', ''))).filter((bone): bone is THREE.Object3D => !!bone)
        .map((bone) => ({ bone, base: bone.quaternion.clone(), posed: bone.quaternion.clone() }));
      figure = { ...clipsFor(root, model), id, root, struckAt: NEVER, leaving: null, since: 0, seen: -1, cameAt: NEVER, legs };
    }
    figure.id = id;
    figure.struckAt = NEVER;
    figure.cameAt = NEVER;
    figure.leaving = null;
    figure.root.position.y = 0;
    figure.root.scale.setScalar(GUARD_KIND.scale);
    return figure;
  }

  private place(figure: GuardFigure, at: Spot): void {
    const spot = guardSpot(at, figure.id, this.spot);
    // He marches in from the town's side (down the road) to his place; the sim holds the road from the first tick.
    const back = this.calm ? 0 : guardMarch(this.now - figure.cameAt);
    figure.root.position.set(spot.x + Math.cos(at.angle) * back, back > 0 ? Math.abs(Math.sin((back / GUARD_SHOW.stride) * Math.PI)) * 1.6 : 0, spot.y + Math.sin(at.angle) * back);
    // The road's tangent points downstream: a guard faces up it, at the enemy.
    figure.root.rotation.y = yawTo(-Math.cos(at.angle), -Math.sin(at.angle));
  }

  private piece(name: string): THREE.Object3D | null {
    const source = this.assets.models[BARRIER_KIND.model]?.scene.getObjectByName(name);
    if (!source) return null;
    const holder = new THREE.Group(), mesh = source.clone();
    mesh.position.set(0, 0, 0);
    // It spans the road (its X); its height and depth are drawn larger, beside figures larger than life.
    mesh.scale.set(BARRIER_KIND.scale, BARRIER_KIND.scale * BARRIER_KIND.rise, BARRIER_KIND.scale * BARRIER_KIND.rise);
    holder.add(mesh);
    shadows(holder, true, false);
    holder.visible = false;
    this.scene.add(holder);
    return holder;
  }

  onEvents(events: readonly GameEvent[], state: GameState): void {
    for (const event of events) {
      if (event.kind === 'guardStrike') {
        const figure = this.guards.get(event.guardId);
        // Damage comes every tick of contact: one thrust at a time.
        if (figure && state.tick - figure.struckAt >= GUARD_KIND.strikeTicks + 10) figure.struckAt = state.tick;
      } else if (event.kind === 'guardDown') this.leave(event.guardId, 'fall', state.tick);
      else if (event.kind === 'squadGone' && event.reason !== 'destroyed') {
        for (const guard of event.guards) this.leave(guard.id, 'leave', state.tick);
      } else if (event.kind === 'blockerHit' && event.guardId === undefined) this.hitAt = state.tick;
      else if (event.kind === 'blockerBreak') {
        this.brokeAt = state.tick;
        this.broke.x = event.x;
        this.broke.z = event.y;
        this.broke.seed = event.x * 0.31 + event.y * 0.17 + state.tick * 0.013;
        if (this.wreck) {
          this.wreck.position.set(event.x, 0, event.y);
          this.wreck.rotation.y = yawTo(-Math.cos(event.angle), -Math.sin(event.angle));
          this.wreck.visible = true;
        }
        this.fx.dust(event.x, event.y, 14);
      }
    }
  }

  private leave(id: number, how: 'fall' | 'leave', tick: number): void {
    const figure = this.guards.get(id);
    if (!figure) return;
    this.guards.delete(id);
    figure.leaving = how;
    figure.since = tick;
    this.going.push(figure);
  }

  private retire(figure: GuardFigure): void {
    figure.root.visible = false;
    this.spare.push(figure);
  }

  /** Place every guard and the barrier for `state` at time `t` (ticks). */
  pose(state: GameState, t: number): void {
    this.now = t;
    const frame = ++this.frame, kind = GUARD_KIND;
    let wall: (Spot & { hp: number; maxHp: number }) | null = null;
    for (const blocker of state.blockers) {
      if (blocker.kind === 'barricade') {
        wall = blocker;
        continue;
      }
      let figure = this.guards.get(blocker.id);
      if (!figure) {
        const made = this.guard(blocker.id);
        if (!made) continue;
        this.guards.set(blocker.id, figure = made);
        figure.cameAt = t;
      }
      figure.seen = frame;
      this.place(figure, blocker);
      const since = t - figure.struckAt;
      const striking = since >= 0 && since < kind.strikeTicks;
      const length = figure.actions.get(kind.clips.idle)?.getClip().duration ?? 2;
      scrub(figure, kind.clips.idle, (((t + figure.id * 17) / 60) % length) / length, striking ? 0 : 1);
      scrub(figure, kind.clips.strike, striking ? since / kind.strikeTicks : 0, striking ? 1 : 0);
      scrub(figure, kind.clips.fall, 0, 0);
      scrub(figure, kind.clips.leave, 0, 0);
      figure.mixer.update(0);
      // Marching: the legs swing over the clip's stance.
      const back = this.calm ? 0 : guardMarch(t - figure.cameAt);
      const swing = back > 0 ? Math.sin((back / GUARD_SHOW.stride) * Math.PI) * GUARD_SHOW.swing : 0;
      figure.legs.forEach((leg, i) => {
        // The mixer writes a bone only when the clip's value changes: what it last wrote is kept, and the swing is laid over that.
        if (!leg.bone.quaternion.equals(leg.posed)) leg.base.copy(leg.bone.quaternion);
        leg.bone.quaternion.copy(leg.base);
        if (swing !== 0) leg.bone.rotateX(i === 0 ? swing : -swing);
        leg.posed.copy(leg.bone.quaternion);
      });
    }
    for (const [id, figure] of this.guards) {
      // Gone without an event (a new game on the same view): put him away.
      if (figure.seen !== frame) {
        this.guards.delete(id);
        this.retire(figure);
      }
    }
    for (let i = this.going.length - 1; i >= 0; i--) {
      const figure = this.going[i];
      const fell = figure.leaving === 'fall';
      // One who stands down holds the salute a moment on his way (not under reduce-motion).
      const salute = fell || this.calm ? 0 : GUARD_SHOW.salute, since = t - figure.since;
      const clip = fell ? kind.fallTicks : kind.leaveTicks, stay = fell ? kind.lieTicks : salute;
      if (since < 0 || since > clip + stay + kind.goTicks) {
        this.going.splice(i, 1);
        this.retire(figure);
        continue;
      }
      scrub(figure, kind.clips.idle, 0, 0);
      scrub(figure, kind.clips.strike, 0, 0);
      scrub(figure, kind.clips.fall, Math.min(1, since / kind.fallTicks), fell ? 1 : 0);
      scrub(figure, kind.clips.leave, guardLeave(since, kind.leaveTicks, salute), fell ? 0 : 1);
      figure.mixer.update(0);
      const going = Math.max(0, (since - clip - stay) / kind.goTicks);
      // A fallen guard sinks into the ground; one who stood down shrinks away, as a sold tower does.
      if (fell) figure.root.position.y = -going * 12;
      else figure.root.scale.setScalar(kind.scale * (1 - going));
    }

    if (wall) {
      // A new barrier (none stood, or it stands elsewhere) drops in, lands with a beat and a puff of dust.
      const key = `${wall.x},${wall.y}`;
      if (key !== this.placedKey) {
        this.placedKey = key;
        this.placedAt = t;
        this.dusted = false;
      }
      const since = this.calm ? BARRIER_SHOW.drop + BARRIER_SHOW.beat : t - this.placedAt;
      if (!this.dusted && (since >= BARRIER_SHOW.drop || since < 0)) {
        this.dusted = true;
        const dx = -Math.sin(wall.angle) * 14, dz = Math.cos(wall.angle) * 14;
        this.fx.dust(wall.x + dx, wall.y + dz, 7);
        this.fx.dust(wall.x - dx, wall.y - dz, 7);
      }
      if (this.barrier) {
        this.barrier.visible = true;
        this.barrier.position.set(wall.x, barrierDrop(since), wall.y);
        this.barrier.scale.set(1, barrierBeat(since), 1);
        const cracked = barrierCracks(wall.hp, wall.maxHp);
        this.cracks.forEach((group, i) => (group.visible = cracked > i));
        this.barrier.rotation.set(barrierLean(t - this.hitAt), yawTo(-Math.cos(wall.angle), -Math.sin(wall.angle)), 0, 'YXZ');
      }
    } else {
      this.placedKey = '';
      if (this.barrier) this.barrier.visible = false;
    }
    // Splinters: thrown out as it breaks, lying on the road a while, then gone.
    const broken = t - this.brokeAt, lying = broken >= 0 && broken < BARRIER_SHOW.splinters;
    this.splinters.count = lying ? BARRIER_SHOW.pieces : 0;
    if (lying) {
      for (let i = 0; i < BARRIER_SHOW.pieces; i++) {
        const piece = splinterPlace(this.broke.seed, i, broken, this.piecePlace), long = (7 + 9 * jot(this.broke.seed + i * 2.1)) * piece.scale;
        this.turn.setFromAxisAngle(this.axis.set(Math.cos(i * 1.7) * 0.4, 1, Math.sin(i * 1.7) * 0.4).normalize(), piece.spin + i);
        this.matrix.compose(this.at.set(this.broke.x + piece.x, 1 + piece.y, this.broke.z + piece.z), this.turn, this.size.set(Math.max(0.0001, long), 7 * piece.scale + 0.0001, 7 * piece.scale + 0.0001));
        this.splinters.setMatrixAt(i, this.matrix);
      }
      this.splinters.instanceMatrix.needsUpdate = true;
    }
    if (this.wreck?.visible) {
      const since = t - this.brokeAt;
      if (since < 0 || since > BARRIER_KIND.wreckTicks + 20) this.wreck.visible = false;
      else this.wreck.position.y = -Math.max(0, since - BARRIER_KIND.wreckTicks) * 0.5;
    }
    this.poseWarm();
  }

  /** Test hook: a guard or the barrier on its own, at rest, for the contrast measure. The caller places and removes it. */
  specimen(what: 'guard' | 'barricade'): { root: THREE.Object3D; clips: Clips | null } | null {
    if (what === 'barricade') {
      const root = this.piece(BARRIER_KIND.node);
      if (root) root.visible = true;
      return root ? { root, clips: null } : null;
    }
    const figure = this.guard(-1);
    if (!figure) return null;
    scrub(figure, GUARD_KIND.clips.idle, 0, 1);
    figure.mixer.update(0);
    return { root: figure.root, clips: figure };
  }

  /** Test hook. */
  counts(): { guards: number; striking: number; going: number; barricade: boolean; wreck: boolean; at: { id: number; x: number; y: number }[]; cracks: number; splinters: number; drop: number } {
    let striking = 0;
    for (const figure of this.guards.values()) if (this.now - figure.struckAt < GUARD_KIND.strikeTicks) striking++;
    // Where each standing guard is drawn, in the sim's own units.
    const at = [...this.guards.values()].map((figure) => ({ id: figure.id, x: figure.root.position.x, y: figure.root.position.z }));
    return { guards: this.guards.size, striking, going: this.going.length, barricade: !!this.barrier?.visible, wreck: !!this.wreck?.visible, at, cracks: this.barrier?.visible ? this.cracks.filter((group) => group.visible).length : 0, splinters: this.warmSplinter ? 0 : this.splinters.count, drop: this.barrier?.visible ? this.barrier.position.y : 0 };
  }

  destroy(): void {
    for (const figure of [...this.guards.values(), ...this.going, ...this.spare]) release(figure, figure.root);
  }
}
