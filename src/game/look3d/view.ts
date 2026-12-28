// The 3D look's renderer. It draws a board, its towers, its enemies and
// their shots with three.js (WebGL 2) on its own canvas, under the
// transparent Phaser canvas. It only reads the sim: GameScene hands it the
// state after every tick, the events, and once a frame asks for a picture.
// Phaser keeps the interface, the input and the sound.
//
// What it can draw is in tables.ts: there is no branch here on a tower's,
// an enemy's or a board's name. Everything is timed in sim ticks, so a paused
// or stepped game holds still and 2x speed plays the same motion twice as
// fast. Nothing in the per-tick and per-frame paths makes a new object.
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  ENEMY_STATS,
  CELL, cellKey, distanceOnRoad, isTarred, isTierBoard, positionAlongPath, MAP_HEIGHT, MAP_WIDTH, TOWER_DEFS, towerStatsAt,
  type Cell, type EnemyType, type GameEvent, type GameState, type MapDef, type Point, type TierMapId, type TowerType,
} from '../../sim';
import type { Look3dAssets } from './assets';
import { bleedScene, type Layout3d } from './camera';
import { BoardFx, type AimMark, type EnemySpot } from './fx';
import { QUALITIES, SpeedGauge, type Quality } from './gauge';
import { boardPatch, grassTile, mulberry, PATCH, waterShapes } from './ground';
import { clipsFor, ownSkins, paint, release, scrub, shadows, yawTo, type Clips } from './figures';
import { kegShake } from './shake';
import { VOLLEY } from './volley';
import { stickSlot, stuckOpacity } from './stick';
import { contactPatch, disposeContact, ENEMY_CONTACT, TOWER_CONTACT } from './contact';
import { contrastOf, type Contrast } from './contrast';
import { drawingCamera } from './lens';
import { Lookahead } from './lookahead';
import { Machines } from './machines';
import { Blockers } from './blockers';
import { skyLight, type Sky, type SkyName } from './sky';
import { Grade } from './grade';
import { Smoke } from './smoke';
import { castRock, coolSnow } from './snow';
import { sways, WIND, WIND_PER_TICK } from './sway';
import { tuftMesh, tuftsUnder, type Pool } from './tufts';
import { TAR_POOL, poolEdge, zoneAge } from './specials';
import { stepDown, type World } from './world';
import { Town } from './town';
import { Grove } from './grove';
import { iceGroup } from './ice';
import { MarshTide } from './marshTide';
import { Mire } from './mire';
import { Realms } from './realms';
import { realmGround } from './realmGround';
import { Headlands } from './beacons';
import { WreckFleet } from './wrecks';
import { SaltTide } from './saltTide';
import { LeafPiles3d } from './leafPiles';
import { BOARDS, ENEMY_KINDS, laidUnit, leadTicks, paceFor, TOWER_KINDS, type EnemyKind, type TowerKind } from './tables';
import { enemyTint, NO_TINT, type Tint } from './tint';
import { between, Trails, type TrailSpot } from './trails';
import { Crowd, follow, type Queued } from './crowd';
import { Water } from './water';
import { slabMesh } from './slabs';
import { buildCells, cellsBehind, stand, type Shape } from './boards/sight';
import { boardOf } from './citadel/board';
import { CitadelGate } from './citadel/gate';
import { Drape } from './drape';
import { bridgeRoad, cellOutlines } from './citadel/mesh';
import { CitadelAmbience, groupsOff, shedOf, type AmbienceState, type Coverage, type Group } from './citadel/ambience';
import { citadelArt } from './citadel/art';
import { CITADEL_LOOK } from './citadel/look';
import { paintCitadelGround } from './citadel/paint';
import { hit as reliefHit } from './citadel/relief';
import { tierView } from './citadel/tiers';
import { tierTwoGround, wallSpotOutlines } from './citadel/tierTwoMesh';
import { tierArt } from './citadel/tierArt';
import { TierAmbience } from './citadel/tierAmbience';
import { TIER_LOOKS, TIER_STREAMS } from './citadel/tierLook';
import { paintTierGround } from './citadel/tierPaint';

/** Ticks over which a clip that had to be cut short gives way to the next. */
const BLEND_TICKS = 3;
/** Ticks a fallen figure takes to sink away after it has lain. */
const SINK_TICKS = 55;
/** Ticks a shot that missed stays in the ground. */
const MISS_TICKS = 70;
const NEVER = -1e9;
/** How solid a piece that stands in front of build cells is drawn while the player builds there, and the share of the way it goes each frame. */
export const SEE_THROUGH = 0.28;
/** The fade is paced by the clock, not by frames or ticks: it answers the player's hand, at any frame rate and while paused. */
const FADE_MS = 70;

/** What the interface is pointing at, drawn on the ground. */
export interface UiMarks {
  hover: Cell | null;
  /** The hovered cell can take the tower. */
  ok: boolean;
  /** The tower being placed or moved, shown on the hovered cell. */
  ghost: TowerType | null;
  selected: Cell | null;
  /** Range rings. `inner` is a least range (the Mortar's): nothing inside it is in reach. */
  rings: readonly { cell: Cell; range: number; inner?: boolean }[];
  /** The special being aimed and where, or null. */
  aim?: AimMark | null;
  /** The special chosen and not yet used, whether or not it has a point yet (on touch the circle shows only on a hold). */
  aiming?: import('../../sim').SpecialType | null;
}

/** Test hook: what the view holds and whether it has drawn. */
export interface ViewState {
  webgl2: boolean;
  frames: number;
  towers: number;
  enemies: number;
  fallen: number;
  shots: number;
  drawCalls: number;
  /** Shader programs the renderer holds: one made in play shows here. */
  programs: number;
  triangles: number;
  /** GPU objects alive: a sold tower must give its own back. */
  textures: number;
  geometries: number;
  /** Distinct colours among sampled pixels of the last frame; 1 means blank. */
  colours: number;
  /** Mean brightness (0 to 255) of those pixels: night is darker than day. */
  brightness: number;
  size: { width: number; height: number };
  modelBytes: number;
  quality: Quality;
  /** The setting follows the measured speed (false when a test or the readout has pinned it). */
  auto: boolean;
  sky: SkyName;
  medianMs: number;
  p95Ms: number;
  /** Scenery pieces that stand in front of build cells, the cells they hide between them, and how solid the most see-through of them is now (1: solid). */
  hiders: number;
  hiddenCells: number;
  solid: number;
  /** Bloom and the colour grade are on this frame (asked for, and the setting is full). */
  graded: boolean;
  /** Grass tufts drawn, and whether the town smokes. */
  tufts: number;
  /** Tufts laid flat under pools of tar. */
  flatTufts: number;
  smoke: boolean;
  /** How far the board's water has drifted downstream, in sim px; null on a board without water. */
  water: number | null;
  /** Towers standing at full draw, waiting for the sim to fire. */
  held: number;
  /** The placement ghost: how far its bow is drawn (0 to 1), or null when none is shown. */
  ghostDraw: number | null;
  /** Milestone 61b: the machines and their shots, and the effects showing. */
  machines: ReturnType<Machines['counts']>;
  fx: ReturnType<BoardFx['counts']>;
  /** Milestone 63: live enemies drawn dark with tar, glowing with fire, and lit by a hit just now. */
  tints: { coated: number; glowing: number; flashing: number };
  /** Milestone 63: arrows showing stuck in enemies. */
  stuck: number;
  /** Milestone 63: times the Keg has shaken the camera (none under reduce-motion). */
  shakes: number;
  /** Milestone 63: the Guards and the Barricade on the road. */
  blockers: ReturnType<Blockers['counts']>;
  town: ReturnType<Town['counts']>;
  /** Milestone 63: the enemy kinds drawn walking (or flying) and drawn falling since the view was made. */
  cast: { walked: EnemyType[]; fell: EnemyType[] };
  /** Citadel step C3: the gate's damage stage drawn and how far over it has fallen (0 standing, 1 flat); null on other boards. */
  gate: { stage: number; fallen: number } | null;
  /** Citadel step C6: the stream, foam, spray, flames and warm patches, and what the setting has shed; null on other boards. */
  ambience: AmbienceState | null;
}

/** Milestone 61b: the machines and effects alone, read without drawing a frame. */
export type CastState = Pick<ViewState, 'machines' | 'fx' | 'tints' | 'stuck' | 'shakes' | 'blockers' | 'town' | 'cast'> & {
  /** Milestone 63: the Specials' own pieces (specials.ts). */
  specials: ReturnType<BoardFx['specialCounts']>;
};

export interface ViewOptions {
  sky: SkyName;
  /** Which steps of milestone 63's world are shown (review switches, world.ts). */
  world: World;
  quality: Quality;
  /** Keep the setting whatever the measured speed. */
  pinned: boolean;
  /** The setting changed (by measurement or by hand): remembered for the visit. */
  onQuality(quality: Quality, pinned: boolean): void;
  /** Test mode: frames are stepped by hand, so their gaps say nothing about the device. The setting stays as it is. */
  steady: boolean;
  /** This display's own frame interval, measured before the look drew anything (gauge.ts); 16.7 when not measured. */
  displayMs?: number;
  /** ?perf=1: show the frame-time readout; its first button calls this. */
  perf?: { load(): void };
}

interface TowerFigure extends Clips {
  key: number;
  kind: TowerKind;
  root: THREE.Group;
  body: THREE.Object3D;
  loaded: THREE.Object3D | undefined;
  yaw: number;
  aim: number;
  /** The next shot known to be coming. */
  coming: boolean;
  drawFrom: number;
  loose: number;
  land: number;
  toX: number;
  toY: number;
  targetId: number;
  lastLoose: number;
  /** Tick from which it draws and holds, waiting for the sim to fire (a tower placed with an enemy in range). */
  heldFrom: number;
  /** The share of their own length its clips are played in (tables.ts paceFor). */
  pace: number;
  seen: number;
}

interface EnemyFigure extends Clips {
  id: number;
  type: EnemyType;
  kind: EnemyKind;
  root: THREE.Object3D;
  road: string | undefined;
  /** Distance along its road at the last tick and the one before. */
  distance: number;
  before: number;
  /** Where it is drawn on the board, in sim px. */
  x: number;
  y: number;
  yaw: number;
  hitAt: number;
  diedAt: number;
  seen: number;
  fresh: boolean;
  lastWalkPose?: number;
  /** Where its health bar hangs, in canvas px. */
  bar: Point;
  /** Step F1: its place in the crowd at the gate, as drawn (crowd.ts); zero lag and turn when it is not in one. */
  queued: Queued;
  /** Its own copies of the model's materials, so it alone flashes, darkens and glows (tint.ts). */
  skins: THREE.MeshStandardMaterial[];
}

interface Flight {
  kind: TowerKind;
  holder: THREE.Group;
  from: THREE.Vector3;
  to: THREE.Vector3;
  launch: number;
  land: number;
  key: number;
  targetId: number;
  due: boolean;
  hit: boolean;
  settled: boolean;
  /** A gun's shot: it has struck, and the tick it last left a puff behind. */
  landed: boolean;
  trailed: number;
}

/** A flight's holder points +Z where it goes; the shot's nose is at -Z. */
const HALF_TURN = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);

/** An arrow left in the enemy it struck: a child of that enemy's figure, with a material of its own to fade. */
interface Stuck {
  mesh: THREE.Object3D;
  materials: THREE.Material[];
  host: EnemyFigure | null;
  since: number;
}

function turnToward(from: number, to: number, most: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return from + Math.max(-most, Math.min(most, d));
}

const clamp01 = (n: number): number => Math.max(0, Math.min(1, n));

/** How far off its road's centre line enemy `id` walks. */
function lane(id: number, spread: number): number {
  return ((((id * 37) % 9) - 4) / 4) * spread;
}

/**
 * Contact shadows for the scenery (milestone 63): one soft dark disc on the
 * ground under each piece, all of them one instanced mesh and one draw. They
 * do not depend on the sun's shadow map, so the light setting, where the
 * wood casts no shadows, keeps its trees and rocks seated on the ground.
 */
