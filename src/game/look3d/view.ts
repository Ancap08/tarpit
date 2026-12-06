// Milestone 60: the 3D look's renderer. It draws Meadow, the Longbow archers,
// the Goblins and the arrows with three.js (WebGL 2) on its own canvas, under
// the transparent Phaser canvas. It only reads the sim: GameScene hands it
// the state after every tick, the events, and once a frame asks for a
// picture. Phaser keeps the interface, the input and the sound.
//
// Everything is timed in sim ticks, so a paused or stepped game holds still
// and 2x speed plays the same motion twice as fast.
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  CELL, cellCenter, cellKey, MAP_HEIGHT, MAP_WIDTH, projectOntoTrail, trailPointAt,
  type Cell, type GameEvent, type GameState, type MapDef, type Point,
} from '../../sim';
import type { Figure, Look3dAssets } from './assets';
import type { Layout3d } from './camera';
import { boardPatch, grassTile, mulberry, PATCH, TRAIL_OVERRUN } from './ground';
import { Lookahead } from './lookahead';

/** Ticks an arrow is in the air. */
export const FLIGHT_TICKS = 9;
/** Ticks the archer takes to draw before loosing. */
export const DRAW_TICKS = 10;
const LOOSE_TICKS = 5;
const RELOAD_TICKS = 9;
/** A shot not foreseen (a tower built mid-wave fires at once) gets a short, late arrow. */
const LATE_FLIGHT_TICKS = 4;
/** Sim px per model unit: the archer is 1.75 units tall (56 px), the Goblin 1 (30 px). */
const ARCHER_SCALE = 32;
const GOBLIN_SCALE = 30;
/** Sim px a Goblin travels in one Walk cycle (the model's stride, 1.1 units, at GOBLIN_SCALE). */
const GOBLIN_STRIDE = 1.1 * GOBLIN_SCALE;
/** Where an arrow leaves the bow and where it strikes, in px above the ground. */
const BOW_HEIGHT = 1.42 * ARCHER_SCALE;
const CHEST_HEIGHT = 0.55 * GOBLIN_SCALE;
const PLATFORM_LIFT = 0.25 * ARCHER_SCALE;
const HAZE = 0xb9cfc4;

/** What the interface is pointing at, drawn on the ground. */
export interface UiMarks {
  hover: Cell | null;
  /** The hovered cell can take the tower. */
  ok: boolean;
  /** A tower is being placed or moved: show it on the hovered cell. */
  ghost: boolean;
  selected: Cell | null;
  rings: readonly { cell: Cell; range: number }[];
}

/** Test hook: what the view holds and whether it has drawn. */
export interface ViewState {
  webgl2: boolean;
  frames: number;
  archers: number;
  goblins: number;
  fallen: number;
  arrows: number;
  drawCalls: number;
  triangles: number;
  /** Distinct colours among sampled pixels of the last frame; 1 means blank. */
  colours: number;
  size: { width: number; height: number };
  modelBytes: number;
}

interface Archer {
  key: number;
  root: THREE.Group;
  body: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Record<string, THREE.AnimationAction>;
  nocked: THREE.Object3D | undefined;
  yaw: number;
  aim: number;
  next: { drawFrom: number; loose: number; land: number; to: Point; targetId: number } | null;
  lastLoose: number;
}

interface Goblin {
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Record<string, THREE.AnimationAction>;
  yaw: number;
  hitAt: number;
  diedAt: number;
  seen: number;
  fresh: boolean;
}

interface Flight {
  holder: THREE.Group;
  from: THREE.Vector3;
  to: THREE.Vector3;
  launch: number;
  land: number;
  key: number;
  hit: boolean;
  settled: boolean;
}

/** The yaw that turns a model facing -Z (Blender's +Y) to the sim direction (dx, dy). */
function yawTo(dx: number, dy: number): number {
  return Math.atan2(-dx, -dy);
}

function turnToward(from: number, to: number, most: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return from + Math.max(-most, Math.min(most, d));
}

/** Goblins walk a little off the trail's centre line, by id, so a crowd is a crowd. */
function lane(id: number): number {
  return (((id * 37) % 9) - 4) * 2.4;
}

