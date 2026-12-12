// Citadel finishing batch, step F3: level 31's moving water, glow and spray
// (ambience.ts) on an upper tier, wherever that tier has water or fire
// (tierLook.ts): a stream down the ravine its water runs in, with its fall from
// the cliff at the ravine's head, foam along both banks and round the fall's
// foot, and spray off it; a flame in each brazier on the wall's walk, with the
// warm patches it throws on the walk and on the wall's outer face. The same
// groups, materials, timing (sim ticks), shedding (shedOf) and `?fxoff=`
// switch as level 31's; a tier without water has no stream, fall, foam or
// spray, one without fire no flames or patches (each such group is an empty
// mesh, so the switches and the cost counts read the same on every board).
import * as THREE from 'three';
import { CELL, TIER_HEIGHTS } from '../../../sim';
import type { Model } from '../assets';
import { Water } from '../water';
import {
  coalsOf, discCard, FALL_REACH, FALL_SPEED, fallPicture, FLAME, flameGeometry, flickers, FOAM_REACH, foamPicture, GLOW, GROUPS,
  groupCoverage, PUFF_LIFE, PUFFS, softDisc, STREAM, type AmbienceState, type Coverage, type Flicker, type Group, type Shed,
} from './ambience';
import type { Stream } from './tierLook';

/** The water's surface over the ravine's floor (as level 31's, ambience.ts SURFACE). */
export const TIER_SURFACE = TIER_HEIGHTS.ravine + 1.2;
/** The fall: its width at the lip and at the foot, how far out from the cliff it lands, rows and columns. */
const FALL = { width: [22, 40] as const, out: 26, rows: 9, cols: 5 };
/** Foam's reach out from the bank. */
const FOAM_BANK = 13;
/** How far in from the ravine's walls the water's edge lies. */
const INSET = 10;

/** A fall from `lip` (its top `top` px high) down the cliff's face, south, to the water. */
function fallGeometry(lip: { x: number; y: number }, top: number): THREE.BufferGeometry {
  const positions: number[] = [], uvs: number[] = [], colours: number[] = [], index: number[] = [];
  const { rows, cols } = FALL;
  let run = 0, last: { o: number; h: number } | null = null;
  for (let i = 0; i <= rows; i++) {
    const t = i / rows, h = top + (TIER_SURFACE - top) * t, o = 2 + (FALL.out - 2) * Math.pow(t, 0.55);
    if (last) run += Math.hypot(o - last.o, h - last.h);
    last = { o, h };
    const w = FALL.width[0] + (FALL.width[1] - FALL.width[0]) * t;
    const tone = t < 0.18 ? [0.6, 0.72, 0.76] : t < 0.3 ? [0.76, 0.84, 0.86] : [0.9, 0.94, 0.95];
    for (let j = 0; j <= cols; j++) {
      const a = (j / cols) * 2 - 1, bulge = 0.22 * w * (1 - a * a) * (0.4 + 0.6 * t);
      positions.push(lip.x + (a * w) / 2, h, lip.y + o + bulge);
      uvs.push(j / cols, run / FALL_REACH);
      const shade = 0.72 + 0.28 * (1 - a * a);
      colours.push(...tone.map((c) => c * shade));
      if (i && j) {
        const c = i * (cols + 1) + j, b = c - cols - 1;
        index.push(b - 1, c - 1, b, b, c - 1, c);
      }
    }
  }
  // The culvert or the cleft it leaves: a dark arch on the face round the fall's top.
  const first = positions.length / 3, arch = 13, rise = 16;
  const at = (u: number, v: number) => {
    positions.push(lip.x + u, top - 3 + v, lip.y + 0.6);
    uvs.push(0.5, 0);
    colours.push(0.02, 0.025, 0.03);
  };
  at(0, 0);
  for (let k = 0; k <= 8; k++) {
    const angle = Math.PI - (k / 8) * Math.PI;
    at(Math.cos(angle) * arch, Math.max(0, Math.sin(angle) * rise));
  }
  for (let k = 1; k <= 8; k++) index.push(first, first + k, first + k + 1);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return geometry;
}