function contactShadows(spots: readonly { x: number; y: number; radius: number }[]): THREE.InstancedMesh {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const pen = canvas.getContext('2d')!;
  const fade = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, 'rgba(20,28,14,0.55)');
  fade.addColorStop(0.55, 'rgba(20,28,14,0.32)');
  fade.addColorStop(1, 'rgba(20,28,14,0)');
  pen.fillStyle = fade;
  pen.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const disc = new THREE.PlaneGeometry(2, 2);
  disc.rotateX(-Math.PI / 2);
  const mesh = new THREE.InstancedMesh(disc, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }), spots.length);
  const matrix = new THREE.Matrix4();
  spots.forEach((spot, i) => mesh.setMatrixAt(i, matrix.makeScale(spot.radius, 1, spot.radius).setPosition(spot.x, 0.7, spot.y)));
  // Over the painted ground (order 1), under see-through scenery (2) and the marks (3).
  mesh.renderOrder = 1.5;
  mesh.frustumCulled = false;
  return mesh;
}

/** Town pieces with a roof that smokes. */
const ROOFED = /^(Cottage|House)/;

/** How far the top of a kit piece leans in the wind, in sim px: trees most, bushes and reeds a little, stone and timber not at all. */
function leanOf(piece: string): number {
  if (/^(Oak|Birch|Willow|Spruce|Pine)/.test(piece)) return 2.2;
  return /^(Bush|Gorse|Reeds)/.test(piece) ? 0.8 : 0;
}

/** True when the device asks for less motion: the wind does not blow. */
const stillness = (): boolean => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** How many tufts a tuft mesh was made with. */
const TUFTS_LAID = (mesh: THREE.InstancedMesh): number => mesh.instanceMatrix.count;


export class BoardView {
  private readonly host = document.createElement('div');
  private readonly canvas = document.createElement('canvas');
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly observer: ResizeObserver;
  private readonly fitNow = () => this.fit();
  private readonly lookahead = new Lookahead(0);
  private readonly trails: Trails;
  private readonly towers = new Map<number, TowerFigure>();
  private readonly enemies = new Map<number, EnemyFigure>();
  private readonly fallen: EnemyFigure[] = [];
  private readonly spare = new Map<EnemyKind, EnemyFigure[]>();
  private readonly flights: Flight[] = [];
  private readonly spareFlights = new Map<TowerKind, Flight[]>();
  private readonly stuck: Stuck[] = [];
  /**
   * Milestone 63: one arrow of each kind that sticks, made as stick() makes them (its own see-through material),
   * drawn too small to see for a few frames at load and after a change of setting, so the first arrow to stick
   * in play needs no new shader (it took 56 to 180 ms on this Mac). Hidden after; kept, so the shader stays.
   */
  private readonly warmArrows: THREE.Object3D[] = [];
  private warmingArrows = 0;
  private readonly walked = new Set<EnemyType>();
  private readonly fell = new Set<EnemyType>();
  private readonly calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  private shakenAt = NEVER;
  private shakes = 0;
  private readonly jolt = { x: 0, y: 0 };
  /** Each tower kind's body, stand and shot, taken apart once. */
  private readonly parts = new Map<TowerKind, { body: THREE.Object3D; stand: THREE.Object3D | undefined; shot: THREE.Object3D | undefined }>();
  // `casts` (citadel step C5's art): when the piece casts a shadow, on every setting, on the full one only, or never.
  private readonly scenery: { mesh: THREE.InstancedMesh; spots: number; thins: boolean; casts?: 'always' | 'full' | 'never' }[] = [];
  private readonly cellMark: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly selectMark: THREE.Mesh;
  private readonly rings: THREE.Group[] = [];
  private readonly ghosts = new Map<TowerKind, TowerFigure>();
  private ghost: TowerFigure | null = null;
  private ghostCell = -1;
  private ghostTarget = false;
  private readonly sun = new THREE.DirectionalLight();
  private above!: THREE.HemisphereLight;
  /** The lights and the sky at full strength; the Fire Arrows dim them for a moment (dusk()). */
  private bright = { key: 1, above: 1, haze: new THREE.Color() };
  private dusked = 0;
  /** Citadel step C3: the gate in the gatehouse. */
  private citadelGate: CitadelGate | null = null;
  /** Citadel step C5: every mesh of tier one's art, for the sight test hook. */
  private citadelSolids: THREE.Mesh[] = [];
  /** Citadel step C6: its water, foam, spray, flames and warm patches; and the automatic steps taken past the light setting. */
  private ambience: CitadelAmbience | TierAmbience | null = null;
  private shedSteps = 0;
  private water: Water | null = null;
  private tufts: THREE.InstancedMesh | null = null;
  private smoke: Smoke | null = null;
  private grade: Grade | null = null;
  private fadedAt = 0;
  /** Scenery that stands between the camera and build cells (boards/sight.ts): each its own mesh, so it alone can fade. */
  private readonly hiders: { mesh: THREE.Mesh; material: THREE.Material; cells: Set<number>; opacity: number }[] = [];
  /** The wood's standing trees (grove.ts), laid at the first pose of a game on a board with trees. */
  private grove?: Grove;
  /** The marsh's cells and tide (marshTide.ts), laid at the first pose of a game on a board with low banks. */
  private marsh?: MarshTide;
  /** Mud Season's mud (mire.ts), laid at the first pose of a game on a board with mud. */
  private mire?: Mire;
  /** Harvest Fires' leaf piles (leafPiles.ts), laid at the first pose of a game that has them. */
  private leafPiles?: LeafPiles3d;
  private saltTide?: SaltTide;
  private realms?: Realms;
  private lightsOnShore?: Headlands;
  private wrecks?: WreckFleet;
  private readonly gauge: SpeedGauge;
  /** Milestone 70: each automatic step down this visit, as the ?perf=1 readout shows it (what the gauge saw when it tripped). */
  private readonly stepsDown: string[] = [];
  private readonly bornAt = performance.now();
  /**
   * The clock the speed gauge reads once a drawn frame. A test sets a fixed
   * gap a frame (frameGap) so the step down is the same on any renderer.
   */
  private gaugeClock: () => number = () => performance.now();
  private readonly readout: { root: HTMLDivElement; text: HTMLSpanElement; setting: HTMLButtonElement } | null;
  private quality: Quality;
  private pinned: boolean;
  private frames = 0;
  private time = 0;
  private dt = 0;
  /** Step F1: the crowd at the gate (crowd.ts). */
  private readonly crowd = new Crowd();
  private lastFit = '';
  private gone = false;
  // Scratch, so the hot paths make nothing.
  private readonly spot: TrailSpot = { x: 0, y: 0, angle: 0 };
  private readonly tint: Tint = { ...NO_TINT };
  /** The pools of tar the tufts were last laid flat for, and how many lie flat. */
  private tarKey = '';
  private flatTufts = 0;
  private readonly fx: BoardFx;
  private readonly machines: Machines;
  private readonly blockers: Blockers;
  private readonly town: Town;
  private readonly enemySpot: EnemySpot = { x: 0, y: 0, altitude: 0, girth: 0, height: 0, ground: 0 };
  /** Where enemy `id` is drawn this frame, for what the effects hang on it. */
  private readonly spotOf = (id: number): EnemySpot | null => {
    const figure = this.enemies.get(id);
    if (!figure) return null;
    const out = this.enemySpot, kind = figure.kind;
    out.x = figure.x;
    out.y = figure.y;
    out.ground = this.lift(figure.x, figure.y);
    out.altitude = kind.altitude + out.ground;
    out.girth = kind.chest * kind.scale * 0.62;
    out.height = kind.top * kind.scale;
    return out;
  };
  private readonly v1 = new THREE.Vector3();
  private readonly v2 = new THREE.Vector3();
  /**
   * The ground's height at board point (x, y): on a high cell, its slab's top (milestone 70, rise.ts); on the
   * citadel (step C3) its ground at several heights (citadel/relief.ts); else 0. Figures, bars, shots and effects all stand on it.
   */
  private readonly lift = (x: number, y: number): number => this.layout.heightAtXY(x, y);
  /** The height of the ground a cell's tower stands on. */
  private readonly cellLift = (cell: Cell): number => this.lift(cell.col * CELL + CELL / 2, cell.row * CELL + CELL / 2);

