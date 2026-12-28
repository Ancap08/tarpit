import * as THREE from 'three';
import { cellCenter, type GameState } from '../../sim';
import { burning, focus, lights } from '../../sim/beacons';

export class Headlands {
  readonly root = new THREE.Group();
  private readonly lamps: { lens: THREE.MeshBasicMaterial; beam: THREE.Mesh; bank: THREE.Group }[] = [];

  constructor(state: GameState) {
    const radius = state.level!.fog!;
    const paint = (color: number) => new THREE.MeshStandardMaterial({ color, flatShading: true });
    const chalk = paint(0xfff3d6), red = paint(0xfa3939), iron = paint(0x19273e);
    const veil = new THREE.MeshBasicMaterial({ color: 0xa3d4ec, transparent: true, opacity: 0.34, depthWrite: false });
    const vapour = new THREE.MeshBasicMaterial({ color: 0xebfbff, transparent: true, opacity: 0.44, depthWrite: false });
    const cloud = new THREE.IcosahedronGeometry(1, 0);
    const plane = new THREE.PlaneGeometry(2 * radius, 236);
    const beamShape = new THREE.BufferGeometry();
    beamShape.setAttribute('position', new THREE.Float32BufferAttribute([0, 44, 0, -radius, 7, -336, radius, 7, -336], 3));
    // Three identical towers share one draw call per painted section.
    const sections = new Map<number, THREE.InstancedMesh>();
    const shift = new THREE.Matrix4();
    lights.forEach((cell, i) => {
      const { x, y } = cellCenter(cell);
      const tower = new THREE.Group();
      tower.position.set(x, 0, y);
      this.root.add(tower);
      const lens = new THREE.MeshBasicMaterial();
      const ring = (a: number, b: number, height: number, mid: number, material: THREE.Material) => {
        if (material === lens) {
          const mesh = new THREE.Mesh(new THREE.CylinderGeometry(a, b, height, 10), material);
          mesh.position.y = mid;
          tower.add(mesh);
          return;
        }
        let row = sections.get(mid);
        if (!row) {
          row = new THREE.InstancedMesh(new THREE.CylinderGeometry(a, b, height, 10), material, lights.length);
          sections.set(mid, row);
          this.root.add(row);
        }
        row.setMatrixAt(i, shift.makeTranslation(x, mid, y));
      };
      ring(25, 30, 11, 4, iron);
      ring(12, 14, 10, 14, chalk);
      ring(10, 12, 10, 24, red);
      ring(9, 10, 9, 33, chalk);
      ring(14, 14, 3, 38, iron);
      ring(9, 9, 10, 44, lens);
      ring(1, 13, 10, 54, red);
      ring(2, 2, 7, 61, iron);
      const beam = new THREE.Mesh(beamShape, new THREE.MeshBasicMaterial({
        color: 0xffeb72, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide,
      }));
      tower.add(beam);
      const bank = new THREE.Group();
      const mist = new THREE.Mesh(plane, veil);
      mist.rotation.x = -Math.PI / 2;
      mist.position.set(x, 6, 118);
      bank.add(mist);
      const tufts = new THREE.InstancedMesh(cloud, vapour, 7);
      for (let row = 0; row < 7; row++) {
        shift.makeScale(radius * 0.68, 7, 19);
        shift.setPosition(x + radius * 0.32 * Math.sin(row * 3 + i), 9, 18 + row * 33);
        tufts.setMatrixAt(row, shift);
      }
      bank.add(tufts);
      this.root.add(bank);
      this.lamps.push({ lens, beam, bank });
    });
  }

  update(state: GameState) {
    this.lamps.forEach(({ lens, beam, bank }, i) => {
      const lit = burning(state, i);
      beam.visible = lit;
      bank.visible = !lit;
      const color = focus(state) === i ? 0xffeb72 : 0xff9a45;
      lens.color.setHex(lit ? color : 0x4c6682);
      (beam.material as THREE.MeshBasicMaterial).color.setHex(color);
    });
  }
}
