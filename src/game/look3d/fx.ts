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
import { CELL, MAP_HEIGHT, MAP_WIDTH, cellKey, isTarred, type GameEvent, type GameState, type SpecialType } from '../../sim';
import type { Look3dAssets } from './assets';
import { DETAIL, KEG, Specials, softSpot, type Puffer } from './specials';
import { GUARD_KIND, UPGRADE_MARKS, type ShotKind } from './tables';
import { BARRICADE_AIM_REASONS } from '../names';
import { PATH_WIDTH } from '../draw/map';
import { GUARD_FOOT } from './guardFile';
import { Drape, type Ground } from './drape';

const PUFFS = 1024;
/** Numbers kept for each puff (the last: the ground's height where it was let go, under which it does not fall). */
const ROW = 16;
/** Soft-edged puffs of each kind (fire, smoke) at once. */
const SOFT = 384;
const MARKS = 40;
/** Ticks: a tower built, upgraded or sold (the Painted look's 280, 320 and 240 ms). */
const POP_TICKS = { build: 17, upgrade: 19, sell: 14 } as const;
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
  /** The ground's height under it (0 but on raised or uneven ground): `altitude` less this is how high it flies. */
  ground: number;
}

/** A special being aimed: the circle shown on the ground. */
export interface AimMark {
  type: SpecialType;
  x: number;
  y: number;
  radius: number;
  /** The Guards and the Barricade: the sim's placement took the point (true) or refused it. Left out for the area specials. */
  ok?: boolean;
  /** Why it was refused, in the game's words. */
  reason?: string | null;
  /** Where each guard will stand, or the one point the Barricade snaps to on the road (with the road's direction there). */
  places?: readonly { x: number; y: number; angle?: number }[];
}

/** The reasons a placement on the road is refused, each drawn once at load for the 3D aim (names.ts BARRICADE_AIM_REASONS). */
export const AIM_REASONS = Object.values(BARRICADE_AIM_REASONS);
const REFUSED = 0xe5484d, PLACE_OK = 0x7fe3a2;

interface Mark {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  /** Its two materials, made at load: plain colour, and with a spot's picture. */
  plain: THREE.MeshBasicMaterial;
  mapped: THREE.MeshBasicMaterial;
  born: number;
  life: number;
  from: number;
  to: number;
  /** Share of its life over which it grows. */
  grow: number;
  opacity: number;
  /** Share of its life it holds full opacity before fading. */
  hold: number;
  /** It grows quick then slowing, not evenly. */
  ease: boolean;
  /** On uneven ground (the citadel): its two laid shapes, made at load, and the one it wears now. */
  disc: Drape | null;
  band: Drape | null;
  drape: Drape | null;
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

export class BoardFx implements Puffer {
  private readonly puffs: THREE.InstancedMesh<THREE.IcosahedronGeometry, THREE.MeshBasicMaterial>;
  // One row per puff: x, y, z, vx, vy, vz, born, life, size0, size1, gravity, and the colour it ends as.
  private readonly puff = new Float32Array(PUFFS * ROW);
  // Soft-edged puffs (full setting): quads that face the camera with the soft spot's picture, fire added to the picture and smoke laid over it.
  private readonly softFire: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly softSmoke: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  /** The camera's turn, so the soft puffs face it (view.ts sets it). */
  facing: THREE.Quaternion | null = null;
  private softOn = true;
  /** Frames left of showing every pooled piece once, so its shader and picture are ready before play needs them. */
  private warming = 0;
  private readonly puffColour = new Float32Array(PUFFS * 3);
  private nextPuff = 0;
  private readonly marks: Mark[] = [];
  private readonly ringGeometry = new THREE.RingGeometry(0.9, 1, 64).rotateX(-Math.PI / 2);
  private readonly thinGeometry = new THREE.RingGeometry(0.95, 1, 72).rotateX(-Math.PI / 2);
  private readonly discGeometry = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2);
  private readonly softGeometry = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  private readonly soft = softSpot();
  private readonly dark = softSpot(0.72);
  private readonly stainGeometry = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  private readonly specials: Specials;
  private readonly towerMarks = new Map<number, TowerMarks>();
  private readonly pops = new Map<number, { kind: Pop; at: number }>();
  private readonly tarRings: THREE.InstancedMesh;
  private readonly burnRings: THREE.InstancedMesh;
  private readonly aimGroup = new THREE.Group();
  private readonly aimFill: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly aimEdge: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly aimCross = new THREE.Group();
  // The Guards' four places, the Barricade snapped across the road, and a refused point with its reason: all made at load.
  private readonly aimPlaces: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private readonly aimWall: THREE.Group;
  private readonly aimNo: THREE.Group;
  private readonly aimWhy: THREE.Sprite | null;
  private aimShown = { places: 0, wall: false, refused: false, reason: '' };
  private readonly matrix = new THREE.Matrix4();
  private readonly at = new THREE.Vector3();
  private readonly size = new THREE.Vector3();
  private readonly still = new THREE.Quaternion();
  private readonly colour = new THREE.Color();
  private frame = 0;
  private time = 0;
  private shows = true;
  /** The aiming circle laid on uneven ground (made only there). */
  private readonly aimDisc: Drape | null;
  private readonly aimBand: Drape | null;

