// Milestone 61a: what the 3D look can draw, as tables. The renderer
// (view.ts) has no branch on a tower's, an enemy's or a board's name: a
// tower type, enemy type or map id that has an entry here is drawn, and one
// that has none is not. Parts b and c add entries (and models); the spike
// has one of each.
import type { Cell, EnemyType, MapDef, Point, TowerType } from '../../sim';
import type { LayoutKind } from '../layout';
import { MEADOW } from './boards/meadow';
import { PASS_BOARD } from './boards/pass';
import { RIVERBEND } from './boards/riverbend';
import { SWITCHBACK } from './boards/switchback';
import { WOOD_BOARD } from './boards/wood';
import { MARSH_BOARD } from './boards/marsh';
import { BRIDGETOWN_BOARD } from './boards/bridgetown';
import type { CameraSpec } from './camera';
import type { GroundKind } from './ground';
import { GUARD_FILE } from './guardFile';

/** A figure's, machine's or shot's model. One to a line: the cast track adds here. */
export type ModelName =
  | 'archer'
  | 'crew'
  | 'goblin'
  | 'grumblefoot'
  | 'grumblemaw'
  | 'guard'
  | 'harpy'
  | 'musketeer'
  | 'ram'
  | 'shieldbearer'
  | 'stoker'
  | 'town'
  | 'towerGuns'
  | 'troll'
  | 'wolf'
  | 'towerPots';
/** Boards: a board's scenery kit. Only the kit of the board being played is fetched. One to a line: the boards track adds here. */
export type KitName =
  | 'meadowKit'
  | 'riverbendKit'
  | 'switchbackKit'
  | 'passKit'
  | 'citadelKit';

/** A tower drawn as a figure that turns to its target, readies, fires and reloads. Lengths are in model units. */
export interface TowerKind {
  model: ModelName;
  /** Sim px per model unit. */
  scale: number;
  /** Sim px per model unit of the stand, which keeps its size under a figure drawn larger than life (FIGURE_SIZE). Otherwise `scale`. */
  standScale?: number;
  /** How much larger an upgraded tower is drawn. */
  upgradedScale: number;
  /** Named nodes of the model: the stand it is on, the shot that flies, and the shot shown loaded. */
  parts: { stand?: string; shot: string; loaded?: string };
  /** The height the figure stands at (the top of its stand). */
  lift: number;
  /** Where the shot leaves: height above the figure's feet, how far ahead of its centre, and how far to its right. */
  muzzle: { height: number; ahead: number; side?: number };
  clips: { idle: string; ready: string; draw: string; loose: string; reload: string };
  /** Ticks each clip is played in. clips.test.ts holds these to the clips' own lengths. */
  drawTicks: number;
  looseTicks: number;
  reloadTicks: number;
  /** Share of the reload after which the next shot is shown loaded. */
  loadedFrom: number;
  /** Ticks the shot is in the air; it lands on the tick the sim fires. */
  flightTicks: number;
  /** A shot the look-ahead could not foresee is shown this many ticks, after the fact. */
  lateFlightTicks: number;
  /** How high the shot's arc rises, as a share of the distance flown. */
  arc: number;
  /** Most radians turned in a tick. */
  turn: number;
  /** Its shot stays in the enemy it strikes for a while, then fades (stick.ts). */
  sticks?: boolean;
  /** A gun: a flash (its size in sim px) and smoke puffs at the muzzle as the shot leaves, what the shot leaves behind it, and dust where it strikes. */
  gun?: { flash: number; smoke: number; trail?: { colour: number; size: number; every: number }; dust: number };
}

/** A part of a machine moved when it fires: slid along, or turned about, one of its own axes (model units, radians). */
export interface MachineMove {
  node: string;
  how: 'slide' | 'turn';
  axis: 'x' | 'y' | 'z';
  by: number;
  /** `kick` snaps out as the shot leaves and eases back; `swing` builds up before the shot leaves, then returns. */
  when: 'kick' | 'swing';
}

