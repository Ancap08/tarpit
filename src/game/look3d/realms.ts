import * as THREE from 'three';
import type { GameState } from '../../sim/types';
import { positionAlongPath, trailPointAt } from '../../sim/map';
import { available, engine, hot, king, mechanisms, worksCells } from '../../sim/works';
import { cellCenter } from '../../sim/grid';
import { skyRealm, terrain } from '../draw/realmPalette';

// Each prop is a small arrangement of coloured instances. Geometry, material,
// and transforms are retained. Empty machines never allocate on older boards.
type Part = 'box' | 'rock' | 'cone' | 'drum' | 'ring' | 'light' | 'line';
type Batch = THREE.InstancedMesh<THREE.BufferGeometry, THREE.Material>;
const bronze = 0xc1773b, iron = 0x25263f, ivory = 0xfff0c7, gold = 0xffcb52;
const signals = [0xff6955, 0xffd44c, 0x56ecff];

export class Realms {
  readonly root = new THREE.Group();
  private readonly batches: Record<Part, Batch>;
  private last = '';
  private readonly at = new THREE.Object3D();
  private readonly colour = new THREE.Color();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly dir = new THREE.Vector3();

  constructor() {
    const shaded = new THREE.MeshStandardMaterial({ flatShading: true });
    const glow = new THREE.MeshBasicMaterial();
    const make = (geometry: THREE.BufferGeometry, count: number, material: THREE.Material = shaded) => {
      const mesh = new THREE.InstancedMesh(geometry, material, count);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.root.add(mesh);
      return mesh;
    };
    this.batches = {
      box: make(new THREE.BoxGeometry(), 140),
      rock: make(new THREE.IcosahedronGeometry(1, 0), 160),
      cone: make(new THREE.CylinderGeometry(0.08, 1, 1, 6), 98),
      drum: make(new THREE.CylinderGeometry(1, 1, 1, 10), 84),
      ring: make(new THREE.TorusGeometry(1, 0.09, 4, 24), 32, glow),
      light: make(new THREE.BoxGeometry(), 110, glow),
      line: make(new THREE.CylinderGeometry(1, 1, 1, 5), 86, glow),
    };
  }

  private put(part: Part, colour: number) {
    const mesh = this.batches[part];
    if (mesh.count >= mesh.instanceMatrix.count) return;
    this.at.updateMatrix();
    mesh.setMatrixAt(mesh.count, this.at.matrix);
    mesh.setColorAt(mesh.count++, this.colour.setHex(colour));
  }

  private shape(part: Part, c: number, x: number, y: number, z: number, w: number, h: number, d: number, turn = 0, tilt = 0, roll = 0) {
    this.at.position.set(x, y, z);
    this.at.rotation.set(tilt, turn, roll);
    this.at.scale.set(w, h, d);
    this.put(part, c);
  }

  private wire(c: number, x: number, h: number, z: number, u: number, k: number, v: number, thickness = 0.95) {
    const delta = this.dir.set(u - x, k - h, v - z);
    this.at.position.set((u + x) / 2, (k + h) / 2, (v + z) / 2);
    this.at.scale.set(thickness, delta.length(), thickness);
    this.at.quaternion.setFromUnitVectors(this.up, delta.normalize());
    this.put('line', c);
  }

