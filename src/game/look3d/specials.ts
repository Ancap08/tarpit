// Milestone 63, the Specials in the 3D look: the Powder Keg's blast, the
// Fire Arrows' volley and burning ground, the Tar Barrel's throw and pool.
// Looks only. Where, how wide and how long come from the sim: the event's
// point and radius, the zone's radius and ticksLeft (sim/specials.ts
// SPECIAL_DEFS). The sim acts the moment a special is used, so the arrows
// and the barrel arrive in the first second of an effect already at work.
//
// Everything a zone shows is worked out from its age, so a stepped game
// draws the same picture; only the loose puffs (trails, embers, bubbles)
// are let go tick by tick. Arrows, flames, debris, tar on feet and strands
// are instanced meshes; nothing here makes an object per frame.
import * as THREE from 'three';
import { MAP_HEIGHT, MAP_WIDTH, SPECIAL_DEFS, isTarred, type GameState, type Zone } from '../../sim';
import type { EnemySpot } from './fx';
import { DRAPE, Drape, type Ground } from './drape';
import { FIRE_ARROWS_LOOSE_TEXT } from '../names';
import { FEATHERS, featherPlace, sackPlace, type FeatherPlace } from './feathers';
import { DUSK, VOLLEY, archerPlace, arrowPlace, blazeStands, duskAfter, hash, panicAt, raiseToward, volleyArrow, volleyShade, type VolleyArrow } from './volley';

export { VOLLEY, arrowPlace, hash, volleyArrow, type VolleyArrow };

/** How much is drawn on each setting. */
export interface Detail {
  /** Share of the loose puffs let go. */
  puffs: number;
  /** Arrows in a volley, and so flames left burning. */
  arrows: number;
  /** Pieces flung by the Keg. */
  debris: number;
  /** Ticks between embers over burning ground. */
  emberEvery: number;
  /** The moving shine on tar, and strands on those wading. */
  sheen: boolean;
  /** Archers on the town side. */
  archers: number;
  /** Tar and feather: feathers from the burst sack, tufts stuck to each tarred enemy, and whether those shed as they walk. */
  feathers: number;
  stuck: number;
  shed: boolean;
  /** Arrows more in the air than leave a flame: they make the volley a wall. */
  wall: number;
  /** The Fire Arrows' showpiece: the great flame, the panic, the camera's dip and the slow moment. */
  show: boolean;
  /** Soft-edged fire and smoke; solid shapes without. */
  soft: boolean;
}
export const DETAIL: Record<'full' | 'light', Detail> = {
  full: { puffs: 1, arrows: 60, debris: 28, emberEvery: 3, sheen: true, archers: 16, wall: 60, feathers: 72, stuck: 5, shed: true, show: true, soft: true },
  light: { puffs: 0.5, arrows: 24, debris: 12, emberEvery: 8, sheen: false, archers: 12, wall: 12, feathers: 27, stuck: 3, shed: false, show: false, soft: false },
};

/** The Keg, in ticks: the ring reaches the true radius at `ring`, the scorch holds then fades. */
export const KEG = { ring: 16, ringFade: 26, flash: 10, scorch: 420, scorchHold: 0.55, debris: 130, gravity: 0.16, blasts: 3, pieces: 32, light: 14, lightReach: 1.8 } as const;
/**
 * How strongly a Keg that went off `since` ticks ago, `distance` px away
 * with blast `radius`, lights a figure (0 to 1): brightest at once and near,
 * gone by `KEG.light` ticks and at `KEG.lightReach` radii. A tint on the
 * figure, not a light.
 */
export function kegLight(since: number, distance: number, radius: number): number {
  if (!(since >= 0 && since < KEG.light)) return 0;
  const near = 1 - distance / (radius * KEG.lightReach), now = 1 - since / KEG.light;
  return near <= 0 ? 0 : Math.min(1, near * 1.6) * now * now;
}

/** The barrel flies `flight` ticks, the pool spreads over `spread`, loses its shine over its last `dry` ticks and fades over its last `fade` (the flat looks' 60). */
export const TAR_POOL = { flight: 16, spread: 36, dry: 150, fade: 60, apex: 95, bootsOff: 24 } as const;

const TAU = Math.PI * 2;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** The Keg's ground ring `since` ticks after the blast: out to exactly `radius`, quick then slowing. */
export function kegRing(since: number, radius: number): number {
  const u = clamp01(since / KEG.ring);
  return radius * (0.12 + 0.88 * (1 - (1 - u) ** 3));
}

export interface Piece { x: number; y: number; z: number; spin: number; scale: number }

/** Where piece `i` of a blast is `since` ticks after it: thrown up and out, down again inside about the radius, lying a while, then gone. */
export function debrisPlace(seed: number, i: number, since: number, radius: number, out: Piece): Piece {
  const a = hash(seed + i * 3.7) * TAU, up = 2.4 + 2.6 * hash(seed + i * 9.1);
  const air = (2 * up) / KEG.gravity, far = radius * (0.3 + 0.75 * hash(seed + i * 5.3));
  const t = Math.max(0, Math.min(since, air)), d = (far * t) / air;
  out.x = Math.cos(a) * d;
  out.z = Math.sin(a) * d;
  out.y = Math.max(0, up * t - 0.5 * KEG.gravity * t * t);
  out.spin = t * (0.2 + 0.3 * hash(seed + i));
  out.scale = since < 0 || since >= KEG.debris ? 0 : clamp01((KEG.debris - since) / 24);
  return out;
}

/** The barrel at `age` ticks, from the zone's middle, until it lands at `TAR_POOL.flight`: thrown from (`fromX`, `fromZ`), the town's side. */
export function barrelPlace(age: number, fromX: number, fromZ: number, out: { x: number; y: number; z: number }): boolean {
  if (age < 0 || age >= TAR_POOL.flight) return false;
  const u = age / TAR_POOL.flight, back = 1 - u;
  out.x = fromX * back;
  out.z = fromZ * back;
  out.y = 8 + TAR_POOL.apex * 4 * u * back + 60 * back;
  return true;
}

/** The pool's size as a share of the zone's radius at `age`: nothing until the barrel lands, then out to all of it. */
export function poolSpread(age: number): number {
  if (age < TAR_POOL.flight) return 0;
  const u = clamp01((age - TAR_POOL.flight) / TAR_POOL.spread);
  return 0.18 + 0.82 * (1 - (1 - u) ** 2);
}

/** The pool's uneven edge at angle `a`, as a share of the radius: never past it. */
export function poolEdge(zoneId: number, a: number): number {
  const p = hash(zoneId + 2.5) * TAU;
  return 0.9 + 0.05 * Math.sin(a * 3 + p) + 0.03 * Math.sin(a * 5 - p * 2) + 0.02 * Math.sin(a * 9 + p * 3);
}

/** How wet the pool still is with `ticksLeft` to go: 1 until it starts to dry, 0 when dry. */
export function poolWet(ticksLeft: number): number {
  return clamp01((ticksLeft - TAR_POOL.fade) / (TAR_POOL.dry - TAR_POOL.fade));
}

/**
 * How deep the tar stands on an enemy with `left` ticks of the special's
 * slow to go (0 to 1): full while it lasts, off over its last
 * `TAR_POOL.bootsOff` ticks. The sim keeps the slow a while after an enemy
 * leaves the pool, so the tar leaves with it.
 */
export function tarOnFeet(left: number): number {
  return clamp01(left / TAR_POOL.bootsOff);
}

/** How strongly a zone shows over its last second. */
export function zoneFade(ticksLeft: number): number {
  return clamp01(ticksLeft / TAR_POOL.fade);
}

/** A zone's age in ticks at view time `t`. */
export function zoneAge(zone: Zone, tick: number, t: number): number {
  return SPECIAL_DEFS[zone.type].zoneTicks - zone.ticksLeft + (t - tick);
}

/** What the effects ask of the board's loose puffs and ground marks (fx.ts). */
export interface Puffer {
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, from: number, to: number, gain: number, size0: number, size1: number, life: number, gravity: number, delay: number, soft?: number): void;
  glow(x: number, z: number, colour: number, from: number, to: number, life: number, opacity: number, additive: boolean, hold: number): void;
  ring(x: number, z: number, colour: number, from: number, to: number, life: number, opacity: number): void;
  stain(x: number, z: number, colour: number, from: number, to: number, life: number, opacity: number, hold: number): void;
}

interface Blast { x: number; z: number; radius: number; born: number; seed: number; count: number }