  /**
   * `lift` is the ground's height at a board point (milestone 70, rise.ts): what marks a tower on a high cell stands on its slab.
   * `ground` is given only on uneven ground (the citadel, step C3): every effect then stands on it and every mark on the
   * ground is laid on it (drape.ts). Without it everything is drawn as on the flat boards.
   */
  constructor(private readonly scene: THREE.Scene, private readonly assets: Look3dAssets, night = false, town?: { x: number; y: number; height: number }, private readonly lift: (x: number, z: number) => number = () => 0, private readonly ground: Ground | null = null) {
    this.specials = new Specials(scene, this, night, town, ground);
    this.aimDisc = ground ? new Drape('disc', 48, 8) : null;
    this.aimBand = ground ? new Drape('band', 72, 1, 0.9) : null;
    this.puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ fog: false }), PUFFS);
    this.puffs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.puffs.frustumCulled = false;
    this.puffs.count = 0;
    this.puffs.setColorAt(0, this.colour.set(0xffffff));
    this.puffs.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    this.puff.fill(-1e9);
    const soft = (additive: boolean) => {
      const material = new THREE.MeshBasicMaterial({ map: this.soft, transparent: true, depthWrite: false, fog: false, opacity: additive ? 0.85 : 0.72, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
      const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.7, 2.7), material, SOFT);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.renderOrder = additive ? 5 : 4;
      mesh.setColorAt(0, this.colour.set(0xffffff));
      mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
      return mesh;
    };
    this.softFire = soft(true);
    this.softSmoke = soft(false);
    // The marks on the ground and both materials of each are made here, not in play.
    for (let i = 0; i < MARKS; i++) {
      const plain = flatMaterial(0xffffff, 0), mapped = flatMaterial(0xffffff, 0);
      mapped.map = this.soft;
      const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>(this.discGeometry, plain);
      mesh.renderOrder = 2;
      mesh.visible = false;
      mesh.frustumCulled = false;
      scene.add(mesh);
      const disc = ground ? new Drape('disc', 48, 8) : null, band = ground ? new Drape('band', 72, 1, 0.95) : null;
      this.marks.push({ mesh, plain, mapped, born: -1e9, life: 0, from: 0, to: 0, grow: 1, opacity: 0, hold: 0, ease: false, disc, band, drape: null });
    }
    this.warm();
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
    this.aimFill = new THREE.Mesh(this.aimDisc?.geometry ?? this.discGeometry, flatMaterial(0xffffff, 0.22));
    this.aimEdge = new THREE.Mesh(this.aimBand?.geometry ?? this.ringGeometry, flatMaterial(0xffffff, 0.95));
    if (ground) this.aimFill.frustumCulled = this.aimEdge.frustumCulled = false;
    const cross = this.aimCross;
    for (const turn of [0, Math.PI / 2]) {
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(18, 2.4).rotateX(-Math.PI / 2), flatMaterial(0xfff6d8, 0.95));
      bar.rotation.y = turn;
      cross.add(bar);
    }
    this.aimGroup.add(this.aimFill, this.aimEdge, cross);
    this.aimGroup.position.y = 1.6;
    this.aimGroup.renderOrder = 3;
    this.aimGroup.visible = false;
    // A guard's place: a disc the size of his footprint with a pale edge.
    const foot = GUARD_KIND.scale * GUARD_FOOT;
    for (let i = 0; i < 4; i++) {
      const place = new THREE.Mesh(this.discGeometry, flatMaterial(PLACE_OK, 0.62));
      const edge = new THREE.Mesh(this.ringGeometry, flatMaterial(0xf4fff6, 0.95));
      edge.position.y = 0.15;
      edge.renderOrder = 4;
      place.add(edge);
      place.scale.setScalar(foot);
      place.renderOrder = 3;
      place.visible = false;
      this.aimPlaces.push(place);
    }
    // The Barricade where it will stand: a bar across the whole road, and posts at its ends.
    this.aimWall = new THREE.Group();
    const bar = new THREE.Mesh(new THREE.BoxGeometry(PATH_WIDTH, 9, 5).translate(0, 5.5, 0), flatMaterial(PLACE_OK, 0.55));
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(PATH_WIDTH + 6, 12).rotateX(-Math.PI / 2).translate(0, 0.3, 0), flatMaterial(0xf4fff6, 0.5));
    this.aimWall.add(shadow, bar);
    for (const side of [-1, 1]) this.aimWall.add(new THREE.Mesh(new THREE.BoxGeometry(4, 14, 6).translate(side * (PATH_WIDTH / 2), 7, 0), flatMaterial(0xf4fff6, 0.9)));
    this.aimWall.renderOrder = 3;
    this.aimWall.visible = false;
    // Refused: a red disc with a bar through it, and the reason over it.
    this.aimNo = new THREE.Group();
    const no = new THREE.Mesh(this.discGeometry, flatMaterial(REFUSED, 0.4)), rim = new THREE.Mesh(this.ringGeometry, flatMaterial(REFUSED, 0.95));
    const slash = new THREE.Mesh(new THREE.PlaneGeometry(2, 0.26).rotateX(-Math.PI / 2), flatMaterial(REFUSED, 0.95));
    slash.rotation.y = Math.PI / 4;
    this.aimNo.add(no, rim, slash);
    this.aimNo.scale.setScalar(16);
    this.aimNo.renderOrder = 3;
    this.aimNo.visible = false;
    this.aimWhy = typeof document === 'undefined' ? null : this.reasons();
    scene.add(...this.aimPlaces, this.aimWall, this.aimNo);
    if (this.aimWhy) scene.add(this.aimWhy);
    scene.add(this.puffs, this.softSmoke, this.softFire, this.tarRings, this.burnRings, this.aimGroup);
  }

  /** Show every pooled piece for a few frames, too small to see: shaders compile and pictures upload now, not on the first Keg. */
  warm(): void {
    this.warming = 3;
    this.specials.warm();
  }

  /** The time of the frame being placed, before anything in it asks for an effect. */
  begin(t: number): void {
    this.time = t;
  }

  // ---------------------------------------------------------------- puffs

  /** One puff: it moves, falls by `gravity` px a tick each tick, and goes from `size0` to `size1` over `life` ticks. */
  puffAt(x: number, y: number, z: number, vx: number, vy: number, vz: number, colour: number, size0: number, size1: number, life: number, gravity = 0): void {
    this.emit(x, y, z, vx, vy, vz, colour, colour, 1, size0, size1, life, gravity, 0);
  }

  /**
   * A puff that changes colour from `from` to `to` over its life, `gain`
   * times as bright (over 1, the bloom takes it), let go `delay` ticks from
   * now. `soft` 1 is soft-edged fire and 2 soft-edged smoke (full setting;
   * solid as the rest on the light one).
   */
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, from: number, to: number, gain: number, size0: number, size1: number, life: number, gravity: number, delay: number, soft = 0): void {
    const i = this.nextPuff;
    this.nextPuff = (i + 1) % PUFFS;
    const p = this.puff, o = i * ROW;
    p[o] = x; p[o + 1] = y; p[o + 2] = z;
    p[o + 3] = vx; p[o + 4] = vy; p[o + 5] = vz;
    p[o + 6] = this.time + delay; p[o + 7] = life; p[o + 8] = size0; p[o + 9] = size1; p[o + 10] = gravity;
    this.colour.set(from).multiplyScalar(gain);
    this.puffColour[i * 3] = this.colour.r;
    this.puffColour[i * 3 + 1] = this.colour.g;
    this.puffColour[i * 3 + 2] = this.colour.b;
    this.colour.set(to).multiplyScalar(gain);
    p[o + 11] = this.colour.r; p[o + 12] = this.colour.g; p[o + 13] = this.colour.b;
    p[o + 14] = soft;
    p[o + 15] = this.ground ? this.ground(x, z) : 0;
  }

  /** The height of uneven ground at (x, z); 0 on the flat boards, where effects keep their own heights. */
  private g(x: number, z: number): number {
    return this.ground ? this.ground(x, z) : 0;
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
    this.burst(x, 2 + this.lift(x, z), z, count, x * 0.37 + z * 0.11 + this.time, 0xb9a47c, 0.55, 0.35, 3.2, 26, 0.012);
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

  private mark(geometry: THREE.BufferGeometry, x: number, z: number, colour: number, from: number, to: number, life: number, opacity: number, grow = 1, hold = 0, additive = false): Mark {
    const mark = this.marks.find((m) => this.time - m.born >= m.life || this.time < m.born) ?? this.marks.reduce((a, b) => (a.born < b.born ? a : b));
    // A soft spot carries the spot's picture; the rest are plain colour. Neither change needs a new shader.
    const map = geometry === this.softGeometry ? this.soft : geometry === this.stainGeometry ? this.dark : null;
    // On uneven ground a disc or a spot is a laid disc, a ring a laid band (posed below).
    const ring = geometry === this.ringGeometry || geometry === this.thinGeometry;
    mark.drape = ring ? mark.band : mark.disc;
    if (mark.drape === mark.band) mark.band?.setInner(geometry === this.ringGeometry ? 0.9 : 0.95);
    mark.mesh.geometry = mark.drape?.geometry ?? geometry;
    const material = map ? mark.mapped : mark.plain;
    if (map) material.map = map;
    material.blending = additive ? THREE.AdditiveBlending : THREE.NormalBlending;
    mark.mesh.material = material;
    mark.mesh.material.color.set(colour);
    mark.mesh.position.set(x, 1.3, z);
    mark.mesh.visible = true;
    mark.ease = false;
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
      this.puffAt(x, 6 + this.g(x, z), z, 0, 0.25, 0, 0xffd27a, radius * 0.3, 0, 9);
    } else if (kind.impact === 'tar') {
      this.mark(this.discGeometry, x, z, kind.colour, 5, 9, 25, 0.85, 0.3, 0.4);
      this.burst(x, y, z, 4, seed, kind.colour, 0.5, 0.5, 2.2, 16, 0.05);
    } else if (kind.impact === 'fire') {
      this.puffAt(x, y, z, 0, 0.2, 0, 0xffe9a0, 5, 0, 8);
      this.burst(x, y, z, 6, seed, kind.colour, 0.45, 0.6, 5, 18, -0.01);
    }
    const { dust, sparks, smoke } = kind.debris;
    if (dust) this.dust(x, z, dust);
    if (sparks) this.burst(x, Math.max(3 + this.g(x, z), y), z, sparks, seed + 9, 0xffd27a, 1.1, 1.3, 1.5, 16, 0.09);
    for (let i = 0; i < smoke; i++) this.puffAt(x + (i - 1) * 6, 6 + this.g(x, z), z, 0, 0.22 + i * 0.04, 0, 0x6e6a66, 5, 10, 50);
  }

  /** A soft round spot on the ground: light thrown on it (additive) or a stain. It grows over the first sixth of its life. */
  glow(x: number, z: number, colour: number, from: number, to: number, life: number, opacity: number, additive: boolean, hold: number): void {
    this.mark(this.softGeometry, x, z, colour, from, to, life, opacity, 0.16, hold, additive);
  }

  /** A stain on the ground, solid over its middle. */
  stain(x: number, z: number, colour: number, from: number, to: number, life: number, opacity: number, hold: number): void {
    this.mark(this.stainGeometry, x, z, colour, from, to, life, opacity, 0.05, hold);
  }

  /** A thin ring along the ground that runs out to `to`, quick then slowing, and fades. */
  ring(x: number, z: number, colour: number, from: number, to: number, life: number, opacity: number): void {
    this.mark(this.thinGeometry, x, z, colour, from, to, life, opacity, KEG.ring / life, 0.3).ease = true;
  }

  /** A special cast: the Keg's blast here; the Tar Barrel and the Fire Arrows are drawn from their zones (specials.ts). */
  private special(type: SpecialType, x: number, z: number, radius: number): void {
    if (type === 'keg') this.specials.keg(x, z, radius, this.time);
  }

  /** The setting changed (view.ts): the specials are drawn with less on the light one. */
  setDetail(quality: 'full' | 'light'): void {
    this.specials.setDetail(DETAIL[quality]);
    this.shows = DETAIL[quality].show;
    this.softOn = DETAIL[quality].soft;
    // A change of setting can change how the picture is drawn (the grade), and so the shaders: make them ready again.
    this.warm();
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
        if (event.kind === 'upgrade') this.burst(x, 18 + this.lift(x, z), z, 14, x + z, GOLD, 1.2, 1.5, 1.6, 22, 0.07);
      } else if (event.kind === 'move') {
        this.pops.delete(cellKey(event.from));
      } else if (event.kind === 'special') {
        this.special(event.type, event.x, event.y, event.radius);
      } else if (event.kind === 'feathered') {
        // A fan of five quills.
        for (let i = 0; i < 5; i++) {
          const a = -Math.PI / 2 + (i - 2) * 0.45;
          this.puffAt(event.x, 14 + this.g(event.x, event.y), event.y, Math.cos(a) * 0.7, 0.9, Math.sin(a) * 0.3, 0xf4efe2, 2.6, 1.2, 31, 0.035);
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

    this.specials.pose(state, t, spot);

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
      const lift = this.lift(x, z);
      marks.ring?.position.set(x, 0.6 + lift, z);
      marks.ring?.scale.setScalar(scale);
      // The badge stands at the cell's far right corner, as the Painted badge sits up and right of its tower.
      marks.badge?.position.set(x + CELL * 0.36, lift, z - CELL * 0.36);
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
      if (!(u < 1 && u >= 0)) {
        if (u < 0) mark.life = 0;
        // Warming: drawn once with each material and picture, too small and faint to see.
        mark.mesh.visible = this.warming > 0;
        if (this.warming > 0) {
          mark.mesh.material = this.warming === 3 ? mark.plain : mark.mapped;
          mark.mapped.map = this.warming === 2 ? this.soft : this.dark;
          mark.mesh.material.opacity = 0.004;
          mark.mesh.position.set(MAP_WIDTH / 2, 1.3, MAP_HEIGHT / 2);
          mark.mesh.scale.setScalar(0.01);
        }
        continue;
      }
      let grown = mark.grow <= 0 ? 1 : Math.min(1, u / mark.grow);
      if (mark.ease) grown = 1 - (1 - grown) ** 3;
      const scale = mark.from + (mark.to - mark.from) * grown;
      mark.mesh.scale.setScalar(scale);
      // Laid on uneven ground: it stops at a step (a terrace's lip, the ravine's edge, a wall).
      if (this.ground && mark.drape) mark.drape.lay(this.ground, mark.mesh.position.x, mark.mesh.position.z, scale, scale, 0, true, Math.max(mark.from, mark.to));
      mark.mesh.material.opacity = mark.opacity * (u < mark.hold ? 1 : 1 - (u - mark.hold) / (1 - mark.hold));
    }

    // Puffs: every live one becomes an instance.
    const p = this.puff, colours = this.puffs.instanceColor!.array as Float32Array;
    if (this.warming > 0) this.warming--;
    const fires = this.softFire.instanceColor!.array as Float32Array, smokes = this.softSmoke.instanceColor!.array as Float32Array;
    const facing = this.facing ?? this.still;
    let live = 0, fire = 0, smoke = 0;
    for (let i = 0; i < PUFFS; i++) {
      const o = i * ROW, age = t - p[o + 6], life = p[o + 7];
      if (age < 0 || age >= life) continue;
      const u = age / life, kind = this.softOn ? p[o + 14] : 0;
      if ((kind === 1 && fire < SOFT) || (kind === 2 && smoke < SOFT)) {
        // Soft-edged: fire goes out by darkening, smoke by thinning away.
        const at = kind === 1 ? fire++ : smoke++, colours = kind === 1 ? fires : smokes;
        const size = (p[o + 8] + (p[o + 9] - p[o + 8]) * u) * (kind === 2 ? Math.min(1, u * 5, (1 - u) * 3) : 1);
        this.matrix.compose(
          this.at.set(p[o] + p[o + 3] * age, Math.max(0.5 + p[o + 15], p[o + 1] + p[o + 4] * age - 0.5 * p[o + 10] * age * age), p[o + 2] + p[o + 5] * age),
          facing, this.size.setScalar(Math.max(0.01, size)));
        (kind === 1 ? this.softFire : this.softSmoke).setMatrixAt(at, this.matrix);
        const out = kind === 1 ? Math.min(1, (1 - u) * 2.5) : 1;
        colours[at * 3] = (this.puffColour[i * 3] + (p[o + 11] - this.puffColour[i * 3]) * u) * out;
        colours[at * 3 + 1] = (this.puffColour[i * 3 + 1] + (p[o + 12] - this.puffColour[i * 3 + 1]) * u) * out;
        colours[at * 3 + 2] = (this.puffColour[i * 3 + 2] + (p[o + 13] - this.puffColour[i * 3 + 2]) * u) * out;
        continue;
      }
      // A puff that grows (smoke, dust) thins away over its last quarter, so it does not vanish at its largest.
      const size = (p[o + 8] + (p[o + 9] - p[o + 8]) * u) * (p[o + 9] > p[o + 8] ? Math.min(1, (1 - u) * 4) : 1);
      this.matrix.compose(
        this.at.set(p[o] + p[o + 3] * age, Math.max(0.5 + p[o + 15], p[o + 1] + p[o + 4] * age - 0.5 * p[o + 10] * age * age), p[o + 2] + p[o + 5] * age),
        this.still, this.size.setScalar(Math.max(0.01, size)));
      this.puffs.setMatrixAt(live, this.matrix);
      colours[live * 3] = this.puffColour[i * 3] + (p[o + 11] - this.puffColour[i * 3]) * u;
      colours[live * 3 + 1] = this.puffColour[i * 3 + 1] + (p[o + 12] - this.puffColour[i * 3 + 1]) * u;
      colours[live * 3 + 2] = this.puffColour[i * 3 + 2] + (p[o + 13] - this.puffColour[i * 3 + 2]) * u;
      live++;
    }
    this.puffs.count = live;
    this.puffs.instanceMatrix.needsUpdate = true;
    this.puffs.instanceColor!.needsUpdate = true;
    this.softFire.count = fire;
    this.softSmoke.count = smoke;
    for (const mesh of [this.softFire, this.softSmoke]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }
  }

  /** Every refusal reason on one picture, a row each, drawn once at load: the sprite shows the row it needs. */
  private reasons(): THREE.Sprite {
    const canvas = document.createElement('canvas'), row = 64;
    canvas.width = 512;
    canvas.height = row * AIM_REASONS.length;
    const ctx = canvas.getContext('2d')!;
    ctx.font = '700 34px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    AIM_REASONS.forEach((reason, i) => {
      ctx.lineWidth = 9;
      ctx.strokeStyle = '#2a0f10';
      ctx.strokeText(reason, 256, row * i + row / 2 + 2);
      ctx.fillStyle = '#ffd9d6';
      ctx.fillText(reason, 256, row * i + row / 2 + 2);
    });
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.repeat.set(1, 1 / AIM_REASONS.length);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false, fog: false }));
    sprite.scale.set(176, 22, 1);
    sprite.renderOrder = 10;
    sprite.visible = false;
    return sprite;
  }

  /** The Guards' places, the Barricade on the road, or the refused point with its reason. */
  private aimOnRoad(mark: AimMark | null): void {
    const placing = !!mark && mark.ok !== undefined, ok = placing && mark.ok === true, places = ok ? mark.places ?? [] : [];
    const guards = ok && mark.type === 'guards', wall = ok && mark.type === 'barricade' && places.length > 0;
    this.aimPlaces.forEach((place, i) => {
      place.visible = guards && i < places.length;
      if (place.visible) place.position.set(places[i].x, 1.7 + this.g(places[i].x, places[i].y), places[i].y);
    });
    this.aimWall.visible = wall;
    if (wall) {
      this.aimWall.position.set(places[0].x, this.g(places[0].x, places[0].y), places[0].y);
      // Across the road: the bar's length lies square to the road's direction.
      this.aimWall.rotation.y = Math.PI / 2 - (places[0].angle ?? 0);
    }
    const refused = placing && !ok;
    this.aimNo.visible = refused;
    const row = refused ? AIM_REASONS.indexOf((mark.reason ?? '') as (typeof AIM_REASONS)[number]) : -1;
    if (refused) this.aimNo.position.set(mark.x, 1.8 + this.g(mark.x, mark.y), mark.y);
    if (this.aimWhy) {
      this.aimWhy.visible = refused && row >= 0;
      if (this.aimWhy.visible) {
        this.aimWhy.position.set(mark!.x, 46 + this.g(mark!.x, mark!.y), mark!.y);
        // The picture's rows run top to bottom; a texture's v runs bottom to top.
        this.aimWhy.material.map!.offset.y = 1 - (row + 1) / AIM_REASONS.length;
      }
    }
    this.aimShown = { places: guards ? places.length : 0, wall, refused, reason: refused ? mark.reason ?? '' : '' };
  }

  /** The circle of a special being aimed (Keg, Tar Barrel, Fire Arrows), or none. */
  aim(mark: AimMark | null, nowMs = this.time * (1000 / 60), chosen: SpecialType | null = mark?.type ?? null): void {
    // The Fire Arrows' archers raise their arrows while it is chosen, and lower them when it is not.
    this.specials.aiming(chosen === 'fireArrows', mark ? mark.x : null, mark ? mark.y : null, nowMs);
    this.aimOnRoad(mark);
    const colour = mark ? SPECIAL_COLOURS[mark.type] : undefined;
    this.aimGroup.visible = !!mark && colour !== undefined && mark.radius > 0;
    if (!mark || colour === undefined) return;
    const lift = this.lift(mark.x, mark.y);
    this.aimGroup.position.set(mark.x, 1.6 + lift, mark.y);
    this.aimFill.scale.setScalar(mark.radius);
    this.aimEdge.scale.setScalar(mark.radius);
    // On uneven ground the circle is laid on it from its middle out, to the first step.
    if (this.ground) {
      this.aimDisc!.lay(this.ground, mark.x, mark.y, mark.radius, mark.radius, lift, true);
      this.aimBand!.lay(this.ground, mark.x, mark.y, mark.radius, mark.radius, lift, true);
    }
    this.aimFill.material.color.set(colour);
    this.aimEdge.material.color.set(colour).lerp(this.colour.set(0xffffff), 0.35);
  }

  /** Test hook: what is showing. */
  counts(): { puffs: number; marks: number; zones: number; tarred: number; burning: number; upgradeMarks: number; badges: number; aiming: boolean; aim: { places: number; wall: boolean; refused: boolean; reason: string } } {
    return {
      puffs: this.puffs.count + this.softFire.count + this.softSmoke.count, marks: this.marks.filter((mark) => this.time >= mark.born && this.time - mark.born < mark.life).length, zones: this.specials.counts().zones,
      tarred: this.tarRings.count, burning: this.burnRings.count, upgradeMarks: this.towerMarks.size,
      badges: [...this.towerMarks.values()].filter((marks) => marks.badge).length, aiming: this.aimGroup.visible, aim: this.aimShown,
    };
  }

  /** How much of the sky's light the specials hold back now (0 to 0.25). */
  get dusk(): number {
    return this.specials.dusk;
  }

  /** How hard an enemy at (x, y) panics now (0 to 1). */
  panic(x: number, y: number): number {
    return this.specials.panic(x, y);
  }

  /** How strongly the Keg's blast lights an enemy at (x, y) now (0 to 1). */
  lit(x: number, y: number): number {
    return this.specials.lit(x, y, this.time);
  }

  /** The Fire Arrows' showpiece is played on this setting. */
  get showpiece(): boolean {
    return this.shows;
  }

  /** Test hook: the specials' own pieces. */
  specialCounts(): ReturnType<Specials['counts']> {
    return this.specials.counts();
  }

  destroy(): void {
    this.specials.destroy();
    this.soft.dispose();
    this.dark.dispose();
  }
}