  update(s: GameState, motion: boolean) {
    const { kind, rank, marks } = s.map.works!;
    const action = engine(s);
    const key = [s.phase, s.wave, Math.floor(s.tick / 3), action?.used, action?.fired, motion].join(':');
    if (key === this.last) return;
    this.last = key;
    const batches = Object.values(this.batches);
    for (const mesh of batches) mesh.count = 0;
    const t = motion ? s.tick / 60 : 0;
    const [, seam, edge, , fire, trim] = terrain[kind];
    const sky = skyRealm(kind);
    // A skyline beyond the playable cells. Leave the approach and exit clear.
    for (let j = 0; j < 28; j++) {
      const x = (j % 14) * 86 - 72, z = j < 14 ? -95 : 575;
      const a = j * 7.71 + rank;
      if (sky) {
        const drift = Math.sin(t * 0.3 + a) * 13;
        for (let k = 0; k < 3; k++) {
          this.shape('rock', k ? 0xfff8ea : 0xb3dffa, x + k * 26 + drift, 11 + 12 * Math.cos(a + k), z + 20 * Math.sin(a + k), 46, 28 + 12 * Math.sin(a), 46);
        }
        if (j % 4 === 1) {
          this.shape('cone', edge, x, 44, z, 40, 70, 39, 0, Math.PI);
          this.shape('drum', seam, x, 80, z, 40, 7, 40);
          const h = kind === 'bell' ? 57 : 27;
          this.shape('box', ivory, x, 80 + h / 2, z, 24, h, 23);
          this.shape('cone', fire, x, 93 + h, z, 21, 29, 21);
          if (kind === 'kite') {
            // Windmills lean into a steady crosswind above the cloud layer.
            for (let blade = 0; blade < 4; blade++) {
              const spin = blade * Math.PI / 2 + t * 0.6 + a;
              this.shape('box', blade % 2 ? fire : trim, x - 16 * Math.sin(spin), 106 + 16 * Math.cos(spin), z + 20, 7, 32, 3, 0, 0, spin);
            }
            this.shape('rock', bronze, x, 106, z + 23, 6, 6, 5);
          } else if (kind === 'bell') {
            this.shape('box', edge, x, 120, z + 12, 16, 24, 2);
            this.shape('cone', gold, x, 120, z + 14, 8, 16, 6, 0, 0, 0.2 * Math.sin(t + a));
            this.shape('light', trim, x, 95, z + 12, 4, 12, 2);
          } else {
            for (const side of [-1, 1]) {
              this.shape('drum', ivory, x + side * 21, 94, z, 9, 32, 9);
              this.shape('cone', gold, x + side * 21, 118, z, 11, 20, 11);
            }
            this.shape('box', fire, x + 10, 136, z, 20, 12, 2);
            this.shape('drum', gold, x, 135, z, 1.6, 20, 1.6);
          }
        }
      } else {
        this.shape('rock', edge, x, 9, z, 74, 45 + Math.sin(a) * 30, 59, a);
        for (let k = 0; k < 3; k++) {
          const height = 50 + 34 * Math.cos(a + k);
          this.shape('cone', k === 1 ? fire : seam, x + 24 * k, height / 2, z, 17, height, 17, a, 0.25, (k - 1) * 0.32);
        }
        if (kind === 'foundry' && j % 3 === 2) {
          this.shape('drum', iron, x, 43, z, 16, 86, 16);
          this.shape('light', trim, x, 79, z, 33, 5, 33);
        }
      }
    }

    const sockets = mechanisms(kind, rank);
    const anyNet = sockets.some(i => hot(s, i, 300));
    for (const [i, cell] of worksCells.entries()) {
      const { x, y: z } = cellCenter(cell);
      const colour = signals[i];
      const ready = available(s, i);
      const lit = hot(s, i, kind === 'kite' ? 300 : kind === 'foundry' ? 360 : 42);
      const target = positionAlongPath(s.map, marks[i]);
      const active = sockets.includes(i);
      const cut = !!(action && (action.used & (1 << i)));
      this.shape('drum', edge, x, 4, z, 44, 9, 44);
      this.shape('drum', sky ? ivory : bronze, x, 10, z, 37, 5, 37);
      // Sealed wells have a grate instead of a second, untappable machine.
      if (!active && !(kind === 'powder' && rank >= 5 && i === 1)) {
        this.shape('drum', edge, x, 13, z, 29, 3, 29);
        for (let d = -18; d <= 18; d += 9) {
          this.shape('box', sky ? gold : iron, x + d, 16, z, 4, 3, 2 * Math.sqrt(810 - d * d));
        }
        continue;
      }
      this.shape('ring', lit ? ivory : ready ? colour : 0x78675b, x, 14, z, 34, 34, 5, 0, Math.PI / 2);
      if (kind !== 'kite') {
        this.shape('ring', colour, target.x, 4, target.y, 21, 21, 6, 0, Math.PI / 2);
        for (let a = 0; a < 4; a++) {
          const f = 0.14 + a / 5;
          this.shape('light', colour, x + (target.x - x) * f, 4, z + (target.y - z) * f, 4, 2, 4);
        }
      }
      if (kind === 'powder') {
        for (const offset of [-15, 0, 15]) {
          this.shape('drum', offset ? 0xbf3024 : fire, x + offset, 27, z, 8, 30, 8);
          this.shape('drum', iron, x + offset, 31, z, 8.5, 5, 8.5);
        }
        this.wire(iron, x, 41, z, x + 10, 53, z, 2);
        this.shape('rock', ready ? trim : iron, x + 10, 53, z, 6, 6, 6);
        if (lit) {
          const job = action!.jobs.filter(j => j.index === i && j.tick <= s.tick).at(-1)!;
          const f = (s.tick - job.tick) / 42;
          this.shape('ring', trim, target.x, 9, target.y, 20 + f * 65, 20 + f * 65, 6, 0, Math.PI / 2);
          for (let j = 0; j < 10; j++) this.shape('rock', j % 2 ? fire : trim,
            target.x + Math.cos(j * 2.4) * 58 * f, 8 + Math.sin(Math.PI * f) * 53, target.y + Math.sin(j * 2.4) * 58 * f, 6, 9, 6);
        }
      } else if (kind === 'cart') {
        for (const off of [-19, 19]) this.shape('box', iron, x + off, 31, z, 7, 38, 8);
        this.shape('drum', bronze, x, 37, z, 16, 40, 16, 0, 0, Math.PI / 2);
        for (let j = 0; j < 4; j++) this.shape('box', trim, x, 37, z + 18, 36, 3, 3, 0, 0, j * Math.PI / 4 + (action?.cart ? t * 3 : 0));
        if (active && !action) this.wire(iron, x, 52, z, target.x, 7, target.y);
      } else if (kind === 'foundry') {
        this.shape('box', iron, x, 34, z, 45, 42, 36);
        this.shape('light', lit ? 0x8bfbff : fire, x, 31, z + 19, 32, 18, 2);
        for (const dx of [-14, 14]) {
          this.shape('drum', bronze, x + dx, 59, z, 8, 24, 8);
          this.shape('drum', lit ? 0xa6ffff : gold, x + dx, 71, z, 9, 4, 9);
          for (let k = 0; k < 4; k++) {
            const f = (t * 0.8 + k / 4) % 1;
            this.shape('rock', lit ? ivory : 0x796572, x + dx + 7 * f, 73 + 44 * f, z, 4 + f * 7, 5, 6);
          }
        }
        if (active) for (const dx of [-22, 22]) this.shape('box', lit ? 0x8bfbff : fire, target.x + dx, 10, target.y, 4, 16, 4);
      } else if (kind === 'kite') {
        this.shape('drum', iron, x, 27, z, 9, 30, 9);
        const loft = anyNet ? 34 : 98 + 7 * Math.cos(t * 1.5 + i);
        const kx = x + 18 * Math.sin(t + i);
        this.wire(iron, x, 30, z, kx, loft, z - 8);
        this.shape('box', colour, kx, loft, z - 8, 27, 34, 3, Math.PI / 4, -0.45, 0.78);
        this.shape('light', ivory, kx, loft, z - 5, 3, 34, 3, Math.PI / 4, -0.45, 0.78);
        if (anyNet && i === sockets[0]) this.wire(trim, 176, 19, z, 752, 19, z);
      } else if (kind === 'bell') {
        for (const dx of [-19, 19]) this.shape('box', 0x6a344a, x + dx, 36, z, 7, 51, 9);
        this.shape('cone', edge, x, 65, z, 36, 30, 33);
        this.shape('cone', gold, x, 41, z, 20, 28, 20, 0, 0, lit ? Math.sin(t * 18) * 0.55 : 0);
        this.shape('drum', bronze, x, 28, z, 22, 5, 22);
        if (lit) for (let j = 0; j < 9; j++) {
          const f = (s.tick - action!.fired) / 42;
          const cx = x + (target.x - x) * f + Math.cos(j * 7) * 42;
          const cz = z + (target.y - z) * f + Math.sin(j * 3) * 41;
          for (const side of [-1, 1]) this.shape('light', ivory, cx + side * 6, 32, cz, 13, 2, 4, 0, 0, side * Math.cos(j + t * 20));
        }
      } else {
        this.shape('drum', edge, x, 34, z, 7, 47, 7);
        this.shape('box', cut ? iron : colour, x + 10, 51, z, 24, 15, 4);
        this.shape('cone', gold, x, 64, z, 7, 13, 7);
      }
    }

    if (action?.cart) {
      const p = trailPointAt(s.map, Math.max(0, action.cart.position));
      this.shape('box', bronze, p.x, 17, p.y, 40, 19, 27, -p.angle);
      for (const dx of [-10, 0, 10]) this.shape('rock', trim, p.x + dx, 29, p.y, 9, 9, 10);
      for (const side of [-1, 1]) this.shape('drum', iron, p.x + side * 12, 8, p.y, 8, 31, 8, -p.angle, Math.PI / 2);
    }
    for (const e of s.enemies) {
      if (kind === 'foundry' && e.plates) {
        const p = positionAlongPath(s.map, e.distance);
        this.shape('light', e.plates === 1 ? bronze : trim, p.x, 34, p.y, 12, 4, 5);
      }
      if (kind !== 'palace' || !king(e)) continue;
      const { x, y: z } = positionAlongPath(s.map, e.distance);
      const y = 38 + 2 * Math.sin(t * 5);
      // Articulated brass feet follow the palace along the road.
      for (const dx of [-16, 16]) for (const dz of [-12, 12]) {
        const stride = t * 7 + (dx * dz < 0 ? Math.PI : 0);
        const lift = 8 * Math.max(0, Math.sin(stride));
        const foot = x + dx + 8 * Math.cos(stride);
        this.wire(bronze, x + dx, y - 12, z + dz, foot, lift + 4, z + dz, 3);
        this.shape('box', iron, foot, lift + 4, z + dz, 14, 6, 9);
      }
      this.shape('box', ivory, x, y, z, 49, 26, 34);
      this.shape('box', gold, x, y - 14, z, 55, 5, 39);
      for (const dx of [-22, 0, 22]) {
        const h = dx ? 12 : 25;
        this.shape('drum', ivory, x + dx, y + h, z, 9, 26, 9);
        this.shape('cone', fire, x + dx, y + h + 20, z, 12, 20, 12);
        this.shape('light', edge, x + dx, y + h + 4, z + 9, 4, 8, 2);
      }
      worksCells.forEach((c, i) => {
        if ((action?.used ?? 0) & (1 << i)) return;
        const mast = cellCenter(c);
        this.wire(signals[i], x, y, z, mast.x, 54, mast.y, available(s, i) ? 2.1 : 0.7);
      });
    }
    for (const mesh of batches) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
}