/** Foam: a band out from each bank down the stream, and a ring where the fall lands. u out from the rock, v down. */
function foamGeometry(stream: Stream, foot: { x: number; y: number }): THREE.BufferGeometry {
  const positions: number[] = [], uvs: number[] = [], index: number[] = [];
  const strip = (inner: { x: number; y: number }[], outer: { x: number; y: number }[], lift: number) => {
    const first = positions.length / 3;
    inner.forEach((p, i) => {
      for (const [q, u] of [[p, 0], [outer[i], 1]] as const) {
        positions.push(q.x, TIER_SURFACE + lift, q.y);
        uvs.push(u, q.y / FOAM_REACH);
      }
      if (i) {
        const a = first + (i - 1) * 2;
        index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    });
  };
  const steps = 40;
  for (const [x, side] of [[stream.x0 + INSET, 1], [stream.x1 - INSET, -1]] as const) {
    const inner = [], outer = [];
    for (let k = 0; k <= steps; k++) {
      const y = stream.y0 + ((stream.y1 - stream.y0) * k) / steps;
      const reach = FOAM_BANK * (0.75 + 0.35 * Math.sin(y * 0.031) + 0.2 * Math.sin(y * 0.083 + 1.3));
      inner.push({ x: x - side * 4, y });
      outer.push({ x: x + side * reach, y });
    }
    strip(inner, outer, 0.3);
  }
  const pool = [];
  for (let k = 0; k <= 16; k++) {
    const a = (k / 16) * Math.PI * 2, r = 1 + 0.18 * Math.sin(a * 3 + 1);
    pool.push({ x: foot.x + Math.cos(a) * 6 * r, y: foot.y + Math.sin(a) * 6 * r }, { x: foot.x + Math.cos(a) * 28 * r, y: foot.y + Math.sin(a) * 28 * r });
  }
  strip(pool.filter((_, i) => i % 2 === 0), pool.filter((_, i) => i % 2 === 1), 0.4);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return geometry;
}

/** A mesh with nothing in it, for a group the tier has none of. */
function none(name: string): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
  mesh.name = name;
  mesh.visible = false;
  return mesh;
}

export interface TierAmbiencePlan {
  /** The ravine the water runs down and the height its fall leaves the cliff at; undefined: no water. */
  stream?: Stream & { top: number };
  /** The braziers on the wall's walk (their foot, sim px, and the stone's height); empty: no fire. */
  braziers: readonly { x: number; y: number; h: number }[];
  /** The wall's outer face (board y) the braziers light, below the walk. */
  face: number;
}

export class TierAmbience {
  readonly root = new THREE.Group();
  readonly water: Water | null;
  private readonly meshes: Record<Group, THREE.Mesh>;
  private readonly foamMap: THREE.CanvasTexture | null = null;
  private readonly fallMap: THREE.CanvasTexture | null = null;
  private readonly flicker: Flicker = { uTicks: { value: 0 }, uFlicker: { value: 1 } };
  private readonly source: { x: number; y: number } | null = null;
  private shed: Shed[] = [];
  private foamDrift = 0;
  private fallDrift = 0;
  private readonly matrix = new THREE.Matrix4();
  private readonly at = new THREE.Vector3();
  private readonly size = new THREE.Vector3();
  private readonly tone = new THREE.Color();

