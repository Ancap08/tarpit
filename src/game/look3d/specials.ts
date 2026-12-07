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
import { SPECIAL_DEFS, isTarred, type GameState, type Zone } from '../../sim';
import type { EnemySpot } from './fx';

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
}
export const DETAIL: Record<'full' | 'light', Detail> = {
  full: { puffs: 1, arrows: 24, debris: 28, emberEvery: 3, sheen: true },
  light: { puffs: 0.5, arrows: 14, debris: 12, emberEvery: 8, sheen: false },
};

/** The Keg, in ticks: the ring reaches the true radius at `ring`, the scorch holds then fades. */
export const KEG = { ring: 16, ringFade: 26, flash: 10, scorch: 420, scorchHold: 0.55, debris: 130, gravity: 0.16, blasts: 3, pieces: 32 } as const;
/** The volley: arrows leave over `spread` ticks, each flies `flight` ticks from off the board's west side, and lands within `inside` of the radius. */
export const VOLLEY = { spread: 50, flight: 26, fromX: -330, fromZ: 120, fromY: 150, apex: 70, inside: 0.9, light: 10 } as const;
/** The barrel flies `flight` ticks, the pool spreads over `spread`, loses its shine over its last `dry` ticks and fades over its last `fade` (the flat looks' 60). */
export const TAR_POOL = { flight: 16, spread: 36, dry: 150, fade: 60, fromX: -170, fromZ: 200, apex: 95 } as const;

const TAU = Math.PI * 2;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** A number in [0, 1) from a seed, the same every time. */
export function hash(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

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

export interface VolleyArrow { x: number; z: number; start: number; land: number }

/** Arrow `i` of `count` in zone `zoneId`: where it lands (from the zone's middle) and when (ticks after the cast). Spread evenly over the disc. */
export function volleyArrow(zoneId: number, i: number, count: number, radius: number, out: VolleyArrow): VolleyArrow {
  const r = radius * VOLLEY.inside * Math.sqrt((i + 0.5) / count), a = i * 2.399963 + hash(zoneId + 0.5) * TAU;
  out.x = Math.cos(a) * r;
  out.z = Math.sin(a) * r;
  out.start = i === 0 ? 0 : Math.floor(VOLLEY.spread * hash(zoneId * 13.3 + i * 7.1));
  out.land = out.start + VOLLEY.flight;
  return out;
}

/** The tip of `arrow` at `age` ticks, from the zone's middle; false before it is loosed. After it lands it stays where it struck. */
export function arrowPlace(arrow: VolleyArrow, age: number, out: { x: number; y: number; z: number }): boolean {
  if (age < arrow.start) return false;
  const u = clamp01((age - arrow.start) / VOLLEY.flight), back = 1 - u;
  out.x = arrow.x + VOLLEY.fromX * back;
  out.z = arrow.z + VOLLEY.fromZ * back;
  out.y = VOLLEY.fromY * back + VOLLEY.apex * 4 * u * back;
  return true;
}

/** The barrel at `age` ticks, from the zone's middle, until it lands at `TAR_POOL.flight`. */
export function barrelPlace(age: number, out: { x: number; y: number; z: number }): boolean {
  if (age < 0 || age >= TAR_POOL.flight) return false;
  const u = age / TAR_POOL.flight, back = 1 - u;
  out.x = TAR_POOL.fromX * back;
  out.z = TAR_POOL.fromZ * back;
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
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, from: number, to: number, gain: number, size0: number, size1: number, life: number, gravity: number, delay: number): void;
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
  // Fire.
  char?: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  light?: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  edge?: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  arrows: number;
}

