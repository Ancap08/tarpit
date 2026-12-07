// Milestone 63, part c: the town shows the stakes. A flag on a pole by the
// road's end, a few townsfolk, damage and smoke as lives are lost, the King's
// banner when the town is taken, and a sack of coin that leaves with every
// collector that gets through. The four conditions are the flat looks' own
// (decor/townCondition.ts). What each piece is drawn from is in tables.ts.
// Nothing in the per-frame path makes a new object.
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { MAP_WIDTH, type GameState, type MapDef } from '../../sim';
import { townCondition, type TownCondition } from '../decor/townCondition';
import type { Look3dAssets } from './assets';
import { contactPatch } from './contact';
import { clipsFor, release, scrub, shadows, type Clips } from './figures';
import type { BoardFx } from './fx';
import { TOWN_KIND } from './tables';

const NEVER = -1e9;
/** Radius of the dark patch under a villager, as a part of the drawn scale. */
const FOLK_CONTACT = 0.3;

export type TownOutcome = 'won' | 'lost' | null;

/** What the town shows in a condition, and when the game is over. */
export interface TownShow {
  /** Whose flag flies, and how high on the pole (model units). */
  flag: 'town' | 'king';
  height: number;
  /** The townsfolk are out of doors; they cheer a win. */
  folk: boolean;
  cheer: boolean;
  /** Heaps of damage laid, and chimneys and fires that smoke. */
  debris: number;
  smoke: number;
}

export function townShow(condition: TownCondition, outcome: TownOutcome): TownShow {
  const kind = TOWN_KIND;
  const taken = condition === 'taken' || outcome === 'lost';
  const worn = taken ? 3 : condition === 'battered' ? 2 : condition === 'scuffed' ? 1 : 0;
  const won = outcome === 'won' && !taken;
  return {
    flag: taken ? 'king' : 'town',
    height: worn === 2 ? kind.flagHalf : kind.flagTop,
    // At 11 lives or fewer people are indoors; a win brings them out.
    folk: won || worn < 2,
    cheer: won,
    debris: Math.min(worn, kind.debrisAt.length),
    smoke: Math.min([0, 1, 3, 3][worn], kind.smokeAt.length),
  };
}

/** Where a sack that left `since` ticks ago is, from the road's end: east along it and up, in sim px; null when it is gone. */
export function sackFlight(since: number, lane: number, out: { along: number; up: number; across: number; size: number }): typeof out | null {
  const kind = TOWN_KIND;
  if (since < 0 || since >= kind.sackTicks) return null;
  const u = since / kind.sackTicks;
  out.along = kind.sackFrom + kind.sackRun * u;
  out.up = kind.sackRise * Math.sin(Math.PI * u) + 4;
  out.across = (lane - 1) * 9;
  // It shrinks away over its last fifth.
  out.size = Math.min(1, (1 - u) * 5);
  return out;
}

/** How large a sack is drawn for a collector that costs `cost` lives: a boss carries off a great one. */
export const sackScale = (cost: number): number => 0.7 + 0.3 * Math.sqrt(cost);

interface Villager extends Clips {
  root: THREE.Object3D;
}

interface Sack {
  root: THREE.Object3D;
  at: number;
  lane: number;
  scale: number;
}

