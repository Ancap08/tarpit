import * as THREE from 'three';
import { cellCenter, type GameState } from '../../sim';
import { DECK_TICKS, gunClock } from '../../sim/wrecks';
import { SAILS, wreckActive, wreckReady } from '../draw/wrecks';

/** Low-sided cutters with a bright triangular sail. The brass pennant
 * under the raised gun shrinks to show the remaining salvo time. */
export class WreckFleet {
  readonly root = new THREE.Group();
  private readonly rigs: { sail: THREE.MeshBasicMaterial; gun: THREE.Group; timer: THREE.Mesh }[] = [];

  constructor(state: GameState) {
    const wood = new THREE.MeshStandardMaterial({ color: 0x9c5029, flatShading: true });
    const iron = new THREE.MeshStandardMaterial({ color: 0x253046 });
    const gold = new THREE.MeshBasicMaterial({ color: 0xffcb4d });
    const rope = new THREE.MeshBasicMaterial({ color: 0xffeab5 });
    const canvas = new THREE.BufferGeometry();
    canvas.setAttribute('position', new THREE.Float32BufferAttribute([-6, 37, 0, 13, 17, 0, -6, 17, 0], 3));
    const mast = new THREE.CylinderGeometry(1.4, 1.8, 37, 6);
    const hull = new THREE.CylinderGeometry(17, 11, 9, 6);
    const barrel = new THREE.CylinderGeometry(4, 5, 18, 8);
    const rim = new THREE.CylinderGeometry(5, 5, 3, 8);
    const rail = new THREE.BoxGeometry(28, 1.8, 1.8);
    state.level!.wrecks!.forEach((cell, i) => {
      const boat = new THREE.Group(), c = cellCenter(cell);
      boat.position.set(c.x, 0, c.y);
      boat.rotation.y = i ? 0.35 : -0.35;
      const sail = new THREE.MeshBasicMaterial({ color: SAILS[i], side: THREE.DoubleSide });
      const keel = new THREE.Mesh(hull, wood);
      keel.scale.z = 0.62;
      keel.position.y = 5;
      const pole = new THREE.Mesh(mast, iron);
      pole.position.set(-7, 21, 0);
      const yard = new THREE.Mesh(rail, rope);
      yard.position.set(2, 16, 0);
      yard.scale.x = 0.85;
      const gun = new THREE.Group(), tube = new THREE.Mesh(barrel, iron), muzzle = new THREE.Mesh(rim, gold);
      muzzle.position.y = 9;
      gun.add(tube, muzzle);
      gun.position.set(7, 13, 5);
      gun.rotation.z = -1.25;
      const timer = new THREE.Mesh(rail, gold);
      timer.position.set(0, 10, 8);
      boat.add(keel, pole, new THREE.Mesh(canvas, sail), yard, gun, timer);
      this.root.add(boat);
      this.rigs.push({ sail, gun, timer });
    });
  }

  update(state: GameState) {
    const left = gunClock(state);
    this.rigs.forEach(({ sail, gun, timer }, i) => {
      const active = wreckActive(state, i);
      gun.visible = timer.visible = active;
      timer.scale.x = left / DECK_TICKS;
      sail.color.setHex(active || wreckReady(state) ? SAILS[i] : 0x716662);
    });
  }
}