  /** As level 31's (CitadelAmbience): `facing` turns the spray's cards; `moving` lets the flames flicker and the spray rise. */
  constructor(plan: TierAmbiencePlan, kit: Model, private readonly facing: THREE.Quaternion, private readonly moving: boolean,
    private readonly off: ReadonlySet<Group> = new Set()) {
    this.root.name = 'citadel-ambience';
    const m: Partial<Record<Group, THREE.Mesh>> = {};
    const stream = plan.stream;
    if (stream) {
      const lip = { x: (stream.x0 + stream.x1) / 2, y: stream.lip }, foot = { x: lip.x, y: lip.y + FALL.out };
      this.water = new Water([{ left: stream.x0 + INSET, right: stream.x1 - INSET, top: stream.y0, bottom: stream.y1, roundTop: false, roundBottom: false, radius: 0 }], STREAM);
      this.water.mesh.name = 'citadel-stream';
      this.water.mesh.position.y = TIER_SURFACE - 0.8;
      this.water.mesh.renderOrder = 1;
      m.stream = this.water.mesh;
      this.foamMap = new THREE.CanvasTexture(foamPicture());
      this.foamMap.colorSpace = THREE.SRGBColorSpace;
      this.foamMap.wrapT = THREE.RepeatWrapping;
      m.foam = new THREE.Mesh(foamGeometry(stream, foot), new THREE.MeshBasicMaterial({ map: this.foamMap, transparent: true, depthWrite: false, color: 0xb4c6c7 }));
      m.foam.name = 'citadel-foam';
      m.foam.renderOrder = 1.2;
      this.fallMap = new THREE.CanvasTexture(fallPicture());
      this.fallMap.colorSpace = THREE.SRGBColorSpace;
      this.fallMap.wrapT = THREE.RepeatWrapping;
      m.fall = new THREE.Mesh(fallGeometry(lip, stream.top), new THREE.MeshBasicMaterial({ map: this.fallMap, vertexColors: true, side: THREE.DoubleSide }));
      m.fall.name = 'citadel-fall';
      this.source = { x: foot.x, y: foot.y - 6 };
      const spray = new THREE.InstancedMesh(discCard(2, 0.88), new THREE.MeshBasicMaterial({
        map: softDisc([[0, 0.55], [0.5, 0.25], [1, 0]]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0x7d9396,
      }), PUFFS);
      spray.name = 'citadel-spray';
      spray.renderOrder = 2;
      spray.frustumCulled = false;
      spray.visible = moving;
      m.spray = spray;
    } else {
      this.water = null;
    }
    if (plan.braziers.length) {
      // A flame in each brazier's coal, where the kit's brazier has it.
      const coals = coalsOf(kit.pieces.get('Brazier')!.geometry as THREE.BufferGeometry);
      const lit = plan.braziers.flatMap((b) => coals.map((c) => ({ x: b.x + c.x * CELL, y: b.y + c.z * CELL, h: b.h + c.y * CELL, base: b.h })));
      const phases = new Float32Array(lit.map((_, i) => (i * 0.618034) % 1));
      const flameMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });
      flickers(flameMaterial, this.flicker, true, 'citadel-flame');
      const flames = new THREE.InstancedMesh(flameGeometry(), flameMaterial, lit.length);
      flames.name = 'citadel-flames';
      const up = new THREE.Quaternion();
      lit.forEach((f, i) => flames.setMatrixAt(i, this.matrix.compose(this.at.set(f.x, f.h - 1, f.y), up, this.size.set(FLAME.radius, FLAME.height, FLAME.radius))));
      flames.geometry.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
      flames.computeBoundingSphere();
      m.flames = flames;
      // Each flame's patch on the walk, and one on the wall's outer face below it, looking south.
      const flat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
      const patches: { m: THREE.Matrix4; phase: number }[] = [];
      lit.forEach((f, i) => {
        patches.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(f.x, f.base + 0.6, f.y), flat, new THREE.Vector3(GLOW.walk, GLOW.walk, 1)), phase: phases[i] });
        patches.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(f.x, f.h - 15, plan.face + 1.2), new THREE.Quaternion(),
          new THREE.Vector3(GLOW.face, GLOW.face * 1.2, 1)), phase: phases[i] });
      });
      const glowMaterial = new THREE.MeshBasicMaterial({
        map: softDisc([[0, 1], [0.35, 0.55], [1, 0]]), color: GLOW.colour, transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      });
      flickers(glowMaterial, this.flicker, false, 'citadel-glow');
      const glow = new THREE.InstancedMesh(discCard(1), glowMaterial, patches.length);
      glow.name = 'citadel-glow';
      patches.forEach((p, i) => glow.setMatrixAt(i, p.m));
      glow.geometry.setAttribute('aPhase', new THREE.InstancedBufferAttribute(new Float32Array(patches.map((p) => p.phase)), 1));
      glow.computeBoundingSphere();
      glow.renderOrder = 2;
      m.patches = glow;
    }
    this.meshes = {
      stream: m.stream ?? none('citadel-stream'), fall: m.fall ?? none('citadel-fall'), foam: m.foam ?? none('citadel-foam'),
      spray: m.spray ?? none('citadel-spray'), flames: m.flames ?? none('citadel-flames'), patches: m.patches ?? none('citadel-glow'),
    };
    for (const g of GROUPS) {
      const mesh = this.meshes[g];
      mesh.castShadow = false;
      this.root.add(mesh);
      if (off.has(g)) mesh.visible = false;
    }
    if (this.water) this.water.mesh.receiveShadow = true;
    this.pose(0);
  }

  /** Whether the tier has the group at all. */
  private has(g: Group): boolean {
    return this.meshes[g].geometry.getAttribute('position') !== undefined;
  }

  get groupsOff(): Group[] {
    return GROUPS.filter((g) => this.off.has(g));
  }

  coverage(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): Record<Group, Coverage> & { screen: number; rest: Coverage } {
    return groupCoverage((g) => this.meshes[g], renderer, scene, camera);
  }

  setShed(shed: readonly Shed[]): void {
    this.shed = [...shed];
    if (this.has('spray')) this.meshes.spray.visible = this.moving && !this.shed.includes('spray') && !this.off.has('spray');
    this.flicker.uFlicker.value = this.moving && !this.shed.includes('flicker') ? 1 : 0;
  }

  pose(ticks: number): void {
    this.water?.flow(ticks);
    if (this.foamMap) {
      if (!this.shed.includes('foam')) this.foamDrift = ticks * STREAM.flow;
      this.foamMap.offset.y = -((this.foamDrift / FOAM_REACH) % 1);
    }
    if (this.fallMap) {
      this.fallDrift = ticks * FALL_SPEED;
      this.fallMap.offset.y = -((this.fallDrift / FALL_REACH) % 1);
    }
    this.flicker.uTicks.value = ticks % 100_000;
    const spray = this.meshes.spray;
    if (!(spray instanceof THREE.InstancedMesh) || !spray.visible || !this.source) return;
    for (let p = 0; p < PUFFS; p++) {
      const age = (((ticks / PUFF_LIFE + p / PUFFS) % 1) + 1) % 1;
      const swell = Math.sin(Math.PI * age) * (4 + age * 7) * 2.2, wobble = Math.sin(p * 2.3) * 5 * 2.2;
      this.at.set(this.source.x + wobble, TIER_SURFACE + 2 + 64 * age * (1.1 - age * 0.5), this.source.y + age * 10);
      spray.setMatrixAt(p, this.matrix.compose(this.at, this.facing, this.size.setScalar(Math.max(swell, 0.001))));
      spray.setColorAt(p, this.tone.setScalar(Math.sin(Math.PI * age) * 0.9));
    }
    spray.instanceMatrix.needsUpdate = true;
    if (spray.instanceColor) spray.instanceColor.needsUpdate = true;
  }

  state(): AmbienceState {
    const count = (g: Group) => (this.has(g) && this.meshes[g] instanceof THREE.InstancedMesh ? (this.meshes[g] as THREE.InstancedMesh).count : 0);
    return {
      water: this.water?.drift ?? 0,
      fall: this.fallDrift,
      foam: this.foamDrift,
      spray: this.has('spray') && this.meshes.spray.visible ? count('spray') : 0,
      flames: count('flames'),
      patches: count('patches'),
      flicker: this.has('flames') && this.flicker.uFlicker.value > 0,
      shed: [...this.shed],
      off: this.groupsOff,
    };
  }

  /** What the tier has of each group (for the tests: present where the tier has water or fire, absent otherwise). */
  groups(): Record<Group, boolean> {
    return Object.fromEntries(GROUPS.map((g) => [g, this.has(g)])) as Record<Group, boolean>;
  }

  get standing(): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    if (this.has('flames')) out.push(this.meshes.flames);
    if (this.has('fall')) out.push(this.meshes.fall);
    const spray = this.meshes.spray;
    if (this.has('spray') && spray.visible && spray instanceof THREE.InstancedMesh) {
      spray.computeBoundingSphere();
      out.push(spray);
    }
    return out;
  }
}