function shadows(root: THREE.Object3D, cast: boolean, receive: boolean): void {
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    node.castShadow = cast;
    node.receiveShadow = receive;
    // A skinned mesh's bounds are its rest pose; these figures are always in view.
    if (node instanceof THREE.SkinnedMesh) node.frustumCulled = false;
  });
}

function actionsFor(mixer: THREE.AnimationMixer, figure: Figure): Record<string, THREE.AnimationAction> {
  const actions: Record<string, THREE.AnimationAction> = {};
  for (const [name, clip] of figure.clips) {
    const action = mixer.clipAction(clip);
    // Every clip is scrubbed by hand (time and weight), never played by the mixer's clock.
    action.timeScale = 0;
    action.setEffectiveWeight(0);
    action.play();
    actions[name] = action;
  }
  return actions;
}

/** Set a clip to a fraction of its length. */
function scrub(action: THREE.AnimationAction | undefined, fraction: number, weight: number): void {
  if (!action) return;
  const length = action.getClip().duration;
  action.time = Math.max(0, Math.min(0.999, fraction)) * length;
  action.setEffectiveWeight(weight);
}

export class BoardView {
  private readonly host = document.createElement('div');
  private readonly canvas = document.createElement('canvas');
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly observer: ResizeObserver;
  private readonly fitNow = () => this.fit();
  private readonly lookahead = new Lookahead(FLIGHT_TICKS + DRAW_TICKS);
  private readonly archers = new Map<number, Archer>();
  private readonly goblins = new Map<number, Goblin>();
  private readonly fallen: Goblin[] = [];
  private readonly spare: Goblin[] = [];
  private readonly flights: Flight[] = [];
  private readonly spareArrows: THREE.Group[] = [];
  private readonly archerModel: THREE.Object3D;
  private readonly platformModel: THREE.Object3D | undefined;
  private readonly arrowModel: THREE.Object3D | undefined;
  private readonly cellMark: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly selectMark: THREE.Mesh;
  private readonly rings: THREE.Group[] = [];
  private readonly ghost: THREE.Group;
  private frames = 0;
  private lastTime = 0;
  private lastFit = '';
  private gone = false;