/** What a shot is in the air and what it does where it lands. */
export interface ShotKind {
  model: ModelName;
  node: string;
  /** Sim px per model unit. */
  scale: number;
  /** Radians it tumbles per tick; 0 keeps its nose along its path. */
  tumble: number;
  /** Puffs left behind in flight, one every `every` ticks. */
  trail?: { colour: number; size: number; every: number };
  /** `blast` rings out to the shot's splash radius; the others are a small mark where it struck. */
  impact: 'blast' | 'tar' | 'fire' | 'dust';
  colour: number;
  /** Dust, sparks and smoke thrown up where it lands. */
  debris: { dust: number; sparks: number; smoke: number };
}

/**
 * A tower drawn as a machine of rigid parts (milestone 61b): it turns to its
 * target, readies, fires on the sim's shot and settles. Its crew is a later
 * figure; `crew` names the empty node where one will stand.
 */
export interface MachineKind {
  model: ModelName;
  /** The model's node for this tower. */
  root: string;
  /** Sim px per model unit. */
  scale: number;
  nodes: { turn?: string; muzzle?: string; crew?: string };
  /** Where the shot leaves when the model names no muzzle: height above the ground and distance ahead, in model units. */
  muzzleAt: { height: number; ahead: number };
  moves: readonly MachineMove[];
  /** Parts that never rest: tar bubbles swell and pop, flames flicker and flare when it fires. */
  lively?: { nodes: readonly string[]; how: 'bubble' | 'flame' };
  shot: ShotName;
  /** Ticks before the shot leaves in which a `swing` builds, and ticks after in which every move returns. */
  windTicks: number;
  settleTicks: number;
  /** Ticks the shot is in the air; it lands on the tick the sim fires. */
  flightTicks: number;
  /** A shot the look-ahead could not foresee is shown this many ticks, after the fact. */
  lateFlightTicks: number;
  /** How high the shot's arc rises: a share of the distance flown, held between `min` and `max` sim px. */
  arc: { share: number; min: number; max: number };
  /** Most radians turned in a tick. */
  turn: number;
  /** Muzzle flash size in sim px (0: none) and smoke puffs. */
  flash: number;
  smoke: number;
  /** The figure that works it, standing on the `crew` node. */
  crew?: CrewKind;
}

/** A machine's crew: a figure that stands by it at ease, touches it off and flinches from the blast. */
export interface CrewKind {
  model: ModelName;
  /** Radians the figure is turned on its spot, about the vertical. */
  turn: number;
  clips: { idle: string; fire: string };
  /** Ticks the fire clip is played in, and the tick of it on which the shot leaves. */
  fireTicks: number;
  touchTick: number;
}

export type ShotName = 'ball' | 'shell' | 'glob' | 'flame';

/** The Guards special: soldiers who stand on the road, strike the enemies that reach them, fall, or stand down when their time is up. */
export interface GuardKind {
  model: ModelName;
  /** The model's node for the figure; the model's other nodes are not part of it. */
  rig: string;
  /** Sim px per model unit. */
  scale: number;
  clips: { idle: string; strike: string; fall: string; leave: string };
  /** Ticks each clip is played in (clips.test.ts holds these to the clips' own lengths). */
  strikeTicks: number;
  fallTicks: number;
  leaveTicks: number;
  /** Ticks a fallen guard lies before he sinks away, and ticks a guard who stood down takes to go. */
  lieTicks: number;
  goTicks: number;
  /** Where each guard of a squad stands off his point on the road, in sim px (as draw/guards.ts places them). */
  across: number;
  along: number;
}

/** The Barricade special: a barrier across the road, and its wreck for a moment after it breaks. */
export interface BarrierKind {
  model: ModelName;
  node: string;
  broken: string;
  scale: number;
  /** How much taller and deeper than its span's scale it is drawn, to stand beside figures drawn larger than life. */
  rise: number;
  /** How much lighter than the model's own wood it is drawn (a multiplier), so it stands out from the road's brown. */
  light: number;
  /** Ticks it shudders after a blow, and how far it leans at most, in radians. */
  shakeTicks: number;
  shake: number;
  /** Ticks the wreck lies before it sinks away. */
  wreckTicks: number;
}

