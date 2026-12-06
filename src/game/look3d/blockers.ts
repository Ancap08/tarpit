// Milestone 63: what stands on the road. The Guards (four soldiers who hold
// the enemy, strike, fall, or stand down when their time is up) and the
// Barricade (a barrier that shudders under blows and lies wrecked a moment
// after it breaks). What each is drawn from is in tables.ts. Nothing in the
// per-frame path makes a new object.
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { GameEvent, GameState } from '../../sim';
import type { Look3dAssets } from './assets';
import { contactPatch } from './contact';
import { clipsFor, release, scrub, shadows, yawTo, type Clips } from './figures';
import type { BoardFx } from './fx';
import { BARRIER_KIND, GUARD_KIND } from './tables';

const NEVER = -1e9;
/** Guards in a squad (sim/blockers.ts GUARD_COUNT): a guard's place in it is his id's remainder. */
const SQUAD = 4;
/** Radius of the dark patch under a guard, as a part of his drawn scale. */
const GUARD_CONTACT = 0.3;

type Spot = { x: number; y: number; angle: number };

/**
 * Where guard `id` of a squad stands for his point on the road: two files,
 * staggered along it, as the other looks place them (draw/guards.ts guardFoot).
 */
export function guardSpot(p: Spot, id: number, out: { x: number; y: number }): { x: number; y: number } {
  const slot = id % SQUAD;
  const across = (slot % 2 === 0 ? -1 : 1) * GUARD_KIND.across;
  const along = GUARD_KIND.along * (1 - (2 * slot) / (SQUAD - 1));
  const dx = Math.cos(p.angle), dy = Math.sin(p.angle);
  out.x = p.x + dx * along - dy * across;
  out.y = p.y + dy * along + dx * across;
  return out;
}

/** How far a struck barrier leans, `since` ticks after the blow: a quick shudder that dies away. */
export function barrierLean(since: number): number {
  if (since < 0 || since >= BARRIER_KIND.shakeTicks) return 0;
  const u = since / BARRIER_KIND.shakeTicks;
  return BARRIER_KIND.shake * (1 - u) * Math.cos(u * Math.PI * 3);
}

interface GuardFigure extends Clips {
  id: number;
  root: THREE.Object3D;
  /** The tick of his last blow, and how he is leaving (if he is) since when. */
  struckAt: number;
  leaving: 'fall' | 'leave' | null;
  since: number;
  seen: number;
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

  constructor(
    private readonly scene: THREE.Scene,
    private readonly assets: Look3dAssets,
    private readonly fx: BoardFx,
  ) {}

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
      figure = { ...clipsFor(root, model), id, root, struckAt: NEVER, leaving: null, since: 0, seen: -1 };
    }
    figure.id = id;
    figure.struckAt = NEVER;
    figure.leaving = null;
    figure.root.position.y = 0;
    figure.root.scale.setScalar(GUARD_KIND.scale);
    return figure;
  }

  private place(figure: GuardFigure, at: Spot): void {
    const spot = guardSpot(at, figure.id, this.spot);
    figure.root.position.set(spot.x, figure.root.position.y, spot.y);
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
        this.wreck ??= this.piece(BARRIER_KIND.broken);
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
    let wall: Spot | null = null;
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
    }
    for (const [id, figure] of this.guards) {
      // Gone without an event (a new game on the same view): put him away.
      if (figure.seen !== frame) {
        this.guards.delete(id);
        this.retire(figure);
      }
    }
    for (let i = this.going.length - 1; i >= 0; i--) {
      const figure = this.going[i], since = t - figure.since;
      const fell = figure.leaving === 'fall';
      const clip = fell ? kind.fallTicks : kind.leaveTicks, stay = fell ? kind.lieTicks : 0;
      if (since < 0 || since > clip + stay + kind.goTicks) {
        this.going.splice(i, 1);
        this.retire(figure);
        continue;
      }
      scrub(figure, kind.clips.idle, 0, 0);
      scrub(figure, kind.clips.strike, 0, 0);
      scrub(figure, kind.clips.fall, Math.min(1, since / kind.fallTicks), fell ? 1 : 0);
      scrub(figure, kind.clips.leave, Math.min(1, since / kind.leaveTicks), fell ? 0 : 1);
      figure.mixer.update(0);
      const going = Math.max(0, (since - clip - stay) / kind.goTicks);
      // A fallen guard sinks into the ground; one who stood down shrinks away, as a sold tower does.
      if (fell) figure.root.position.y = -going * 12;
      else figure.root.scale.setScalar(kind.scale * (1 - going));
    }

    if (wall) {
      this.barrier ??= this.piece(BARRIER_KIND.node);
      if (this.barrier) {
        this.barrier.visible = true;
        this.barrier.position.set(wall.x, 0, wall.y);
        this.barrier.rotation.set(barrierLean(t - this.hitAt), yawTo(-Math.cos(wall.angle), -Math.sin(wall.angle)), 0, 'YXZ');
      }
    } else if (this.barrier) this.barrier.visible = false;
    if (this.wreck?.visible) {
      const since = t - this.brokeAt;
      if (since < 0 || since > BARRIER_KIND.wreckTicks + 20) this.wreck.visible = false;
      else this.wreck.position.y = -Math.max(0, since - BARRIER_KIND.wreckTicks) * 0.5;
    }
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
  counts(): { guards: number; striking: number; going: number; barricade: boolean; wreck: boolean } {
    let striking = 0;
    for (const figure of this.guards.values()) if (this.now - figure.struckAt < GUARD_KIND.strikeTicks) striking++;
    return { guards: this.guards.size, striking, going: this.going.length, barricade: !!this.barrier?.visible, wreck: !!this.wreck?.visible };
  }

  destroy(): void {
    for (const figure of [...this.guards.values(), ...this.going, ...this.spare]) release(figure, figure.root);
  }
}
