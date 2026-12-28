import * as THREE from 'three';
import type { GameState } from '../../sim';
import { BRASS, DRY, FLOOD, FOAM, tideStrip } from '../draw/saltTide';
import { SURGE_TICKS, tideGate } from '../../sim/tide';

/** One strip, a pair of rails and four harbour lights. Only the fill and
 * foam clock change while water is running. Reuse buffers between waves. */
export class SaltTide {
  readonly root = new THREE.Group();
  private readonly water = new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false });
  private readonly paint = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  private readonly lamps = new THREE.MeshBasicMaterial();
  private readonly foam = new THREE.MeshBasicMaterial({ color: FOAM, side: THREE.DoubleSide });
  private readonly deck = new THREE.BufferGeometry();
  private readonly sides = new THREE.BufferGeometry();
  private readonly marks = new THREE.BufferGeometry();
  private readonly posts: THREE.Group[] = [];
  private index = -1;

  constructor() {
    const mast = new THREE.CylinderGeometry(4, 6, 18, 8);
    const light = new THREE.OctahedronGeometry(6);
    const iron = new THREE.MeshStandardMaterial({ color: 0x20314b });
    for (let i = 0; i < 4; i++) {
      const post = new THREE.Group();
      const base = new THREE.Mesh(mast, iron), gem = new THREE.Mesh(light, this.lamps);
      base.position.y = 9;
      gem.position.y = 22;
      post.add(base, gem);
      this.posts.push(post);
      this.root.add(post);
    }
    this.root.add(new THREE.Mesh(this.deck, this.water), new THREE.Mesh(this.sides, this.paint), new THREE.Mesh(this.marks, this.foam));
  }

  update(state: GameState) {
    const gate = tideGate(state)!;
    if (this.index !== gate.index) {
      this.index = gate.index;
      const { points } = tideStrip(state);
      const end = points.length - 1;
      for (const [i, post] of this.posts.entries()) {
        const p = points[i < 2 ? 0 : end], side = i % 2 ? -1 : 1;
        post.position.set(p.x + side * 15 * p.nx, 0, p.y + side * 15 * p.ny);
      }
      const fill = (geo: THREE.BufferGeometry, offsets: number[], half: number, h: number, skip = 1) => {
        const vertices: number[] = [];
        for (const offset of offsets) for (let i = 1; i <= end; i += skip) {
          const at = (j: number, k: number) => {
            const p = points[j], d = offset + k * half;
            return [p.x + p.nx * d, h, p.y + p.ny * d];
          };
          vertices.push(...at(i - 1, -1), ...at(i, -1), ...at(i, 1), ...at(i, 1), ...at(i - 1, 1), ...at(i - 1, -1));
        }
        const attr = geo.getAttribute('position');
        if (!attr) geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
        else {
          attr.array.set(vertices);
          attr.needsUpdate = true;
        }
        geo.computeBoundingSphere();
      };
      fill(this.deck, [0], 15, 0.8);
      fill(this.sides, [-15, 15], 1.7, 1.1);
      fill(this.marks, [0], 7, 1.2, 3);
    }
    this.water.color.setHex(gate.remaining ? FLOOD : DRY);
    this.water.opacity = gate.remaining ? 0.84 : 0.28;
    this.paint.color.setHex(gate.remaining ? FOAM : DRY);
    this.lamps.color.setHex(gate.remaining ? FOAM : BRASS);
    this.marks.setDrawRange(0, 6 * Math.ceil(11 * gate.remaining / SURGE_TICKS));
  }
}