/** An enemy drawn as a figure that walks its road, flinches when hit and falls. Lengths are in model units. */
export interface EnemyKind {
  model: ModelName;
  scale: number;
  /** Distance covered by one cycle of the walk clip, so the feet do not slide. */
  stride: number;
  /** Where a shot strikes, and the top of the figure (its health bar sits above that). */
  chest: number;
  top: number;
  /** Height it moves at, in sim px: 0 walks; more flies, and its shadow falls on the ground beneath. */
  altitude: number;
  /** Most px it walks off its road's centre line, so a crowd is a crowd. */
  spread: number;
  /** Radius of the dark patch under it, in model units; 0.3 when not given. */
  contact?: number;
  clips: { walk: string; hit: string; fall: string };
  /** Ticks the flinch lasts, and ticks a fallen figure lies before it sinks away. */
  hitTicks: number;
  lieTicks: number;
  turn: number;
  /** A flyer only: ticks it takes to drop from its height once felled. */
  dropTicks?: number;
}

/**
 * One kit piece laid at spots on the board. It is sized, at scale 1, by its
 * drawn `height` in sim px, or (a flat piece: a bridge, a lily) by its
 * `span`, its drawn length along its own X.
 */
export type Laid = {
  piece: string;
  spots: readonly { x: number; y: number; turn: number; scale: number }[];
  /** Trees thin out on the light setting; the town and the cave do not. */
  thins: boolean;
  /** The road runs over this piece (a bridge): it is part of the road as drawn. */
  carriesRoad?: boolean;
  /** Multiplies the piece's own colours (a CSS colour), for a board that borrows another board's kit. */
  tint?: string;
  /** Milestone 70: multiplies the piece's colours but its snow (linear RGB; snow.ts), so rock of one piece can differ in cast spot to spot while its snow stays white. */
  cast?: readonly [number, number, number];
} & ({ height: number } | { span: number });

/** Sim px per model unit for a laid piece whose model spans `min`..`max`. */
export function laidUnit(laid: Laid, min: { x: number; y: number }, max: { x: number; y: number }): number {
  return 'span' in laid ? laid.span / (max.x - min.x) : laid.height / (max.y - Math.min(0, min.y));
}

/** A board in the 3D look: everything that differs from one board to the next. */
export interface BoardKind {
  kit: KitName;
  /** How its ground, its trail and any water are painted (ground.ts, water.ts). */
  ground: GroundKind;
  /** The camera for each way the board is laid out (lens.test.ts holds each to the camera that draws). */
  cameras: Record<LayoutKind, CameraSpec>;
  /** Six build cells beside its road, in range of it: the ?perf=1 load and the tests build on them. */
  cells: readonly Cell[];
  /** What stands on and around it, laid clear of `camera`'s view of the board (its own camera for `kind` when none is given). */
  scenery(map: MapDef, kind: LayoutKind, camera?: CameraSpec): Laid[];
  /**
   * Milestone 70: the map's high cells (MapDef.highSites) stand `height` sim
   * px above the ground, each run of them one slab (rise.ts) with the painted
   * ground on its top and a rock face (`rock`, a CSS colour; a plain grey
   * when not given) down its sides. Without it the board is flat. `ends`
   * steps each run's end cells down (rise.ts); `crag` draws the faces as
   * broken rock (slabs.ts) in place of plain walls.
   */
  rise?: { height: number; rock?: string; ends?: readonly number[]; crag?: boolean };
  /**
   * Milestone 70: the kit's snow (its pale cold vertex colours, snow.ts) is
   * multiplied by `day` or `night` (linear RGB, may pass 1) when laid, so it
   * reads white under the board's light. Without it the kit's colours stand.
   */
  snow?: { day: readonly [number, number, number]; night: readonly [number, number, number] };
  /**
   * Milestone 70: the centre lines of the roads other than the main one
   * (MapDef.otherRoads) that the board's own painters (ground.under, ground.over) draw on
   * `map`, each carried in past the board's edge. The ground paints only the
   * main road; a board whose map has other roads declares them here, and
   * boards.test.ts holds every road its enemies walk to a declared line.
   */
  paintedRoads?(map: MapDef): readonly (readonly Point[])[];
}

/**
 * Kyle's pick after the figure study (DECISIONS.md): figures and machines
 * are drawn 1.4 times life size, in both layouts. Stands, footprints, taps
 * and ranges keep the size of the cell.
 */