  constructor(
    private readonly phaserCanvas: HTMLCanvasElement,
    private readonly layout: Layout3d,
    private readonly map: MapDef,
    private readonly assets: Look3dAssets,
  ) {
    // The host is the dark page behind the whole Phaser canvas (the HUD's
    // backdrop); the WebGL canvas inside it covers the map box only.
    this.host.ariaHidden = 'true';
    this.host.style.cssText = 'position:fixed;overflow:hidden;pointer-events:none;z-index:-1;background:#111418';
    this.canvas.style.cssText = 'position:absolute;display:block';
    this.canvas.dataset.look = '3d';
    this.host.append(this.canvas);
    phaserCanvas.parentElement!.insertBefore(this.host, phaserCanvas);

    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color(HAZE);
    // Distance haze: the far trees fade toward the sky's colour.
    this.scene.fog = new THREE.Fog(HAZE, 1250, 2100);

    const { spec, aspect } = layout.camera;
    this.camera = new THREE.PerspectiveCamera(spec.fov, aspect, 60, 6000);
    this.camera.position.set(spec.position.x, spec.position.y, spec.position.z);
    this.camera.lookAt(spec.target.x, spec.target.y, spec.target.z);

    this.light();
    this.ground();
    this.scenery();

    const archer = cloneSkinned(assets.archer.scene);
    this.platformModel = archer.getObjectByName('Platform');
    this.arrowModel = archer.getObjectByName('Arrow');
    this.platformModel?.removeFromParent();
    this.arrowModel?.removeFromParent();
    this.archerModel = archer;

    const flat = (color: number, opacity: number) =>
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false });
    this.cellMark = new THREE.Mesh(new THREE.PlaneGeometry(CELL - 3, CELL - 3), flat(0xffffff, 0.4));
    this.cellMark.rotation.x = -Math.PI / 2;
    this.cellMark.position.y = 1.2;
    this.cellMark.renderOrder = 3;
    this.selectMark = new THREE.Mesh(new THREE.RingGeometry(19, 22, 48), flat(0xfff2b0, 0.95));
    this.selectMark.rotation.x = -Math.PI / 2;
    this.selectMark.position.y = 1.4;
    this.selectMark.renderOrder = 3;
    this.ghost = this.stand(true);
    this.scene.add(this.cellMark, this.selectMark, this.ghost);
    this.cellMark.visible = this.selectMark.visible = this.ghost.visible = false;

    this.observer = new ResizeObserver(this.fitNow);
    this.observer.observe(phaserCanvas);
    window.addEventListener('resize', this.fitNow);
    this.fit();
  }

  private light(): void {
    this.scene.add(new THREE.HemisphereLight(0xd9e8ff, 0x55683f, 1.25));
    // One sun, high and to the left, so shadows fall right and a little away.
    const sun = new THREE.DirectionalLight(0xfff0d2, 2.6);
    sun.position.set(MAP_WIDTH / 2 - 520, 900, MAP_HEIGHT / 2 + 330);
    sun.target.position.set(MAP_WIDTH / 2, 0, MAP_HEIGHT / 2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const box = sun.shadow.camera;
    box.left = -700;
    box.right = 700;
    box.top = 470;
    box.bottom = -470;
    box.near = 200;
    box.far = 2400;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.6;
    this.scene.add(sun, sun.target);
  }

  private ground(): void {
    const tile = grassTile();
    const grass = new THREE.CanvasTexture(tile);
    grass.colorSpace = THREE.SRGBColorSpace;
    grass.wrapS = grass.wrapT = THREE.RepeatWrapping;
    const far = { width: 8000, height: 7000 };
    // One tile covers 128 sim px, as in the patch.
    grass.repeat.set(far.width / 128, far.height / 128);
    grass.anisotropy = 4;
    const field = new THREE.Mesh(new THREE.PlaneGeometry(far.width, far.height), new THREE.MeshLambertMaterial({ map: grass }));
    field.rotation.x = -Math.PI / 2;
    field.position.set(PATCH.x + PATCH.width / 2, 0, PATCH.y + PATCH.height / 2);
    field.receiveShadow = true;

    const painted = new THREE.CanvasTexture(boardPatch(this.map, tile));
    painted.colorSpace = THREE.SRGBColorSpace;
    painted.anisotropy = 8;
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(PATCH.width, PATCH.height),
      new THREE.MeshLambertMaterial({ map: painted, transparent: true, depthWrite: false }));
    patch.rotation.x = -Math.PI / 2;
    patch.position.set(PATCH.x + PATCH.width / 2, 0.4, PATCH.y + PATCH.height / 2);
    patch.receiveShadow = true;
    patch.renderOrder = 1;
    this.scene.add(field, patch);
  }

  /** Lay copies of a kit piece; `height` is its drawn height in sim px at scale 1. */
  private lay(name: string, height: number, spots: readonly { x: number; y: number; turn: number; scale: number }[]): void {
    const piece = this.assets.kit.get(name);
    if (!piece || !spots.length) return;
    const geometry: THREE.BufferGeometry = piece.geometry.clone();
    geometry.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(), piece.quaternion, piece.scale));
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    const unit = height / (box.max.y - Math.min(0, box.min.y));
    const mesh = new THREE.InstancedMesh(geometry, piece.material, spots.length);
    const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    spots.forEach((spot, i) => {
      turn.setFromAxisAngle(up, spot.turn);
      const s = unit * spot.scale;
      matrix.compose(new THREE.Vector3(spot.x, 0, spot.y), turn, new THREE.Vector3(s, s, s));
      mesh.setMatrixAt(i, matrix);
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
  }

  /** Trees around the board, the cave at the trail's start and the town at its end. */
  private scenery(): void {
    const rand = mulberry(1960);
    const path = this.map.path;
    const start = path[0], exit = path[path.length - 1];
    const town = { x: MAP_WIDTH - 20, y: exit.y - 190, width: 420, height: 330 };
    const open = (x: number, y: number, margin: number): boolean => {
      if (x > -margin && x < MAP_WIDTH + margin && y > -margin && y < MAP_HEIGHT + margin) return false;
      if (x <= 0 && x > -TRAIL_OVERRUN - 90 && Math.abs(y - start.y) < 62) return false;
      if (x >= MAP_WIDTH && Math.abs(y - exit.y) < 46) return false;
      return !(x > town.x && x < town.x + town.width && y > town.y && y < town.y + town.height);
    };
    type Spot = { x: number; y: number; turn: number; scale: number };
    const trees: Record<string, Spot[]> = { Spruce: [], OakA: [], OakB: [], Birch: [] };
    const placed: Point[] = [];
    // The camera sees nothing south of the board, so the wood stands on the other three sides.
    for (let i = 0; i < 2600 && placed.length < 150; i++) {
      const x = -520 + rand() * (MAP_WIDTH + 1040), y = -480 + rand() * (MAP_HEIGHT + 480 + 40);
      const depth = Math.max(-x, x - MAP_WIDTH, -y, 0);
      if (y > MAP_HEIGHT + 24 || !open(x, y, 26) || placed.some((p) => Math.hypot(p.x - x, p.y - y) < 34 + depth * 0.04)) continue;
      placed.push({ x, y });
      const pick = rand();
      const kind = pick < 0.46 ? 'Spruce' : pick < 0.68 ? 'OakA' : pick < 0.86 ? 'OakB' : 'Birch';
      trees[kind].push({ x, y, turn: rand() * Math.PI * 2, scale: 0.8 + rand() * 0.5 });
    }
    this.lay('Spruce', 96, trees.Spruce);
    this.lay('OakA', 84, trees.OakA);
    this.lay('OakB', 78, trees.OakB);
    this.lay('Birch', 88, trees.Birch);

    const low: Record<string, Spot[]> = { Bush: [], BerryBush: [], Rock: [] };
    for (let i = 0; i < 700; i++) {
      const x = -260 + rand() * (MAP_WIDTH + 520), y = -330 + rand() * (MAP_HEIGHT + 360);
      if (!open(x, y, 10) || placed.some((p) => Math.hypot(p.x - x, p.y - y) < 20)) continue;
      const pick = rand();
      low[pick < 0.5 ? 'Bush' : pick < 0.75 ? 'BerryBush' : 'Rock'].push({ x, y, turn: rand() * Math.PI * 2, scale: 0.7 + rand() * 0.6 });
    }
    this.lay('Bush', 17, low.Bush.slice(0, 70));
    this.lay('BerryBush', 17, low.BerryBush.slice(0, 40));
    this.lay('Rock', 13, low.Rock.slice(0, 36));

    // The cave's mouth opens toward +X in the model: the Goblins walk out along the trail.
    this.lay('Cave', 74, [{ x: start.x - 62, y: start.y, turn: 0, scale: 1 }]);
    // The cottage stands in the map's landmark box; its door faces the arriving Goblins.
    const landmark = this.map.landmarks?.[0];
    const home = landmark ? { x: landmark.x + landmark.width / 2, y: landmark.y + landmark.height / 2 } : { x: exit.x - 34, y: exit.y - 42 };
    this.lay('Cottage', 62, [{ ...home, turn: 0, scale: 1 }]);
    this.lay('HouseA', 66, [
      { x: MAP_WIDTH + 70, y: exit.y - 86, turn: 0.2, scale: 1 },
      { x: MAP_WIDTH + 232, y: exit.y - 150, turn: -0.3, scale: 1.1 },
    ]);
    this.lay('HouseB', 60, [
      { x: MAP_WIDTH + 150, y: exit.y - 72, turn: -0.15, scale: 1 },
      { x: MAP_WIDTH + 96, y: exit.y + 92, turn: Math.PI + 0.2, scale: 1 },
      { x: MAP_WIDTH + 300, y: exit.y - 60, turn: 0.4, scale: 0.95 },
    ]);
    const fences: Spot[] = [];
    for (let x = MAP_WIDTH + 14; x < MAP_WIDTH + 330; x += 48) {
      fences.push({ x, y: exit.y - 34, turn: 0, scale: 1 }, { x, y: exit.y + 34, turn: 0, scale: 1 });
    }
    this.lay('Fence', 13, fences);
  }

  /** A platform with an archer on it. `faint` is the placement ghost. */
  private stand(faint: boolean): THREE.Group {
    const root = new THREE.Group();
    const body = cloneSkinned(this.archerModel);
    body.name = 'body';
    body.scale.setScalar(ARCHER_SCALE);
    body.position.y = PLATFORM_LIFT;
    root.add(body);
    if (this.platformModel) {
      const platform = this.platformModel.clone();
      platform.position.set(0, PLATFORM_LIFT, 0);
      platform.scale.multiplyScalar(ARCHER_SCALE);
      root.add(platform);
    }
    shadows(root, !faint, false);
    if (faint) {
      root.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return;
        const material = (node.material as THREE.Material).clone();
        material.transparent = true;
        material.opacity = 0.6;
        material.depthWrite = false;
        node.material = material;
        // After the painted ground, which is itself a transparent layer.
        node.renderOrder = 4;
      });
      // The ghost stands ready, bow up.
      const mixer = new THREE.AnimationMixer(body);
      scrub(actionsFor(mixer, this.assets.archer).Ready, 0, 1);
      mixer.update(0);
    }
    return root;
  }

  private archer(cell: Cell): Archer {
    const key = cellKey(cell);
    const archer = this.archers.get(key);
    if (archer) return archer;
    const root = this.stand(false);
    const body = root.getObjectByName('body')!;
    const mixer = new THREE.AnimationMixer(body);
    const c = cellCenter(cell);
    root.position.set(c.x, 0, c.y);
    // A new archer looks down the board, toward the trail's start.
    const yaw = yawTo(this.map.path[0].x - c.x, this.map.path[0].y - c.y);
    const made: Archer = {
      key, root, body, mixer, actions: actionsFor(mixer, this.assets.archer), nocked: body.getObjectByName('NockedArrow'),
      yaw, aim: yaw, next: null, lastLoose: -1e9,
    };
    this.archers.set(key, made);
    this.scene.add(root);
    return made;
  }

  private goblin(): Goblin {
    const spare = this.spare.pop();
    if (spare) {
      spare.root.visible = true;
      return spare;
    }
    const root = cloneSkinned(this.assets.goblin.scene);
    root.scale.setScalar(GOBLIN_SCALE);
    shadows(root, true, false);
    const mixer = new THREE.AnimationMixer(root);
    this.scene.add(root);
    return { root, mixer, actions: actionsFor(mixer, this.assets.goblin), yaw: 0, hitAt: -1e9, diedAt: -1e9, seen: 0, fresh: true };
  }

  private retire(goblin: Goblin): void {
    goblin.root.visible = false;
    goblin.hitAt = goblin.diedAt = -1e9;
    goblin.fresh = true;
    this.spare.push(goblin);
  }

  private arrow(): THREE.Group {
    const spare = this.spareArrows.pop();
    if (spare) {
      spare.visible = true;
      return spare;
    }
    const holder = new THREE.Group();
    if (this.arrowModel) {
      const shaft = this.arrowModel.clone();
      shaft.position.set(0, 0, 0);
      // lookAt points +Z at the target; the model's tip is at -Z.
      shaft.rotation.set(0, Math.PI, 0);
      shaft.scale.setScalar(ARCHER_SCALE);
      shaft.castShadow = true;
      holder.add(shaft);
    }
    this.scene.add(holder);
    return holder;
  }

  /** Where a hit on enemy `id` at trail point `at` is drawn: its lane, chest high. */
  private strike(at: Point, id: number): THREE.Vector3 {
    const trail = projectOntoTrail(this.map, at);
    const side = lane(id);
    return new THREE.Vector3(at.x - Math.sin(trail.angle) * side, CHEST_HEIGHT, at.y + Math.cos(trail.angle) * side);
  }

  private launch(archer: Archer, to: Point, targetId: number, launch: number, land: number): void {
    const dx = to.x - archer.root.position.x, dy = to.y - archer.root.position.z;
    const d = Math.hypot(dx, dy) || 1;
    const from = new THREE.Vector3(archer.root.position.x + (dx / d) * 9, PLATFORM_LIFT + BOW_HEIGHT, archer.root.position.z + (dy / d) * 9);
    this.flights.push({ holder: this.arrow(), from, to: this.strike(to, targetId), launch, land, key: archer.key, hit: false, settled: false });
    archer.lastLoose = launch;
    archer.aim = yawTo(dx, dy);
  }

  /** The player or the sim did something: recompute what is coming if it was the player. */
  onEvents(events: readonly GameEvent[], state: GameState): void {
    this.lookahead.onEvents(events);
    for (const event of events) {
      if (event.kind === 'hit') {
        const goblin = this.goblins.get(event.enemyId);
        if (goblin) goblin.hitAt = state.tick;
      } else if (event.kind === 'kill') {
        const goblin = this.goblins.get(event.enemyId);
        if (!goblin) continue;
        this.goblins.delete(event.enemyId);
        goblin.diedAt = state.tick;
        this.fallen.push(goblin);
      } else if (event.kind === 'exit') {
        const goblin = this.goblins.get(event.enemyId);
        if (!goblin) continue;
        this.goblins.delete(event.enemyId);
        this.retire(goblin);
      }
    }
  }

  /** Call after every sim tick, before its events are handed out. */
  afterTick(state: GameState): void {
    const now = state.tick;
    for (const shot of this.lookahead.afterTick(state)) {
      const archer = this.archers.get(cellKey(shot.cell)) ?? (shot.tower === 'longbow' ? this.archer(shot.cell) : undefined);
      if (!archer) continue;
      const loose = shot.tick - FLIGHT_TICKS;
      archer.next = { drawFrom: Math.max(now, loose - DRAW_TICKS), loose, land: shot.tick, to: shot.to, targetId: shot.targetId };
      const c = archer.root.position;
      archer.aim = yawTo(shot.to.x - c.x, shot.to.y - c.z);
    }
    for (const archer of this.archers.values()) {
      const next = archer.next;
      if (!next || now < next.loose) continue;
      archer.next = null;
      if (next.land > now) this.launch(archer, next.to, next.targetId, now, next.land);
    }
    // Arrows due now either struck (the sim fired that shot) or missed (the player changed the future).
    const due = this.flights.filter((flight) => !flight.settled && flight.land <= now);
    for (const shot of state.shots) {
      if (shot.tower !== 'longbow') continue;
      const key = cellKey(shot.cell);
      const flight = due.find((f) => f.key === key && !f.hit);
      if (flight) flight.hit = true;
      else {
        const archer = this.archers.get(key) ?? this.archer(shot.cell);
        if (archer.next && archer.next.land === now) archer.next = null;
        this.launch(archer, shot.to, shot.targetId, now, now + LATE_FLIGHT_TICKS);
        this.flights[this.flights.length - 1].hit = true;
      }
    }
    for (const flight of due) flight.settled = true;
  }

  /** Draw one frame of `state`, `alpha` of a tick past its last tick. */
  frame(state: GameState, alpha: number, marks: UiMarks): void {
    if (this.gone) return;
    const t = state.tick + alpha;
    const dt = Math.max(0, Math.min(30, t - this.lastTime));
    this.lastTime = t;
    if ((this.frames & 31) === 0) this.fit();

    // Archers: one for every Longbow standing.
    const standing = new Set<number>();
    for (const tower of state.towers) {
      if (tower.type !== 'longbow') continue;
      standing.add(cellKey(tower.cell));
      const archer = this.archer(tower.cell);
      archer.root.scale.setScalar(tower.upgraded ? 1.1 : 1);
    }
    for (const [key, archer] of this.archers) {
      if (!standing.has(key)) {
        this.scene.remove(archer.root);
        this.archers.delete(key);
        continue;
      }
      this.pose(archer, t, dt);
    }

    // Goblins: walk by distance covered, so a slowed Goblin's legs slow with it.
    for (const enemy of state.enemies) {
      let goblin = this.goblins.get(enemy.id);
      if (!goblin) {
        goblin = this.goblin();
        this.goblins.set(enemy.id, goblin);
      }
      goblin.seen = this.frames;
      const trail = trailPointAt(this.map, enemy.distance);
      const side = lane(enemy.id);
      goblin.root.position.set(trail.x - Math.sin(trail.angle) * side, 0, trail.y + Math.cos(trail.angle) * side);
      const heading = yawTo(Math.cos(trail.angle), Math.sin(trail.angle));
      goblin.yaw = goblin.fresh ? heading : turnToward(goblin.yaw, heading, 0.2 * dt);
      goblin.fresh = false;
      goblin.root.rotation.y = goblin.yaw;
      const flinch = (t - goblin.hitAt) / 18;
      const hit = flinch >= 0 && flinch < 1 ? Math.sin(Math.PI * flinch) * 0.85 : 0;
      const step = (enemy.distance + enemy.id * 7.3) / GOBLIN_STRIDE;
      scrub(goblin.actions.Walk, step - Math.floor(step), 1 - hit);
      scrub(goblin.actions.Hit, Math.max(0, flinch), hit);
      scrub(goblin.actions.Fall, 0, 0);
      goblin.mixer.update(0);
    }
    for (const [id, goblin] of this.goblins) {
      // Gone without a kill or an exit (a new game on the same view): put it away.
      if (goblin.seen !== this.frames) {
        this.goblins.delete(id);
        this.retire(goblin);
      }
    }
    for (let i = this.fallen.length - 1; i >= 0; i--) {
      const goblin = this.fallen[i];
      const since = t - goblin.diedAt;
      if (since > 150 || since < 0) {
        this.fallen.splice(i, 1);
        goblin.root.position.y = 0;
        this.retire(goblin);
        continue;
      }
      scrub(goblin.actions.Walk, 0, 0);
      scrub(goblin.actions.Hit, 0, 0);
      scrub(goblin.actions.Fall, since / 60 / (goblin.actions.Fall?.getClip().duration ?? 0.8), 1);
      goblin.mixer.update(0);
      // It lies a moment, then sinks into the grass.
      goblin.root.position.y = since > 95 ? -(since - 95) * 0.22 : 0;
    }

    // Arrows: a straight run with an arc on top, nose along the path.
    for (let i = this.flights.length - 1; i >= 0; i--) {
      const flight = this.flights[i];
      const f = Math.max(0, Math.min(1, (t - flight.launch) / Math.max(1, flight.land - flight.launch)));
      if ((flight.settled && flight.hit) || t > flight.land + 70) {
        flight.holder.visible = false;
        this.spareArrows.push(flight.holder);
        this.flights.splice(i, 1);
        continue;
      }
      const rise = flight.from.distanceTo(flight.to) * 0.16;
      const at = (u: number, out: THREE.Vector3) =>
        out.lerpVectors(flight.from, flight.to, u).setY(flight.from.y + (flight.to.y - flight.from.y) * u + rise * 4 * u * (1 - u));
      const spot = at(f, new THREE.Vector3());
      // A miss ends nose down in the ground.
      const ahead = at(Math.min(1.02, f + 0.04), new THREE.Vector3());
      if (f >= 1 && !flight.hit) spot.y = Math.max(2, spot.y - CHEST_HEIGHT + 3);
      flight.holder.position.copy(spot);
      if (f < 1) flight.holder.lookAt(ahead);
    }

    this.mark(state, marks);
    this.renderer.render(this.scene, this.camera);
    this.frames++;
  }

  private pose(archer: Archer, t: number, dt: number): void {
    archer.yaw = turnToward(archer.yaw, archer.aim, 0.3 * dt);
    archer.body.rotation.y = archer.yaw;
    const w: Record<string, [number, number]> = { Idle: [0, 0], Ready: [0, 0], Draw: [0, 0], Loose: [0, 0], Reload: [0, 0] };
    let nocked = true;
    const next = archer.next;
    const since = t - archer.lastLoose;
    if (next && t >= next.drawFrom) w.Draw = [(t - next.drawFrom) / Math.max(1, next.loose - next.drawFrom), 1];
    else if (since < LOOSE_TICKS) {
      w.Loose = [since / LOOSE_TICKS, 1];
      nocked = false;
    } else if (since < LOOSE_TICKS + RELOAD_TICKS) {
      const f = (since - LOOSE_TICKS) / RELOAD_TICKS;
      w.Reload = [f, 1];
      nocked = f > 0.6;
    } else {
      // Bow up for a second after a shot, then at ease.
      const ease = Math.max(0, Math.min(1, (since - 70) / 25));
      const idle = this.assets.archer.clips.get('Idle')?.duration ?? 2;
      w.Idle = [((t / 60) % idle) / idle, ease];
      w.Ready = [0, 1 - ease];
    }
    for (const name of Object.keys(w)) scrub(archer.actions[name], w[name][0], w[name][1]);
    if (archer.nocked) archer.nocked.visible = nocked;
    archer.mixer.update(0);
  }

  private ring(i: number): THREE.Group {
    let ring = this.rings[i];
    if (!ring) {
      ring = new THREE.Group();
      const edge = new THREE.Mesh(new THREE.RingGeometry(0.985, 1, 96),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, fog: false }));
      const fill = new THREE.Mesh(new THREE.CircleGeometry(0.985, 96),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, depthWrite: false, fog: false }));
      ring.add(fill, edge);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 1;
      ring.renderOrder = 2;
      this.rings[i] = ring;
      this.scene.add(ring);
    }
    return ring;
  }

  private mark(state: GameState, marks: UiMarks): void {
    const hover = marks.hover ? cellCenter(marks.hover) : null;
    this.cellMark.visible = !!hover && marks.ghost;
    if (hover) {
      this.cellMark.position.set(hover.x, 1.2, hover.y);
      this.cellMark.material.color.set(marks.ok ? 0x9be27c : 0xe2574a);
    }
    this.ghost.visible = !!hover && marks.ghost && marks.ok;
    if (hover) this.ghost.position.set(hover.x, 0, hover.y);
    const selected = marks.selected ? cellCenter(marks.selected) : null;
    this.selectMark.visible = !!selected;
    if (selected) this.selectMark.position.set(selected.x, 1.4, selected.y);
    marks.rings.forEach((mark, i) => {
      const ring = this.ring(i), c = cellCenter(mark.cell);
      ring.visible = true;
      ring.position.set(c.x, 1, c.y);
      ring.scale.setScalar(mark.range);
    });
    for (let i = marks.rings.length; i < this.rings.length; i++) this.rings[i].visible = false;
    void state;
  }

  /** Keep the view over the Phaser canvas's map box, at the screen's pixel density (2 at most). */
  private fit(): void {
    const box = this.phaserCanvas.getBoundingClientRect();
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const key = `${box.left},${box.top},${box.width},${box.height},${ratio}`;
    if (key === this.lastFit || !box.width || !box.height) return;
    this.lastFit = key;
    const { map, width, height } = this.layout;
    const sx = box.width / width, sy = box.height / height;
    this.host.style.left = `${box.left}px`;
    this.host.style.top = `${box.top}px`;
    this.host.style.width = `${box.width}px`;
    this.host.style.height = `${box.height}px`;
    const w = map.width * sx, h = map.height * sy;
    this.canvas.style.left = `${map.x * sx}px`;
    this.canvas.style.top = `${map.y * sy}px`;
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
  }

  /** Test hook. Draws nothing new: it reads back the frame just drawn. */
  snapshot(): ViewState {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const { drawingBufferWidth: width, drawingBufferHeight: height } = gl;
    // The drawing buffer is cleared after it is shown, so draw once more and read at once.
    this.renderer.render(this.scene, this.camera);
    const seen = new Set<number>();
    const pixel = new Uint8Array(4);
    for (let i = 1; i < 12; i++) {
      for (let j = 1; j < 8; j++) {
        gl.readPixels(Math.floor((width * i) / 12), Math.floor((height * j) / 8), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        seen.add((pixel[0] << 16) | (pixel[1] << 8) | pixel[2]);
      }
    }
    const info = this.renderer.info.render;
    return {
      webgl2: typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext,
      frames: this.frames,
      archers: this.archers.size,
      goblins: this.goblins.size,
      fallen: this.fallen.length,
      arrows: this.flights.length,
      drawCalls: info.calls,
      triangles: info.triangles,
      colours: seen.size,
      size: { width, height },
      modelBytes: this.assets.bytes,
    };
  }

  destroy(): void {
    if (this.gone) return;
    this.gone = true;
    this.observer.disconnect();
    window.removeEventListener('resize', this.fitNow);
    this.scene.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      (node.geometry as THREE.BufferGeometry).dispose();
      for (const material of (Array.isArray(node.material) ? node.material : [node.material]) as THREE.Material[]) {
        (material as THREE.MeshLambertMaterial).map?.dispose();
        material.dispose();
      }
    });
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.host.remove();
  }
}