export class Town {
  private readonly pole: THREE.Object3D | null;
  private readonly flag: THREE.Object3D | null;
  private readonly banner: THREE.Object3D | null;
  private readonly debris: THREE.Object3D[] = [];
  private readonly folk: Villager[] = [];
  private readonly sacks: Sack[] = [];
  private readonly spare: Sack[] = [];
  private readonly at = { along: 0, up: 0, across: 0, size: 0 };
  private readonly exit: { x: number; y: number };
  private condition: TownCondition = 'untouched';
  private outcome: TownOutcome = null;
  private show: TownShow = townShow('untouched', null);
  /** The flag in use is this high now, and the King's banner went up at this tick. */
  private height = TOWN_KIND.flagTop;
  private raisedAt = NEVER;
  private last = NEVER;
  private smoked = -1;
  private released = 0;
  private still = false;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly assets: Look3dAssets,
    private readonly fx: BoardFx,
    map: MapDef,
  ) {
    const exit = map.path[map.path.length - 1];
    this.exit = { x: MAP_WIDTH, y: exit.y };
    const kind = TOWN_KIND;
    this.pole = this.piece(kind.pole, kind.poleAt, kind.poleScale);
    this.flag = this.pole ? this.hung(kind.flag) : null;
    this.banner = this.pole ? this.hung(kind.banner) : null;
    for (const spot of kind.debrisAt) {
      const heap = this.piece(kind.debris, spot, kind.debrisScale);
      if (heap) this.debris.push(heap);
    }
    const model = assets.models[kind.model];
    const rig = model?.scene.getObjectByName(kind.rig);
    if (model && rig) {
      const whole = cloneSkinned(model.scene);
      for (const child of [...whole.children]) if (child.name !== kind.rig) child.removeFromParent();
      for (const spot of kind.folkAt) {
        const root = cloneSkinned(whole);
        root.scale.setScalar(kind.scale);
        root.position.set(this.exit.x + spot.x, 0, this.exit.y + spot.y);
        root.rotation.y = spot.turn;
        shadows(root, true, false);
        root.add(contactPatch(kind.scale * FOLK_CONTACT, kind.scale));
        this.scene.add(root);
        this.folk.push({ ...clipsFor(root, model), root });
      }
    }
    this.apply();
  }

  /** True when the town's pieces were fetched and are drawn here. */
  get drawn(): boolean {
    return !!this.pole;
  }

  private mesh(name: string): THREE.Object3D | null {
    const source = this.assets.models[TOWN_KIND.model]?.scene.getObjectByName(name);
    if (!source) return null;
    const mesh = source.clone();
    mesh.position.set(0, 0, 0);
    mesh.rotation.set(0, 0, 0);
    return mesh;
  }

  /** A rigid piece standing on the ground at a place given from the road's end. */
  private piece(name: string, spot: { x: number; y: number; turn: number }, scale: number): THREE.Object3D | null {
    const mesh = this.mesh(name);
    if (!mesh) return null;
    const holder = new THREE.Group();
    holder.add(mesh);
    holder.scale.setScalar(scale);
    holder.position.set(this.exit.x + spot.x, 0, this.exit.y + spot.y);
    holder.rotation.y = spot.turn;
    shadows(holder, true, false);
    this.scene.add(holder);
    return holder;
  }

  /** A flag on the pole: it slides along the pole's own height. */
  private hung(name: string): THREE.Object3D | null {
    const mesh = this.mesh(name);
    if (!mesh || !this.pole) return null;
    // Cloth is seen from both sides.
    mesh.traverse((part) => {
      const material = (part as THREE.Mesh).material as THREE.Material | undefined;
      if (material) ((part as THREE.Mesh).material = material.clone()).side = THREE.DoubleSide;
    });
    mesh.position.x = TOWN_KIND.flagOut;
    mesh.rotation.x = -TOWN_KIND.flagLean;
    shadows(mesh, true, false);
    this.pole.add(mesh);
    return mesh;
  }

  /** A collector that costs `cost` lives got through: a sack of coin leaves the town. */
  sack(cost: number, tick: number): void {
    let sack = this.spare.pop();
    if (!sack) {
      const mesh = this.mesh(TOWN_KIND.sack);
      if (!mesh) return;
      const root = new THREE.Group();
      root.add(mesh);
      shadows(root, true, false);
      this.scene.add(root);
      sack = { root, at: 0, lane: 0, scale: 1 };
    }
    sack.at = tick;
    sack.lane = this.released++ % 3;
    sack.scale = sackScale(cost);
    sack.root.visible = true;
    this.sacks.push(sack);
    this.fx.dust(this.exit.x + TOWN_KIND.sackFrom, this.exit.y, 5);
  }

  private apply(): void {
    const show = this.show;
    if (this.flag) this.flag.visible = show.flag === 'town';
    if (this.banner) this.banner.visible = show.flag === 'king';
    this.debris.forEach((heap, i) => (heap.visible = i < show.debris));
    for (const villager of this.folk) villager.root.visible = show.folk;
  }

  /** Show the town for `state` at time `t` (ticks); `still` under the system's reduce-motion setting: the flag does not slide, nothing smokes and a sack hangs in place. */
  pose(state: GameState, t: number, still: boolean): void {
    if (!this.pole) return;
    this.still = still;
    const outcome: TownOutcome = state.phase === 'won' || state.phase === 'lost' ? state.phase : null;
    const kind = TOWN_KIND;
    const condition = townCondition(state);
    if (condition !== this.condition || outcome !== this.outcome) {
      const was = this.show.flag;
      this.condition = condition;
      this.outcome = outcome;
      this.show = townShow(condition, outcome);
      // The King's banner is run up from the foot of the pole.
      if (this.show.flag === 'king' && was !== 'king') this.raisedAt = this.still ? NEVER : t;
      if (this.show.flag === 'town' && was === 'king') this.height = this.show.height;
      this.apply();
    }
    const show = this.show;
    const dt = this.last === NEVER ? 0 : Math.max(0, t - this.last);
    this.last = t;
    if (show.flag === 'king') {
      const up = Math.max(0, Math.min(1, (t - this.raisedAt) / kind.hoistTicks));
      this.height = kind.flagFoot + (kind.flagTop - kind.flagFoot) * (up * up * (3 - 2 * up));
    } else if (this.still) this.height = show.height;
    else this.height += Math.max(-kind.flagSpeed * dt, Math.min(kind.flagSpeed * dt, show.height - this.height));
    const flying = show.flag === 'king' ? this.banner : this.flag;
    if (flying) flying.position.y = this.height;

    if (show.folk) {
      for (let i = 0; i < this.folk.length; i++) {
        const villager = this.folk[i];
        const idle = villager.actions.get(kind.clips.idle)?.getClip().duration ?? 2;
        const cheer = villager.actions.get(kind.clips.cheer)?.getClip().duration ?? 1;
        const at = this.still ? 0.4 : t / 60 + i * 0.37;
        scrub(villager, kind.clips.idle, (at % idle) / idle, show.cheer ? 0 : 1);
        scrub(villager, kind.clips.cheer, (at % cheer) / cheer, show.cheer ? 1 : 0);
        villager.mixer.update(0);
      }
    }

    // Smoke: a puff from each source in turn, every few ticks.
    const beat = Math.floor(t / kind.smokeEvery);
    if (show.smoke && beat !== this.smoked && !this.still) {
      this.smoked = beat;
      const from = kind.smokeAt[beat % show.smoke];
      this.fx.puffAt(this.exit.x + from.x, from.height, this.exit.y + from.y, 0.12, 0.5, -0.05, from.fire ? 0x3a3432 : 0x8f8a86, from.fire ? 4 : 5, from.fire ? 11 : 15, 110);
    }

    for (let i = this.sacks.length - 1; i >= 0; i--) {
      const sack = this.sacks[i];
      const since = t - sack.at;
      // Held still it is shown in mid-flight for as long as it would have flown.
      const at = since < 0 || since >= kind.sackTicks ? null : sackFlight(this.still ? kind.sackTicks * 0.5 : since, sack.lane, this.at);
      if (!at) {
        sack.root.visible = false;
        this.sacks.splice(i, 1);
        this.spare.push(sack);
        continue;
      }
      sack.root.position.set(this.exit.x + at.along, at.up, this.exit.y + at.across);
      sack.root.rotation.z = (t - sack.at) * 0.05;
      sack.root.scale.setScalar(kind.scale * sack.scale * at.size);
    }
  }

  /** Test hook. */
  counts(): { drawn: boolean; condition: TownCondition; outcome: TownOutcome; flag: 'town' | 'king'; height: number; flown: number; folk: number; cheering: boolean; debris: number; smoke: number; sacks: number; released: number } {
    const show = this.show;
    return {
      drawn: this.drawn, condition: this.condition, outcome: this.outcome, flag: show.flag, height: show.height, flown: this.height,
      folk: show.folk ? this.folk.length : 0, cheering: show.cheer && this.folk.length > 0,
      debris: this.debris.filter((heap) => heap.visible).length, smoke: show.smoke, sacks: this.sacks.length, released: this.released,
    };
  }

  destroy(): void {
    for (const villager of this.folk) release(villager, villager.root);
  }
}