export const FIGURE_SIZE = 1.4;
/** Sim px per model unit at life size: a cell is one unit. */
const UNIT = 32;

export const TOWER_KINDS: Partial<Record<TowerType, TowerKind>> = {
  longbow: {
    model: 'archer',
    scale: UNIT * FIGURE_SIZE,
    // The stand stays a cell wide; the archer's feet stay on its top.
    standScale: UNIT,
    upgradedScale: 1.1,
    parts: { stand: 'Platform', shot: 'Arrow', loaded: 'NockedArrow' },
    lift: 0.25 / FIGURE_SIZE,
    muzzle: { height: 1.42, ahead: 0.28 },
    clips: { idle: 'Idle', ready: 'Ready', draw: 'Draw', loose: 'Loose', reload: 'Reload' },
    drawTicks: 10,
    looseTicks: 5,
    reloadTicks: 9,
    loadedFrom: 0.6,
    flightTicks: 9,
    lateFlightTicks: 4,
    arc: 0.16,
    turn: 0.3,
    sticks: true,
  },
  // One shot a second: shoulder, fire, and a long reload with the ramrod. Rapid Fire plays the clips faster (paceFor).
  musketeer: {
    model: 'musketeer',
    scale: UNIT * FIGURE_SIZE,
    standScale: UNIT,
    upgradedScale: 1.1,
    parts: { stand: 'Platform', shot: 'MusketBall' },
    lift: 0.25 / FIGURE_SIZE,
    muzzle: { height: 1.397, ahead: 1.269, side: 0.189 },
    clips: { idle: 'Idle', ready: 'Ready', draw: 'Draw', loose: 'Loose', reload: 'Reload' },
    drawTicks: 8,
    looseTicks: 6,
    reloadTicks: 22,
    loadedFrom: 1,
    flightTicks: 6,
    lateFlightTicks: 3,
    arc: 0,
    turn: 0.6,
    gun: { flash: 15, smoke: 5, trail: { colour: 0x4a4a52, size: 1.8, every: 1 }, dust: 4 },
  },
};

/** The gunner of the Cannon and the Mortar. */
const GUNNER: CrewKind = { model: 'crew', turn: 0, clips: { idle: 'Idle', fire: 'Fire' }, fireTicks: 30, touchTick: 10 };
/** The pots' crew: one heave of the pole, done before the Tar Pit's next shot (every 30 ticks). */
const STOKER: CrewKind = { model: 'stoker', turn: 0, clips: { idle: 'Idle', fire: 'Fire' }, fireTicks: 24, touchTick: 8 };

