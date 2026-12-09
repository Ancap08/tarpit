// Citadel step C3: the gate in grey. A plain slab across the gatehouse's
// passage at the rules' gate point. It stands while the gate holds, shakes
// a little when it is struck, leans and darkens as it is broken (the same
// four stages as the flat looks' gate, keep/siegeTiming.ts), and falls flat
// into the yard when the rules say it has fallen. Drawn from the rules'
// state every frame; it changes nothing.
import * as THREE from 'three';
import type { Gate } from '../../../sim';
import { gateDamageStage } from '../../keep/siegeTiming';
import { GATEHOUSE, PLATEAU, WALL_U } from './relief';

/** Leaning back (radians) and shade for each stage: whole, worn, broken, fallen. */
const LEAN = [0, 0.03, 0.09, Math.PI / 2] as const;
// Paler and warmer than the stone around it, darker as it is broken.
const SHADE = [0xc4a882, 0xa98f6c, 0x8a7358, 0x786550] as const;
/** How long the fall takes, and a strike's shake, in ms. */
const FALL_MS = 600;
const SHAKE_MS = 160;
const THICK = 7;

export class CitadelGate {
  readonly root = new THREE.Group();
  private readonly hinge = new THREE.Group();
  // Unlit: a flat tone, so the gate reads in the passage's shade from every camera.
  private readonly material = new THREE.MeshBasicMaterial({ color: SHADE[0] });
  private stage = -1;
  private hp = -1;
  private struckAt = -1e9;
  private fellAt: number | null = null;

  constructor(gate: { x: number; y: number }) {
    const width = GATEHOUSE.passage - 2, height = GATEHOUSE.arch - 1;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(width, height, THICK), this.material);
    // The slab's foot is the hinge: it falls about its bottom edge, back into the yard.
    slab.position.set(0, height / 2, 0);
    slab.castShadow = true;
    this.hinge.add(slab);
    this.root.add(this.hinge);
    this.root.position.set(gate.x, PLATEAU, gate.y);
    // The slab's width runs along the wall; its face looks out along the passage, toward the bridge.
    this.root.rotation.y = -Math.atan2(WALL_U.y, WALL_U.x);
    this.root.name = 'citadel-gate';
  }

  /** Set it for the rules' gate at `now` ms. */
  pose(gate: Gate | undefined, now: number): void {
    if (!gate) return;
    if (this.hp >= 0 && gate.hp < this.hp) this.struckAt = now;
    this.hp = gate.hp;
    const stage = gateDamageStage(gate);
    if (stage !== this.stage) {
      if (stage === 3 && this.stage !== -1) this.fellAt = now;
      this.stage = stage;
      this.material.color.setHex(SHADE[stage]);
    }
    let lean: number = LEAN[stage];
    if (stage === 3 && this.fellAt !== null) {
      const u = Math.min(1, (now - this.fellAt) / FALL_MS);
      lean = LEAN[2] + (LEAN[3] - LEAN[2]) * u * u;
    }
    // Leaning back is a turn about the wall's line, the slab's own x.
    this.hinge.rotation.x = -lean;
    const since = now - this.struckAt;
    this.hinge.position.x = stage < 3 && since < SHAKE_MS ? Math.sin(since * 0.25) * 1.5 * (1 - since / SHAKE_MS) : 0;
  }

  /** What a test reads: the stage drawn and how far over it leans (0 standing, 1 flat). */
  get drawn(): { stage: number; fallen: number } {
    return { stage: this.stage, fallen: Math.round((-this.hinge.rotation.x / LEAN[3]) * 100) / 100 };
  }
}
