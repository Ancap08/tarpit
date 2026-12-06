// Milestone 63: smoke from the town's roofs. A few soft puffs to a roof,
// all of them one instanced mesh of flat cards turned to the camera (which
// never moves): one draw. A puff swells as it rises and shrinks away to
// nothing at the top, so no card needs a transparency of its own.
import * as THREE from 'three';

const PUFFS = 5;
/** Ticks for a puff to rise and go. */
const LIFE = 420;
const RISE = 46;
const DRIFT = 20;

export class Smoke {
  readonly mesh: THREE.InstancedMesh;
  private readonly matrix = new THREE.Matrix4();
  private readonly at = new THREE.Vector3();
  private readonly size = new THREE.Vector3();

  /** `roofs` are where smoke leaves each roof, in the scene's own axes. `facing` is the camera's turn. */
  constructor(private readonly roofs: readonly { x: number; y: number; z: number }[], private readonly facing: THREE.Quaternion, night: boolean) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const pen = canvas.getContext('2d')!;
    const fade = pen.createRadialGradient(32, 32, 2, 32, 32, 32);
    const tone = night ? '150,160,185' : '236,232,222';
    fade.addColorStop(0, `rgba(${tone},0.5)`);
    fade.addColorStop(0.6, `rgba(${tone},0.26)`);
    fade.addColorStop(1, `rgba(${tone},0)`);
    pen.fillStyle = fade;
    pen.fillRect(0, 0, 64, 64);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }), roofs.length * PUFFS);
    this.mesh.renderOrder = 2;
    this.mesh.frustumCulled = false;
    this.pose(0);
  }

  /** Place every puff for sim time `ticks`. */
  pose(ticks: number): void {
    let i = 0;
    for (const [r, roof] of this.roofs.entries()) {
      for (let p = 0; p < PUFFS; p++) {
        const age = (((ticks / LIFE + p / PUFFS + r * 0.37) % 1) + 1) % 1;
        const swell = Math.sin(Math.PI * Math.min(1, age * 1.15)) * (3 + age * 9);
        this.at.set(roof.x + DRIFT * age * age + Math.sin(age * 9 + p) * 1.5, roof.y + RISE * age, roof.z - DRIFT * 0.4 * age * age);
        this.mesh.setMatrixAt(i++, this.matrix.compose(this.at, this.facing, this.size.setScalar(Math.max(swell, 0.001))));
      }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