/** Arcs and flight times follow the Painted look's (fx/fxMath.ts), in ticks; the Mortar's is longer, to be seen. */
export const MACHINE_KINDS: Partial<Record<TowerType, MachineKind>> = {
  cannon: {
    model: 'towerGuns', root: 'Cannon', scale: UNIT * FIGURE_SIZE,
    nodes: { turn: 'CannonTurn', muzzle: 'CannonMuzzle', crew: 'CannonCrewSpot' }, muzzleAt: { height: 0.6, ahead: 0.7 },
    moves: [
      { node: 'CannonCarriage', how: 'slide', axis: 'z', by: 0.12, when: 'kick' },
      { node: 'CannonBarrel', how: 'turn', axis: 'x', by: 0.1, when: 'kick' },
    ],
    shot: 'ball', windTicks: 0, settleTicks: 22, flightTicks: 16, lateFlightTicks: 6, arc: { share: 0.15, min: 6, max: 22 }, turn: 0.17, flash: 12, smoke: 4, crew: GUNNER,
  },
  tarpit: {
    model: 'towerPots', root: 'TarPit', scale: UNIT * FIGURE_SIZE,
    nodes: { turn: 'TarPitTurn', muzzle: 'TarPitMuzzle', crew: 'TarPitCrewSpot' }, muzzleAt: { height: 0.9, ahead: 0.2 },
    moves: [{ node: 'TarPitArm', how: 'turn', axis: 'x', by: -1.2, when: 'swing' }],
    lively: { nodes: ['TarBubble1', 'TarBubble2', 'TarBubble3'], how: 'bubble' },
    shot: 'glob', windTicks: 7, settleTicks: 14, flightTicks: 14, lateFlightTicks: 5, arc: { share: 0.2, min: 6, max: 24 }, turn: 0.25, flash: 0, smoke: 0, crew: STOKER,
  },
  mortar: {
    model: 'towerGuns', root: 'Mortar', scale: UNIT * FIGURE_SIZE,
    nodes: { turn: 'MortarTurn', muzzle: 'MortarMuzzle', crew: 'MortarCrewSpot' }, muzzleAt: { height: 0.8, ahead: 0.3 },
    moves: [
      { node: 'MortarSled', how: 'slide', axis: 'y', by: -0.05, when: 'kick' },
      { node: 'MortarTube', how: 'slide', axis: 'z', by: 0.05, when: 'kick' },
    ],
    shot: 'shell', windTicks: 0, settleTicks: 26, flightTicks: 34, lateFlightTicks: 8, arc: { share: 0.45, min: 40, max: 90 }, turn: 0.12, flash: 12, smoke: 4, crew: GUNNER,
  },
  firepot: {
    model: 'towerPots', root: 'FirePot', scale: UNIT * FIGURE_SIZE,
    nodes: { turn: 'FirePotTurn', muzzle: 'FirePotMuzzle', crew: 'FirePotCrewSpot' }, muzzleAt: { height: 0.9, ahead: 0.3 },
    moves: [{ node: 'FirePotSpout', how: 'turn', axis: 'x', by: 0.85, when: 'swing' }],
    lively: { nodes: ['Flame1', 'Flame2', 'Flame3'], how: 'flame' },
    shot: 'flame', windTicks: 8, settleTicks: 16, flightTicks: 9, lateFlightTicks: 4, arc: { share: 0.06, min: 2, max: 8 }, turn: 0.25, flash: 0, smoke: 0, crew: STOKER,
  },
};

export const SHOT_KINDS: Record<ShotName, ShotKind> = {
  ball: { model: 'towerGuns', node: 'Ball', scale: UNIT * FIGURE_SIZE, tumble: 0, trail: { colour: 0x9a9a9a, size: 3.2, every: 2 }, impact: 'blast', colour: 0xffc070, debris: { dust: 10, sparks: 6, smoke: 0 } },
  shell: { model: 'towerGuns', node: 'Shell', scale: UNIT * FIGURE_SIZE, tumble: 0.22, trail: { colour: 0x8a8a8a, size: 3.6, every: 2 }, impact: 'blast', colour: 0xd9a0ff, debris: { dust: 16, sparks: 8, smoke: 3 } },
  glob: { model: 'towerPots', node: 'Glob', scale: UNIT * FIGURE_SIZE, tumble: 0, trail: { colour: 0x1c1820, size: 2.2, every: 3 }, impact: 'tar', colour: 0x1c1820, debris: { dust: 0, sparks: 0, smoke: 0 } },
  flame: { model: 'towerPots', node: 'FlameShot', scale: UNIT * FIGURE_SIZE, tumble: 0, trail: { colour: 0xff8a2a, size: 3.4, every: 1 }, impact: 'fire', colour: 0xff7a1a, debris: { dust: 0, sparks: 5, smoke: 0 } },
};

/** Marks every upgraded tower carries, figure or machine: the gold ring of level 2 and 3 and the badge of the level-3 choice. */
export const UPGRADE_MARKS = { model: 'towerPots' as ModelName, scale: UNIT * FIGURE_SIZE, ring: 'MarkL2', path: { A: 'MarkA', B: 'MarkB' } };

/** Sim px per model unit for every enemy. */
const ENEMY_UNIT = 30 * FIGURE_SIZE;