interface ZoneView {
  id: number;
  type: Zone['type'];
  group: THREE.Group;
  seen: number;
  /** The last whole tick of its age that let go its puffs. */
  told: number;
  // Tar.
  pool?: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  rim?: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  sheen?: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[];
  barrel?: THREE.Object3D;
  sack?: THREE.Mesh;
  feathers: number;
  // Fire.
  char?: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  light?: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  edge?: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  /** The volley's shadow crossing the board. */
  shade?: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  /** On uneven ground (the citadel): the pool and its rim, or the burnt ground, its light and its edge, laid on it. */
  drapes?: Drape[];
  arrows: number;
  wall: number;
  archers: number;
  /** The showpiece is played for this zone (the setting it was cast on). */
  show: boolean;
}

const EDGE_STEPS = 56;
const FIRE = 0xff7a1a, EMBER = 0xffc35a, SOOT = 0x15110f, TAR = 0x120d0b, TAR_DRY = 0x3d342c;
const UP = new THREE.Vector3(0, 1, 0), AHEAD = new THREE.Vector3(0, 0, 1);
/** How much larger than their own measure the archers are drawn: about a guard's height. */
const ARCHER = 2.9;

/**
 * A soft round spot: white, solid out to `core` of its radius and fading to
 * nothing at its edge. Made from numbers, so it needs no canvas.
 */
