// Milestone 61b: everything on the 3D board that is not a tower, an enemy or
// a shot in flight. Puffs (smoke, dust, sparks, flame), marks on the ground
// (blast rings, tar, scorch), the Tar Barrel's and Fire Arrows' zones, the
// rings under tarred and burning enemies, the gold ring and badge of an
// upgraded tower, and the pop of a tower built, upgraded or sold.
//
// Each has a counterpart in the Painted look (src/game/fx, src/game/draw);
// docs/review/m61b lists them. Everything is timed in sim ticks and nothing
// here makes a new object per frame: puffs are one instanced mesh, marks come
// from a pool.
import * as THREE from 'three';
import { CELL, cellKey, isTarred, type GameEvent, type GameState, type SpecialType, type Zone } from '../../sim';
import type { Look3dAssets } from './assets';
import { UPGRADE_MARKS, type ShotKind } from './tables';

const PUFFS = 384;
const MARKS = 40;
/** Ticks: a tower built, upgraded or sold (the Painted look's 280, 320 and 240 ms). */
const POP_TICKS = { build: 17, upgrade: 19, sell: 14 } as const;
/** Ticks a zone takes to fade at its end (draw/specials.ts). */
const ZONE_FADE_TICKS = 60;
const SCORCH_TICKS = 120;
const TAR = 0x2e2118, BURN = 0xff7a1a, GOLD = 0xf2c94c;
const SPECIAL_COLOURS: Partial<Record<SpecialType, number>> = { keg: 0xffb347, tarBarrel: 0x4a3a2c, fireArrows: 0xff7a1a };

export type Pop = keyof typeof POP_TICKS;

/** Where an enemy is drawn, for what hangs on it. */
export interface EnemySpot {
  x: number;
  y: number;
  altitude: number;
  /** Radius of the ring under it, in sim px. */
  girth: number;
  height: number;
}

/** A special being aimed: the circle shown on the ground. */
export interface AimMark {
  type: SpecialType;
  x: number;
  y: number;
  radius: number;
}

interface Mark {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  born: number;
  life: number;
  from: number;
  to: number;
  /** Share of its life over which it grows. */
  grow: number;
  opacity: number;
  /** Share of its life it holds full opacity before fading. */
  hold: number;
}

interface ZoneView {
  group: THREE.Group;
  materials: THREE.MeshBasicMaterial[];
  flames: THREE.Mesh[];
  type: Zone['type'];
  seen: number;
}

interface TowerMarks {
  ring: THREE.Object3D | null;
  badge: THREE.Object3D | null;
  path: string | undefined;
  seen: number;
}

/** A number in [0, 1) from a seed, the same every time (no Math.random: a stepped game draws the same picture). */
function jitter(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const flatMaterial = (color: number, opacity: number) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false });

/** The scale of a tower `age` ticks after it was built, upgraded or sold. */
export function popScale(kind: Pop, age: number): number {
  const u = Math.max(0, Math.min(1, age / POP_TICKS[kind]));
  if (kind === 'build') return u < 0.6 ? 0.5 + (0.65 * u) / 0.6 : 1.15 - (0.15 * (u - 0.6)) / 0.4;
  if (kind === 'upgrade') return 1 + 0.2 * Math.sin(Math.PI * u);
  return u < 1 / 3 ? 1 + 0.45 * u : 1.15 * (1 - (u - 1 / 3) / (2 / 3));
}