export const ENEMY_KINDS: Partial<Record<EnemyType, EnemyKind>> = {
  goblin: {
    model: 'goblin',
    scale: ENEMY_UNIT,
    stride: 1.1,
    chest: 0.55,
    top: 1.12,
    altitude: 0,
    spread: 9.6,
    clips: { walk: 'Walk', hit: 'Hit', fall: 'Fall' },
    hitTicks: 18,
    lieTicks: 95,
    turn: 0.2,
  },
  // Every enemy is drawn at the Goblin's scale: the models are made to size beside it (the Goblin is 1 unit tall).
  wolf: {
    model: 'wolf', scale: ENEMY_UNIT, stride: 1.1, chest: 0.545, top: 0.93, altitude: 0, spread: 9.6, contact: 0.36,
    clips: { walk: 'Walk', hit: 'Hit', fall: 'Fall' }, hitTicks: 18, lieTicks: 80, turn: 0.3,
  },
  troll: {
    model: 'troll', scale: ENEMY_UNIT, stride: 0.85, chest: 1.106, top: 1.65, altitude: 0, spread: 4, contact: 0.62,
    clips: { walk: 'Walk', hit: 'Hit', fall: 'Fall' }, hitTicks: 18, lieTicks: 120, turn: 0.12,
  },
  shieldbearer: {
    model: 'shieldbearer', scale: ENEMY_UNIT, stride: 0.9075, chest: 0.63, top: 1.29, altitude: 0, spread: 8, contact: 0.4,
    clips: { walk: 'Walk', hit: 'Hit', fall: 'Fall' }, hitTicks: 18, lieTicks: 95, turn: 0.2,
  },
  // It flies: its walk is a wing beat, and when it falls it drops from its height (dropTicks) as the clip folds it.
  harpy: {
    model: 'harpy', scale: ENEMY_UNIT, stride: 0.99, chest: 0.53, top: 0.9, altitude: 34, spread: 9.6, contact: 0.4,
    clips: { walk: 'Fly', hit: 'Hit', fall: 'Fall' }, hitTicks: 18, lieTicks: 90, turn: 0.3, dropTicks: 26,
  },
  // The bosses: Assessor Grumblefoot, and King Grumblemaw, who is struck at his jaw.
  boss: {
    model: 'grumblefoot', scale: ENEMY_UNIT, stride: 0.7, chest: 1.31, top: 2.3, altitude: 0, spread: 0, contact: 0.8,
    clips: { walk: 'Walk', hit: 'Hit', fall: 'Fall' }, hitTicks: 18, lieTicks: 170, turn: 0.1,
  },
  grumblemaw: {
    model: 'grumblemaw', scale: ENEMY_UNIT, stride: 0.49, chest: 1.45, top: 2.91, altitude: 0, spread: 0, contact: 1,
    clips: { walk: 'Walk', hit: 'Hit', fall: 'Fall' }, hitTicks: 18, lieTicks: 170, turn: 0.1,
  },
  // Step T3: level 35's ram, a grey stand-in built in code (ram.ts), with no clips: it rolls on the road's middle.
  ram: {
    model: 'ram', scale: ENEMY_UNIT, stride: 1, chest: 0.78, top: 1.3, altitude: 0, spread: 0, contact: 0.75,
    clips: { walk: 'Walk', hit: 'Hit', fall: 'Fall' }, hitTicks: 18, lieTicks: 120, turn: 0.15,
  },
};

/**
 * The town at the road's end (town.ts). Places are sim px from where the road
 * leaves the board's east edge (x east, y south); heights on the pole are in
 * the model's units. Every piece stands on the board's last cells, beside the
 * cottage and on the road's verges, where nothing can be built: the portrait
 * camera shows little past the board's end.
 */
export const TOWN_KIND = {
  // A villager is 0.95 units tall: drawn smaller than a soldier, beside a cottage 62 px tall. The pole and the damage have their own scales.
  model: 'town' as ModelName, scale: 58, poleScale: 37, debrisScale: 30,
  pole: 'FlagPole', flag: 'TownFlag', banner: 'KingsBanner', sack: 'Sack', debris: 'Debris', rig: 'TownsfolkRig',
  clips: { idle: 'Idle', cheer: 'Cheer', cower: 'Cower' },
  poleAt: { x: -10, y: -32, turn: 0 },
  /** The flag's hoist at the top of the pole, at half-mast and at the foot (where the King's banner starts), and how fast it slides (units a tick). */
  flagTop: 2.45, flagHalf: 1.5, flagFoot: 0.6, flagSpeed: 0.02, hoistTicks: 45,
  /** The flag's hoist edge lies this far from the pole's middle. */
  flagOut: 0.09,
  /** The flag leans back from upright (radians), as cloth in a wind does: its face shows to a camera overhead as well as to one in front. */
  flagLean: 0.85,
  folkAt: [{ x: -62, y: -26, turn: -2.2 }, { x: -22, y: 27, turn: -1 }, { x: -84, y: 27, turn: -0.6 }],
  /** Damage laid in order as the town is worn down. */
  debrisAt: [{ x: -53, y: 29, turn: 0.4 }, { x: -96, y: -27, turn: -0.7 }],
  /** Where smoke rises, in order: the cottage's chimney first, then fires in the damage. */
  smokeAt: [
    { x: -34, y: -42, height: 60, fire: false },
    { x: -53, y: 29, height: 12, fire: true },
    { x: -96, y: -27, height: 12, fire: true },
  ],
  smokeEvery: 9,
  /** A sack leaves from this far before the road's end, runs this far east and rises this high, in this many ticks. */
  sackFrom: -34, sackRun: 70, sackRise: 46, sackTicks: 46,
};