export function softSpot(core = 0, size = 64): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot((x + 0.5) / size - 0.5, (y + 0.5) / size - 0.5) * 2, s = clamp01((1 - d) / (1 - core));
      data.set([255, 255, 255, Math.round(255 * s * s * (3 - 2 * s))], (y * size + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

const flat = (color: number, opacity: number, map: THREE.Texture | null = null, additive = false) =>
  new THREE.MeshBasicMaterial({ color, opacity, map, transparent: true, depthWrite: false, fog: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });

function instanced(geometry: THREE.BufferGeometry, material: THREE.Material, count: number, order = 0): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.renderOrder = order;
  return mesh;
}

export class Specials {
  private detail: Detail = DETAIL.full;
  private readonly spot = softSpot();
  private readonly stain = softSpot(0.72);
  private readonly spotGeometry = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  private readonly ringGeometry = new THREE.RingGeometry(0.955, 1, 72).rotateX(-Math.PI / 2);
  private readonly blasts: Blast[] = [];
  private nextBlast = 0;
  private readonly debris: THREE.InstancedMesh;
  private readonly arrows: THREE.InstancedMesh;
  private readonly flames: THREE.InstancedMesh;
  private readonly cores: THREE.InstancedMesh;
  private readonly boots: THREE.InstancedMesh;
  private readonly strands: THREE.InstancedMesh;
  private readonly zones = new Map<number, ZoneView>();
  private readonly spare: ZoneView[] = [];
  private readonly matrix = new THREE.Matrix4();
  private readonly at = new THREE.Vector3();
  private readonly to = new THREE.Vector3();
  private readonly size = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly still = new THREE.Quaternion();
  private readonly colour = new THREE.Color();
  private readonly piece: Piece = { x: 0, y: 0, z: 0, spin: 0, scale: 0 };
  private readonly arrow: VolleyArrow = { x: 0, z: 0, start: 0, land: 0 };
  private readonly p = { x: 0, y: 0, z: 0 };
  private readonly q = { x: 0, y: 0, z: 0 };
  private frame = 0;
  private waders = 0;
  /** Smoke, dust and tar are drawn unlit: at night they are dimmed by this much so they do not glow. */
  private readonly dim: number;
  // The archers on the town side: tunic, head, bow, the arrow on the string and its flame.
  private readonly tunics: THREE.InstancedMesh;
  private readonly heads: THREE.InstancedMesh;
  private readonly bows: THREE.InstancedMesh;
  private readonly nocked: THREE.InstancedMesh;
  private readonly lights: THREE.InstancedMesh;
  private readonly tips: THREE.InstancedMesh;
  /** A banner either side of the road's end, up while the archers are. */
  private readonly poles: THREE.InstancedMesh;
  private readonly cloths: THREE.InstancedMesh;
  /** The arrows that only fly, and the great flame in the middle of a circle (three tongues, each with its heart). */
  private readonly wall: THREE.InstancedMesh;
  private readonly blaze: THREE.InstancedMesh;
  private readonly blazeCore: THREE.InstancedMesh;
  /** Tar and feather: every feather in the air, on a pool's edge or on an enemy; and the enemies wearing them. */
  private readonly feathers: THREE.InstancedMesh;
  private readonly feathered = new Set<number>();
  private readonly feather: FeatherPlace = { x: 0, y: 0, z: 0, spin: 0, turn: 0, size: 0, lying: false };
  private readonly euler = new THREE.Euler();
  private plumes = 0;
  private wearing = 0;
  private walled = 0;
  private blazes = 0;
  private readonly shadeAt = { along: 0, dark: 0 };
  private readonly loose: THREE.Sprite | null;
  /** How far the arrows are raised (0 to 1), where they are aimed, and when that was last told. */
  private raise = 0;
  private readonly aimed = { x: MAP_WIDTH / 2, z: MAP_HEIGHT / 2 };
  private toldMs = -1;
  private duskNow = 0;
  private shown = { archers: 0, loose: false, blaze: false };
  private readonly scares: { x: number; y: number; reach: number; strength: number }[] = [];
  private scared = 0;
  private warming = 0;
  private warmed = false;

  /**
   * `town`: where the road leaves the board (sim px) and the board's height: the archers line that edge.
   * `ground`: uneven ground (the citadel), which everything here stands on and every mark is laid on; none on the flat boards.
   */
  constructor(private readonly scene: THREE.Scene, private readonly puffs: Puffer, night: boolean, private readonly town = { x: MAP_WIDTH, y: MAP_HEIGHT / 2, height: MAP_HEIGHT }, private readonly ground: Ground | null = null) {
    this.dim = night ? 0.5 : 1;
    const most = DETAIL.full.archers, lit = (color: number) => new THREE.MeshLambertMaterial({ color });
    this.tunics = instanced(new THREE.CylinderGeometry(2.6, 4.4, 13, 8).translate(0, 6.5, 0), lit(0x2f6b4a), most);
    this.heads = instanced(new THREE.IcosahedronGeometry(3.3, 1).translate(0, 16, 0), lit(0xd9a878), most);
    this.bows = instanced(new THREE.TorusGeometry(7, 0.7, 5, 10, Math.PI).rotateZ(-Math.PI / 2).translate(0, 0, 0), lit(0x5a3a1e), most);
    this.nocked = instanced(new THREE.BoxGeometry(0.7, 0.7, 13).translate(0, 0, -6.5), lit(0x4a3524), most);
    this.lights = instanced(new THREE.ConeGeometry(0.5, 1, 6).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: 0xffb040, fog: false }), most);
    this.tips = instanced(new THREE.ConeGeometry(0.5, 1, 6).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: 0xfff0b0, fog: false }), most);
    this.poles = instanced(new THREE.CylinderGeometry(0.9, 1.1, 1, 6).translate(0, 0.5, 0), lit(0x5a3a1e), 2);
    this.cloths = instanced(new THREE.BoxGeometry(26, 18, 0.8).translate(-13.5, -9, 0), lit(0xc22a1c), 2);
    this.tunics.castShadow = this.heads.castShadow = this.poles.castShadow = true;
    for (let i = 0; i < 4; i++) this.scares.push({ x: 0, y: 0, reach: 0, strength: 0 });
    this.loose = typeof document === 'undefined' ? null : this.cue(FIRE_ARROWS_LOOSE_TEXT);
    scene.add(this.tunics, this.heads, this.bows, this.nocked, this.lights, this.tips, this.poles, this.cloths);
    if (this.loose) scene.add(this.loose);
    this.debris = instanced(new THREE.BoxGeometry(1, 0.7, 1.3), new THREE.MeshLambertMaterial(), KEG.blasts * KEG.pieces);
    this.debris.castShadow = true;
    this.debris.setColorAt(0, this.colour.set(0xffffff));
    for (let i = 0; i < KEG.blasts; i++) this.blasts.push({ x: 0, z: 0, radius: 0, born: -1e9, seed: 0, count: 0 });
    // An arrow's tip is at its origin; the shaft lies behind it along -Z, with pale fletching at the far end.
    const shaft = new THREE.BoxGeometry(1.5, 1.5, 24).translate(0, 0, -12);
    this.arrows = instanced(shaft, new THREE.MeshLambertMaterial({ color: 0x4a3524, emissive: 0x2a1408 }), 2 * DETAIL.full.arrows);
    const cone = new THREE.ConeGeometry(0.5, 1, 6).translate(0, 0.5, 0);
    this.flames = instanced(cone, new THREE.MeshBasicMaterial({ color: FIRE, fog: false }), 2 * DETAIL.full.arrows);
    this.cores = instanced(cone, new THREE.MeshBasicMaterial({ color: 0xffe38a, fog: false }), 2 * DETAIL.full.arrows);
    this.boots = instanced(new THREE.CylinderGeometry(0.8, 1.1, 1, 10, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x1d1612).multiplyScalar(this.dim), fog: false }), 96);
    this.strands = instanced(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x1d1612).multiplyScalar(this.dim), fog: false }), 192);
    this.wall = instanced(shaft, this.arrows.material as THREE.Material, 2 * DETAIL.full.wall);
    this.blaze = instanced(cone, this.flames.material as THREE.Material, 6);
    this.blazeCore = instanced(cone, this.cores.material as THREE.Material, 6);
    // A feather: a flat pale leaf two long. Unlit, so it is dimmed at night like the smoke.
    this.feathers = instanced(new THREE.OctahedronGeometry(1, 0).scale(1, 0.14, 0.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfbf8ee).multiplyScalar(night ? 0.78 : 1), fog: false }), 2 * DETAIL.full.feathers + 96 * DETAIL.full.stuck);
    scene.add(this.debris, this.arrows, this.flames, this.cores, this.wall, this.blaze, this.blazeCore, this.boots, this.strands, this.feathers);
    for (const type of ['tarBarrel', 'tarBarrel', 'fireArrows', 'fireArrows'] as const) this.spare.push(this.make(type));
  }

  /** The setting changed: what is cast from now on is drawn with this much. */
  setDetail(detail: Detail): void {
    this.detail = detail;
  }

  /** The height of uneven ground at (x, z); 0 on the flat boards, where everything keeps its own heights. */
  private g(x: number, z: number): number {
    return this.ground ? this.ground(x, z) : 0;
  }

  private n(count: number): number {
    return Math.max(1, Math.round(count * this.detail.puffs));
  }

  // ---------------------------------------------------------------- the archers on the town side

  /** A word shown over the archers: drawn once, at load. */
  private cue(word: string): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.font = '900 92px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 16;
    ctx.strokeStyle = '#2a1408';
    ctx.strokeText(word, 192, 68);
    ctx.fillStyle = '#ffe9a0';
    ctx.fillText(word, 192, 68);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false, fog: false }));
    sprite.renderOrder = 10;
    sprite.visible = false;
    return sprite;
  }

  /**
   * The Fire Arrows are chosen and aimed at (x, z) (null with no point yet), or not (`on` false): the
   * archers raise their arrows, or lower them. `nowMs` is real time in play
   * and tick time in a stepped game.
   */
  aiming(on: boolean, x: number | null, z: number | null, nowMs: number): void {
    const ms = this.toldMs < 0 ? 0 : Math.min(100, nowMs - this.toldMs);
    this.toldMs = nowMs;
    this.raise = raiseToward(this.raise, on, ms);
    // With no point yet (a touch that has not been held) they face the middle of the board.
    if (on) {
      this.aimed.x = x ?? MAP_WIDTH / 2;
      this.aimed.z = z ?? MAP_HEIGHT / 2;
    }
  }

  /** How much of the sky's light is held back now (0 to DUSK): while the arrows are raised and in the air, on the full setting. */
  get dusk(): number {
    return this.duskNow * DUSK;
  }

  /** How hard an enemy at (x, y) panics now (0 to 1): inside a circle whose great flame stands. */
  panic(x: number, y: number): number {
    let most = 0;
    for (let i = 0; i < this.scared; i++) {
      const scare = this.scares[i];
      if ((x - scare.x) ** 2 + (y - scare.y) ** 2 <= scare.reach * scare.reach) most = Math.max(most, scare.strength);
    }
    return most;
  }

  private poseArchers(state: GameState, t: number): void {
    // After the tap they stand a second with bows up, then go.
    let after = 0, loosedFor = -1, dusk = 0, blaze = false;
    this.scared = 0;
    for (const zone of state.zones) {
      if (zone.type !== 'fireArrows') continue;
      const age = zoneAge(zone, state.tick, t), show = this.zones.get(zone.id)?.show ?? false;
      const stay = 1 - clamp01((age - VOLLEY.archersStay) / VOLLEY.archersGo);
      if (stay > after) {
        after = stay;
        loosedFor = age;
        this.aimed.x = zone.x;
        this.aimed.z = zone.y;
      }
      if (!show) continue;
      dusk = Math.max(dusk, duskAfter(age));
      blaze ||= blazeStands(age) > 0;
      const strength = panicAt(age);
      if (strength > 0 && this.scared < this.scares.length) {
        const scare = this.scares[this.scared++];
        scare.x = zone.x; scare.y = zone.y; scare.reach = zone.radius; scare.strength = strength;
      }
    }
    const raise = this.raise * this.raise * (3 - 2 * this.raise), up = Math.max(raise, after), count = up > 0 ? this.detail.archers : 0;
    this.duskNow = this.detail.show ? Math.max(dusk, raise) : dusk;
    const size = ARCHER * Math.min(1, up * 1.6), x = this.town.x - 10, drawn = loosedFor < 0;
    for (let i = 0; i < count; i++) {
      const z = archerPlace(i, this.town.y, this.town.height);
      // Each faces where the arrows are aimed; the arrow comes up from the ground to its angle.
      const dx = this.aimed.x - x, dz = this.aimed.z - z, d = Math.hypot(dx, dz) || 1;
      this.turn.setFromAxisAngle(UP, Math.atan2(dx, dz));
      const under = this.g(x, z);
      this.matrix.compose(this.at.set(x, under, z), this.turn, this.size.setScalar(size));
      this.tunics.setMatrixAt(i, this.matrix);
      this.heads.setMatrixAt(i, this.matrix);
      const lift = -1 + 1.75 * (drawn ? raise : 1), cos = Math.cos(lift);
      this.to.set((dx / d) * cos, Math.sin(lift), (dz / d) * cos);
      this.at.set(x + (dx / d) * 4 * size, 10 * size + under, z + (dz / d) * 4 * size);
      this.matrix.compose(this.at, this.turn, this.size.setScalar(size));
      this.bows.setMatrixAt(i, this.matrix);
      this.turn.setFromUnitVectors(AHEAD, this.to);
      this.at.addScaledVector(this.to, 8 * size);
      this.matrix.compose(this.at, this.turn, this.size.setScalar(drawn ? size : 0.0001));
      this.nocked.setMatrixAt(i, this.matrix);
      const flicker = 0.8 + 0.2 * Math.sin(t / 3.1 + i * 2.3);
      // The flaming tip: large and pale-hearted, so the line is seen from across the board.
      this.matrix.compose(this.at, this.still, this.size.set(6.5 * size, drawn ? 13 * size * flicker : 0.0001, 6.5 * size));
      this.lights.setMatrixAt(i, this.matrix);
      this.at.z += 1.5;
      this.matrix.compose(this.at, this.still, this.size.set(3.4 * size, drawn ? 7.5 * size * flicker : 0.0001, 3.4 * size));
      this.tips.setMatrixAt(i, this.matrix);
    }
    // A banner either side of the road's end goes up with them.
    const flown = Math.min(1, up * 1.6);
    for (let i = 0; i < 2; i++) {
      const z = this.town.y + (i === 0 ? -1 : 1) * 31, sway = 0.16 * Math.sin(t / 9 + i * 1.7), under = this.g(x - 6, z);
      this.matrix.compose(this.at.set(x - 6, under, z), this.still, this.size.set(1.3, 70 * flown, 1.3));
      this.poles.setMatrixAt(i, this.matrix);
      this.turn.setFromAxisAngle(UP, sway);
      this.matrix.compose(this.at.set(x - 6, 69 * flown + under, z), this.turn, this.size.setScalar(Math.max(0.0001, flown)));
      this.cloths.setMatrixAt(i, this.matrix);
    }
    this.poles.count = this.cloths.count = count > 0 ? 2 : 0;
    this.poles.instanceMatrix.needsUpdate = this.cloths.instanceMatrix.needsUpdate = true;
    for (const mesh of [this.tunics, this.heads, this.bows, this.nocked, this.lights, this.tips]) {
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
    }
    // The word over them as they loose.
    const called = loosedFor >= 0 && loosedFor < VOLLEY.looseShown;
    if (this.loose) {
      this.loose.visible = called;
      if (called) {
        const pop = Math.min(1, loosedFor / 5) * (1 + 0.25 * Math.max(0, 1 - loosedFor / 8));
        this.loose.position.set(this.town.x - 40, 105 + this.g(this.town.x - 40, this.town.y), this.town.y);
        this.loose.scale.set(150 * pop, 50 * pop, 1);
        this.loose.material.opacity = clamp01((VOLLEY.looseShown - loosedFor) / 10);
      }
    }
    this.shown = { archers: count, loose: called, blaze };
  }

  // ---------------------------------------------------------------- the Powder Keg

  /** The Keg goes off at (x, z): everything it throws is let go here, some of it a little later. */
  keg(x: number, z: number, radius: number, t: number): void {
    const seed = x * 0.41 + z * 0.17 + t * 0.013, f = this.puffs, dim = this.dim, g = this.g(x, z);
    // Flash: a white-hot core and light thrown on the ground, both gone in a sixth of a second.
    f.emit(x, radius * 0.2 + g, z, 0, 0.3, 0, 0xfffbe6, 0xffd27a, 1.7, radius * 0.5, radius * 0.16, 8, 0, 0);
    f.glow(x, z, 0xffe2a0, radius * 0.7, radius * 1.25, KEG.flash, 0.85, true, 0.2);
    f.glow(x, z, 0xff8a2a, radius * 0.9, radius * 1.1, 34, 0.45, true, 0.1);
    // The shockwave: a ring along the ground out to the true radius.
    f.ring(x, z, 0xfff0c8, radius * 0.12, radius, KEG.ringFade, 0.95);
    // The scorch, which fades over seven seconds.
    f.stain(x, z, SOOT, radius * 0.8, radius, KEG.scorch, 0.8, KEG.scorchHold);
    // The fireball: yellow to red, rising and spreading, then the darker second swell.
    for (let i = 0, count = this.n(26); i < count; i++) {
      const a = hash(seed + i * 3.1) * TAU, s = (radius / 42) * (0.25 + 0.75 * hash(seed + i * 7.7)), up = 0.6 + 2 * hash(seed + i * 1.3);
      f.emit(x + Math.cos(a) * radius * 0.1, radius * 0.14 + g, z + Math.sin(a) * radius * 0.1, Math.cos(a) * s, up, Math.sin(a) * s, 0xfff0a8, 0xd6400c, 1.5,
        radius * (0.2 + 0.14 * hash(seed + i)), radius * 0.05, 18 + 16 * hash(seed + i * 2.2), 0.012, 0, 1);
    }
    for (let i = 0, count = this.n(12); i < count; i++) {
      const a = hash(seed + 40 + i * 2.3) * TAU, s = (radius / 80) * hash(seed + i * 4.4);
      f.emit(x, radius * 0.18 + g, z, Math.cos(a) * s, 0.9 + 0.7 * hash(seed + i * 6.1), Math.sin(a) * s, 0xe8701c, 0x2a1a14, 1, radius * 0.13, radius * 0.2, 22 + 10 * hash(seed + i), 0, 5 + i * 0.6, 1);
    }
    // The smoke column: let go over the next second, rising for two more.
    for (let i = 0, count = this.n(22); i < count; i++) {
      const a = hash(seed + 80 + i * 1.9) * TAU, off = radius * 0.3 * hash(seed + i * 8.3);
      f.emit(x + Math.cos(a) * off, radius * 0.2 + g, z + Math.sin(a) * off, 0.12 + 0.08 * hash(seed + i * 3.3), 0.55 + 0.4 * hash(seed + i * 5.9), -0.05, 0x2c2826, 0x8c8782, dim,
        radius * 0.1, radius * (0.17 + 0.1 * hash(seed + i)), 95 + 55 * hash(seed + i * 2.7), -0.001, 6 + i * 2.6, 2);
    }
    // Dirt thrown along the ground to the edge of the blast, and sparks over it.
    for (let i = 0, count = this.n(20); i < count; i++) {
      const a = (i / count) * TAU + hash(seed + i) * 0.3, s = (radius / 24) * (0.7 + 0.3 * hash(seed + i * 2.9));
      f.emit(x + Math.cos(a) * radius * 0.15, 2.5 + g, z + Math.sin(a) * radius * 0.15, Math.cos(a) * s, 0.35, Math.sin(a) * s, 0xb9a47c, 0x8f7c5c, dim, radius * 0.07, radius * 0.13, 22 + 8 * hash(seed + i * 1.7), 0.02, 1, 2);
    }
    for (let i = 0, count = this.n(18); i < count; i++) {
      const a = hash(seed + 120 + i * 3.3) * TAU, s = (radius / 30) * (0.4 + 0.6 * hash(seed + i * 9.7));
      f.emit(x, 5 + g, z, Math.cos(a) * s, 2.2 + 2.6 * hash(seed + i * 4.1), Math.sin(a) * s, 0xfff3c4, 0xff7a1a, 1.6, 2.6, 0.6, 24 + 16 * hash(seed + i), 0.13, 0);
    }
    // Flung pieces: earth, and staves and hoops of the keg.
    const blast = this.blasts[this.nextBlast], base = this.nextBlast * KEG.pieces;
    this.nextBlast = (this.nextBlast + 1) % KEG.blasts;
    blast.x = x; blast.z = z; blast.radius = radius; blast.born = t; blast.seed = seed; blast.count = Math.min(KEG.pieces, this.detail.debris);
    const tones = [0x6b5236, 0x55412b, 0x7a6244, 0x8a5a2c, 0x3a3230];
    for (let i = 0; i < KEG.pieces; i++) this.debris.setColorAt(base + i, this.colour.set(tones[Math.floor(hash(seed + i * 6.7) * tones.length)]));
    this.debris.instanceColor!.needsUpdate = true;
  }

  /** How strongly a blast lights a figure at (x, y) at time `t` (0 to 1). */
  lit(x: number, y: number, t: number): number {
    let most = 0;
    for (const blast of this.blasts) {
      const since = t - blast.born;
      if (since >= 0 && since < KEG.light) most = Math.max(most, kegLight(since, Math.hypot(x - blast.x, y - blast.z), blast.radius));
    }
    return most;
  }

  private poseDebris(t: number): void {
    let any = false;
    for (let b = 0; b < KEG.blasts; b++) {
      const blast = this.blasts[b], since = t - blast.born, live = since >= 0 && since < KEG.debris;
      any ||= live;
      for (let i = 0; i < KEG.pieces; i++) {
        const piece = debrisPlace(blast.seed, i, since, blast.radius, this.piece);
        const s = live && i < blast.count ? piece.scale * (3.6 + 4.4 * hash(blast.seed + i * 2.1)) : 0;
        this.turn.setFromAxisAngle(this.to.set(Math.cos(i * 1.7), 0.3, Math.sin(i * 1.7)).normalize(), piece.spin);
        const px = blast.x + piece.x, pz = blast.z + piece.z;
        this.matrix.compose(this.at.set(px, piece.y + s * 0.35 + (live && s > 0 ? this.g(px, pz) : 0), pz), this.turn, this.size.setScalar(Math.max(0.0001, s)));
        this.debris.setMatrixAt(b * KEG.pieces + i, this.matrix);
      }
    }
    this.debris.count = any ? KEG.blasts * KEG.pieces : 0;
    if (any) this.debris.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- zones

  private poolShape(geometry: THREE.BufferGeometry, zoneId: number, inner: number, outer: number): void {
    const position = geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i <= EDGE_STEPS; i++) {
      const a = (i / EDGE_STEPS) * TAU, edge = poolEdge(zoneId, a), cos = Math.cos(a), sin = Math.sin(a);
      position.setXYZ(i * 2, cos * edge * inner, 0, sin * edge * inner);
      position.setXYZ(i * 2 + 1, cos * edge * outer, 0, sin * edge * outer);
    }
    position.needsUpdate = true;
  }

  /** A flat band between two shares of the pool's edge: the pool itself is the band from the middle out. */
  private band(color: number, opacity: number): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array((EDGE_STEPS + 1) * 6), 3));
    const index: number[] = [];
    for (let i = 0; i < EDGE_STEPS; i++) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    geometry.setIndex(index);
    const mesh = new THREE.Mesh(geometry, flat(color, opacity));
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    return mesh;
  }

  private barrel(): THREE.Object3D {
    const barrel = new THREE.Group();
    const wood = new THREE.MeshLambertMaterial({ color: 0x5a4028 }), iron = new THREE.MeshLambertMaterial({ color: 0x2a2624 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.2, 15, 10), wood);
    const belly = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.2, 7, 10), wood);
    barrel.add(body, belly);
    for (const y of [-5.5, 5.5]) {
      const hoop = new THREE.Mesh(new THREE.CylinderGeometry(6.7, 6.7, 1.6, 10), iron);
      hoop.position.y = y;
      barrel.add(hoop);
    }
    barrel.traverse((node) => {
      if (node instanceof THREE.Mesh) node.castShadow = true;
    });
    return barrel;
  }

  private view(zone: Zone): ZoneView {
    const at = this.spare.findIndex((view) => view.type === zone.type);
    // Two of each are made at load; a third at once is made here.
    const view = at < 0 ? this.make(zone.type) : this.spare.splice(at, 1)[0];
    view.id = zone.id;
    view.told = -1;
    view.arrows = this.detail.arrows;
    view.archers = this.detail.archers;
    view.wall = this.detail.wall;
    view.feathers = this.detail.feathers;
    view.show = this.detail.show;
    view.group.visible = true;
    view.group.scale.setScalar(1);
    view.group.position.set(zone.x, 1.15, zone.y);
    if (view.drapes) {
      for (const drape of view.drapes) if (view.type === 'tarBarrel') drape.shape((a) => poolEdge(zone.id, a));
    } else if (view.pool && view.rim) {
      this.poolShape(view.pool.geometry, zone.id, 0, 1);
      this.poolShape(view.rim.geometry, zone.id, 0.93, 1);
    }
    return view;
  }

  /** A zone's pieces and their materials. */
  private make(type: Zone['type']): ZoneView {
    const group = new THREE.Group();
    const view: ZoneView = { id: -1, type, group, seen: 0, told: -1, arrows: 0, wall: 0, feathers: 0, archers: 1, show: false };
    if (type === 'tarBarrel') {
      view.pool = this.band(TAR, 0.94);
      view.rim = this.band(0x3a2a1e, 0.85);
      view.rim.position.y = 0.12;
      view.sheen = [0, 1, 2].map(() => {
        const mesh = new THREE.Mesh(this.spotGeometry, flat(0xa9bcd6, 0, this.spot, true));
        mesh.position.y = 0.2;
        mesh.renderOrder = 3;
        return mesh;
      });
      view.barrel = this.barrel();
      view.barrel.visible = false;
      // The sack of feathers thrown after it.
      view.sack = new THREE.Mesh(new THREE.IcosahedronGeometry(7, 1).scale(1, 1.25, 0.8), new THREE.MeshLambertMaterial({ color: 0xe6dcc4 }));
      view.sack.castShadow = true;
      view.sack.visible = false;
      this.scene.add(view.sack);
      group.add(view.pool, view.rim, ...view.sheen);
      this.scene.add(view.barrel);
      if (this.ground) {
        view.drapes = [new Drape('disc', EDGE_STEPS, 8), new Drape('band', EDGE_STEPS, 1, 0.93)];
        view.pool.geometry.dispose();
        view.rim.geometry.dispose();
        view.pool.geometry = view.drapes[0].geometry;
        view.rim.geometry = view.drapes[1].geometry;
      }
    } else {
      view.char = new THREE.Mesh(this.spotGeometry, flat(SOOT, 0, this.stain));
      view.light = new THREE.Mesh(this.spotGeometry, flat(FIRE, 0, this.spot, true));
      view.edge = new THREE.Mesh(this.ringGeometry, flat(EMBER, 0, null, true));
      view.shade = new THREE.Mesh(this.spotGeometry, flat(0x05070c, 0, this.spot));
      // The grass stands higher than the road: the shadow is drawn over whatever it crosses.
      view.shade.material.depthTest = false;
      view.char.renderOrder = view.edge.renderOrder = view.shade.renderOrder = 2;
      view.light.renderOrder = 3;
      view.light.position.y = 0.2;
      group.add(view.char, view.light, view.edge, view.shade);
      if (this.ground) {
        view.drapes = [new Drape('disc', 48, 8), new Drape('disc', 48, 8), new Drape('band', 72, 1, 0.955)];
        view.char.geometry = view.drapes[0].geometry;
        view.light.geometry = view.drapes[1].geometry;
        view.edge.geometry = view.drapes[2].geometry;
        view.char.frustumCulled = view.light.frustumCulled = view.edge.frustumCulled = false;
      }
    }
    group.visible = false;
    this.scene.add(group);
    return view;
  }

  /** Show every spare piece for a few frames, too small to see, so its shader and picture are ready (fx.ts warm()). */
  warm(): void {
    this.warming = 3;
  }

  private poseWarm(): void {
    const on = this.warming > 0;
    if (on) this.warming--;
    else if (!this.warmed) return;
    this.warmed = on;
    for (const view of this.spare) {
      view.group.visible = on;
      view.group.position.set(MAP_WIDTH / 2, 1.15, MAP_HEIGHT / 2);
      view.group.scale.setScalar(0.01);
      if (view.barrel) {
        view.barrel.visible = on;
        view.barrel.position.set(MAP_WIDTH / 2, 2, MAP_HEIGHT / 2);
        view.barrel.scale.setScalar(0.01);
      }
      if (view.sack) {
        view.sack.visible = on;
        view.sack.position.set(MAP_WIDTH / 2, 2, MAP_HEIGHT / 2);
        view.sack.scale.setScalar(0.01);
      }
      for (const mesh of view.sheen ?? []) mesh.visible = on;
    }
    if (this.loose && on && !this.loose.visible) {
      this.loose.visible = true;
      this.loose.position.set(MAP_WIDTH / 2, 2, MAP_HEIGHT / 2);
      this.loose.scale.setScalar(0.01);
      this.loose.material.opacity = 0.004;
    }
  }

  private retire(view: ZoneView): void {
    view.group.visible = false;
    if (view.barrel) view.barrel.visible = false;
    if (view.sack) view.sack.visible = false;
    this.spare.push(view);
  }

  /** The whole ticks of a zone's age that this frame newly reached (none on a jump: a stepped picture misses only loose puffs). */
  private ticks(view: ZoneView, age: number): { from: number; to: number } {
    const to = Math.floor(age), from = view.told < 0 || to - view.told > 8 ? to : view.told + 1;
    view.told = to;
    return { from, to };
  }

  private poseTar(view: ZoneView, zone: Zone, age: number, t: number): void {
    const r = zone.radius, f = this.puffs, fade = zoneFade(zone.ticksLeft), wet = poolWet(zone.ticksLeft), spread = poolSpread(age), dim = this.dim;
    view.group.scale.set(Math.max(0.001, r * spread), 1, Math.max(0.001, r * spread));
    view.pool!.visible = view.rim!.visible = spread > 0;
    const g = this.g(zone.x, zone.y);
    // On uneven ground the pool is laid on it, out to the first step: it neither hangs over the ravine nor climbs a wall.
    if (view.drapes && spread > 0) for (const drape of view.drapes) drape.lay(this.ground!, zone.x, zone.y, r * spread, 1, 0, true, r);
    view.pool!.material.color.set(TAR).lerp(this.colour.set(TAR_DRY), 1 - wet).multiplyScalar(dim);
    view.pool!.material.opacity = 0.94 * fade;
    view.rim!.material.color.set(0x3a2a1e).lerp(this.colour.set(0x5a4c40), 1 - wet).multiplyScalar(dim);
    view.rim!.material.opacity = 0.85 * fade;
    // The shine: three pale streaks that drift and breathe, gone as the tar dries.
    for (let i = 0; i < view.sheen!.length; i++) {
      const mesh = view.sheen![i], a = hash(zone.id * 3.1 + i) * TAU + Math.sin(t / 140 + i) * 0.25, d = 0.28 + 0.2 * hash(zone.id + i * 4.7);
      const under = this.ground ? this.g(zone.x + Math.cos(a) * d * r * spread, zone.y + Math.sin(a) * d * r * spread) : 0;
      mesh.visible = this.detail.sheen && spread > 0.5 && Math.abs(under - g) <= DRAPE.edge;
      mesh.position.set(Math.cos(a) * d, 0.2 + under, Math.sin(a) * d);
      mesh.rotation.y = a + 0.6;
      mesh.scale.set(0.42, 1, 0.11 + 0.03 * Math.sin(t / 37 + i * 2.1));
      mesh.material.opacity = (0.34 + 0.12 * Math.sin(t / 23 + i * 1.9)) * wet * fade * (0.6 + 0.4 * dim);
    }
    // The barrel is thrown from the town's side, turning, and bursts where it lands.
    const flying = barrelPlace(age, this.town.x - zone.x, this.town.y - zone.y, this.p);
    view.barrel!.visible = flying;
    view.barrel!.scale.setScalar(1.5);
    if (flying) {
      view.barrel!.position.set(zone.x + this.p.x, this.p.y + g, zone.y + this.p.z);
      view.barrel!.rotation.set(age * 0.45, 0.6, age * 0.2);
    }
    // Tar and feather: a sack follows the barrel and bursts over the pool; its feathers drift down, sink, or lie on the edge until the tar dries.
    const sacked = sackPlace(age, this.town.x - zone.x, this.town.y - zone.y, this.p);
    view.sack!.visible = sacked;
    view.sack!.scale.setScalar(1.7);
    if (sacked) {
      view.sack!.position.set(zone.x + this.p.x, this.p.y + g, zone.y + this.p.z);
      view.sack!.rotation.set(age * 0.3, 0.4, age * 0.17);
    }
    const lie = clamp01(wet * 6) * fade, one = this.feather;
    for (let i = 0, cap = this.feathers.instanceMatrix.count; i < view.feathers && this.plumes < cap; i++) {
      if (!featherPlace(zone.id, i, age, r, one)) break;
      const size = 5 * one.size * (one.lying ? lie : 1);
      if (size <= 0.01) continue;
      this.turn.setFromEuler(this.euler.set(one.spin, one.turn, 0.25));
      this.matrix.compose(this.at.set(zone.x + one.x, one.y + (this.ground ? this.g(zone.x + one.x, zone.y + one.z) : 0), zone.y + one.z), this.turn, this.size.setScalar(size));
      this.feathers.setMatrixAt(this.plumes++, this.matrix);
    }
    const { from, to } = this.ticks(view, age);
    for (let k = from; k <= to; k++) {
      const seed = zone.id * 31.7 + k * 0.731;
      if (k === FEATHERS.burst) {
        // The sack bursts: a white puff and a few scraps of cloth.
        for (let i = 0, count = this.n(12); i < count; i++) {
          const a = hash(seed + i * 3.1) * TAU, s = 0.5 + 1.1 * hash(seed + i * 7.7);
          f.emit(zone.x, FEATHERS.high + g, zone.y, Math.cos(a) * s, 0.5 * hash(seed + i * 1.3), Math.sin(a) * s, 0xffffff, 0xe8e4d8, 0.62 + 0.38 * dim, 8, 14, 20 + 8 * hash(seed + i), 0.01, 0);
        }
        for (let i = 0, count = this.n(5); i < count; i++) {
          const a = hash(seed + 40 + i * 2.9) * TAU;
          f.emit(zone.x, FEATHERS.high + g, zone.y, Math.cos(a) * 1.1, 1.2 + hash(seed + i), Math.sin(a) * 1.1, 0xd9cdb0, 0xb9ad92, dim, 2.4, 1.2, 30, 0.1, 0);
        }
      }
      if (k === TAR_POOL.flight) {
        // The splash: tar thrown up and out, a ring to the true edge, bits of barrel.
        f.ring(zone.x, zone.y, 0x241a14, r * 0.2, r, 22, 0.9);
        for (let i = 0, count = this.n(26); i < count; i++) {
          const a = hash(seed + i * 3.1) * TAU, s = (r / 34) * (0.3 + 0.7 * hash(seed + i * 7.7));
          f.emit(zone.x, 4 + g, zone.y, Math.cos(a) * s, 1.2 + 2 * hash(seed + i * 1.3), Math.sin(a) * s, 0x1c1512, 0x1c1512, dim, 3 + 3 * hash(seed + i), 1, 20 + 12 * hash(seed + i * 2.1), 0.11, 0);
        }
        for (let i = 0, count = this.n(8); i < count; i++) {
          const a = hash(seed + 50 + i * 2.9) * TAU;
          f.emit(zone.x, 6 + g, zone.y, Math.cos(a) * 1.3, 2.6 + hash(seed + i), Math.sin(a) * 1.3, 0x6a4a2c, 0x4a3420, dim, 2.6, 1.4, 34, 0.13, 0);
        }
      } else if (k > TAR_POOL.flight + TAR_POOL.spread && wet > 0 && k % 16 === 0) {
        // A bubble rises and bursts.
        const a = hash(seed) * TAU, d = r * 0.75 * Math.sqrt(hash(seed + 1.9)), bx = zone.x + Math.cos(a) * d, bz = zone.y + Math.sin(a) * d, under = this.g(bx, bz);
        // Only in the pool: on uneven ground the spot may lie past a step, where there is no tar.
        if (Math.abs(under - g) <= DRAPE.edge) f.emit(bx, 1.4 + under, bz, 0, 0.02, 0, 0x30241c, 0x4a3a2e, dim, 0.8, 3.4, 14, 0, 0);
      }
    }
  }

  private poseFire(view: ZoneView, zone: Zone, age: number, t: number, used: number): number {
    const r = zone.radius, f = this.puffs, fade = zoneFade(zone.ticksLeft), count = view.arrows;
    const { from, to } = this.ticks(view, age);
    let landed = 0;
    // The great flame (full setting) stands in the middle; the ordinary flames burn low under it until it settles.
    const stands = view.show ? blazeStands(age) : 0;
    // The volley's shadow crosses the board under the arrows, from the town side to the point hit.
    const shade = volleyShade(age, this.shadeAt), wayX = this.town.x - zone.x, wayZ = this.town.y - zone.y, g = this.g(zone.x, zone.y);
    view.shade!.visible = shade.dark > 0;
    // Drawn over whatever it crosses (no depth test): on uneven ground it is carried at the ground's height under its middle.
    view.shade!.position.set(wayX * (1 - shade.along), 0.1 + (this.ground ? this.g(zone.x + wayX * (1 - shade.along), zone.y + wayZ * (1 - shade.along)) : 0), wayZ * (1 - shade.along));
    view.shade!.rotation.y = Math.atan2(-wayZ, wayX);
    view.shade!.scale.set(r * (1.1 + 1.3 * (1 - shade.along)), 1, r * (0.95 + 0.5 * (1 - shade.along)));
    view.shade!.material.opacity = 0.6 * shade.dark;
    // The arrows that only fly: they thicken the volley into a wall, and stand where they struck.
    for (let i = 0, cap = this.wall.instanceMatrix.count; i < view.wall && this.walled < cap; i++) {
      const arrow = volleyArrow(zone.id * 1.7 + 3, i, view.wall, r, this.arrow);
      const fromX = wayX, fromZ = archerPlace((i * 5 + 3) % view.archers, this.town.y, this.town.height) - zone.y;
      if (!arrowPlace(arrow, age, fromX, fromZ, this.p)) continue;
      const down = age >= arrow.land, landG = this.ground ? this.g(zone.x + arrow.x, zone.y + arrow.z) : 0;
      arrowPlace(arrow, Math.min(age, arrow.land) - 1.5, fromX, fromZ, this.q);
      this.to.set(this.p.x - this.q.x, this.p.y - this.q.y, this.p.z - this.q.z).normalize();
      this.turn.setFromUnitVectors(AHEAD, this.to);
      this.matrix.compose(this.at.set(zone.x + this.p.x, this.p.y + (down ? -2 : 0) + landG, zone.y + this.p.z), this.turn, this.size.setScalar(down ? fade * 0.8 : 2.2));
      this.wall.setMatrixAt(this.walled++, this.matrix);
      for (let k = from; k <= to; k++) {
        if (k > arrow.start && k < arrow.land && (k + i) % 4 === 0) {
          arrowPlace(arrow, k, fromX, fromZ, this.q);
          f.emit(zone.x + this.q.x, this.q.y + landG, zone.y + this.q.z, 0, 0.08, 0, 0xffe9a0, 0xff5a12, 1.3, 2.8, 0.6, 9, 0, 0);
        }
      }
    }
    for (let i = 0; i < count && used < this.arrows.instanceMatrix.count; i++) {
      const arrow = volleyArrow(zone.id, i, count, r, this.arrow);
      // It leaves the bow of one of the archers on the town side.
      const fromX = this.town.x - zone.x, fromZ = archerPlace(i % view.archers, this.town.y, this.town.height) - zone.y;
      if (!arrowPlace(arrow, age, fromX, fromZ, this.p)) continue;
      const down = age >= arrow.land, landG = this.ground ? this.g(zone.x + arrow.x, zone.y + arrow.z) : 0;
      // The shaft points the way it flies; one that has struck stays as it came in.
      arrowPlace(arrow, Math.min(age, arrow.land) - 1.5, fromX, fromZ, this.q);
      this.to.set(this.p.x - this.q.x, this.p.y - this.q.y, this.p.z - this.q.z).normalize();
      this.turn.setFromUnitVectors(AHEAD, this.to);
      const x = zone.x + this.p.x, z = zone.y + this.p.z;
      this.matrix.compose(this.at.set(x, this.p.y + (down ? -2 : 0) + landG, z), this.turn, this.size.setScalar(down ? fade : 2.2));
      this.arrows.setMatrixAt(used, this.matrix);
      // The flame it leaves: up in a sixth of a second, flickering, down with the zone.
      const lit = (down ? clamp01((age - arrow.land) / VOLLEY.light) * fade : 0) * (1 - 0.45 * stands), fx = x + 2, fz = z - 1;
      const flicker = (0.78 + 0.22 * Math.sin(t / 5.4 + i * 1.7)) * (0.9 + 0.1 * Math.sin(t / 2.3 + i * 0.9));
      const lean = Math.sin(t / 11 + i) * 1.2;
      this.matrix.compose(this.at.set(fx, 1 + landG, fz), this.still, this.size.set(12 * lit, Math.max(0.001, 27 * flicker * lit), 12 * lit));
      this.flames.setMatrixAt(used, this.matrix);
      // The pale heart of the flame stands a little nearer the camera, so the outer flame does not hide it.
      this.matrix.compose(this.at.set(fx + lean * 0.3, 1 + landG, fz + 4.5), this.still, this.size.set(7 * lit, Math.max(0.001, 17 * flicker * lit), 7 * lit));
      this.cores.setMatrixAt(used, this.matrix);
      used++;
      if (down) landed++;
      for (let k = from; k <= to; k++) {
        const seed = zone.id * 17.3 + i * 5.1 + k * 0.37;
        if (k > arrow.start && k < arrow.land && (k + i) % 3 === 0) {
          // The flame it trails in flight.
          arrowPlace(arrow, k, fromX, fromZ, this.q);
          f.emit(zone.x + this.q.x, this.q.y + landG, zone.y + this.q.z, 0, 0.08, 0, 0xffe9a0, 0xff5a12, 1.3, 2.8, 0.6, 9, 0, 0);
        } else if (k === arrow.land) {
          // It strikes: a flash, sparks, a kick of dirt.
          f.emit(x, 5 + landG, z, 0, 0.3, 0, 0xfff3c4, 0xff8a2a, 1.6, 11, 2, 8, 0, 0);
          for (let s = 0, sparks = this.n(3); s < sparks; s++) {
            const a = hash(seed + s * 3.3) * TAU;
            f.emit(x, 3 + landG, z, Math.cos(a) * 0.8, 1.2 + 1.4 * hash(seed + s), Math.sin(a) * 0.8, 0xffe08a, 0xff6a1a, 1.5, 2, 0.4, 16 + 8 * hash(seed + s * 2), 0.1, 0);
          }
          if (i % 3 === 0) f.emit(x, 2 + landG, z, 0.2, 0.25, 0, 0xb9a47c, 0x8f7c5c, this.dim, 2.5, 5, 20, 0, 0);
        }
      }
    }
    const burning = (landed / count) * fade;
    // The great flame: three tongues and their pale hearts, as tall as the circle is wide, and a ring that flares to the true edge as it lights.
    if (stands > 0 && this.blazes + 3 <= this.blaze.instanceMatrix.count) {
      for (let n = 0; n < 3; n++) {
        const side = n === 0 ? 0 : n === 1 ? -1 : 1, part = n === 0 ? 1 : 0.66;
        const flicker = 0.86 + 0.14 * Math.sin(t / 3.7 + n * 2.1) * Math.sin(t / 1.9 + n);
        const bx = zone.x + side * r * 0.2 + Math.sin(t / 6 + n) * 1.5, wideAt = r * 0.44 * part * stands, tallAt = r * 1.5 * part * stands * flicker;
        this.matrix.compose(this.at.set(bx, 1 + g, zone.y + (n === 0 ? 0 : 3)), this.still, this.size.set(wideAt, Math.max(0.001, tallAt), wideAt));
        this.blaze.setMatrixAt(this.blazes, this.matrix);
        this.matrix.compose(this.at.set(bx, 1 + g, zone.y + 7), this.still, this.size.set(wideAt * 0.62, Math.max(0.001, tallAt * 0.66), wideAt * 0.62));
        this.blazeCore.setMatrixAt(this.blazes++, this.matrix);
      }
      for (let k = from; k <= to; k++) {
        if (k === VOLLEY.blaze || k === VOLLEY.blaze + 5) f.ring(zone.x, zone.y, 0xffd070, r * 0.15, r, 18, 1);
        if (k >= VOLLEY.blaze && k < VOLLEY.blazeEnd && k % 3 === 0) {
          const a = hash(zone.id + k * 0.61);
          f.emit(zone.x + (a - 0.5) * r * 0.4, r * (0.3 + 0.5 * a) + g, zone.y + 4, 0, 0.7 + 0.5 * a, 0, 0xfff0b0, 0xff7a1a, 1.4, r * 0.16, r * 0.05, 16, 0, 0, 1);
        }
      }
    }
    // The ground chars, glows and flickers; a thin ring marks the true edge.
    view.char!.scale.setScalar(r * 1.02);
    view.char!.material.opacity = 0.7 * burning;
    view.light!.scale.setScalar(r * 1.3);
    view.light!.material.opacity = burning * (0.5 + 0.07 * Math.sin(t / 4.1) + 0.05 * Math.sin(t / 1.7 + 2));
    view.edge!.scale.setScalar(r);
    view.edge!.material.opacity = 0.55 * fade * clamp01(age / 12) * (0.8 + 0.2 * Math.sin(t / 9));
    // On uneven ground the burnt ground, its light and its edge are laid on it, out to the first step.
    if (view.drapes) {
      const [char, light, edge] = view.drapes;
      char.lay(this.ground!, zone.x, zone.y, r * 1.02, r * 1.02, 0, true);
      light.lay(this.ground!, zone.x, zone.y, r * 1.3, r * 1.3, 0, true);
      edge.lay(this.ground!, zone.x, zone.y, r, r, 0, true);
    }
    for (let k = from; k <= to; k++) {
      if (landed === 0 || fade < 1) break;
      const seed = zone.id * 7.9 + k * 1.37;
      if (k % this.detail.emberEvery === 0) {
        const a = hash(seed) * TAU, d = r * 0.9 * Math.sqrt(hash(seed + 2.2));
        f.emit(zone.x + Math.cos(a) * d, 4 + this.g(zone.x + Math.cos(a) * d, zone.y + Math.sin(a) * d), zone.y + Math.sin(a) * d, 0.12 * (hash(seed + 3) - 0.3), 0.45 + 0.5 * hash(seed + 4), -0.04, 0xffd070, 0xff3a08, 1.6, 2.2, 0.4, 44 + 30 * hash(seed + 5), -0.002, 0);
      }
      if (k % 22 === 0) {
        const a = hash(seed + 9) * TAU, d = r * 0.6 * Math.sqrt(hash(seed + 8));
        f.emit(zone.x + Math.cos(a) * d, 14 + this.g(zone.x + Math.cos(a) * d, zone.y + Math.sin(a) * d), zone.y + Math.sin(a) * d, 0.1, 0.4, -0.04, 0x2a2624, 0x77726c, this.dim, 4, 9, 80, 0, 0);
      }
    }
    return used;
  }

  // ---------------------------------------------------------------- tar on those wading

  private wade(state: GameState, t: number, spot: (id: number) => EnemySpot | null): void {
    let boots = 0, strands = 0;
    const cap = this.boots.instanceMatrix.count, strandCap = this.strands.instanceMatrix.count;
    for (const enemy of state.enemies) {
      if (boots >= cap) break;
      // The Tar Barrel's own slow: it lasts a while after the pool is left.
      const coat = tarOnFeet(enemy.specialSlowTicksLeft ?? 0);
      if (coat <= 0 || !isTarred(enemy)) {
        this.feathered.delete(enemy.id);
        continue;
      }
      const at = spot(enemy.id);
      if (!at || at.altitude - at.ground > 0) continue;
      let inside = false;
      for (const zone of state.zones) {
        if (zone.type !== 'tarBarrel') continue;
        const reach = zone.radius * poolSpread(zoneAge(zone, state.tick, t));
        if ((at.x - zone.x) ** 2 + (at.y - zone.y) ** 2 > reach * reach) continue;
        inside = true;
        // Once the sack has burst, whoever wades the tar comes out feathered.
        if (zoneAge(zone, state.tick, t) >= FEATHERS.burst + 8) this.feathered.add(enemy.id);
      }
      if (this.feathered.has(enemy.id)) {
        this.wearing++;
        for (let k = 0, cap = this.feathers.instanceMatrix.count; k < this.detail.stuck && this.plumes < cap; k++) {
          const a = hash(enemy.id * 5.3 + k * 2.9) * TAU, up = at.height * (0.34 + 0.58 * hash(enemy.id * 1.7 + k * 7.1)), out = at.girth * 0.82;
          this.turn.setFromEuler(this.euler.set(a * 2, -a, 0.9 + 0.25 * Math.sin(t / 5 + enemy.id + k * 2.1)));
          this.matrix.compose(this.at.set(at.x + Math.cos(a) * out, up + at.ground, at.y + Math.sin(a) * out), this.turn, this.size.setScalar(Math.max(3.4, at.girth * 0.62) * coat));
          this.feathers.setMatrixAt(this.plumes++, this.matrix);
        }
        // A few are shed as it walks (full setting).
        if (this.detail.shed && (this.frame + enemy.id * 7) % 23 === 0) this.puffs.emit(at.x, at.height * 0.6 + at.ground, at.y, 0.25 * (hash(enemy.id + this.frame) - 0.5), 0.3, 0.25 * (hash(enemy.id * 3 + this.frame) - 0.5), 0xffffff, 0xf2eee2, 0.62 + 0.38 * this.dim, 1.5, 1.1, 46, 0.012, 0);
      }
      // Tar to the shins, in the pool and for as long as it clings after; strings of it pulled up as each foot lifts in the pool.
      const girth = at.girth, deep = at.height * 0.17 * coat;
      this.matrix.compose(this.at.set(at.x, 0.8 + at.ground, at.y), this.still, this.size.set(girth * 0.95, deep, girth * 0.95));
      this.boots.setMatrixAt(boots++, this.matrix);
      if (!this.detail.sheen || !inside) continue;
      for (let k = 0; k < 2 && strands < strandCap; k++) {
        const a = hash(enemy.id * 3.3 + k) * TAU + Math.sin(t / 31 + enemy.id) * 0.4;
        const pull = 0.5 + 0.5 * Math.sin(t / 7 + enemy.id * 1.9 + k * Math.PI);
        const footX = at.x + Math.cos(a) * girth * 1.25, footZ = at.y + Math.sin(a) * girth * 1.25;
        this.to.set(at.x + Math.cos(a) * girth * 0.5 - footX, deep * (1.2 + 1.6 * pull), at.y + Math.sin(a) * girth * 0.5 - footZ);
        const length = this.to.length();
        this.turn.setFromUnitVectors(UP, this.to.normalize());
        const thick = girth * (0.2 - 0.11 * pull);
        this.matrix.compose(this.at.set(footX, 1 + at.ground, footZ), this.turn, this.size.set(thick, length, thick));
        this.strands.setMatrixAt(strands++, this.matrix);
      }
      if ((this.frame + enemy.id) % 11 === 0) this.puffs.emit(at.x + (hash(enemy.id + this.frame) - 0.5) * girth, deep * 2.2 + at.ground, at.y, 0, 0, 0, 0x1c1512, 0x1c1512, this.dim, 1.5, 0.8, 16, 0.05, 0);
    }
    // Ids of enemies gone from the board are let go now and then.
    if (this.feathered.size > 0 && this.frame % 240 === 0) {
      for (const id of this.feathered) if (!state.enemies.some((enemy) => enemy.id === id)) this.feathered.delete(id);
    }
    this.feathers.count = this.plumes;
    this.feathers.instanceMatrix.needsUpdate = true;
    this.waders = boots;
    this.boots.count = boots;
    this.strands.count = strands;
    this.boots.instanceMatrix.needsUpdate = true;
    this.strands.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- each frame

  /** Place every zone, the Keg's flung pieces and the tar on those wading, for `state` at time `t` (ticks). */
  pose(state: GameState, t: number, spot: (id: number) => EnemySpot | null): void {
    const frame = ++this.frame;
    let used = 0;
    this.walled = this.blazes = this.plumes = this.wearing = 0;
    for (const zone of state.zones) {
      let view = this.zones.get(zone.id);
      if (!view) this.zones.set(zone.id, view = this.view(zone));
      view.seen = frame;
      const age = zoneAge(zone, state.tick, t);
      if (zone.type === 'tarBarrel') this.poseTar(view, zone, age, t);
      else used = this.poseFire(view, zone, age, t, used);
    }
    this.arrows.count = this.flames.count = this.cores.count = used;
    this.arrows.instanceMatrix.needsUpdate = this.flames.instanceMatrix.needsUpdate = this.cores.instanceMatrix.needsUpdate = true;
    this.wall.count = this.walled;
    this.blaze.count = this.blazeCore.count = this.blazes;
    this.wall.instanceMatrix.needsUpdate = this.blaze.instanceMatrix.needsUpdate = this.blazeCore.instanceMatrix.needsUpdate = true;
    for (const [id, view] of this.zones) {
      if (view.seen !== frame) {
        this.retire(view);
        this.zones.delete(id);
      }
    }
    this.poseArchers(state, t);
    this.poseDebris(t);
    this.wade(state, t, spot);
    this.poseWarm();
  }

  /** Test hook: what is showing. */
  counts(): { zones: number; arrows: number; flames: number; debris: number; wading: number; pools: number; barrels: number; archers: number; raise: number; dusk: number; loose: boolean; blaze: boolean; wall: number; shade: number; banners: number; feathers: number; feathered: number; sacks: number; panicking: number } {
    let pools = 0, barrels = 0, debris = 0;
    for (const view of this.zones.values()) {
      if (view.pool?.visible) pools++;
      if (view.barrel?.visible) barrels++;
    }
    for (const blast of this.blasts) if (this.debris.count > 0 && blast.born > -1e8) debris += blast.count;
    return { zones: this.zones.size, arrows: this.arrows.count, flames: this.flames.count, debris: this.debris.count > 0 ? debris : 0, wading: this.waders, pools, barrels, archers: this.shown.archers, raise: this.raise, dusk: this.dusk, loose: this.shown.loose, blaze: this.shown.blaze, wall: this.wall.count, shade: Math.max(0, ...[...this.zones.values()].map((view) => (view.shade?.visible ? view.shade.material.opacity : 0))), banners: this.poles.count, feathers: this.feathers.count, feathered: this.wearing, sacks: [...this.zones.values()].filter((view) => view.sack?.visible).length, panicking: this.scared };
  }

  /** Give back every geometry, material and picture these effects made, then take them off the board. */
  destroy(): void {
    const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
    const roots: THREE.Object3D[] = [this.debris, this.arrows, this.flames, this.cores, this.wall, this.blaze, this.blazeCore, this.boots, this.strands, this.feathers,
      this.tunics, this.heads, this.bows, this.nocked, this.lights, this.tips, this.poles, this.cloths];
    for (const view of [...this.zones.values(), ...this.spare]) roots.push(view.group, ...(view.barrel ? [view.barrel] : []), ...(view.sack ? [view.sack] : []));
    if (this.loose) roots.push(this.loose);
    for (const root of roots) {
      root.traverse((node) => {
        if (!(node instanceof THREE.Mesh || node instanceof THREE.Sprite)) return;
        geometries.add(node.geometry);
        for (const material of (Array.isArray(node.material) ? node.material : [node.material]) as THREE.Material[]) materials.add(material);
      });
      root.removeFromParent();
    }
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) {
      // The soft spots are shared and given back below; a word's own picture goes with its material.
      const map = (material as THREE.MeshBasicMaterial).map;
      if (map && map !== this.spot && map !== this.stain) map.dispose();
      material.dispose();
    }
    this.zones.clear();
    this.spare.length = 0;
    this.spot.dispose();
    this.stain.dispose();
  }
}
