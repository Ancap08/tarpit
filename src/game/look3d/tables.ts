// Milestone 61a: what the 3D look can draw, as tables. The renderer
// (view.ts) has no branch on a tower's, an enemy's or a board's name: a
// tower type, enemy type or map id that has an entry here is drawn, and one
// that has none is not. Parts b and c add entries (and models); the spike
// has one of each.
import type { EnemyType, MapDef, TowerType } from '../../sim';
import type { LayoutKind } from '../layout';
import { meadowScenery } from './boards/meadow';

export type ModelName = 'archer' | 'archerRealistic' | 'goblin' | 'meadowKit';

/** A tower drawn as a figure that turns to its target, readies, fires and reloads. Lengths are in model units. */
export interface TowerKind {
  model: ModelName;
  /** Sim px per model unit. */
  scale: number;
  /** Sim px per model unit of the stand, where the figure is drawn larger than it (study.ts). Otherwise `scale`. */
  standScale?: number;
  /** How much larger an upgraded tower is drawn. */
  upgradedScale: number;
  /** Named nodes of the model: the stand it is on, the shot that flies, and the shot shown loaded. */
  parts: { stand?: string; shot: string; loaded?: string };
  /** The height the figure stands at (the top of its stand). */
  lift: number;
  /** Where the shot leaves: height above the figure's feet, and how far ahead of its centre. */
  muzzle: { height: number; ahead: number };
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
  clips: { walk: string; hit: string; fall: string };
  /** Ticks the flinch lasts, and ticks a fallen figure lies before it sinks away. */
  hitTicks: number;
  lieTicks: number;
  turn: number;
}

/** One kit piece laid at spots on the board. `height` is its drawn height in sim px at scale 1. */
export interface Laid {
  piece: string;
  height: number;
  spots: readonly { x: number; y: number; turn: number; scale: number }[];
  /** Trees thin out on the light setting; the town and the cave do not. */
  thins: boolean;
}

export interface BoardKind {
  kit: ModelName;
  scenery(map: MapDef, kind: LayoutKind): Laid[];
}

export const TOWER_KINDS: Partial<Record<TowerType, TowerKind>> = {
  longbow: {
    model: 'archer',
    scale: 32,
    upgradedScale: 1.1,
    parts: { stand: 'Platform', shot: 'Arrow', loaded: 'NockedArrow' },
    lift: 0.25,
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
  },
};

export const ENEMY_KINDS: Partial<Record<EnemyType, EnemyKind>> = {
  goblin: {
    model: 'goblin',
    scale: 30,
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
};

/** By map id. */
export const BOARDS: Partial<Record<string, BoardKind>> = {
  meadow: { kit: 'meadowKit', scenery: meadowScenery },
};

/** The furthest the view must see ahead: the longest draw and flight of any tower it draws. */
export const LOOK_AHEAD_TICKS = Math.max(...Object.values(TOWER_KINDS).map((kind) => kind.drawTicks + kind.flightTicks));