  constructor(
    private readonly phaserCanvas: HTMLCanvasElement,
    private readonly layout: Layout3d,
    private readonly map: MapDef,
    private readonly assets: Look3dAssets,
    private readonly options: ViewOptions,
  ) {
    this.quality = options.quality;
    this.pinned = options.pinned;
    this.gauge = new SpeedGauge(options.displayMs);
    this.trails = new Trails(map);
    // The host is the dark page behind the whole Phaser canvas (the HUD's
    // backdrop); the WebGL canvas inside it covers the layout's scene box.
    this.host.ariaHidden = 'true';
    this.host.style.cssText = 'position:fixed;overflow:hidden;pointer-events:none;z-index:-1;background:#111418';
    this.canvas.style.cssText = 'position:absolute;display:block';
    this.canvas.dataset.look = '3d';
    this.host.append(this.canvas);
    phaserCanvas.parentElement!.insertBefore(this.host, phaserCanvas);

    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    const sky = this.skyNow();
    this.scene.background = new THREE.Color(sky.haze);
    // Distance haze: the far trees fade toward the sky's colour.
    const { haze } = layout.camera.spec;
    // The citadel's haze starts further off (citadel/look.ts).
    const hazeScale = layout.relief ? CITADEL_LOOK.haze : 1;
    this.scene.fog = new THREE.Fog(sky.haze, haze.near * hazeScale, haze.far * hazeScale);
    // The same numbers as the camera that places taps (lens.test.ts).
    this.camera = drawingCamera(layout);

    this.light();
    this.ground();
    this.lay();

    const flat = (color: number, opacity: number) =>
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false });
    this.cellMark = new THREE.Mesh(new THREE.PlaneGeometry(CELL - 3, CELL - 3), flat(0xffffff, 0.4));
    this.cellMark.rotation.x = -Math.PI / 2;
    this.cellMark.renderOrder = 3;
    this.selectMark = new THREE.Mesh(new THREE.RingGeometry(19, 22, 48), flat(0xfff2b0, 0.95));
    this.selectMark.rotation.x = -Math.PI / 2;
    this.selectMark.renderOrder = 3;
    this.scene.add(this.cellMark, this.selectMark);
    this.cellMark.visible = this.selectMark.visible = false;

    const exit = map.path[map.path.length - 1];
    // Uneven ground (the citadel): every effect stands on it and every mark on the ground is laid on it (drape.ts).
    const ground = layout.relief ? this.lift : null;
    this.fx = new BoardFx(this.scene, assets, options.sky === 'night', { x: MAP_WIDTH, y: exit.y, height: MAP_HEIGHT }, this.lift, ground);
    this.blockers = new Blockers(this.scene, assets, this.fx, ground);
    const before = this.scene.children.length;
    this.town = new Town(this.scene, assets, this.fx, map);
    // The citadel's road ends in its yard: the town (its flag, folk and sacks at the board's east edge) is not drawn there.
    if (layout.relief) for (const child of this.scene.children.slice(before)) child.visible = false;
    this.machines = new Machines(this.scene, assets, this.fx, {
      nearest: (x, y, range) => this.nearest(x, y, range),
      strike: (id, toX, toY, ground, out) => this.strike(id, toX, toY, ground, out),
      start: map.path[0],
      lift: this.lift,
    });
    this.warmStuck();

    if (options.world.grade) {
      this.grade = new Grade(this.renderer, this.scene, this.camera);
      this.renderer.info.autoReset = false;
    }
    this.readout = options.perf ? this.makeReadout(options.perf.load) : null;
    this.fx.facing = this.camera.quaternion;
    this.applyQuality();
    this.observer = new ResizeObserver(this.fitNow);
    this.observer.observe(phaserCanvas);
    window.addEventListener('resize', this.fitNow);
    this.fit();
  }

  /** The light the view is drawn in: the level's sky; on a citadel tier (step F2) its own haze and sun over it (tierLook.ts). */
  private skyNow(): Sky {
    const sky = skyLight(this.options.sky, this.options.world.lighting);
    return isTierBoard(this.map.id) && this.options.world.lighting ? { ...sky, ...TIER_LOOKS[this.map.id].sky } : sky;
  }

  private light(): void {
    const sky = this.skyNow();
    // The citadel's sky light is stronger, and a soft light from the camera's side lifts the faces it sees (citadel/look.ts).
    const ambient = sky.ambient * (this.layout.relief ? CITADEL_LOOK.ambient : 1);
    this.above = new THREE.HemisphereLight(sky.above, sky.below, ambient);
    this.scene.add(this.above);
    this.bright = { key: sky.keyPower, above: ambient, haze: new THREE.Color(sky.haze) };
    if (this.layout.relief) {
      // From the camera's side, low (CITADEL_LOOK.fill.rise of the camera's own height), so it lights upright faces most.
      const eye = this.layout.camera.spec.position;
      const fill = new THREE.DirectionalLight(CITADEL_LOOK.fill.colour, CITADEL_LOOK.fill.power);
      fill.position.set(eye.x, eye.y * CITADEL_LOOK.fill.rise, eye.z);
      fill.target.position.set(MAP_WIDTH / 2, 0, MAP_HEIGHT / 2);
      this.scene.add(fill, fill.target);
    }
    const sun = this.sun;
    sun.color.set(sky.key);
    sun.intensity = sky.keyPower;
    sun.position.set(MAP_WIDTH / 2 + sky.keyFrom.x, sky.keyFrom.y, MAP_HEIGHT / 2 + sky.keyFrom.z);
    sun.target.position.set(MAP_WIDTH / 2, 0, MAP_HEIGHT / 2);
    sun.castShadow = true;
    sun.shadow.camera.near = 200;
    sun.shadow.camera.far = 2600;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.6;
    this.scene.add(sun, sun.target);
    if (sky.rim) {
      const rim = new THREE.DirectionalLight(sky.rim.colour, sky.rim.power);
      rim.position.set(MAP_WIDTH / 2 + sky.rim.from.x, sky.rim.from.y, MAP_HEIGHT / 2 + sky.rim.from.z);
      rim.target.position.set(MAP_WIDTH / 2, 0, MAP_HEIGHT / 2);
      this.scene.add(rim, rim.target);
    }
  }

  private ground(): void {
    // Citadel step C5: tier one's art (citadel/art.ts) on its painted ground, the bridge's road and the cells' outlines.
    if (this.layout.relief) {
      if (isTierBoard(this.map.id)) this.tierTwo(this.map.id);
      else this.citadel();
      return;
    }
    const board = BOARDS[this.map.id];
    if (!board) return;
    const ground = realmGround(this.map, board.ground);
    const tile = grassTile(ground);
    const grass = new THREE.CanvasTexture(tile);
    grass.colorSpace = THREE.SRGBColorSpace;
    grass.wrapS = grass.wrapT = THREE.RepeatWrapping;
    const far = { width: 9000, height: 9000 };
    // One tile covers 128 sim px, as in the patch.
    grass.repeat.set(far.width / 128, far.height / 128);
    grass.anisotropy = 4;
    const world = this.options.world;
    // With the ground step the far field's green varies too: broad patches in its corners' colours, at no cost in draws.
    const plane = new THREE.PlaneGeometry(far.width, far.height, world.ground ? 60 : 1, world.ground ? 60 : 1);
    if (world.ground) {
      const rand = mulberry(6365), count = plane.getAttribute('position').count, colours = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const shade = 0.86 + rand() * 0.2, warm = (rand() - 0.5) * 0.12;
        colours.set([shade + warm, shade, shade - warm * 1.5], i * 3);
      }
      plane.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    }
    const field = new THREE.Mesh(plane, new THREE.MeshLambertMaterial({ map: grass, vertexColors: world.ground }));
    field.rotation.x = -Math.PI / 2;
    field.position.set(PATCH.x + PATCH.width / 2, 0, PATCH.y + PATCH.height / 2);
    field.receiveShadow = true;

    const painted = new THREE.CanvasTexture(boardPatch(this.map, tile, ground, world.ground));
    painted.colorSpace = THREE.SRGBColorSpace;
    painted.anisotropy = 8;
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(PATCH.width, PATCH.height),
      new THREE.MeshLambertMaterial({ map: painted, transparent: true, depthWrite: false }));
    patch.rotation.x = -Math.PI / 2;
    patch.position.set(PATCH.x + PATCH.width / 2, 0.4, PATCH.y + PATCH.height / 2);
    patch.receiveShadow = true;
    patch.renderOrder = 1;
    this.scene.add(field, patch);
    // Milestone 70: raised ground, its top the same painted patch, lit, shaded and hazed as the ground is.
    if (this.layout.raised) this.scene.add(slabMesh(this.layout.raised, painted, board.rise?.rock, board.rise?.crag));
    if (world.ground) {
      this.tufts = tuftMesh(this.map, ground, world.motion && !stillness());
      this.scene.add(this.tufts);
    }
    const shapes = waterShapes(this.map, ground.water);
    if (ground.water && shapes.length) {
      this.water = new Water(shapes, ground.water);
      this.scene.add(this.water.mesh);
    }
    // Hard Winter: the ice and its open shortcut (ice.ts), in grey.
    if (this.map.ice?.length) this.scene.add(iceGroup(this.map));
  }

  /** Citadel step C5: tier one's art, its shared pieces thinned with the trees on the light setting. */
  private citadel(): void {
    if (!this.assets.layout) throw new Error('The citadel has no layout file');
    const painted = new THREE.CanvasTexture(paintCitadelGround());
    painted.colorSpace = THREE.SRGBColorSpace;
    painted.anisotropy = 8;
    const art = citadelArt(this.assets.kit, this.assets.layout, painted);
    this.scene.add(art.root, bridgeRoad(), cellOutlines());
    this.scenery.push(...art.scenery);
    this.citadelSolids = art.solids;
    // Step C6: moving water, glow and spray. The flames and spray move only where the trees would sway.
    // ?fxoff=fall,foam,...: groups left out, to read each one's cost on a phone with ?perf=1 (test support, no menu).
    this.ambience = new CitadelAmbience(this.assets.kit, this.assets.layout, this.camera.quaternion, this.options.world.motion && !stillness(),
      groupsOff(typeof location === 'undefined' ? '' : location.search));
    this.water = this.ambience.water;
    this.scene.add(this.ambience.root);
  }

  /**
   * The citadel's upper tiers: from step F2 each in its own look (tierLook.ts): its painted ground (tierPaint.ts) on
   * its relief's lattice, its works in the shared kit (tierArt.ts) and its wall spots outlined; from step F3 level
   * 31's water, glow and spray where the tier has water or fire (tierAmbience.ts).
   */
  private tierTwo(id: TierMapId): void {
    const tier = tierView(id), look = TIER_LOOKS[id];
    const painted = new THREE.CanvasTexture(paintTierGround(id, tier));
    painted.colorSpace = THREE.SRGBColorSpace;
    painted.anisotropy = 8;
    const art = tierArt(id, tier, this.assets.kit);
    this.scene.add(tierTwoGround(tier, painted), art.root, wallSpotOutlines(tier));
    this.scenery.push(...art.scenery);
    this.citadelSolids = art.solids;
    const stream = look.water ? TIER_STREAMS[id] : undefined;
    this.ambience = new TierAmbience({
      stream: stream && { ...stream, top: Math.min(tier.wall.bottom + 14, tier.drawnHeight((stream.x0 + stream.x1) / 2, stream.lip - 6) - 4) },
      braziers: look.fire ? art.braziers : [],
      face: art.face,
    }, this.assets.kit, this.camera.quaternion, this.options.world.motion && !stillness(), groupsOff(typeof location === 'undefined' ? '' : location.search));
    this.water = this.ambience.water;
    this.scene.add(this.ambience.root);
  }

  /** The board's scenery, each kit piece as one instanced mesh. */
  private lay(): void {
    const board = boardOf(this.map.id);
    if (!board) return;
    const kit = this.assets.kit;
    const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    const at = new THREE.Vector3(), size = new THREE.Vector3();
    const eye = this.layout.camera.spec.position, cells = buildCells(this.map);
    // Where each piece meets the ground: a soft dark patch under it (milestone 63).
    const contacts: { x: number; y: number; radius: number }[] = [];
    const moving = this.options.world.motion, windy = moving && !stillness();
    // Where smoke leaves each roof of the town.
    const roofs: { x: number; y: number; z: number }[] = [];
    for (const laid of board.scenery(this.map, this.layout.kind, this.layout.camera.spec)) {
      if (this.map.works && !/House|Town|Cave|Cottage|Hut|Sign/.test(laid.piece)) continue;
      const piece = kit.pieces.get(laid.piece);
      if (!piece || !laid.spots.length) continue;
      // A tinted piece (milestone 70's Pass blockout: the Switchback crags cooled to grey) has a copy of its material.
      let own = piece.material as THREE.Material;
      if (laid.tint && 'color' in own) {
        own = own.clone();
        (own as THREE.MeshStandardMaterial).color.multiply(new THREE.Color(laid.tint));
      }
      const geometry: THREE.BufferGeometry = piece.geometry.clone();
      geometry.applyMatrix4(matrix.compose(at.set(0, 0, 0), piece.quaternion, piece.scale));
      // Milestone 70: a board's snow made to read white under its light (snow.ts), once, on this copy.
      if (laid.cast) castRock(geometry, laid.cast);
      if (board.snow) coolSnow(geometry, this.options.sky === 'night' ? board.snow.night : board.snow.day);
      geometry.computeBoundingBox();
      const box = geometry.boundingBox!;
      const unit = laidUnit(laid, box.min, box.max);
      // A spot that hides build cells from this camera is drawn as a mesh of its own; the rest of the piece's spots are one instanced mesh.
      const flat = geometry.index ? geometry.toNonIndexed() : geometry;
      const shape: Shape = { min: box.min, max: box.max, triangles: flat.getAttribute('position').array as Float32Array };
      const open: typeof laid.spots[number][] = [];
      // A piece on the road or on the water has no ground under it to darken.
      const reach = laid.carriesRoad || laid.piece === 'Lily' ? 0 : Math.max(box.max.x - box.min.x, box.max.z - box.min.z) * unit * 0.6;
      for (const spot of laid.spots) {
        if (reach) contacts.push({ x: spot.x, y: spot.y, radius: reach * spot.scale });
        if (moving && ROOFED.test(laid.piece)) {
          // Toward one end of the ridge, a little under its top.
          const along = box.max.x * 0.45 * unit * spot.scale, cos = Math.cos(spot.turn), sin = Math.sin(spot.turn);
          roofs.push({ x: spot.x + cos * along, y: box.max.y * unit * spot.scale * 0.94, z: spot.y - sin * along });
        }
        const behind = cellsBehind(stand(laid.piece, shape, unit, spot), eye, cells, this.cellLift);
        if (!behind.length) {
          open.push(spot);
          continue;
        }
        const material = own.clone();
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(spot.x, 0, spot.y);
        mesh.quaternion.setFromAxisAngle(up, spot.turn);
        mesh.scale.setScalar(unit * spot.scale);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        // See-through, it is drawn after the painted ground (order 1) and before the marks (order 3).
        mesh.renderOrder = 2;
        this.hiders.push({ mesh, material, cells: new Set(behind.map(cellKey)), opacity: 1 });
        this.scene.add(mesh);
      }
      if (flat !== geometry) flat.dispose();
      if (!open.length) continue;
      // What grows bends in the wind: a copy of the piece's material that leans its top a little (sway.ts).
      const lean = windy ? leanOf(laid.piece) : 0;
      let material = own;
      if (lean) {
        material = material.clone();
        sways(material, box.max.y, lean / unit);
      }
      const mesh = new THREE.InstancedMesh(geometry, material, open.length);
      open.forEach((spot, i) => {
        turn.setFromAxisAngle(up, spot.turn);
        matrix.compose(at.set(spot.x, 0, spot.y), turn, size.setScalar(unit * spot.scale));
        mesh.setMatrixAt(i, matrix);
      });
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scenery.push({ mesh, spots: open.length, thins: laid.thins });
      this.scene.add(mesh);
    }
    if (this.options.world.lighting && contacts.length) this.scene.add(contactShadows(contacts));
    if (roofs.length) {
      this.smoke = new Smoke(roofs, this.camera.quaternion, this.options.sky === 'night');
      this.scene.add(this.smoke.mesh);
    }
  }

  /**
   * Scenery in front of build cells steps aside: mostly see-through while a
   * tower is being placed or moved, or while a tower on one of the cells it
   * hides is selected, and solid again after. Nothing moves and its shadow
   * stays; solid, it is drawn exactly as the rest of the scenery is.
   */
  private fade(marks: UiMarks): void {
    if (!this.hiders.length) return;
    const now = performance.now(), step = 1 - Math.exp(-Math.max(0, now - this.fadedAt) / FADE_MS);
    this.fadedAt = now;
    for (const hider of this.hiders) {
      const want = marks.ghost || (marks.selected && hider.cells.has(cellKey(marks.selected))) ? SEE_THROUGH : 1;
      if (hider.opacity === want) continue;
      hider.opacity += (want - hider.opacity) * step;
      if (Math.abs(want - hider.opacity) < 0.02) hider.opacity = want;
      const material = hider.material, clear = hider.opacity < 1;
      if (material.transparent !== clear) {
        material.transparent = clear;
        // See-through, it must not stop the marks and figures behind it from being drawn.
        material.depthWrite = !clear;
        material.needsUpdate = true;
      }
      material.opacity = hider.opacity;
    }
  }

  /** Put the current setting into effect: shadow size, what casts, how many trees, pixel density. */
  private applyQuality(): void {
    const spec = QUALITIES[this.quality];
    const shadow = this.sun.shadow;
    if (shadow.mapSize.x !== spec.shadowMap) {
      shadow.mapSize.set(spec.shadowMap, spec.shadowMap);
      shadow.map?.dispose();
      shadow.map = null;
    }
    // With the wood out of the shadow pass the map only has to cover the board, so its texels are spent there.
    const box = shadow.camera;
    box.left = spec.sceneryShadows ? -760 : -560;
    box.right = -box.left;
    box.top = spec.sceneryShadows ? 560 : 340;
    box.bottom = -box.top;
    box.updateProjectionMatrix();
    for (const item of this.scenery) {
      if (item.casts) item.mesh.castShadow = item.casts === 'always' || (item.casts === 'full' && spec.sceneryShadows);
      if (!item.thins) continue;
      item.mesh.count = Math.max(1, Math.ceil(item.spots * spec.trees));
      if (!item.casts) item.mesh.castShadow = spec.sceneryShadows;
    }
    if (this.tufts) this.tufts.count = Math.ceil(TUFTS_LAID(this.tufts) * spec.trees);
    this.ambience?.setShed(shedOf(this.quality, this.shedSteps));
    this.fx.setDetail(this.quality);
    this.warmStuck();
    this.blockers.warm();
    this.lastFit = '';
    this.fit();
    this.gauge.reset();
    if (this.readout) this.readout.setting.textContent = `Setting: ${this.quality}${this.pinned ? '' : ' (auto)'}`;
  }

  /**
   * Test hook: the speed gauge sees every drawn frame as `ms` long (null:
   * the real clock again) and starts measuring afresh, warm-up included.
   * Only the gauge reads this clock.
   */
  frameGap(ms: number | null): void {
    let now = performance.now();
    this.gaugeClock = ms === null ? () => performance.now() : () => (now += ms);
    this.gauge.reset();
  }

  /**
   * Citadel step C6: on the light setting, shed the next of the effects it keeps (the foam's motion, then the
   * flicker; the light setting itself sheds the spray). False when there is nothing left to shed, or no
   * effects (every other board). The automatic step down calls it; tests call it to step by hand.
   */
  shedNext(): boolean {
    if (!this.ambience || this.quality !== 'light' || shedOf('light', this.shedSteps + 1).length === shedOf('light', this.shedSteps).length) return false;
    this.shedSteps++;
    const shed = shedOf('light', this.shedSteps);
    this.stepsDown.push(`${shed[shed.length - 1]} off at ${((performance.now() - this.bornAt) / 1000).toFixed(0)} s: `
      + `median ${this.gauge.median.toFixed(1)} 95th ${this.gauge.p95.toFixed(1)}, ${this.enemies.size} enemies ${this.towers.size} towers ${this.flights.length} shots`);
    this.ambience.setShed(shed);
    this.gauge.reset();
    return true;
  }

  /**
   * Citadel step C6, test support: what each of its effects costs the GPU in this frame (fragments shaded,
   * overlaps counted; CitadelAmbience.coverage). Null on other boards.
   */
  ambienceCoverage(): (Record<Group, Coverage> & { screen: number; rest: Coverage }) | null {
    if (!this.ambience) return null;
    this.scene.updateMatrixWorld(true);
    return this.ambience.coverage(this.renderer, this.scene, this.camera);
  }

  /** Choose the setting by hand ('auto' lets the measured speed choose again, from full). */
  setQuality(choice: Quality | 'auto'): void {
    this.pinned = choice !== 'auto';
    this.shedSteps = 0;
    // Auto measures again from the top: the full setting with its grade.
    if (choice === 'auto') this.options.world.tooSlowForGrade = false;
    this.quality = choice === 'auto' ? 'full' : choice;
    this.options.onQuality(this.quality, this.pinned);
    this.applyQuality();
  }

  private makeReadout(load: () => void): { root: HTMLDivElement; text: HTMLSpanElement; setting: HTMLButtonElement } {
    const root = document.createElement('div');
    root.dataset.look3dPerf = '';
    root.style.cssText = 'position:fixed;left:max(6px,env(safe-area-inset-left));top:max(6px,env(safe-area-inset-top));z-index:5;'
      + 'font:12px/1.35 ui-monospace,Menlo,monospace;color:#fff;background:rgba(0,0,0,.72);padding:6px 8px;border-radius:6px;max-width:92vw';
    const text = document.createElement('span');
    text.style.cssText = 'display:block;white-space:pre';
    text.textContent = '3D: measuring';
    const button = (label: string, act: () => void): HTMLButtonElement => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.style.cssText = 'font:inherit;margin:4px 6px 0 0;padding:6px 8px;border-radius:5px;border:1px solid #888;background:#222;color:#fff';
      b.addEventListener('click', act);
      return b;
    };
    const next: Record<string, Quality | 'auto'> = { auto: 'full', full: 'light', light: 'auto' };
    const setting = button('', () => this.setQuality(next[this.pinned ? this.quality : 'auto']));
    setting.dataset.look3dSetting = '';
    const loadButton = button('Load: 40 enemies, 6 towers', load);
    loadButton.dataset.look3dLoad = '';
    root.append(text, loadButton, setting);
    document.body.append(root);
    return { root, text, setting };
  }

  /** The figure a tower of `type` is drawn as, when the tables have one and its model was fetched for this level. */
  private figureKind(type: TowerType): TowerKind | undefined {
    const kind = TOWER_KINDS[type];
    return kind && this.assets.models[kind.model] ? kind : undefined;
  }

  private enemyKind(type: EnemyType): EnemyKind | undefined {
    const kind = ENEMY_KINDS[type];
    return kind && this.assets.models[kind.model] ? kind : undefined;
  }

  /** A tower kind's model taken apart: the figure, its stand and the shot it fires. */
  private partsOf(kind: TowerKind): { body: THREE.Object3D; stand: THREE.Object3D | undefined; shot: THREE.Object3D | undefined } {
    let parts = this.parts.get(kind);
    if (!parts) {
      const body = cloneSkinned(this.assets.models[kind.model]!.scene);
      const stand = kind.parts.stand ? body.getObjectByName(kind.parts.stand) : undefined;
      const shot = body.getObjectByName(kind.parts.shot);
      stand?.removeFromParent();
      shot?.removeFromParent();
      parts = { body, stand, shot };
      this.parts.set(kind, parts);
    }
    return parts;
  }

  /** A tower's figure on its stand. `faint` is the placement ghost. */
  private figure(kind: TowerKind, key: number, faint: boolean): TowerFigure {
    const parts = this.partsOf(kind);
    const root = new THREE.Group();
    const body = cloneSkinned(parts.body);
    body.scale.setScalar(kind.scale);
    body.position.y = kind.lift * kind.scale;
    root.add(body);
    if (parts.stand) {
      const stand = parts.stand.clone();
      stand.position.set(0, kind.lift * kind.scale, 0);
      stand.scale.multiplyScalar(kind.standScale ?? kind.scale);
      root.add(stand);
    }
    shadows(root, !faint, false);
    if (!faint) root.add(contactPatch(TOWER_CONTACT));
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
    }
    this.scene.add(root);
    return {
      ...clipsFor(body, this.assets.models[kind.model]!), key, kind, root, body,
      loaded: kind.parts.loaded ? body.getObjectByName(kind.parts.loaded) : undefined,
      yaw: 0, aim: 0, coming: false, drawFrom: 0, loose: 0, land: 0, toX: 0, toY: 0, targetId: -1,
      lastLoose: NEVER, heldFrom: NEVER, pace: 1, seen: -1,
    };
  }

  /** The live enemy nearest (x, y) within `range`, or null. */
  private nearest(x: number, y: number, range: number): EnemyFigure | null {
    let best: EnemyFigure | null = null;
    let gap = range * range;
    for (const enemy of this.enemies.values()) {
      const d = (enemy.x - x) ** 2 + (enemy.y - y) ** 2;
      if (d <= gap) {
        gap = d;
        best = enemy;
      }
    }
    return best;
  }

  private tower(type: TowerType, kind: TowerKind, cell: Cell): TowerFigure {
    const key = cellKey(cell);
    let tower = this.towers.get(key);
    if (tower) return tower;
    tower = this.figure(kind, key, false);
    const x = cell.col * CELL + CELL / 2, y = cell.row * CELL + CELL / 2;
    tower.root.position.set(x, this.lift(x, y), y);
    const ghost = this.ghost;
    const target = this.nearest(x, y, TOWER_DEFS[type].base.range);
    if (ghost && ghost.kind === kind && this.ghostCell === key) {
      // It was shown here as the ghost: it keeps the ghost's stance and draw.
      tower.yaw = tower.aim = ghost.yaw;
      tower.heldFrom = ghost.heldFrom;
    } else {
      // A new tower looks down the board, toward the road's start, or at an enemy already in range.
      const start = this.map.path[0];
      tower.yaw = tower.aim = target ? yawTo(target.x - x, target.y - y) : yawTo(start.x - x, start.y - y);
    }
    // The sim fires a new tower's first shot on the next tick if an enemy is in
    // range: there is no time to draw after it is placed. So it is placed with
    // its bow already drawn (the ghost drew it while the player aimed) and
    // looses at once.
    if (target && tower.heldFrom === NEVER) tower.heldFrom = this.time - kind.drawTicks;
    if (!target) tower.heldFrom = NEVER;
    this.towers.set(key, tower);
    return tower;
  }

  private enemy(id: number, type: EnemyType, kind: EnemyKind, road: string | undefined, distance: number): EnemyFigure {
    let figure = this.spare.get(kind)?.pop();
    if (figure) figure.root.visible = true;
    else {
      const root = cloneSkinned(this.assets.models[kind.model]!.scene);
      root.scale.setScalar(kind.scale);
      shadows(root, true, false);
      const skins = ownSkins(root);
      root.add(contactPatch(kind.scale * (kind.contact ?? ENEMY_CONTACT), kind.scale, kind.altitude));
      this.scene.add(root);
      figure = {
        skins,
        ...clipsFor(root, this.assets.models[kind.model]!), id, type, kind, root, road, distance, before: distance,
        x: 0, y: 0, yaw: 0, hitAt: NEVER, diedAt: NEVER, seen: -1, fresh: true, bar: { x: 0, y: 0 }, queued: { lag: 0, k: 0, side: 0 },
      };
    }
    this.walked.add(type);
    figure.id = id;
    figure.type = type;
    figure.road = road;
    figure.distance = figure.before = distance;
    figure.hitAt = figure.diedAt = NEVER;
    figure.fresh = true;
    figure.lastWalkPose = undefined;
    figure.queued.lag = figure.queued.k = 0;
    this.place(figure, 0);
    this.enemies.set(id, figure);
    return figure;
  }

  /** Where an enemy stands `alpha` of a tick past its last tick; returns the distance along its road it is drawn at. */
  private place(figure: EnemyFigure, alpha: number): number {
    // Between ticks it is drawn between where it was a tick ago and where it is now: one tick behind the sim, and never past it.
    // In a crowd at the gate (step F1, crowd.ts) it is drawn at its place in the queue, short of where the sim has it.
    const q = figure.queued, distance = between(figure.before, figure.distance, alpha) - q.lag;
    const spot = this.trails.at(figure.road, distance, this.spot);
    const side = lane(figure.id, figure.kind.spread) * (1 - q.k) + q.side * q.k;
    figure.x = spot.x - Math.sin(spot.angle) * side;
    figure.y = spot.y + Math.cos(spot.angle) * side;
    return distance;
  }

  /** Step F1: each walker's place in the crowd at a standing gate this frame (crowd.ts), moved on by `dt` ticks. */
  private queueAtGate(state: GameState, alpha: number, dt: number): void {
    const gate = state.gate;
    if (!gate) return;
    const walkers = [];
    // The gate's distance along each road, once a frame per road (a horde shares two or three).
    const gateOn = new Map<string | undefined, number | undefined>();
    for (const enemy of state.enemies) {
      const figure = this.enemies.get(enemy.id);
      if (!figure) continue;
      if (!gateOn.has(enemy.road)) gateOn.set(enemy.road, distanceOnRoad(this.map, enemy.road, gate));
      walkers.push({ id: enemy.id, distance: between(figure.before, figure.distance, alpha), gateAt: gateOn.get(enemy.road), flying: ENEMY_STATS[enemy.type].flying, figure });
    }
    const places = this.crowd.places(walkers, gate.hp > 0);
    for (const w of walkers) follow(w.figure.queued, w.distance, w.gateAt, places.get(w.id), dt);
  }

  private retire(figure: EnemyFigure): void {
    for (const arrow of this.stuck) if (arrow.host === figure) this.unstick(arrow);
    figure.root.visible = false;
    figure.root.position.y = 0;
    let spare = this.spare.get(figure.kind);
    if (!spare) this.spare.set(figure.kind, spare = []);
    spare.push(figure);
  }

  private flight(kind: TowerKind): Flight {
    const spare = this.spareFlights.get(kind)?.pop();
    if (spare) {
      spare.holder.visible = true;
      return spare;
    }
    const holder = new THREE.Group();
    const model = this.partsOf(kind).shot;
    if (model) {
      const shot = model.clone();
      shot.position.set(0, 0, 0);
      // lookAt points +Z at the target; the model's tip is at -Z.
      shot.rotation.set(0, Math.PI, 0);
      shot.scale.setScalar(kind.scale);
      shot.castShadow = true;
      holder.add(shot);
    }
    this.scene.add(holder);
    return { kind, holder, from: new THREE.Vector3(), to: new THREE.Vector3(), launch: 0, land: 0, key: 0, targetId: -1, due: false, hit: false, settled: false, landed: false, trailed: 0 };
  }

  private launch(tower: TowerFigure, toX: number, toY: number, targetId: number, launch: number, land: number): Flight {
    const kind = tower.kind, at = tower.root.position;
    const dx = toX - at.x, dy = toY - at.z;
    const d = Math.hypot(dx, dy) || 1;
    const flight = this.flight(kind);
    const ahead = kind.muzzle.ahead * kind.scale, side = (kind.muzzle.side ?? 0) * kind.scale;
    flight.from.set(at.x + (dx / d) * ahead - (dy / d) * side, at.y + (kind.lift + kind.muzzle.height) * kind.scale, at.z + (dy / d) * ahead + (dx / d) * side);
    this.strike(targetId, toX, toY, false, flight.to);
    flight.launch = launch;
    flight.land = land;
    flight.key = tower.key;
    flight.targetId = targetId;
    flight.due = flight.hit = flight.settled = false;
    this.flights.push(flight);
    tower.lastLoose = launch;
    tower.heldFrom = NEVER;
    tower.aim = yawTo(dx, dy);
    flight.landed = false;
    flight.trailed = launch;
    if (kind.gun) this.fx.muzzle(flight.from.x, flight.from.y, flight.from.z, dx / d, dy / d, kind.gun.flash, kind.gun.smoke);
    return flight;
  }

  /** Where a shot at enemy `id`, aimed by the sim at (toX, toY), strikes that enemy as drawn: in its lane, chest high or (`ground`) at its feet. */
  private strike(id: number, toX: number, toY: number, ground: boolean, out: THREE.Vector3): THREE.Vector3 {
    const target = this.enemies.get(id);
    const struck = target?.kind;
    // Step F1: a walker drawn at its place in the crowd at the gate is struck there.
    if (target && struck && (target.queued.lag > 0 || target.queued.k > 0)) {
      return out.set(target.x, this.lift(target.x, target.y) + (ground ? 1 : struck.altitude + struck.chest * struck.scale), target.y);
    }
    const spot = this.trails.nearest(target?.road, toX, toY, this.spot);
    const side = struck ? lane(id, struck.spread) : 0;
    const x = toX - Math.sin(spot.angle) * side, y = toY + Math.cos(spot.angle) * side;
    return out.set(x, this.lift(x, y) + (struck && !ground ? struck.altitude + struck.chest * struck.scale : 1), y);
  }

  /** Which of the Guards and the Barricade this view draws itself, so the scene does not draw them flat over it. */
  /** The Fire Arrows' showpiece is played: the full setting, and not under reduce-motion. */
  get showpiece(): boolean {
    return this.fx.showpiece && !this.calm.matches;
  }

  get blockersDrawn(): { guards: boolean; barricade: boolean } {
    return this.blockers.drawn;
  }

  /** The player or the sim did something: recompute what is coming if it was the player. */
  onEvents(events: readonly GameEvent[], state: GameState): void {
    this.lookahead.onEvents(events);
    this.fx.onEvents(events);
    this.blockers.onEvents(events, state);
    for (const event of events) {
      if (event.kind === 'special' && event.type === 'keg' && !this.calm.matches) {
        this.shakenAt = state.tick;
        this.shakes++;
      }
      // A boss arriving or going down jolts the camera too: the flat looks' map shake cannot run over this board (fx/effects.ts).
      if ((event.kind === 'bossSpawn' || event.kind === 'bossDown') && !this.calm.matches) this.shakenAt = state.tick;
      // The Fire Arrows' volley lands a moment after the tap: the camera dips then (the full setting's showpiece).
      if (event.kind === 'special' && event.type === 'fireArrows' && this.showpiece) this.shakenAt = state.tick + VOLLEY.land;
      if (event.kind !== 'hit' && event.kind !== 'kill' && event.kind !== 'exit') continue;
      const figure = this.enemies.get(event.enemyId);
      if (!figure) continue;
      if (event.kind === 'hit') figure.hitAt = state.tick;
      else {
        this.enemies.delete(event.enemyId);
        if (event.kind === 'kill') {
          this.fell.add(figure.type);
          figure.diedAt = state.tick;
          this.fallen.push(figure);
        } else {
          this.town.sack(ENEMY_STATS[figure.type].livesCost, state.tick);
          this.retire(figure);
        }
      }
    }
  }

  /** Call after every sim tick, before its events are handed out. */
  afterTick(state: GameState): void {
    const now = state.tick;
    // Where each enemy is now and was a tick ago: frames between ticks carry it on at that pace.
    for (const enemy of state.enemies) {
      const figure = this.enemies.get(enemy.id);
      if (figure) {
        figure.before = figure.distance;
        figure.distance = enemy.distance;
        figure.road = enemy.road;
      } else {
        const kind = this.enemyKind(enemy.type);
        if (kind) this.enemy(enemy.id, enemy.type, kind, enemy.road, enemy.distance);
      }
    }
    // See ahead as far as the towers on the board need, and no further.
    let reach = 0;
    for (const tower of state.towers) reach = Math.max(reach, leadTicks(tower.type));
    this.lookahead.see(reach);
    const coming = this.lookahead.afterTick(state);
    this.machines.afterTick(state, coming);
    for (const shot of coming) {
      const kind = this.figureKind(shot.tower);
      if (!kind) continue;
      const tower = this.tower(shot.tower, kind, shot.cell);
      tower.coming = true;
      tower.loose = shot.tick - kind.flightTicks;
      tower.drawFrom = Math.max(now, tower.loose - kind.drawTicks * tower.pace);
      tower.land = shot.tick;
      tower.toX = shot.to.x;
      tower.toY = shot.to.y;
      tower.targetId = shot.targetId;
      tower.aim = yawTo(shot.to.x - tower.root.position.x, shot.to.y - tower.root.position.z);
    }
    for (const tower of this.towers.values()) {
      if (!tower.coming || now < tower.loose) continue;
      tower.coming = false;
      if (tower.land > now) this.launch(tower, tower.toX, tower.toY, tower.targetId, now, tower.land);
    }
    // Shots due now either struck (the sim fired that shot) or missed (the player changed the future).
    for (const flight of this.flights) flight.due = !flight.settled && flight.land <= now;
    for (const shot of state.shots) {
      const kind = this.figureKind(shot.tower);
      if (!kind) continue;
      const key = cellKey(shot.cell);
      let struck = false;
      for (const flight of this.flights) {
        if (flight.due && !flight.hit && flight.key === key) {
          flight.hit = struck = true;
          break;
        }
      }
      if (struck) continue;
      // Not foreseen (a tower just placed fires at once): the shot is shown leaving now.
      const tower = this.tower(shot.tower, kind, shot.cell);
      if (tower.coming && tower.land === now) tower.coming = false;
      this.launch(tower, shot.to.x, shot.to.y, shot.targetId, now, now + kind.lateFlightTicks).hit = true;
    }
    for (const flight of this.flights) if (flight.due) flight.settled = true;
  }

  /**
   * Place everything for `state`, `alpha` of a tick past its last tick.
   * After this, barAnchor() answers for this frame; frame() draws it.
   */
  pose(state: GameState, alpha: number): void {
    if (this.gone) return;
    const t = state.tick + alpha;
    this.dt = Math.max(0, Math.min(30, t - this.time));
    this.time = t;
    if (state.map.lowBanks?.length) {
      if (!this.marsh) {
        this.marsh = new MarshTide(state);
        this.scene.add(this.marsh.root);
      }
      this.marsh.update(state);
    }
    if (state.map.trees?.length) {
      if (!this.grove) {
        this.grove = new Grove(state, this.lift);
        this.scene.add(this.grove.root);
      }
      this.grove.update(state);
    }
    // Mud Season (mire.ts): the mud, laid once.
    if (state.map.mud?.length && !this.mire) this.scene.add((this.mire = new Mire(state.map, this.lift)).root);
    if (state.map.works) {
      if (!this.realms) {
        this.realms = new Realms();
        this.scene.add(this.realms.root);
      }
      this.realms.update(state, this.options.world.motion && !stillness());
    }
    if (state.level?.fog) {
      if (!this.lightsOnShore) {
        this.lightsOnShore = new Headlands(state);
        this.scene.add(this.lightsOnShore.root);
      }
      this.lightsOnShore.update(state);
    }
    if (state.level?.wrecks) {
      if (!this.wrecks) {
        this.wrecks = new WreckFleet(state);
        this.scene.add(this.wrecks.root);
      }
      this.wrecks.update(state);
    }
    if (state.level?.tideGates) {
      if (!this.saltTide) {
        this.saltTide = new SaltTide();
        this.scene.add(this.saltTide.root);
      }
      this.saltTide.update(state);
    }
    if (state.leafPiles?.length) {
      if (!this.leafPiles) {
        this.leafPiles = new LeafPiles3d(state);
        this.scene.add(this.leafPiles.root);
      }
      this.leafPiles.update(state);
    }
    if (this.ambience) this.ambience.pose(t);
    else this.water?.flow(t);
    WIND.value = t * WIND_PER_TICK;
    this.smoke?.pose(t);
    const dt = this.dt, frame = this.frames;
    this.fx.begin(t);
    this.poseWarmArrows();

    // Towers: one figure for every tower the tables can draw.
    for (const tower of state.towers) {
      const kind = this.figureKind(tower.type);
      if (!kind) continue;
      const figure = this.tower(tower.type, kind, tower.cell);
      figure.seen = frame;
      // A tower that fires faster than its clips run (the Longbow's Quick Draw) plays them faster, within MIN_PACE.
      figure.pace = paceFor(kind, towerStatsAt(state, tower).fireRate);
      figure.root.scale.setScalar((tower.upgraded ? kind.upgradedScale : 1) * this.fx.towerScale(figure.key));
    }
    for (const [key, tower] of this.towers) {
      if (tower.seen === frame) this.poseTower(tower, t, dt, false);
      else if (this.fx.leaving(key)) {
        // Sold: it shrinks away.
        tower.root.scale.setScalar(this.fx.towerScale(key));
        this.poseTower(tower, t, dt, false);
      } else {
        // Gone: give back what it alone held.
        release(tower, tower.root);
        this.towers.delete(key);
      }
    }
    this.machines.pose(state, t, dt);
    this.blockers.calm = this.calm.matches;
    this.blockers.pose(state, t);
    this.town.pose(state, t, this.calm.matches);
    if (this.layout.relief && state.gate && !this.citadelGate) {
      // Made at the first pose, where the rules' gate stands.
      // On a tier the leaf falls toward the road it is attacked from (gate.ts): a point a cell before it on the main road.
      const before = positionAlongPath(this.map, Math.max(0, state.gate.distance - CELL));
      this.citadelGate = isTierBoard(this.map.id)
        ? new CitadelGate(state.gate, tierView(this.map.id).gate, { x: before.x - state.gate.x, y: before.y - state.gate.y })
        : new CitadelGate(state.gate);
      this.scene.add(this.citadelGate.root);
    }
    this.citadelGate?.pose(state.gate, performance.now());

    // Enemies: walk by distance covered, so a slowed enemy's legs slow with it.
    this.queueAtGate(state, alpha, dt);
    for (const enemy of state.enemies) {
      let figure = this.enemies.get(enemy.id);
      if (!figure) {
        const kind = this.enemyKind(enemy.type);
        if (!kind) continue;
        figure = this.enemy(enemy.id, enemy.type, kind, enemy.road, enemy.distance);
      }
      figure.seen = frame;
      const kind = figure.kind;
      const distance = this.place(figure, alpha);
      const ground = this.lift(figure.x, figure.y);
      figure.root.position.set(figure.x, kind.altitude + ground, figure.y);
      const heading = yawTo(Math.cos(this.spot.angle), Math.sin(this.spot.angle));
      figure.yaw = figure.fresh ? heading : turnToward(figure.yaw, heading, kind.turn * dt);
      figure.fresh = false;
      // Caught in the Fire Arrows' circle it panics for a moment: it looks about and hops, where the sim has it.
      const panic = this.calm.matches ? 0 : this.fx.panic(figure.x, figure.y);
      if (panic > 0) {
        figure.root.rotation.y = figure.yaw + Math.sin(t * 0.55 + figure.id * 2.1) * 0.9 * panic;
        figure.root.position.y = ground + kind.altitude + Math.abs(Math.sin(t * 0.42 + figure.id * 1.3)) * 5 * panic;
      } else figure.root.rotation.y = figure.yaw;
      const flinch = (t - figure.hitAt) / kind.hitTicks;
      const hit = flinch >= 0 && flinch < 1 ? Math.sin(Math.PI * flinch) * 0.85 : 0;
      // On a crowded low-detail board, alternate the walking skeletons.
      // Always place every figure and bar. Sample hits immediately, update
      // the first pose after recycling, and catch up on slow frames.
      const thinWalk = this.quality === 'light' && state.enemies.length >= 20 &&
        this.layout.relief && ((frame + figure.id) & 1) !== 0;
      if (!thinWalk || flinch <= 1 || figure.lastWalkPose === undefined ||
        t < figure.lastWalkPose || t - figure.lastWalkPose >= 4) {
        const step = (distance + figure.id * 7.3) / (kind.stride * kind.scale);
        scrub(figure, kind.clips.walk, step - Math.floor(step), 1 - hit);
        scrub(figure, kind.clips.hit, Math.max(0, flinch), hit);
        scrub(figure, kind.clips.fall, 0, 0);
        figure.mixer.update(0);
        figure.lastWalkPose = t;
      }
      paint(figure.skins, enemyTint(t - figure.hitAt, isTarred(enemy), (enemy.burnTicksLeft ?? 0) > 0, t, figure.id, this.tint, this.fx.lit(figure.x, figure.y)));
      this.layout.camera.projectInto(figure.x, figure.y, ground + kind.altitude + kind.top * kind.scale, figure.bar);
    }
    for (const [id, figure] of this.enemies) {
      // Gone without a kill or an exit (a new game on the same view): put it away.
      if (figure.seen !== frame) {
        this.enemies.delete(id);
        this.retire(figure);
      }
    }
    for (let i = this.fallen.length - 1; i >= 0; i--) {
      const figure = this.fallen[i], kind = figure.kind;
      const since = t - figure.diedAt;
      if (since > kind.lieTicks + SINK_TICKS || since < 0) {
        this.fallen.splice(i, 1);
        this.retire(figure);
        continue;
      }
      const fall = figure.actions.get(kind.clips.fall);
      scrub(figure, kind.clips.walk, 0, 0);
      scrub(figure, kind.clips.hit, 0, 0);
      scrub(figure, kind.clips.fall, since / 60 / (fall?.getClip().duration ?? 0.8), 1);
      figure.mixer.update(0);
      // The blow that felled it still flashes; tar and fire are over.
      paint(figure.skins, enemyTint(since, false, false, t, figure.id, this.tint));
      // It lies a moment, then sinks into the ground.
      // A flyer drops first, gathering speed.
      const drop = kind.dropTicks ? Math.min(1, since / kind.dropTicks) : 1;
      figure.root.position.y = this.lift(figure.x, figure.y) + (since > kind.lieTicks ? -(since - kind.lieTicks) * 0.22 : kind.altitude * (1 - drop * drop));
    }

    // Shots: a straight run with an arc on top, nose along the path.
    for (let i = this.flights.length - 1; i >= 0; i--) {
      const flight = this.flights[i], gun = flight.kind.gun;
      if (gun && !flight.landed && flight.settled && t >= flight.land) {
        // A ball kicks up dust where it strikes.
        flight.landed = true;
        this.fx.dust(flight.to.x, flight.to.z, gun.dust);
      }
      if ((flight.settled && flight.hit) || t > flight.land + MISS_TICKS) {
        if (flight.hit && flight.kind.sticks) this.stick(flight, t);
        flight.holder.visible = false;
        let spare = this.spareFlights.get(flight.kind);
        if (!spare) this.spareFlights.set(flight.kind, spare = []);
        spare.push(flight);
        this.flights.splice(i, 1);
        continue;
      }
      const f = clamp01((t - flight.launch) / Math.max(1, flight.land - flight.launch));
      const rise = flight.from.distanceTo(flight.to) * flight.kind.arc;
      const spot = this.along(flight, f, rise, this.v1);
      // A miss ends nose down in the ground.
      if (f >= 1 && !flight.hit) spot.y = 2 + this.lift(spot.x, spot.z);
      flight.holder.position.copy(spot);
      if (f < 1) flight.holder.lookAt(this.along(flight, Math.min(1.02, f + 0.04), rise, this.v2));
      if (f < 1 && gun?.trail && t - flight.trailed >= gun.trail.every) {
        flight.trailed = t;
        this.fx.puffAt(spot.x, spot.y, spot.z, 0, 0.05, 0, gun.trail.colour, gun.trail.size, 0.4, 14);
      }
    }
    // Stuck arrows fade and go.
    for (const arrow of this.stuck) {
      if (!arrow.host) continue;
      const solid = stuckOpacity(t - arrow.since);
      if (solid <= 0) this.unstick(arrow);
      else for (const material of arrow.materials) material.opacity = solid;
    }
    this.fx.pose(state, t, this.spotOf);
    // No grass pokes through a pool of tar: the tufts in it lie flat from the barrel's landing until the pool is gone.
    if (this.tufts) {
      let key = '';
      for (const zone of state.zones) if (zone.type === 'tarBarrel' && zoneAge(zone, state.tick, t) >= TAR_POOL.flight) key += `${zone.id},`;
      if (key !== this.tarKey) {
        this.tarKey = key;
        const pools: Pool[] = state.zones.filter((zone) => zone.type === 'tarBarrel' && zoneAge(zone, state.tick, t) >= TAR_POOL.flight)
          .map((zone) => ({ x: zone.x, y: zone.y, radius: zone.radius, edge: (angle: number) => poolEdge(zone.id, angle) }));
        this.flatTufts = tuftsUnder(this.tufts, pools);
      }
    }
  }

  /** The stuck arrows' see-through material for `model`'s meshes, as stick() and warmStuck() make it. */
  private stuckCopy(model: THREE.Object3D): { mesh: THREE.Object3D; materials: THREE.Material[] } {
    const mesh = model.clone();
    const materials: THREE.Material[] = [];
    mesh.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const material = (node.material as THREE.Material).clone();
      material.transparent = true;
      node.material = material;
      node.castShadow = false;
      materials.push(material);
    });
    return { mesh, materials };
  }

  private warmStuck(): void {
    if (this.warmArrows.length === 0) {
      for (const kind of Object.values(TOWER_KINDS)) {
        const model = kind?.sticks ? this.partsOf(kind).shot : undefined;
        if (!model) continue;
        const { mesh } = this.stuckCopy(model);
        mesh.position.set(MAP_WIDTH / 2, 1, MAP_HEIGHT / 2);
        mesh.scale.setScalar(0.01);
        mesh.visible = false;
        this.scene.add(mesh);
        this.warmArrows.push(mesh);
      }
    }
    this.warmingArrows = 3;
  }

  private poseWarmArrows(): void {
    const on = this.warmingArrows > 0;
    if (on) this.warmingArrows--;
    for (const mesh of this.warmArrows) mesh.visible = on;
  }

  /** The arrow of `flight` stays in the enemy it struck, as it flew in. */
  private stick(flight: Flight, t: number): void {
    const host = this.enemies.get(flight.targetId) ?? this.fallen.find((figure) => figure.id === flight.targetId);
    const model = this.partsOf(flight.kind).shot;
    if (!host || !model) return;
    const slot = stickSlot(this.stuck, host);
    let arrow = this.stuck[slot];
    if (!arrow) {
      const { mesh, materials } = this.stuckCopy(model);
      this.stuck[slot] = arrow = { mesh, materials, host: null, since: 0 };
    }
    arrow.host = host;
    arrow.since = t;
    // Where and how the flight's arrow was as it struck, then carried by the enemy's figure.
    this.scene.add(arrow.mesh);
    arrow.mesh.position.copy(flight.to);
    arrow.mesh.quaternion.copy(flight.holder.quaternion).multiply(HALF_TURN);
    arrow.mesh.scale.setScalar(flight.kind.scale);
    arrow.mesh.visible = true;
    host.root.attach(arrow.mesh);
  }

  private unstick(arrow: Stuck): void {
    arrow.mesh.removeFromParent();
    arrow.host = null;
  }

  private along(flight: Flight, u: number, rise: number, out: THREE.Vector3): THREE.Vector3 {
    return out.lerpVectors(flight.from, flight.to, u).setY(flight.from.y + (flight.to.y - flight.from.y) * u + rise * 4 * u * (1 - u));
  }

  /** Where enemy `id`'s health bar hangs this frame (the top of its figure), in canvas px. */
  barAnchor(id: number): Point | null {
    return this.enemies.get(id)?.bar ?? null;
  }

  private poseTower(tower: TowerFigure, t: number, dt: number, ghost: boolean): void {
    const kind = tower.kind, clips = kind.clips;
    const looseTicks = kind.looseTicks * tower.pace, reloadTicks = kind.reloadTicks * tower.pace, drawTicks = kind.drawTicks * tower.pace;
    tower.yaw = turnToward(tower.yaw, tower.aim, kind.turn * dt);
    tower.body.rotation.y = tower.yaw;
    let idle = 0, ready = 0, draw = 0, drawAt = 0, loose = 0, looseAt = 0, reload = 0, reloadAt = 0, idleAt = 0;
    let loaded = true;
    const since = t - tower.lastLoose;
    if (tower.coming && t >= tower.drawFrom) {
      // If the last reload was cut short (the shot before came unforeseen), ease out of it instead of jumping.
      const cut = tower.drawFrom < tower.lastLoose + looseTicks + reloadTicks - 0.5;
      draw = cut ? clamp01((t - tower.drawFrom) / BLEND_TICKS) : 1;
      drawAt = (t - tower.drawFrom) / Math.max(1, tower.loose - tower.drawFrom);
      loose = 1 - draw;
      looseAt = 1;
    } else if (tower.heldFrom !== NEVER) {
      // Bow drawn and held: the ghost of a tower being placed, or one just placed, with an enemy in range.
      draw = 1;
      drawAt = clamp01((t - tower.heldFrom) / drawTicks);
    } else if (since < looseTicks) {
      loose = 1;
      looseAt = since / looseTicks;
      loaded = false;
    } else if (since < looseTicks + reloadTicks) {
      reload = 1;
      reloadAt = (since - looseTicks) / reloadTicks;
      loaded = reloadAt > kind.loadedFrom;
    } else if (ghost) ready = 1;
    else {
      // Ready for a second after a shot, then at ease.
      idle = clamp01((since - 70) / 25);
      ready = 1 - idle;
      const length = tower.actions.get(clips.idle)?.getClip().duration ?? 2;
      idleAt = ((t / 60) % length) / length;
    }
    scrub(tower, clips.idle, idleAt, idle);
    scrub(tower, clips.ready, 0, ready);
    scrub(tower, clips.draw, drawAt, draw);
    scrub(tower, clips.loose, looseAt, loose);
    scrub(tower, clips.reload, reloadAt, reload);
    if (tower.loaded) tower.loaded.visible = loaded;
    tower.mixer.update(0);
  }

  private ring(i: number): THREE.Group {
    let ring = this.rings[i];
    if (!ring) {
      ring = new THREE.Group();
      // On uneven ground (the citadel) the reach is laid on the ground, over every step (drape.ts); flat elsewhere.
      const laid = this.layout.relief ? [new Drape('disc', 96, 24), new Drape('band', 96, 1, 0.985)] : null;
      const edge = new THREE.Mesh(laid ? laid[1].geometry : new THREE.RingGeometry(0.985, 1, 96),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, fog: false }));
      const fill = new THREE.Mesh(laid ? laid[0].geometry : new THREE.CircleGeometry(0.985, 96),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, depthWrite: false, fog: false }));
      ring.add(fill, edge);
      if (laid) {
        ring.userData.laid = laid;
        laid[0].setInner(0);
        fill.frustumCulled = edge.frustumCulled = false;
      } else ring.rotation.x = -Math.PI / 2;
      ring.position.y = 1;
      ring.renderOrder = 2;
      this.rings[i] = ring;
      this.scene.add(ring);
    }
    return ring;
  }

  private mark(marks: UiMarks): void {
    const hover = marks.hover;
    const kind = marks.ghost ? this.figureKind(marks.ghost) : undefined;
    this.machines.mark(marks.ghost, hover, marks.ok, this.dt);
    // Real time in play, so the archers raise their arrows at one speed whatever the game's; tick time in a stepped game.
    this.fx.aim(marks.aim ?? null, this.options.steady ? this.time * (1000 / 60) : performance.now(), marks.aiming);
    const hx = hover ? hover.col * CELL + CELL / 2 : 0, hy = hover ? hover.row * CELL + CELL / 2 : 0, hz = this.lift(hx, hy);
    this.cellMark.visible = !!hover && !!marks.ghost;
    if (hover) {
      this.cellMark.position.set(hx, 1.2 + hz, hy);
      this.cellMark.material.color.set(marks.ok ? 0x9be27c : 0xe2574a);
    }
    // The ghost: the tower being placed, standing on the hovered cell.
    let ghost: TowerFigure | null = null;
    if (hover && kind && marks.ghost && marks.ok) {
      ghost = this.ghosts.get(kind) ?? null;
      if (!ghost) this.ghosts.set(kind, ghost = this.figure(kind, -1, true));
      const key = cellKey(hover);
      const target = this.nearest(hx, hy, TOWER_DEFS[marks.ghost].base.range);
      if (ghost !== this.ghost || key !== this.ghostCell) {
        const start = this.map.path[0];
        ghost.yaw = ghost.aim = target ? yawTo(target.x - hx, target.y - hy) : yawTo(start.x - hx, start.y - hy);
        ghost.heldFrom = NEVER;
        this.ghostTarget = false;
      }
      this.ghostCell = key;
      ghost.root.position.set(hx, hz, hy);
      // With an enemy in range it draws its bow and holds it, as the tower will stand when placed.
      if (target) {
        ghost.aim = yawTo(target.x - hx, target.y - hy);
        if (!this.ghostTarget) ghost.heldFrom = this.time;
      } else ghost.heldFrom = NEVER;
      this.ghostTarget = !!target;
      this.poseTower(ghost, this.time, this.dt, true);
    } else this.ghostCell = -1;
    if (this.ghost && this.ghost !== ghost) this.ghost.root.visible = false;
    if (ghost) ghost.root.visible = true;
    this.ghost = ghost;

    const selected = marks.selected;
    this.selectMark.visible = !!selected;
    if (selected) this.selectMark.position.set(selected.col * CELL + CELL / 2, 1.4 + this.cellLift(selected), selected.row * CELL + CELL / 2);
    for (let i = 0; i < marks.rings.length; i++) {
      const mark = marks.rings[i], ring = this.ring(i);
      ring.visible = true;
      const laid = ring.userData.laid as Drape[] | undefined, rx = mark.cell.col * CELL + CELL / 2, rz = mark.cell.row * CELL + CELL / 2;
      if (laid) {
        // Laid on the ground: its own height is 1 over it everywhere, its fill a shade inside its edge.
        ring.position.set(rx, 1, rz);
        ring.scale.set(mark.range, 1, mark.range);
        laid[0].lay(this.lift, rx, rz, mark.range * 0.985, 1, 0, false);
        laid[1].lay(this.lift, rx, rz, mark.range, 1, 0, false);
        ring.children[0].scale.set(0.985, 1, 0.985);
      } else {
        ring.position.set(rx, 1 + this.cellLift(mark.cell), rz);
        ring.scale.setScalar(mark.range);
      }
      // A least range is a muted red edge with nothing filled.
      const [fill, edge] = ring.children as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[];
      fill.visible = !mark.inner;
      edge.material.color.set(mark.inner ? 0xd96a5a : 0xffffff);
    }
    for (let i = marks.rings.length; i < this.rings.length; i++) this.rings[i].visible = false;
  }

  /** Draw the frame placed by pose(), with the interface's marks on the ground. */
  frame(marks: UiMarks): void {
    if (this.gone) return;
    if ((this.frames & 31) === 0) this.fit();
    this.mark(marks);
    this.fade(marks);
    // The Keg's shake: the camera is moved for this picture only (not in test mode, where frames are stepped by hand).
    this.dusk(this.fx.dusk);
    const jolt = kegShake(this.options.steady ? -1 : this.time - this.shakenAt, this.jolt);
    this.camera.position.x += jolt.x;
    this.camera.position.y += jolt.y;
    this.draw();
    this.camera.position.x -= jolt.x;
    this.camera.position.y -= jolt.y;
    this.frames++;
    // Too slow, measured: step down to the light setting, once, for the rest of the visit.
    const slow = this.gauge.frame(this.gaugeClock()) && !this.pinned && !this.options.steady;
    // Citadel step C6: still too slow on the light setting, which shed the spray: the foam's motion goes, then the flicker.
    if (slow && this.quality === 'light') this.shedNext();
    if (slow && this.quality === 'full') {
      // Bloom and the grade go first; the light setting only if that was not enough (world.ts).
      const next = stepDown({ quality: this.quality, graded: this.graded });
      this.stepsDown.push(`${next.quality === this.quality ? 'grade off' : 'light'} at ${((performance.now() - this.bornAt) / 1000).toFixed(0)} s: `
        + `median ${this.gauge.median.toFixed(1)} 95th ${this.gauge.p95.toFixed(1)}, ${this.enemies.size} enemies ${this.towers.size} towers ${this.flights.length} shots`);
      this.options.world.tooSlowForGrade = true;
      if (next.quality === this.quality) this.gauge.reset();
      else {
        this.quality = next.quality;
        this.options.onQuality(next.quality, false);
        this.applyQuality();
      }
    }
    if (this.readout && this.frames % 30 === 0) {
      this.gauge.measure();
      const info = this.renderer.info.render;
      this.readout.text.textContent = `3D ${this.quality}${this.pinned ? '' : ' (auto)'}  ${this.options.sky}  grade ${this.graded ? 'on' : 'off'}\n`
        + `median ${this.gauge.median.toFixed(1)} ms  95th ${this.gauge.p95.toFixed(1)} ms  (${this.gauge.samples} frames, display ${this.gauge.display.toFixed(1)} ms)\n`
        + `${this.enemies.size} enemies  ${this.towers.size} towers  ${Math.round(info.triangles / 1000)}k triangles`
        + this.stepsDown.map((step) => `\nstepped: ${step}`).join('')
        + (this.ambience?.groupsOff.length ? `\nfx off: ${this.ambience.groupsOff.join(', ')}` : '');
    }
  }

  private around?: HTMLDivElement;
  private aroundKey = '';

  /**
   * Milestone 63, the floating layout: the scenery shows outside the Phaser
   * canvas (under the notch and the home bar). When a panel dims the canvas
   * with a veil of `color` at `alpha`, the scenery outside it is dimmed the
   * same, so the dim has no edge.
   */
  veilAround(color: number, alpha: number): void {
    const key = alpha > 0.004 ? `rgba(${color >> 16 & 255},${color >> 8 & 255},${color & 255},${alpha.toFixed(3)})` : '';
    if (key === this.aroundKey) return;
    this.aroundKey = key;
    if (!this.around) {
      this.around = document.createElement('div');
      // The host has the Phaser canvas's box: a shadow spread from it covers the rest of the page and nothing inside.
      this.around.style.cssText = 'position:absolute;inset:0;pointer-events:none';
      this.host.append(this.around);
    }
    this.around.style.boxShadow = key ? `0 0 0 200vmax ${key}` : 'none';
  }

  /** Keep the view over the Phaser canvas's scene box, at the screen's pixel density (as far as the setting allows). */
  private fit(): void {
    const box = this.phaserCanvas.getBoundingClientRect();
    const ratio = Math.min(QUALITIES[this.quality].pixelRatio, window.devicePixelRatio || 1);
    const key = `${box.left},${box.top},${box.width},${box.height},${ratio},${window.innerWidth},${window.innerHeight}`;
    if (key === this.lastFit || !box.width || !box.height) return;
    this.lastFit = key;
    const { width, height } = this.layout;
    // The full-bleed study: the same camera through a window as wide as the page.
    // The floating layout (layout.ts) is always drawn behind the whole page, under the notch and the home bar too.
    const bleed = this.layout.frame ? 2 : this.options.world.bleed;
    const scene = bleed === 2 ? bleedScene(this.layout, box, { width: window.innerWidth, height: window.innerHeight })
      : bleed === 1 ? bleedScene(this.layout, box, window.innerWidth) : this.layout.scene;
    if (bleed) {
      this.host.style.overflow = 'visible';
      this.camera.copy(drawingCamera(this.layout, scene));
      this.camera.updateProjectionMatrix();
      this.camera.updateMatrixWorld(true);
    }
    const sx = box.width / width, sy = box.height / height;
    this.host.style.left = `${box.left}px`;
    this.host.style.top = `${box.top}px`;
    this.host.style.width = `${box.width}px`;
    this.host.style.height = `${box.height}px`;
    const w = scene.width * sx, h = scene.height * sy;
    this.canvas.style.left = `${scene.x * sx}px`;
    this.canvas.style.top = `${scene.y * sy}px`;
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.grade?.fit(w, h, ratio);
  }

  /** Hold back `share` of the sky's light (0 for none): the lights' own strengths and the haze, nothing added. */
  private dusk(share: number): void {
    if (share === this.dusked) return;
    this.dusked = share;
    const keep = 1 - share;
    this.sun.intensity = this.bright.key * keep;
    this.above.intensity = this.bright.above * keep;
    (this.scene.background as THREE.Color).copy(this.bright.haze).multiplyScalar(keep);
    this.scene.fog?.color.copy(this.bright.haze).multiplyScalar(keep);
  }

  /** Bloom and the grade are drawn: on the full setting, unless turned off (?grade=0) or this device was measured too slow with them. */
  private get graded(): boolean {
    return !!this.grade && this.quality === 'full' && !this.options.world.tooSlowForGrade;
  }

  /** One picture: graded (grade.ts) or plain. */
  private draw(): void {
    // In dense low-detail sieges the contact patches follow every step.
    // Reuse the preceding sun pass for one frame only. A resized or
    // newly allocated shadow map must always be populated immediately.
    const reuseSun = this.quality === 'light' && this.layout.relief && this.enemies.size >= 20 &&
      this.sun.shadow.map !== null && (this.frames & 1) === 1;
    this.renderer.shadowMap.autoUpdate = !reuseSun;
    if (this.graded) {
      // The grade draws several passes; the counts kept are all of them.
      this.renderer.info.reset();
      this.grade!.render();
    } else {
      if (this.grade) this.renderer.info.reset();
      this.renderer.render(this.scene, this.camera);
    }
  }

  /** Test hook. Draws nothing new: it reads back the frame just drawn. */
  snapshot(): ViewState {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const { drawingBufferWidth: width, drawingBufferHeight: height } = gl;
    // The drawing buffer is cleared after it is shown, so draw once more and read at once.
    this.draw();
    const seen = new Set<number>();
    const pixel = new Uint8Array(4);
    let light = 0, count = 0;
    for (let i = 1; i < 12; i++) {
      for (let j = 1; j < 8; j++) {
        gl.readPixels(Math.floor((width * i) / 12), Math.floor((height * j) / 8), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        seen.add((pixel[0] << 16) | (pixel[1] << 8) | pixel[2]);
        light += (pixel[0] + pixel[1] + pixel[2]) / 3;
        count++;
      }
    }
    const info = this.renderer.info;
    this.gauge.measure();
    return {
      webgl2: typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext,
      frames: this.frames,
      towers: this.towers.size,
      enemies: this.enemies.size,
      fallen: this.fallen.length,
      shots: this.flights.length,
      drawCalls: info.render.calls,
      programs: info.programs?.length ?? 0,
      triangles: info.render.triangles,
      textures: info.memory.textures,
      geometries: info.memory.geometries,
      colours: seen.size,
      brightness: light / count,
      size: { width, height },
      modelBytes: this.assets.bytes,
      quality: this.quality,
      auto: !this.pinned,
      sky: this.options.sky,
      medianMs: this.gauge.median,
      p95Ms: this.gauge.p95,
      water: this.water ? this.water.drift : null,
      hiders: this.hiders.length,
      hiddenCells: new Set(this.hiders.flatMap((hider) => [...hider.cells])).size,
      solid: Math.min(1, ...this.hiders.map((hider) => hider.opacity)),
      graded: this.graded,
      tufts: this.tufts?.count ?? 0,
      flatTufts: this.flatTufts,
      smoke: !!this.smoke,
      held: [...this.towers.values()].filter((tower) => tower.heldFrom !== NEVER).length,
      ghostDraw: !this.ghost ? null : this.ghost.heldFrom === NEVER ? 0 : clamp01((this.time - this.ghost.heldFrom) / this.ghost.kind.drawTicks),
      machines: this.machines.counts(),
      fx: this.fx.counts(),
      tints: this.tints(),
      stuck: this.stuckCount(),
      shakes: this.shakes,
      blockers: this.blockers.counts(),
      town: this.town.counts(),
      cast: { walked: [...this.walked].sort(), fell: [...this.fell].sort() },
      gate: this.citadelGate?.drawn ?? null,
      ambience: this.ambience?.state() ?? null,
    };
  }

  /**
   * Test hook (citadel step C5): for each board point (x, y) at height h, whether it is hidden from the
   * camera's eye by tier one's art (`art`: the first art surface a ray from the eye meets is more than a px
   * short of the point) and by the grey board of relief.ts, which taps and figures read (`grey`).
   */
  citadelSight(points: readonly { x: number; y: number; h: number }[]): { art: boolean[]; grey: boolean[] } {
    const eye = this.camera.position, ray = new THREE.Raycaster(), to = new THREE.Vector3(), dir = new THREE.Vector3();
    this.scene.updateMatrixWorld(true);
    const art: boolean[] = [], grey: boolean[] = [];
    // Step C6: the flames and the spray stand above the ground too, so they are held to the same rule as the art.
    const solids = [...this.citadelSolids, ...(this.ambience?.standing ?? [])];
    for (const p of points) {
      to.set(p.x, p.h, p.y);
      const far = dir.subVectors(to, eye).length();
      dir.normalize();
      ray.set(eye, dir);
      ray.far = far - 1;
      art.push(ray.intersectObjects(solids, false).length > 0);
      // Tier two (step T1) answers with its own relief; level 31 with relief.ts.
      const o = { x: eye.x, y: eye.y, z: eye.z }, d = { x: dir.x, y: dir.y, z: dir.z };
      const hit = isTierBoard(this.map.id) ? tierView(this.map.id).hit(o, d) : reliefHit(o, d);
      grey.push(!!hit && hit.t < far - 2);
    }
    return { art, grey };
  }

  /**
   * Test hook (citadel step C5): the colour drawn at each board point (x, y) at height h, the mean of the 3 x 3
   * drawing-buffer pixels around where it falls, in a frame drawn now as the screen shows it (graded or not).
   */
  drawnColours(points: readonly { x: number; y: number; h: number }[]): ([number, number, number] | null)[] {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const { drawingBufferWidth: width, drawingBufferHeight: height } = gl;
    const pixels = new Uint8Array(width * height * 4);
    this.draw();
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    const v = new THREE.Vector3();
    return points.map((p) => {
      v.set(p.x, p.h, p.y).project(this.camera);
      const cx = Math.round(((v.x + 1) / 2) * width), cy = Math.round(((v.y + 1) / 2) * height);
      if (v.z > 1 || cx < 1 || cy < 1 || cx > width - 2 || cy > height - 2) return null;
      const sum = [0, 0, 0];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const k = ((cy + dy) * width + cx + dx) * 4;
        sum[0] += pixels[k];
        sum[1] += pixels[k + 1];
        sum[2] += pixels[k + 2];
      }
      return [sum[0] / 9, sum[1] / 9, sum[2] / 9];
    });
  }

  /**
   * Test hook (milestone 63): how well one tower or enemy stands out from
   * the ground at (x, y), measured from three drawn frames (contrast.ts).
   * The specimen is made for the measure and removed after it.
   */
  contrast(what: { tower?: TowerType; enemy?: EnemyType; blocker?: 'guard' | 'barricade' }, x: number, y: number): Contrast | null {
    const roots: THREE.Object3D[] = [];
    let held: (Clips & { root: THREE.Object3D }) | null = null;
    if (what.tower) {
      const kind = this.figureKind(what.tower);
      if (kind) {
        const tower = this.figure(kind, -77, false);
        this.poseTower(tower, this.time, 0, false);
        tower.mixer.update(0);
        held = tower;
        roots.push(tower.root);
      }
      const machine = this.machines.specimen(what.tower);
      if (machine) roots.push(machine);
    } else if (what.blocker) {
      const made = this.blockers.specimen(what.blocker);
      if (made) {
        roots.push(made.root);
        held = made.clips ? { ...made.clips, root: made.root } : null;
      }
    } else if (what.enemy) {
      const kind = this.enemyKind(what.enemy);
      if (kind) {
        const root = cloneSkinned(this.assets.models[kind.model]!.scene);
        root.scale.setScalar(kind.scale);
        shadows(root, true, false);
        root.add(contactPatch(kind.scale * (kind.contact ?? ENEMY_CONTACT), kind.scale, kind.altitude));
        this.scene.add(root);
        const figure = { ...clipsFor(root, this.assets.models[kind.model]!), root };
        scrub(figure, kind.clips.walk, 0.25, 1);
        figure.mixer.update(0);
        held = figure;
        roots.push(root);
      }
    }
    if (!roots.length) return null;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const { drawingBufferWidth: width, drawingBufferHeight: height } = gl;
    const draw = (): Uint8Array => {
      const out = new Uint8Array(width * height * 4);
      this.renderer.render(this.scene, this.camera);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, out);
      return out;
    };
    const each = (fn: (node: THREE.Object3D) => void) => roots.forEach((root) => root.traverse(fn));
    // A tower measured on a high cell stands on its slab (milestone 70).
    for (const root of roots) root.position.set(x, root.position.y + (what.tower ? this.lift(x, y) : 0), y);
    for (const root of roots) root.visible = false;
    const ground = draw();
    for (const root of roots) root.visible = true;
    each((node) => {
      if (node.name === 'contact') node.visible = false;
      else if (node instanceof THREE.Mesh) node.castShadow = false;
    });
    const bare = draw();
    each((node) => {
      if (node.name === 'contact') node.visible = true;
      else if (node instanceof THREE.Mesh) node.castShadow = true;
    });
    const full = draw();
    if (held) release(held, held.root);
    for (const root of roots) root.removeFromParent();
    return contrastOf(ground, bare, full);
  }

  private tints(): ViewState['tints'] {
    let coated = 0, glowing = 0, flashing = 0;
    for (const figure of this.enemies.values()) {
      const skin = figure.skins[0];
      if (!skin) continue;
      const base = skin.userData.base as THREE.Color;
      if (skin.color.r < base.r * 0.99) coated++;
      // Fire glows orange (almost no blue); a hit flashes near white. Both can show at once, so the red the flash's blue accounts for is taken off first.
      if (skin.emissive.r - skin.emissive.b / 0.82 > 0.1) glowing++;
      if (skin.emissive.b > 0.04) flashing++;
    }
    return { coated, glowing, flashing };
  }

  private stuckCount(): number {
    let n = 0;
    for (const arrow of this.stuck) if (arrow.host) n++;
    return n;
  }

  cast(): CastState {
    return { specials: this.fx.specialCounts(), machines: this.machines.counts(), fx: this.fx.counts(), tints: this.tints(), stuck: this.stuckCount(), shakes: this.shakes, blockers: this.blockers.counts(), town: this.town.counts(), cast: { walked: [...this.walked].sort(), fell: [...this.fell].sort() } };
  }

  destroy(): void {
    if (this.gone) return;
    this.gone = true;
    this.observer.disconnect();
    window.removeEventListener('resize', this.fitNow);
    this.readout?.root.remove();
    for (const tower of this.towers.values()) release(tower, tower.root);
    for (const ghost of this.ghosts.values()) release(ghost, ghost.root);
    for (const figure of this.enemies.values()) release(figure, figure.root);
    for (const figure of this.fallen) release(figure, figure.root);
    for (const spare of this.spare.values()) for (const figure of spare) release(figure, figure.root);
    for (const arrow of this.stuck) {
      this.unstick(arrow);
      for (const material of arrow.materials) material.dispose();
    }
    this.machines.destroy();
    this.blockers.destroy();
    this.town.destroy();
    this.fx.destroy();
    disposeContact();
    this.sun.shadow.map?.dispose();
    this.scene.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      (node.geometry as THREE.BufferGeometry).dispose();
      for (const material of (Array.isArray(node.material) ? node.material : [node.material]) as THREE.Material[]) {
        (material as THREE.MeshLambertMaterial).map?.dispose();
        (material as THREE.MeshPhongMaterial).normalMap?.dispose();
        material.dispose();
      }
    });
    this.grade?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.host.remove();
  }
}