const EDGE_STEPS = 56;
const FIRE = 0xff7a1a, EMBER = 0xffc35a, SOOT = 0x15110f, TAR = 0x120d0b, TAR_DRY = 0x3d342c;
const UP = new THREE.Vector3(0, 1, 0), AHEAD = new THREE.Vector3(0, 0, 1);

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

  constructor(private readonly scene: THREE.Scene, private readonly puffs: Puffer, night: boolean) {
    this.dim = night ? 0.5 : 1;
    this.debris = instanced(new THREE.BoxGeometry(1, 0.7, 1.3), new THREE.MeshLambertMaterial(), KEG.blasts * KEG.pieces);
    this.debris.castShadow = true;
    this.debris.setColorAt(0, this.colour.set(0xffffff));
    for (let i = 0; i < KEG.blasts; i++) this.blasts.push({ x: 0, z: 0, radius: 0, born: -1e9, seed: 0, count: 0 });
    // An arrow's tip is at its origin; the shaft lies behind it along -Z, with pale fletching at the far end.
    const shaft = new THREE.BoxGeometry(1.5, 1.5, 24).translate(0, 0, -12);
    this.arrows = instanced(shaft, new THREE.MeshLambertMaterial({ color: 0x4a3524, emissive: 0x2a1408 }), 2 * DETAIL.full.arrows);
    this.arrows.castShadow = true;
    const cone = new THREE.ConeGeometry(0.5, 1, 6).translate(0, 0.5, 0);
    this.flames = instanced(cone, new THREE.MeshBasicMaterial({ color: FIRE, fog: false }), 2 * DETAIL.full.arrows);
    this.cores = instanced(cone, new THREE.MeshBasicMaterial({ color: 0xffe38a, fog: false }), 2 * DETAIL.full.arrows);
    this.boots = instanced(new THREE.CylinderGeometry(0.8, 1.1, 1, 10, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x1d1612).multiplyScalar(this.dim), fog: false }), 96);
    this.strands = instanced(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x1d1612).multiplyScalar(this.dim), fog: false }), 192);
    scene.add(this.debris, this.arrows, this.flames, this.cores, this.boots, this.strands);
  }

  /** The setting changed: what is cast from now on is drawn with this much. */
  setDetail(detail: Detail): void {
    this.detail = detail;
  }

  private n(count: number): number {
    return Math.max(1, Math.round(count * this.detail.puffs));
  }

  // ---------------------------------------------------------------- the Powder Keg

  /** The Keg goes off at (x, z): everything it throws is let go here, some of it a little later. */
  keg(x: number, z: number, radius: number, t: number): void {
    const seed = x * 0.41 + z * 0.17 + t * 0.013, f = this.puffs, dim = this.dim;
    // Flash: a white-hot core and light thrown on the ground, both gone in a sixth of a second.
    f.emit(x, radius * 0.2, z, 0, 0.3, 0, 0xfffbe6, 0xffd27a, 1.7, radius * 0.5, radius * 0.16, 8, 0, 0);
    f.glow(x, z, 0xffe2a0, radius * 0.7, radius * 1.25, KEG.flash, 0.85, true, 0.2);
    f.glow(x, z, 0xff8a2a, radius * 0.9, radius * 1.1, 34, 0.45, true, 0.1);
    // The shockwave: a ring along the ground out to the true radius.
    f.ring(x, z, 0xfff0c8, radius * 0.12, radius, KEG.ringFade, 0.95);
    // The scorch, which fades over seven seconds.
    f.stain(x, z, SOOT, radius * 0.8, radius, KEG.scorch, 0.8, KEG.scorchHold);
    // The fireball: yellow to red, rising and spreading, then the darker second swell.
    for (let i = 0, count = this.n(26); i < count; i++) {
      const a = hash(seed + i * 3.1) * TAU, s = (radius / 42) * (0.25 + 0.75 * hash(seed + i * 7.7)), up = 0.6 + 2 * hash(seed + i * 1.3);
      f.emit(x + Math.cos(a) * radius * 0.1, radius * 0.14, z + Math.sin(a) * radius * 0.1, Math.cos(a) * s, up, Math.sin(a) * s, 0xfff0a8, 0xd6400c, 1.5,
        radius * (0.2 + 0.14 * hash(seed + i)), radius * 0.05, 18 + 16 * hash(seed + i * 2.2), 0.012, 0);
    }
    for (let i = 0, count = this.n(12); i < count; i++) {
      const a = hash(seed + 40 + i * 2.3) * TAU, s = (radius / 80) * hash(seed + i * 4.4);
      f.emit(x, radius * 0.18, z, Math.cos(a) * s, 0.9 + 0.7 * hash(seed + i * 6.1), Math.sin(a) * s, 0xe8701c, 0x2a1a14, 1, radius * 0.13, radius * 0.2, 22 + 10 * hash(seed + i), 0, 5 + i * 0.6);
    }
    // The smoke column: let go over the next second, rising for two more.
    for (let i = 0, count = this.n(22); i < count; i++) {
      const a = hash(seed + 80 + i * 1.9) * TAU, off = radius * 0.3 * hash(seed + i * 8.3);
      f.emit(x + Math.cos(a) * off, radius * 0.2, z + Math.sin(a) * off, 0.12 + 0.08 * hash(seed + i * 3.3), 0.55 + 0.4 * hash(seed + i * 5.9), -0.05, 0x2c2826, 0x8c8782, dim,
        radius * 0.1, radius * (0.17 + 0.1 * hash(seed + i)), 95 + 55 * hash(seed + i * 2.7), -0.001, 6 + i * 2.6);
    }
    // Dirt thrown along the ground to the edge of the blast, and sparks over it.
    for (let i = 0, count = this.n(20); i < count; i++) {
      const a = (i / count) * TAU + hash(seed + i) * 0.3, s = (radius / 24) * (0.7 + 0.3 * hash(seed + i * 2.9));
      f.emit(x + Math.cos(a) * radius * 0.15, 2.5, z + Math.sin(a) * radius * 0.15, Math.cos(a) * s, 0.35, Math.sin(a) * s, 0xb9a47c, 0x8f7c5c, dim, radius * 0.07, radius * 0.13, 22 + 8 * hash(seed + i * 1.7), 0.02, 1);
    }
    for (let i = 0, count = this.n(18); i < count; i++) {
      const a = hash(seed + 120 + i * 3.3) * TAU, s = (radius / 30) * (0.4 + 0.6 * hash(seed + i * 9.7));
      f.emit(x, 5, z, Math.cos(a) * s, 2.2 + 2.6 * hash(seed + i * 4.1), Math.sin(a) * s, 0xfff3c4, 0xff7a1a, 1.6, 2.6, 0.6, 24 + 16 * hash(seed + i), 0.13, 0);
    }
    // Flung pieces: earth, and staves and hoops of the keg.
    const blast = this.blasts[this.nextBlast], base = this.nextBlast * KEG.pieces;
    this.nextBlast = (this.nextBlast + 1) % KEG.blasts;
    blast.x = x; blast.z = z; blast.radius = radius; blast.born = t; blast.seed = seed; blast.count = Math.min(KEG.pieces, this.detail.debris);
    const tones = [0x6b5236, 0x55412b, 0x7a6244, 0x8a5a2c, 0x3a3230];
    for (let i = 0; i < KEG.pieces; i++) this.debris.setColorAt(base + i, this.colour.set(tones[Math.floor(hash(seed + i * 6.7) * tones.length)]));
    this.debris.instanceColor!.needsUpdate = true;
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
        this.matrix.compose(this.at.set(blast.x + piece.x, piece.y + s * 0.35, blast.z + piece.z), this.turn, this.size.setScalar(Math.max(0.0001, s)));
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
    let view = at < 0 ? undefined : this.spare.splice(at, 1)[0];
    if (!view) {
      const group = new THREE.Group();
      view = { id: zone.id, type: zone.type, group, seen: 0, told: -1, arrows: 0 };
      if (zone.type === 'tarBarrel') {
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
        group.add(view.pool, view.rim, ...view.sheen);
        this.scene.add(view.barrel);
      } else {
        view.char = new THREE.Mesh(this.spotGeometry, flat(SOOT, 0, this.stain));
        view.light = new THREE.Mesh(this.spotGeometry, flat(FIRE, 0, this.spot, true));
        view.edge = new THREE.Mesh(this.ringGeometry, flat(EMBER, 0, null, true));
        view.char.renderOrder = view.edge.renderOrder = 2;
        view.light.renderOrder = 3;
        view.light.position.y = 0.2;
        group.add(view.char, view.light, view.edge);
      }
      this.scene.add(group);
    }
    view.id = zone.id;
    view.told = -1;
    view.arrows = this.detail.arrows;
    view.group.visible = true;
    view.group.position.set(zone.x, 1.15, zone.y);
    if (view.pool && view.rim) {
      this.poolShape(view.pool.geometry, zone.id, 0, 1);
      this.poolShape(view.rim.geometry, zone.id, 0.93, 1);
    }
    return view;
  }

  private retire(view: ZoneView): void {
    view.group.visible = false;
    if (view.barrel) view.barrel.visible = false;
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
    view.pool!.material.color.set(TAR).lerp(this.colour.set(TAR_DRY), 1 - wet).multiplyScalar(dim);
    view.pool!.material.opacity = 0.94 * fade;
    view.rim!.material.color.set(0x3a2a1e).lerp(this.colour.set(0x5a4c40), 1 - wet).multiplyScalar(dim);
    view.rim!.material.opacity = 0.85 * fade;
    // The shine: three pale streaks that drift and breathe, gone as the tar dries.
    for (let i = 0; i < view.sheen!.length; i++) {
      const mesh = view.sheen![i], a = hash(zone.id * 3.1 + i) * TAU + Math.sin(t / 140 + i) * 0.25, d = 0.28 + 0.2 * hash(zone.id + i * 4.7);
      mesh.visible = this.detail.sheen && spread > 0.5;
      mesh.position.set(Math.cos(a) * d, 0.2, Math.sin(a) * d);
      mesh.rotation.y = a + 0.6;
      mesh.scale.set(0.42, 1, 0.11 + 0.03 * Math.sin(t / 37 + i * 2.1));
      mesh.material.opacity = (0.34 + 0.12 * Math.sin(t / 23 + i * 1.9)) * wet * fade * (0.6 + 0.4 * dim);
    }
    // The barrel comes over the board's near edge, turning, and bursts where it lands.
    const flying = barrelPlace(age, this.p);
    view.barrel!.visible = flying;
    view.barrel!.scale.setScalar(1.5);
    if (flying) {
      view.barrel!.position.set(zone.x + this.p.x, this.p.y, zone.y + this.p.z);
      view.barrel!.rotation.set(age * 0.45, 0.6, age * 0.2);
    }
    const { from, to } = this.ticks(view, age);
    for (let k = from; k <= to; k++) {
      const seed = zone.id * 31.7 + k * 0.731;
      if (k === TAR_POOL.flight) {
        // The splash: tar thrown up and out, a ring to the true edge, bits of barrel.
        f.ring(zone.x, zone.y, 0x241a14, r * 0.2, r, 22, 0.9);
        for (let i = 0, count = this.n(26); i < count; i++) {
          const a = hash(seed + i * 3.1) * TAU, s = (r / 34) * (0.3 + 0.7 * hash(seed + i * 7.7));
          f.emit(zone.x, 4, zone.y, Math.cos(a) * s, 1.2 + 2 * hash(seed + i * 1.3), Math.sin(a) * s, 0x1c1512, 0x1c1512, dim, 3 + 3 * hash(seed + i), 1, 20 + 12 * hash(seed + i * 2.1), 0.11, 0);
        }
        for (let i = 0, count = this.n(8); i < count; i++) {
          const a = hash(seed + 50 + i * 2.9) * TAU;
          f.emit(zone.x, 6, zone.y, Math.cos(a) * 1.3, 2.6 + hash(seed + i), Math.sin(a) * 1.3, 0x6a4a2c, 0x4a3420, dim, 2.6, 1.4, 34, 0.13, 0);
        }
      } else if (k > TAR_POOL.flight + TAR_POOL.spread && wet > 0 && k % 16 === 0) {
        // A bubble rises and bursts.
        const a = hash(seed) * TAU, d = r * 0.75 * Math.sqrt(hash(seed + 1.9));
        f.emit(zone.x + Math.cos(a) * d, 1.4, zone.y + Math.sin(a) * d, 0, 0.02, 0, 0x30241c, 0x4a3a2e, dim, 0.8, 3.4, 14, 0, 0);
      }
    }
  }

  private poseFire(view: ZoneView, zone: Zone, age: number, t: number, used: number): number {
    const r = zone.radius, f = this.puffs, fade = zoneFade(zone.ticksLeft), count = view.arrows;
    const { from, to } = this.ticks(view, age);
    let landed = 0;
    for (let i = 0; i < count && used < this.arrows.instanceMatrix.count; i++) {
      const arrow = volleyArrow(zone.id, i, count, r, this.arrow);
      if (!arrowPlace(arrow, age, this.p)) continue;
      const down = age >= arrow.land;
      // The shaft points the way it flies; one that has struck stays as it came in.
      arrowPlace(arrow, Math.min(age, arrow.land) - 1.5, this.q);
      this.to.set(this.p.x - this.q.x, this.p.y - this.q.y, this.p.z - this.q.z).normalize();
      this.turn.setFromUnitVectors(AHEAD, this.to);
      const x = zone.x + this.p.x, z = zone.y + this.p.z;
      this.matrix.compose(this.at.set(x, this.p.y + (down ? -2 : 0), z), this.turn, this.size.setScalar(down ? fade : 1));
      this.arrows.setMatrixAt(used, this.matrix);
      // The flame it leaves: up in a sixth of a second, flickering, down with the zone.
      const lit = down ? clamp01((age - arrow.land) / VOLLEY.light) * fade : 0;
      const flicker = (0.78 + 0.22 * Math.sin(t / 5.4 + i * 1.7)) * (0.9 + 0.1 * Math.sin(t / 2.3 + i * 0.9));
      const lean = Math.sin(t / 11 + i) * 1.2;
      this.matrix.compose(this.at.set(x + 2, 1, z - 1), this.still, this.size.set(12 * lit, Math.max(0.001, 27 * flicker * lit), 12 * lit));
      this.flames.setMatrixAt(used, this.matrix);
      // The pale heart of the flame stands a little nearer the camera, so the outer flame does not hide it.
      this.matrix.compose(this.at.set(x + 2 + lean * 0.3, 1, z + 3.5), this.still, this.size.set(7 * lit, Math.max(0.001, 17 * flicker * lit), 7 * lit));
      this.cores.setMatrixAt(used, this.matrix);
      used++;
      if (down) landed++;
      for (let k = from; k <= to; k++) {
        const seed = zone.id * 17.3 + i * 5.1 + k * 0.37;
        if (k > arrow.start && k < arrow.land) {
          // The flame it trails in flight.
          arrowPlace(arrow, k, this.q);
          f.emit(zone.x + this.q.x, this.q.y, zone.y + this.q.z, 0, 0.08, 0, 0xffe9a0, 0xff5a12, 1.5, 4.6, 0.8, 15, 0, 0);
        } else if (k === arrow.land) {
          // It strikes: a flash, sparks, a kick of dirt.
          f.emit(x, 5, z, 0, 0.3, 0, 0xfff3c4, 0xff8a2a, 1.6, 12, 2, 8, 0, 0);
          for (let s = 0, sparks = this.n(5); s < sparks; s++) {
            const a = hash(seed + s * 3.3) * TAU;
            f.emit(x, 3, z, Math.cos(a) * 0.8, 1.2 + 1.4 * hash(seed + s), Math.sin(a) * 0.8, 0xffe08a, 0xff6a1a, 1.5, 2, 0.4, 16 + 8 * hash(seed + s * 2), 0.1, 0);
          }
          f.emit(x, 2, z, 0.2, 0.25, 0, 0xb9a47c, 0x8f7c5c, this.dim, 2.5, 5, 20, 0, 0);
        }
      }
    }
    const burning = (landed / count) * fade;
    // The ground chars, glows and flickers; a thin ring marks the true edge.
    view.char!.scale.setScalar(r * 1.02);
    view.char!.material.opacity = 0.7 * burning;
    view.light!.scale.setScalar(r * 1.3);
    view.light!.material.opacity = burning * (0.5 + 0.07 * Math.sin(t / 4.1) + 0.05 * Math.sin(t / 1.7 + 2));
    view.edge!.scale.setScalar(r);
    view.edge!.material.opacity = 0.55 * fade * clamp01(age / 12) * (0.8 + 0.2 * Math.sin(t / 9));
    for (let k = from; k <= to; k++) {
      if (landed === 0 || fade < 1) break;
      const seed = zone.id * 7.9 + k * 1.37;
      if (k % this.detail.emberEvery === 0) {
        const a = hash(seed) * TAU, d = r * 0.9 * Math.sqrt(hash(seed + 2.2));
        f.emit(zone.x + Math.cos(a) * d, 4, zone.y + Math.sin(a) * d, 0.12 * (hash(seed + 3) - 0.3), 0.45 + 0.5 * hash(seed + 4), -0.04, 0xffd070, 0xff3a08, 1.6, 2.2, 0.4, 44 + 30 * hash(seed + 5), -0.002, 0);
      }
      if (k % 22 === 0) {
        const a = hash(seed + 9) * TAU, d = r * 0.6 * Math.sqrt(hash(seed + 8));
        f.emit(zone.x + Math.cos(a) * d, 14, zone.y + Math.sin(a) * d, 0.1, 0.4, -0.04, 0x2a2624, 0x77726c, this.dim, 4, 9, 80, 0, 0);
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
      if (!isTarred(enemy)) continue;
      const at = spot(enemy.id);
      if (!at || at.altitude > 0) continue;
      let inside = false;
      for (const zone of state.zones) {
        if (zone.type !== 'tarBarrel') continue;
        const reach = zone.radius * poolSpread(zoneAge(zone, state.tick, t));
        if ((at.x - zone.x) ** 2 + (at.y - zone.y) ** 2 <= reach * reach) inside = true;
      }
      if (!inside) continue;
      // Tar to the shins, and strings of it pulled up as each foot lifts.
      const girth = at.girth, deep = at.height * 0.17;
      this.matrix.compose(this.at.set(at.x, 0.8, at.y), this.still, this.size.set(girth * 0.95, deep, girth * 0.95));
      this.boots.setMatrixAt(boots++, this.matrix);
      if (!this.detail.sheen) continue;
      for (let k = 0; k < 2 && strands < strandCap; k++) {
        const a = hash(enemy.id * 3.3 + k) * TAU + Math.sin(t / 31 + enemy.id) * 0.4;
        const pull = 0.5 + 0.5 * Math.sin(t / 7 + enemy.id * 1.9 + k * Math.PI);
        const footX = at.x + Math.cos(a) * girth * 1.25, footZ = at.y + Math.sin(a) * girth * 1.25;
        this.to.set(at.x + Math.cos(a) * girth * 0.5 - footX, deep * (1.2 + 1.6 * pull), at.y + Math.sin(a) * girth * 0.5 - footZ);
        const length = this.to.length();
        this.turn.setFromUnitVectors(UP, this.to.normalize());
        const thick = girth * (0.2 - 0.11 * pull);
        this.matrix.compose(this.at.set(footX, 1, footZ), this.turn, this.size.set(thick, length, thick));
        this.strands.setMatrixAt(strands++, this.matrix);
      }
      if ((this.frame + enemy.id) % 11 === 0) this.puffs.emit(at.x + (hash(enemy.id + this.frame) - 0.5) * girth, deep * 2.2, at.y, 0, 0, 0, 0x1c1512, 0x1c1512, this.dim, 1.5, 0.8, 16, 0.05, 0);
    }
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
    for (const [id, view] of this.zones) {
      if (view.seen !== frame) {
        this.retire(view);
        this.zones.delete(id);
      }
    }
    this.poseDebris(t);
    this.wade(state, t, spot);
  }

  /** Test hook: what is showing. */
  counts(): { zones: number; arrows: number; flames: number; debris: number; wading: number; pools: number; barrels: number } {
    let pools = 0, barrels = 0, debris = 0;
    for (const view of this.zones.values()) {
      if (view.pool?.visible) pools++;
      if (view.barrel?.visible) barrels++;
    }
    for (const blast of this.blasts) if (this.debris.count > 0 && blast.born > -1e8) debris += blast.count;
    return { zones: this.zones.size, arrows: this.arrows.count, flames: this.flames.count, debris: this.debris.count > 0 ? debris : 0, wading: this.waders, pools, barrels };
  }

  destroy(): void {
    for (const view of [...this.zones.values(), ...this.spare]) {
      view.group.removeFromParent();
      view.barrel?.removeFromParent();
      view.group.traverse((node) => {
        if (node instanceof THREE.Mesh) (node.material as THREE.Material).dispose();
      });
    }
    this.zones.clear();
    this.spot.dispose();
    this.stain.dispose();
  }
}