export class BoardFx {
  private readonly puffs: THREE.InstancedMesh<THREE.IcosahedronGeometry, THREE.MeshBasicMaterial>;
  // One row per puff: x, y, z, vx, vy, vz, born, life, size0, size1, gravity.
  private readonly puff = new Float32Array(PUFFS * 11);
  private readonly puffColour = new Float32Array(PUFFS * 3);
  private nextPuff = 0;
  private readonly marks: Mark[] = [];
  private readonly ringGeometry = new THREE.RingGeometry(0.9, 1, 64).rotateX(-Math.PI / 2);
  private readonly discGeometry = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2);
  private readonly coneGeometry = new THREE.ConeGeometry(0.32, 1, 6).translate(0, 0.5, 0);
  private readonly zones = new Map<number, ZoneView>();
  private readonly towerMarks = new Map<number, TowerMarks>();
  private readonly pops = new Map<number, { kind: Pop; at: number }>();
  private readonly tarRings: THREE.InstancedMesh;
  private readonly burnRings: THREE.InstancedMesh;
  private readonly aimGroup = new THREE.Group();
  private readonly aimFill: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly aimEdge: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly matrix = new THREE.Matrix4();
  private readonly at = new THREE.Vector3();
  private readonly size = new THREE.Vector3();
  private readonly still = new THREE.Quaternion();
  private readonly colour = new THREE.Color();
  private frame = 0;
  private time = 0;

  constructor(private readonly scene: THREE.Scene, private readonly assets: Look3dAssets) {
    this.puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ fog: false }), PUFFS);
    this.puffs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.puffs.frustumCulled = false;
    this.puffs.count = 0;
    this.puffs.setColorAt(0, this.colour.set(0xffffff));
    this.puffs.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    this.puff.fill(-1e9);
    const rings = (color: number) => {
      const mesh = new THREE.InstancedMesh(new THREE.RingGeometry(0.8, 1, 24).rotateX(-Math.PI / 2), flatMaterial(color, 0.95), 160);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.renderOrder = 2;
      return mesh;
    };
    this.tarRings = rings(TAR);
    this.burnRings = rings(BURN);
    this.aimFill = new THREE.Mesh(this.discGeometry, flatMaterial(0xffffff, 0.22));
    this.aimEdge = new THREE.Mesh(this.ringGeometry, flatMaterial(0xffffff, 0.95));
    const cross = new THREE.Group();
    for (const turn of [0, Math.PI / 2]) {
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(18, 2.4).rotateX(-Math.PI / 2), flatMaterial(0xfff6d8, 0.95));
      bar.rotation.y = turn;
      cross.add(bar);
    }
    this.aimGroup.add(this.aimFill, this.aimEdge, cross);
    this.aimGroup.position.y = 1.6;
    this.aimGroup.renderOrder = 3;
    this.aimGroup.visible = false;
    scene.add(this.puffs, this.tarRings, this.burnRings, this.aimGroup);
  }

  /** The time of the frame being placed, before anything in it asks for an effect. */
  begin(t: number): void {
    this.time = t;
  }

  // ---------------------------------------------------------------- puffs

  /** One puff: it moves, falls by `gravity` px a tick each tick, and goes from `size0` to `size1` over `life` ticks. */
  puffAt(x: number, y: number, z: number, vx: number, vy: number, vz: number, colour: number, size0: number, size1: number, life: number, gravity = 0): void {
    const i = this.nextPuff;
    this.nextPuff = (i + 1) % PUFFS;
    const p = this.puff, o = i * 11;
    p[o] = x; p[o + 1] = y; p[o + 2] = z;
    p[o + 3] = vx; p[o + 4] = vy; p[o + 5] = vz;
    p[o + 6] = this.time; p[o + 7] = life; p[o + 8] = size0; p[o + 9] = size1; p[o + 10] = gravity;
    this.colour.set(colour);
    this.puffColour[i * 3] = this.colour.r;
    this.puffColour[i * 3 + 1] = this.colour.g;
    this.puffColour[i * 3 + 2] = this.colour.b;
  }

  /** `count` puffs thrown out from a point, the same way every time for the same `seed`. */
  burst(x: number, y: number, z: number, count: number, seed: number, colour: number, speed: number, up: number, size: number, life: number, gravity: number): void {
    for (let i = 0; i < count; i++) {
      const a = jitter(seed + i * 3.1) * Math.PI * 2, s = speed * (0.45 + 0.55 * jitter(seed + i * 7.7));
      this.puffAt(x, y, z, Math.cos(a) * s, up * (0.5 + 0.5 * jitter(seed + i * 1.3)), Math.sin(a) * s, colour, size, size * 0.15, life * (0.7 + 0.3 * jitter(seed + i)), gravity);
    }
  }

  /** Dust kicked up on the ground. */
  dust(x: number, z: number, count: number): void {
    this.burst(x, 2, z, count, x * 0.37 + z * 0.11 + this.time, 0xb9a47c, 0.55, 0.35, 3.2, 26, 0.012);
  }

  /** A gun going off: a flash at the muzzle and smoke that drifts up. */
  muzzle(x: number, y: number, z: number, dx: number, dz: number, flash: number, smoke: number): void {
    if (flash > 0) {
      this.puffAt(x, y, z, dx * 0.4, 0, dz * 0.4, 0xfff3c4, flash * 0.75, 0, 6);
      this.puffAt(x + dx * flash * 0.5, y, z + dz * flash * 0.5, dx * 0.6, 0, dz * 0.6, 0xffb347, flash * 0.5, 0, 5);
    }
    for (let i = 0; i < smoke; i++) {
      const s = jitter(x + z + i * 5.3 + this.time);
      this.puffAt(x, y, z, dx * (0.5 + 0.5 * s), 0.18 + 0.12 * s, dz * (0.5 + 0.5 * s), 0xd8d4cc, 2.4 + 2 * s, 5.5 + 2 * s, 36);
    }
  }

  // ---------------------------------------------------------------- marks on the ground

  private mark(geometry: THREE.BufferGeometry, x: number, z: number, colour: number, from: number, to: number, life: number, opacity: number, grow = 1, hold = 0): Mark {
    let mark = this.marks.find((m) => this.time - m.born >= m.life);
    if (!mark) {
      if (this.marks.length >= MARKS) mark = this.marks.reduce((a, b) => (a.born < b.born ? a : b));
      else {
        const mesh = new THREE.Mesh(geometry, flatMaterial(colour, opacity));
        mesh.renderOrder = 2;
        this.scene.add(mesh);
        mark = { mesh, born: 0, life: 0, from: 0, to: 0, grow: 1, opacity: 0, hold: 0 };
        this.marks.push(mark);
      }
    }
    mark.mesh.geometry = geometry;
    mark.mesh.material.color.set(colour);
    mark.mesh.position.set(x, 1.3, z);
    mark.mesh.visible = true;
    mark.born = this.time; mark.life = life; mark.from = from; mark.to = to; mark.grow = grow; mark.opacity = opacity; mark.hold = hold;
    return mark;
  }

  /** What a shot does where it lands (fx/effects.ts land()). `y` is the height it struck at. */
  impact(kind: ShotKind, x: number, y: number, z: number, radius: number): void {
    const seed = x * 0.13 + z * 0.29 + this.time;
    if (kind.impact === 'blast') {
      // A flash, then a ring out to the splash radius.
      this.mark(this.discGeometry, x, z, 0xfff3c4, radius * 0.25, radius * 0.5, 7, 0.75);
      this.mark(this.discGeometry, x, z, kind.colour, radius * 0.35, radius, 23, 0.4, 0.55);
      this.mark(this.ringGeometry, x, z, kind.colour, radius * 0.35, radius, 23, 0.95, 0.55);
      this.puffAt(x, 6, z, 0, 0.25, 0, 0xffd27a, radius * 0.3, 0, 9);
    } else if (kind.impact === 'tar') {
      this.mark(this.discGeometry, x, z, kind.colour, 5, 9, 25, 0.85, 0.3, 0.4);
      this.burst(x, y, z, 4, seed, kind.colour, 0.5, 0.5, 2.2, 16, 0.05);
    } else if (kind.impact === 'fire') {
      this.puffAt(x, y, z, 0, 0.2, 0, 0xffe9a0, 5, 0, 8);
      this.burst(x, y, z, 6, seed, kind.colour, 0.45, 0.6, 5, 18, -0.01);
    }
    const { dust, sparks, smoke } = kind.debris;
    if (dust) this.dust(x, z, dust);
    if (sparks) this.burst(x, Math.max(3, y), z, sparks, seed + 9, 0xffd27a, 1.1, 1.3, 1.5, 16, 0.09);
    for (let i = 0; i < smoke; i++) this.puffAt(x + (i - 1) * 6, 6, z, 0, 0.22 + i * 0.04, 0, 0x6e6a66, 5, 10, 50);
  }

  /** A special cast (draw/specials.ts): the Keg's flash, ring and scorch, the Tar Barrel's splash, the Fire Arrows' fall. */
  private special(type: SpecialType, x: number, z: number, radius: number): void {
    const seed = x * 0.41 + z * 0.17;
    if (type === 'keg') {
      this.mark(this.discGeometry, x, z, 0xfff3c4, radius * 0.4, radius * 0.8, 12, 0.8);
      this.mark(this.ringGeometry, x, z, 0xffb347, radius * 0.2, radius, 24, 0.95);
      this.mark(this.discGeometry, x, z, 0x1b1612, radius * 0.7, radius * 0.7, SCORCH_TICKS, 0.5, 1, 0.25);
      this.burst(x, 4, z, 26, seed, 0xffa63a, 2.4, 2.2, 5, 26, 0.08);
      this.burst(x, 4, z, 14, seed + 3, 0x5a5550, 1.2, 0.9, 7, 60, -0.004);
      this.dust(x, z, 16);
    } else if (type === 'tarBarrel') {
      this.mark(this.ringGeometry, x, z, TAR, radius * 0.5, radius, 18, 0.95);
      this.burst(x, 3, z, 18, seed, 0x1c1820, 1.6, 1.1, 3, 22, 0.07);
    } else if (type === 'fireArrows') {
      this.mark(this.ringGeometry, x, z, BURN, radius * 0.6, radius * 0.6, 24, 0.9);
      this.mark(this.ringGeometry, x, z, BURN, radius * 0.3, radius * 0.3, 24, 0.9);
      // Eight arrows of fire fall onto the two rings.
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2, r = radius * (i % 2 ? 0.6 : 0.3);
        const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
        for (let k = 0; k < 4; k++) this.puffAt(px, 60 + k * 5, pz - 12 - k, 0, -2.5, 0.5, k ? 0xff8a2a : 0xffe9a0, 2.6 - k * 0.4, 1, 24);
      }
    }
  }

  // ---------------------------------------------------------------- zones

  private zone(zone: Zone): ZoneView {
    const group = new THREE.Group();
    const materials: THREE.MeshBasicMaterial[] = [];
    const flames: THREE.Mesh[] = [];
    const add = (geometry: THREE.BufferGeometry, color: number, opacity: number, x: number, z: number, r: number) => {
      const material = flatMaterial(color, opacity);
      material.userData.opacity = opacity;
      materials.push(material);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, 0, z);
      mesh.scale.setScalar(r);
      // Above the painted ground (order 1): of two see-through things with one order, the nearer is drawn last, and the ground is one large patch.
      mesh.renderOrder = 2;
      group.add(mesh);
      return mesh;
    };
    const r = zone.radius;
    if (zone.type === 'tarBarrel') {
      // A puddle of five blobs, shaped by the zone's id.
      add(this.discGeometry, 0x1b1612, 0.72, 0, 0, r * 0.82);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + jitter(zone.id * 9 + i) * 0.8, d = r * (0.42 + 0.14 * jitter(zone.id * 5 + i));
        add(this.discGeometry, 0x1b1612, 0.72, Math.cos(a) * d, Math.sin(a) * d, r * (0.5 + 0.12 * jitter(zone.id + i * 3)));
      }
      add(this.ringGeometry, 0x0e0b09, 0.6, 0, 0, r);
      for (let i = 0; i < 2; i++) add(this.discGeometry, 0x8d8492, 0.5, (jitter(zone.id + i) - 0.5) * r * 0.8, (jitter(zone.id * 3 + i) - 0.5) * r * 0.8, r * 0.06).scale.z = r * 0.02;
    } else {
      add(this.discGeometry, 0xff5a1f, 0.3, 0, 0, r);
      add(this.ringGeometry, BURN, 0.9, 0, 0, r);
      const flame = new THREE.MeshBasicMaterial({ color: 0xffa02a, fog: false, transparent: true });
      flame.userData.opacity = 1;
      materials.push(flame);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + jitter(zone.id + i) * 0.5, d = r * (0.25 + 0.7 * jitter(zone.id * 7 + i));
        const mesh = new THREE.Mesh(this.coneGeometry, flame);
        mesh.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
        flames.push(mesh);
        group.add(mesh);
      }
    }
    group.position.set(zone.x, 1.1, zone.y);
    this.scene.add(group);
    return { group, materials, flames, type: zone.type, seen: 0 };
  }

  private dropZone(view: ZoneView): void {
    view.group.removeFromParent();
    for (const material of view.materials) material.dispose();
  }

  // ---------------------------------------------------------------- towers

  /** Start the pop of the tower on `key`. */
  pop(key: number, kind: Pop): void {
    this.pops.set(key, { kind, at: this.time });
  }

  /** How large the tower on `key` is drawn now: 1 unless it was just built, upgraded or sold. */
  towerScale(key: number): number {
    const pop = this.pops.get(key);
    return pop ? popScale(pop.kind, this.time - pop.at) : 1;
  }

  /** True while the tower sold from `key` is still shrinking away. */
  leaving(key: number): boolean {
    const pop = this.pops.get(key);
    return !!pop && pop.kind === 'sell' && this.time - pop.at < POP_TICKS.sell;
  }

  private piece(name: string): THREE.Object3D | null {
    const source = this.assets.models[UPGRADE_MARKS.model]?.scene.getObjectByName(name);
    if (!source) return null;
    const piece = source.clone();
    piece.position.set(0, 0, 0);
    piece.traverse((node) => {
      if (node instanceof THREE.Mesh) node.castShadow = true;
    });
    this.scene.add(piece);
    return piece;
  }

  // ---------------------------------------------------------------- the game's events and state

  onEvents(events: readonly GameEvent[]): void {
    for (const event of events) {
      if (event.kind === 'build' || event.kind === 'upgrade' || event.kind === 'sell') {
        const x = event.cell.col * CELL + CELL / 2, z = event.cell.row * CELL + CELL / 2;
        this.pop(cellKey(event.cell), event.kind);
        this.dust(x, z + 6, event.kind === 'upgrade' ? 4 : 8);
        if (event.kind === 'upgrade') this.burst(x, 18, z, 14, x + z, GOLD, 1.2, 1.5, 1.6, 22, 0.07);
      } else if (event.kind === 'move') {
        this.pops.delete(cellKey(event.from));
      } else if (event.kind === 'special') {
        this.special(event.type, event.x, event.y, event.radius);
      } else if (event.kind === 'feathered') {
        // A fan of five quills.
        for (let i = 0; i < 5; i++) {
          const a = -Math.PI / 2 + (i - 2) * 0.45;
          this.puffAt(event.x, 14, event.y, Math.cos(a) * 0.7, 0.9, Math.sin(a) * 0.3, 0xf4efe2, 2.6, 1.2, 31, 0.035);
        }
      }
    }
  }

  /**
   * Place everything for `state` at time `t` (ticks). `spot` says where an
   * enemy is drawn this frame, or null when the view does not draw it.
   */
  pose(state: GameState, t: number, spot: (id: number) => EnemySpot | null): void {
    this.time = t;
    const frame = ++this.frame;

    // Zones: the Tar Barrel's puddle and the Fire Arrows' patch, fading over their last second.
    for (const zone of state.zones) {
      let view = this.zones.get(zone.id);
      if (!view) this.zones.set(zone.id, view = this.zone(zone));
      view.seen = frame;
      const fade = Math.min(1, zone.ticksLeft / ZONE_FADE_TICKS);
      for (const material of view.materials) material.opacity = (material.userData.opacity as number) * fade;
      for (let i = 0; i < view.flames.length; i++) {
        const flicker = 0.75 + 0.25 * Math.sin(t / 5.4 + i * 1.7);
        view.flames[i].scale.set(9 * fade, 15 * flicker * fade, 9 * fade);
      }
    }
    for (const [id, view] of this.zones) {
      if (view.seen !== frame) {
        this.dropZone(view);
        this.zones.delete(id);
      }
    }

    // Enemies: a dark ring when tarred, an orange one when burning (outside the tar ring when both), and flames on the burning.
    let tar = 0, burn = 0;
    for (const enemy of state.enemies) {
      const tarred = isTarred(enemy), burning = (enemy.burnTicksLeft ?? 0) > 0;
      const feathers = !!enemy.feathered && (enemy.runTicksLeft ?? 0) > 0;
      if (!tarred && !burning && !feathers) continue;
      const at = spot(enemy.id);
      if (!at) continue;
      if (tarred && tar < 160) {
        this.matrix.compose(this.at.set(at.x, at.altitude + 1.5, at.y), this.still, this.size.setScalar(at.girth + 3));
        this.tarRings.setMatrixAt(tar++, this.matrix);
      }
      if (burning && burn < 160) {
        this.matrix.compose(this.at.set(at.x, at.altitude + 1.6, at.y), this.still, this.size.setScalar(at.girth + (tarred ? 6 : 3)));
        this.burnRings.setMatrixAt(burn++, this.matrix);
        if ((frame + enemy.id) % 6 === 0) {
          const s = jitter(enemy.id + frame);
          this.puffAt(at.x + (s - 0.5) * at.girth, at.altitude + at.height * (0.4 + 0.5 * s), at.y, 0, 0.4, 0, s > 0.5 ? 0xffa02a : 0xff6a1a, 3, 0.5, 23);
        }
      }
      // Tarred and feathered, running back: it sheds quills.
      if (feathers && (frame + enemy.id) % 9 === 0) this.puffAt(at.x, at.altitude + at.height * 0.6, at.y, 0, 0.15, 0, 0xf4efe2, 2, 0.8, 27, 0.02);
    }
    this.tarRings.count = tar;
    this.burnRings.count = burn;
    this.tarRings.instanceMatrix.needsUpdate = true;
    this.burnRings.instanceMatrix.needsUpdate = true;

    // Towers: the gold ring of levels 2 and 3 and the badge of the level-3 choice.
    for (const tower of state.towers) {
      if (!tower.upgraded && !tower.path) continue;
      const key = cellKey(tower.cell);
      let marks = this.towerMarks.get(key);
      if (!marks) this.towerMarks.set(key, marks = { ring: this.piece(UPGRADE_MARKS.ring), badge: null, path: undefined, seen: 0 });
      if (marks.path !== tower.path) {
        marks.badge?.removeFromParent();
        marks.badge = tower.path ? this.piece(UPGRADE_MARKS.path[tower.path]) : null;
        marks.path = tower.path;
      }
      marks.seen = frame;
      const x = tower.cell.col * CELL + CELL / 2, z = tower.cell.row * CELL + CELL / 2;
      const scale = UPGRADE_MARKS.scale * this.towerScale(key);
      marks.ring?.position.set(x, 0.6, z);
      marks.ring?.scale.setScalar(scale);
      // The badge stands at the cell's far right corner, as the Painted badge sits up and right of its tower.
      marks.badge?.position.set(x + CELL * 0.36, 0, z - CELL * 0.36);
      marks.badge?.scale.setScalar(scale);
    }
    for (const [key, marks] of this.towerMarks) {
      if (marks.seen !== frame) {
        marks.ring?.removeFromParent();
        marks.badge?.removeFromParent();
        this.towerMarks.delete(key);
      }
    }
    for (const [key, pop] of this.pops) if (t - pop.at > POP_TICKS[pop.kind] || t < pop.at) this.pops.delete(key);

    // Marks grow, hold and fade.
    for (const mark of this.marks) {
      const u = (t - mark.born) / mark.life;
      if (u >= 1 || u < 0) {
        mark.mesh.visible = false;
        if (u < 0) mark.life = 0;
        continue;
      }
      const grown = mark.grow <= 0 ? 1 : Math.min(1, u / mark.grow);
      mark.mesh.scale.setScalar(mark.from + (mark.to - mark.from) * grown);
      mark.mesh.material.opacity = mark.opacity * (u < mark.hold ? 1 : 1 - (u - mark.hold) / (1 - mark.hold));
    }

    // Puffs: every live one becomes an instance.
    const p = this.puff, colours = this.puffs.instanceColor!.array as Float32Array;
    let live = 0;
    for (let i = 0; i < PUFFS; i++) {
      const o = i * 11, age = t - p[o + 6], life = p[o + 7];
      if (age < 0 || age >= life) continue;
      const u = age / life, size = p[o + 8] + (p[o + 9] - p[o + 8]) * u;
      this.matrix.compose(
        this.at.set(p[o] + p[o + 3] * age, Math.max(0.5, p[o + 1] + p[o + 4] * age - 0.5 * p[o + 10] * age * age), p[o + 2] + p[o + 5] * age),
        this.still, this.size.setScalar(Math.max(0.01, size)));
      this.puffs.setMatrixAt(live, this.matrix);
      colours[live * 3] = this.puffColour[i * 3];
      colours[live * 3 + 1] = this.puffColour[i * 3 + 1];
      colours[live * 3 + 2] = this.puffColour[i * 3 + 2];
      live++;
    }
    this.puffs.count = live;
    this.puffs.instanceMatrix.needsUpdate = true;
    this.puffs.instanceColor!.needsUpdate = true;
  }

  /** The circle of a special being aimed (Keg, Tar Barrel, Fire Arrows), or none. */
  aim(mark: AimMark | null): void {
    const colour = mark ? SPECIAL_COLOURS[mark.type] : undefined;
    this.aimGroup.visible = !!mark && colour !== undefined && mark.radius > 0;
    if (!mark || colour === undefined) return;
    this.aimGroup.position.set(mark.x, 1.6, mark.y);
    this.aimFill.scale.setScalar(mark.radius);
    this.aimEdge.scale.setScalar(mark.radius);
    this.aimFill.material.color.set(colour);
    this.aimEdge.material.color.set(colour).lerp(this.colour.set(0xffffff), 0.35);
  }

  /** Test hook: what is showing. */
  counts(): { puffs: number; marks: number; zones: number; tarred: number; burning: number; upgradeMarks: number; badges: number; aiming: boolean } {
    return {
      puffs: this.puffs.count, marks: this.marks.filter((mark) => mark.mesh.visible).length, zones: this.zones.size,
      tarred: this.tarRings.count, burning: this.burnRings.count, upgradeMarks: this.towerMarks.size,
      badges: [...this.towerMarks.values()].filter((marks) => marks.badge).length, aiming: this.aimGroup.visible,
    };
  }

  destroy(): void {
    for (const view of this.zones.values()) this.dropZone(view);
    this.zones.clear();
  }
}
