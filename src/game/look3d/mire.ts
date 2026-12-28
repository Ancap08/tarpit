// Mud Season's mud in the 3D look (docs/SCOPE-v5.md, "Mud Season", step 1,
// in grey): a flat dark-brown ribbon laid on the road over each mud stretch,
// with round pads at its ends and corners and two darker ruts, following the
// ground's height. Built once at the first pose: mud never changes during a
// game. No kit art. The view's destroy() disposes it with the rest of the scene.
import * as THREE from 'three';
import { mudLines, type MapDef, type Point } from '../../sim';
import { MUD_BAND, MUD_COLORS } from '../draw/mud';

/** Sim px above the ground: over the road's surface, under every figure. */
const LIFT = 0.7;
/** Sim px between the ribbon's cross-sections, so it follows raised ground. */
const STEP = 8;

/** One ribbon `width` wide along `line`, `offset` px to the side of it, as triangles. */
function ribbon(line: readonly Point[], width: number, offset: number, height: (x: number, y: number) => number, lift: number): THREE.BufferGeometry {
  const positions: number[] = [];
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len === 0) continue;
    const nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len;
    const steps = Math.max(1, Math.ceil(len / STEP));
    const edge = (t: number, side: number) => {
      const x = a.x + (b.x - a.x) * t + nx * (offset + side), y = a.y + (b.y - a.y) * t + ny * (offset + side);
      return [x, height(x, y) + lift, y];
    };
    for (let k = 0; k < steps; k++) {
      const [l0, r0, l1, r1] = [edge(k / steps, -width / 2), edge(k / steps, width / 2), edge((k + 1) / steps, -width / 2), edge((k + 1) / steps, width / 2)];
      positions.push(...l0, ...l1, ...r0, ...r0, ...l1, ...r1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function material(color: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}

export class Mire {
  readonly root = new THREE.Group();

  constructor(map: MapDef, height: (x: number, y: number) => number) {
    const band = material(MUD_COLORS.band), rut = material(MUD_COLORS.rut);
    const pad = new THREE.CircleGeometry(MUD_BAND / 2, 18).rotateX(-Math.PI / 2);
    for (const line of mudLines(map)) {
      this.add(new THREE.Mesh(ribbon(line, MUD_BAND, 0, height, LIFT), band));
      for (const side of [-7, 7]) this.add(new THREE.Mesh(ribbon(line, 3, side, height, LIFT + 0.2), rut));
      for (const p of line) {
        const disc = new THREE.Mesh(pad, band);
        disc.position.set(p.x, height(p.x, p.y) + LIFT - 0.05, p.y);
        this.add(disc);
      }
    }
  }

  private add(mesh: THREE.Mesh): void {
    mesh.receiveShadow = true;
    this.root.add(mesh);
  }
}
