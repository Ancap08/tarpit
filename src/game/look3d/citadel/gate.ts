// Citadel step C3: the gate, a slab across the gatehouse's passage at the
// rules' gate point; from step C5 drawn as timber planks with three iron bands
// (round five's gate leaf, scripts/art/citadel/citadel_scene.py gate_leaf). It stands while the gate holds, shakes
// a little when it is struck, leans and darkens as it is broken (the same
// four stages as the flat looks' gate, keep/siegeTiming.ts), and falls flat
// into the yard when the rules say it has fallen. Drawn from the rules'
// state every frame; it changes nothing. On the upper tiers (T3 fix round) the
// camera looks over the wall from the road's side, and a leaf lying flat in the
// yard showed where the standing one had: there it leans and falls outward, on
// to the road in front of the passage, so whole, broken and fallen read apart.
import * as THREE from 'three';
import type { Gate } from '../../../sim';
import { gateDamageStage } from '../../keep/siegeTiming';
import { GATEHOUSE, PLATEAU, WALL_U } from './relief';

/** Leaning back (radians) and shade for each stage: whole, worn, broken, fallen. */
const LEAN = [0, 0.03, 0.09, Math.PI / 2] as const;
// A multiplier on the timber's own colours: whole, then darker as it is broken.
const SHADE = [0xffffff, 0xd8cfc4, 0xaea193, 0x948778] as const;
/** How long the fall takes, and a strike's shake, in ms. */
const FALL_MS = 600;
const SHAKE_MS = 160;
const THICK = 7;

/** The gate's face: vertical planks in round five's gate wood (#8A5A32, a paler top #9A6A3E), three iron bands, nail heads. */
function timber(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const planks = ['#9A6A3E', '#8A5A32', '#94643A', '#86572F', '#9A6A3E'];
  planks.forEach((colour, i) => {
    ctx.fillStyle = colour;
    ctx.fillRect(i * 12.8, 0, 12.8, 64);
    ctx.fillStyle = 'rgba(40, 24, 12, 0.55)';
    ctx.fillRect(i * 12.8, 0, 1.2, 64);
  });
  for (const y of [10, 30, 50]) {
    ctx.fillStyle = '#34353A';
    ctx.fillRect(0, y, 64, 5);
    ctx.fillStyle = '#6A6C72';
    for (let x = 4; x < 64; x += 12.8) ctx.fillRect(x, y + 1.5, 2, 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export class CitadelGate {
  readonly root = new THREE.Group();
  private readonly hinge = new THREE.Group();
  // Unlit: flat tones, so the gate reads in the passage's shade from every camera.
  private readonly material = new THREE.MeshBasicMaterial({ color: SHADE[0], map: timber() });
  private stage = -1;
  private hp = -1;
  private struckAt = -1e9;
  private fellAt: number | null = null;
  /** -1 leans and falls back into the yard (level 31), 1 out over the road (the tiers). */
  private readonly fall: 1 | -1;

  /**
   * `place`: the leaf's width and height, the ground it stands on and the wall's direction. Level 31's gatehouse by
   * default; tier two (step T1) passes its own passage (tierTwo.ts TIER_TWO_GATE).
   */
  constructor(gate: { x: number; y: number }, place: { width: number; height: number; base: number; along: { x: number; y: number } } = {
    width: GATEHOUSE.passage - 2, height: GATEHOUSE.arch - 1, base: PLATEAU, along: WALL_U,
  }, outward?: { x: number; y: number }) {
    const { width, height } = place;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(width, height, THICK), this.material);
    // The slab's foot is the hinge: it falls about its bottom edge, back into the yard.
    slab.position.set(0, height / 2, 0);
    slab.castShadow = true;
    this.hinge.add(slab);
    this.root.add(this.hinge);
    this.root.position.set(gate.x, place.base, gate.y);
    // The slab's width runs along the wall; its face looks out along the passage, toward the bridge.
    this.root.rotation.y = -Math.atan2(place.along.y, place.along.x);
    this.root.name = 'citadel-gate';
    // `outward` points from the gate toward the road it is attacked from. The leaf's own z axis, in world x and z:
    // a turn of +lean about its x sends its top along +z.
    const turn = this.root.rotation.y;
    this.fall = outward && outward.x * Math.sin(turn) + outward.y * Math.cos(turn) > 0 ? 1 : -1;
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
    // Leaning is a turn about the wall's line, the slab's own x.
    this.hinge.rotation.x = this.fall * lean;
    const since = now - this.struckAt;
    this.hinge.position.x = stage < 3 && since < SHAKE_MS ? Math.sin(since * 0.25) * 1.5 * (1 - since / SHAKE_MS) : 0;
  }

  /** What a test reads: the stage drawn, how far over it leans (0 standing, 1 flat) and whether it falls outward. */
  get drawn(): { stage: number; fallen: number; outward: boolean } {
    return { stage: this.stage, fallen: Math.round((this.fall * this.hinge.rotation.x / LEAN[3]) * 100) / 100, outward: this.fall > 0 };
  }
}