/** A guard is a figure, drawn as large as the towers' (FIGURE_SIZE); the barrier keeps the size of the road it lies across. */
export const GUARD_KIND: GuardKind = {
  model: 'guard', rig: 'GuardRig', scale: UNIT * FIGURE_SIZE,
  clips: { idle: 'Idle', strike: 'Strike', fall: 'Fall', leave: 'Leave' },
  strikeTicks: 14, fallTicks: 28, leaveTicks: 36, lieTicks: 50, goTicks: 14,
  across: GUARD_FILE.across, along: GUARD_FILE.along,
};

/**
 * The Barricade's height and depth over its span's scale. Its span (48 px) already crosses the road (40 px) without
 * reaching far into a build cell; at the figures' size (1.4) it stood 36 px tall, less than a Goblin (42 px), and read as
 * a speck on a phone. At 2.5 it stands 64 px, half again a Goblin, and 42 px deep.
 */
export const BARRIER_RISE = 2.5;

export const BARRIER_KIND: BarrierKind = {
  model: 'guard', node: 'Barricade', broken: 'BarricadeBroken', scale: UNIT, rise: BARRIER_RISE, light: 1.3, shakeTicks: 10, shake: 0.07, wreckTicks: 80,
};

/** By map id. */
export const BOARDS: Partial<Record<string, BoardKind>> = {
  meadow: MEADOW,
  riverbend: RIVERBEND,
  switchback: SWITCHBACK,
  // Milestone 70: the Mountain Pass (?board=pass), a campaign board, on its own kit.
  pass: PASS_BOARD,
  // The wood (levels from 66, the private road), in grey on Meadow's kit.
  wood: WOOD_BOARD,
  // The marsh (levels 86 to 95), in grey on Meadow's kit; not on the road yet.
  marsh: MARSH_BOARD,
  // The toll-bridge town (levels 106 to 115), in grey on Riverbend's kit.
  bridgetown: BRIDGETOWN_BOARD,
};

/**
 * How far ahead the view must see for a tower of `type` to ready and its
 * shot to land on the sim's tick; 0 for a type it does not draw. The view
 * looks ahead as far as the towers on the board need (lookahead.ts).
 */
export function leadTicks(type: TowerType): number {
  const figure = TOWER_KINDS[type], machine = MACHINE_KINDS[type];
  if (figure) return figure.drawTicks + figure.flightTicks;
  // A crew leans in to touch the gun off before the shot leaves.
  return machine ? Math.max(machine.windTicks, machine.crew?.touchTick ?? 0) + machine.flightTicks : 0;
}

/** The furthest any tower needs. */
export const LOOK_AHEAD_TICKS = Math.max(...(Object.keys({ ...TOWER_KINDS, ...MACHINE_KINDS }) as TowerType[]).map(leadTicks));

/** The Longbow's Quick Draw fires faster than the archer's clips run: they are played faster, to at most twice their own speed. */
export const MIN_PACE = 0.5;

/** The share of their own length a figure's clips are played in, to fit one cycle into a tower firing `fireRate` times a second. */
export function paceFor(kind: TowerKind, fireRate: number): number {
  const interval = Math.round(60 / fireRate);
  return Math.max(MIN_PACE, Math.min(1, interval / (kind.drawTicks + kind.looseTicks + kind.reloadTicks)));
}
