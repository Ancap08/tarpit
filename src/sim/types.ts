// Data shapes for the simulation. Pure data: no classes, no methods.

import type { BoonId, BoonOffer } from './boons';
import type { GateDef, LevelDef, LevelFeat, PillowWindowDef, WallSiteTax } from './levelTypes';
import type { Difficulty } from './difficulty';
import type { GameEvent } from './events';
import type { SpecialType } from './specials';
import type { Cell } from './grid';
import type { ShapedGround } from './shapedGround';

export interface Point {
  x: number;
  y: number;
}

/** An axis-aligned box in pixels: top-left corner and size. */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type Realm = 'powder' | 'cart' | 'foundry' | 'kite' | 'bell' | 'palace';

export interface MapDef {
  works?: { kind: Realm; marks: readonly number[]; rank: number };
  /**
   * The map's id (milestone 27): one of map.ts MAP_IDS for the registered
   * maps; a test map may use any string. High scores are kept per id.
   */
  id: string;
  width: number;
  height: number;
  /** Polyline from spawn (first point) to exit (last point). */
  path: readonly Point[];
  /** Name of the main road when groups name their entrances. */
  mainRoad?: string;
  /** Each approach ends before a waypoint on the main road and follows its suffix. */
  otherRoads?: readonly { id: string; approach: readonly Point[]; joinIndex: number }[];
  /** When present, only marked sites accept towers. */
  buildSites?: readonly Cell[];
  /** Marked wall-walk cells: range changes as a tower moves onto or off one. */
  highSites?: readonly Cell[];
  /**
   * Drawn map features off the path (the exit cottage). No cell whose 32 px
   * square overlaps one is buildable. Optional: test maps leave it out.
   */
  landmarks?: readonly Rect[];
  /**
   * Ice (Hard Winter, levels from 76, winter.ts): a winter board's frozen
   * water. It is drawn, but it is not water: a cell on it is open ground.
   * Optional.
   */
  ice?: readonly Rect[];
  /**
   * Water (milestone 27, Riverbend's river): no cell whose 32 px square
   * overlaps one is buildable, the same rule as landmarks. Water blocks only
   * building; shots, ranges, specials and flyers ignore it. Optional.
   */
  water?: readonly Rect[];
  /** Low bank cells (the marsh, levels 86 to 95, marsh.ts): open ground whose towers fall silent on a high-tide wave. Optional. */
  lowBanks?: readonly Cell[];
  /**
   * Shaped ground (the citadel's upper tiers, shapedGround.ts): towers stand
   * anywhere off the road that is not in the castle, a ravine or too steep;
   * on the castle only on a named wall spot (highSites). Optional.
   */
  ground?: ShapedGround;
  /**
   * Tree cells (the wood, levels from 66): such a cell, when it is otherwise
   * open ground, holds a tree until a tower is built on it. Building there
   * fells the tree in the same action, for the tower's price plus the
   * level's treePrice (actions.ts). A felled cell is open ground for the rest
   * of the game. Trees block building only; shots, ranges, specials and
   * flyers ignore them, as they do water. Optional.
   */
  trees?: readonly Cell[];
  /**
   * Mud (Mud Season, levels from 96; mud.ts): stretches of road where a
   * walker moves at MUD_PACE of its speed. Flyers ignore mud. Optional.
   */
  mud?: readonly MudStretch[];
  /**
   * Leaf pile cells (Harvest Fires, levels 116 to 125, harvest.ts): the
   * marked piles beside the road on an autumn board. A level lays some or all
   * of them (LevelDef.leafPiles). Optional.
   */
  leafPiles?: readonly Cell[];
}

/** A stretch of the main road: inclusive distances in trail px from its entrance. */
export interface RoadStretch {
  from: number;
  to: number;
}

/**
 * A leaf pile laid on a level (Harvest Fires, harvest.ts): lit once by a tap
 * in a wave, it burns its road stretches for a fixed time. Its cell takes no
 * tower.
 */
export interface LeafPile {
  cell: Cell;
  /** The main road's stretches beside the pile, in path order. */
  stretches: readonly RoadStretch[];
  /** True once lit (a pile burns once per level). */
  used: boolean;
  /** Wave ticks of burning left; 0 when out. */
  burnTicksLeft: number;
}

export type EnemyType = 'goblin' | 'wolf' | 'troll' | 'harpy' | 'shieldbearer' | 'boss' | 'grumblemaw' | 'ram';

export interface EnemyStats {
  hp: number;
  /** Pixels per second. */
  speed: number;
  bounty: number;
  /** Damage per second to a trail blocker while in contact. */
  blockerDps: number;
  /** When present, this rate replaces blockerDps against the siege gate. */
  gateDps?: number;
  /**
   * Flies over the path (Harpy, milestone 22): Tar Pit, Cannon and Mortar
   * never target it and splash skips it; a Fire Pot impact hits it but its
   * burn does not stick.
   */
  flying: boolean;
  /**
   * Shielded (Shieldbearer, milestone 22): a shot whose base damage is
   * SHIELD_THRESHOLD or less does half damage. Burn is never halved.
   */
  shield: boolean;
  /** Lives lost when this enemy reaches the exit: 1, or 5 for the boss (milestone 23). */
  livesCost: number;
  /**
   * Strongest slow this enemy takes (milestone 23, the boss: 0.3): a
   * stronger slow is applied at this strength, for its full duration.
   * Absent means no cap.
   */
  slowCap?: number;
}

export interface Enemy {
  pinned?: boolean;
  plates?: number;
  passed?: number;
  road?: string;
  /** Unique for the whole game, assigned in spawn order from 0. */
  id: number;
  type: EnemyType;
  hp: number;
  /** Distance travelled along the path, in pixels. */
  distance: number;
  /** Slow strength in [0, 1); speed is multiplied by (1 - slow) while active. */
  slow: number;
  /** Ticks left on the current slow; 0 means no slow applies. */
  slowTicksLeft: number;
  /**
   * Special slow channel (milestone 25c): the Tar Barrel's slow, kept apart
   * from tower slows so neither cuts the other short. The effective slow is
   * the stronger of the two active ones (combat.ts effectiveSlow). Optional
   * so hand-built enemies stay valid; absent means 0.
   */
  specialSlow?: number;
  /** Ticks left on the special slow; 0 or absent means none applies. */
  specialSlowTicksLeft?: number;
  /**
   * Burn damage per second from a Fire Pot (milestone 10); 0 or absent means
   * no burn. Optional so enemies written before burns existed stay valid;
   * the sim spawns every enemy with 0 and treats absent as 0.
   */
  burnDps?: number;
  /** Ticks left on the current burn; 0 or absent means no burn applies. */
  burnTicksLeft?: number;
  /**
   * Kill counts (milestone 25c): the cell of the tower whose burn is active,
   * so a burn kill counts for that tower. Absent for a special's burn (Fire
   * Arrows) and for no burn; cleared if that tower is sold.
   */
  burnOwner?: Cell;
  /**
   * Milestone 30: the active burn came from a special (a Fire Arrows zone),
   * so a burn kill counts as a special kill (kill cause 'special'). Absent
   * or false for a tower's burn.
   */
  specialBurn?: boolean;
  /**
   * Full hp (milestone 26), stored when the spawn wave scales hp. Without a wave factor,
   * the difficulty-scaled base gives the same maximum.
   */
  maxHp?: number;
  /** Act Three combat ticks spent attacking any blocker. */
  blockedTicks?: number;
  /** Grumblemaw thresholds already called, after surviving a hit. */
  packCalls?: number;
  /** These marks appear only after the corresponding effect happens. */
  feathered?: true;
  runTicksLeft?: number;
  /** Zero after the one flinch has finished. */
  flinchTicksLeft?: number;
  /** The guard this walker reached, and that guard's lifetime remaining on arrival. */
  guardContact?: { guardId: number; arrivedWithTicksLeft: number };
}

export interface GroupDef {
  road?: string;
  type: EnemyType;
  count: number;
  /** Seconds between spawns in this group. */
  interval: number;
  /** Seconds after the wave start before the first spawn. */
  delay: number;
}

export interface WaveDef {
  groups: readonly GroupDef[];
  /**
   * Endless waves (milestone 26): enemy hp at spawn is multiplied by this
   * on top of the level's multiplier. Absent for the twenty table waves.
   */
  hpMultiplier?: number;
}

export type TowerType = 'musketeer' | 'cannon' | 'tarpit' | 'longbow' | 'mortar' | 'firepot';
export type TowerLevel = 1 | 2 | 3;
export type UpgradePath = 'A' | 'B';

/** Stats for one level of a tower type. */
export interface TowerLevelStats {
  /** Pixels, measured from the tower's cell centre to the enemy position, inclusive. */
  range: number;
  /** Pixels; enemies closer than this cannot be targeted (Mortar). 0 for none. */
  minRange: number;
  damage: number;
  /** Shots per second. */
  fireRate: number;
  /** Pixels around the target that also take full damage; 0 for no splash. */
  splashRadius: number;
  /** Slow strength in [0, 1); 0 for no slow. */
  slow: number;
  /** Slow duration in seconds; 0 for no slow. */
  slowDuration: number;
  /** Burn damage per second applied to the target (Fire Pot); 0 for no burn. */
  burnDps: number;
  /** Burn duration in seconds; 0 for no burn. */
  burnDuration: number;
}

export interface TowerDef {
  cost: number;
  upgradeCost: number;
  base: TowerLevelStats;
  upgraded: TowerLevelStats;
}

/**
 * How a tower picks among the enemies it can shoot (milestone 24): 'first'
 * is furthest along the path, 'last' closest to the spawn (lowest path
 * distance), 'strongest' the highest current hp. Ties: 'first' and 'last'
 * to the lower id; 'strongest' to the furthest along the path, then the
 * lower id.
 */
export type TargetingMode = 'first' | 'last' | 'strongest';

/** Every mode in the tower panel's cycle order (first, last, strongest). */
export const TARGETING_MODES: readonly TargetingMode[] = ['first', 'last', 'strongest'];

export interface Tower {
  /** Grid cell the tower stands on. One tower per cell. */
  cell: Cell;
  type: TowerType;
  /** Chosen at level 3. */
  path?: UpgradePath;
  /** True at levels 2 and 3, after the first upgrade. */
  upgraded: boolean;
  /** Targeting mode (milestone 24); 'first' at build, so a sell and rebuild resets it. */
  targeting: TargetingMode;
  /** Ticks until the tower may fire again; 0 means ready. */
  cooldownTicks: number;
  /** Gold spent on this tower (build plus any upgrades). */
  spent: number;
  /**
   * Planning phase (milestone 25a): false while the tower was built during
   * the current setup phase; it may then be moved for free and removed for
   * a full refund. Built during a wave, or once Start Wave is pressed, true.
   */
  locked: boolean;
  /**
   * Gold spent on this tower during the current setup phase and still
   * refundable in full: the build (unlocked towers) plus any upgrades bought
   * this phase. Zeroed by startWave; building or upgrading mid-wave adds 0.
   */
  unlockedSpend: number;
  /** The latest upgrade was bought during the current setup phase; cleared by startWave. */
  upgradedThisPhase: boolean;
  /**
   * Enemies this tower killed (milestone 25c): its shot (splash included)
   * or its burn dealt the killing damage. Special kills count for no tower.
   * 0 at build, so a sell and rebuild resets it; kept on move and upgrade.
   */
  kills: number;
}

/**
 * One tower firing, recorded for the renderer. The simulation is hitscan, so
 * this is the whole shot: from the tower's cell centre to the target's
 * position at the moment it fired.
 */
export interface Shot {
  cell: Cell;
  tower: TowerType;
  targetId: number;
  from: Point;
  to: Point;
  /** Present only for splash shots (Cannon, Mortar). */
  splashRadius?: number;
}

export type Phase = 'setup' | 'wave' | 'won' | 'lost';

/** A point on the trail and its forward tangent in radians. */
export interface TrailPoint extends Point {
  road?: string;
  distance: number;
  angle: number;
}

/** An obstacle on the trail that walking enemies stop at and attack. */
export interface Blocker extends TrailPoint {
  hp: number;
  maxHp: number;
}

export interface Barricade extends Blocker {
  kind: 'barricade';
}

export interface Guard extends Blocker {
  kind: 'guard';
  id: number;
  attackDps: number;
  ticksLeft: number;
}

export interface Gate extends Blocker, Omit<GateDef, 'maxHp'> {
  kind: 'gate';
  fallen: boolean;
  lastStandTicksLeft: number;
  /**
   * HP the gate may still mend in this break (gate.ts startMending): set when a
   * wave clears into setup, spent by setup ticks, and 0 once the gate is full,
   * takes damage or the next wave starts.
   */
  mendLeft: number;
  /** Setup ticks left in this break's mending (GATE_MEND_TICKS at its start); the last one gains all of mendLeft. */
  mendTicksLeft: number;
}

export type TrailBlocker = Barricade | Guard;

export interface GameState {
  /**
   * The map this game is played on (milestone 27), fixed at createGame.
   * Everything that needs the path or the build grid reads it from here.
   */
  map: MapDef;
  /**
   * Difficulty level (milestone 25), fixed at createGame: it set the
   * starting gold and lives and scales every enemy's hp at spawn.
   */
  difficulty: Difficulty;
  /** The finite campaign rules, when playing a level. */
  level?: LevelDef;
  gate?: Gate;
  boughtRepair?: true;
  windows?: (PillowWindowDef & { used: boolean })[];
  wallSiteTax?: WallSiteTax;
  /** The level's leaf piles (Harvest Fires, harvest.ts), in the board's order. Absent on other levels. */
  leafPiles?: LeafPile[];
  /** A finite exhibition outside campaign progression and Free play. */
  fixedWaves?: readonly WaveDef[];
  fixedFeat?: LevelFeat;
  fixedSpecialUnlocks?: Readonly<Partial<Record<SpecialType, number>>>;
  /** Successful constructions, including sold towers, on levels with taxes or feats. */
  towersBuilt?: number;
  /** Number of collectors that exited on a no-leaks level, including bosses. */
  leaks?: number;
  /** During timed setup only. A pending boon holds the full countdown. */
  autoWaveTicks?: number;
  /**
   * Endless mode (milestone 26): false until the player presses Keep going
   * after winning wave 20 (game.ts continueEndless). In an endless game
   * waves go on past 20 and clearing a wave never wins.
   */
  endless: boolean;
  boons: readonly BoonId[];
  pendingBoon: BoonOffer | null;
  /** Wolf packs keep spawning independently even after their caller dies. */
  packs: { nextTick: number; remaining: number; road?: string }[];
  phase: Phase;
  gold: number;
  lives: number;
  /** Current (or last finished) wave number, 1-based; 0 before the first wave. */
  wave: number;
  /** Ticks since the game was created. */
  tick: number;
  /**
   * The shared special charge (milestone 25b; a timer from milestone 30): 0
   * or 1. New waves refill ordinary charges and carry any outstanding barrel wait; useSpecial
   * spends it and starts the recharge; a wave clear sets 0.
   */
  specialCharges: number;
  /**
   * Milestone 30: wave ticks until the spent charge is ready again; 0 when
   * the charge is ready or no recharge remains. Setup pauses a barrel wait. Counts down in step 6
   * of a wave tick; reaching 0 sets specialCharges to 1.
   */
  specialRechargeTicks: number;
  /** Barrel wait at cast time, plus the tick of a natural refill for the Person bot. */
  barrelRecharge?: { totalTicks: number; readyTick?: number };
  /** Milestone 30: the live ground zones of the Tar Barrel and Fire Arrows, oldest first. */
  zones: Zone[];
  blockers: TrailBlocker[];
  nextGuardId: number;
  /** The last special cast tick, preventing a second cast across an early call. */
  lastSpecialTick?: number;
  engine?: {
    wave: number; used: number; latest: number; fired: number; jobs: { index: number; tick: number }[];
    cart?: { position: number; struck: number[] };
  };
  beam?: { wave: number; lamp: number; next: number; embers: number[] };
  salvage?: { wave: number; gun: Tower; until: number };
  /** Id for the next zone. */
  nextZoneId: number;
  /** Milestone 30: the gold cheat was used in this game (grantCheatGold). */
  cheated: boolean;
  /**
   * Milestone 71, the hidden helps (helps.ts): the tick the coin purse was
   * found and the tick quick hands readied the special. Absent until used,
   * so a game that never uses them is unchanged.
   */
  purseTick?: number;
  quickHandsTick?: number;
  /** Ticks since the current wave started; the first tick of a wave is 0. */
  waveTick: number;
  /** Enemies spawned so far in the current wave, per group index. */
  spawnedPerGroup: number[];
  /** Live enemies in spawn order. */
  enemies: Enemy[];
  /** Id for the next enemy spawned. */
  nextEnemyId: number;
  /** Built towers, kept sorted by cellKey (the order they fire in). */
  towers: Tower[];
  /** Cell keys of the trees felled so far (MapDef.trees), in felling order. Absent until the first is felled. */
  felled?: number[];
  /**
   * Shots fired during the most recent tick, in firing order. Cleared at the
   * start of every tick (except once won or lost, when tick does nothing).
   * Read-only output for the renderer; no game rule depends on it.
   */
  shots: Shot[];
  /**
   * What happened during the most recent tick, in order, plus any actions
   * since (events.ts). Cleared at the start of every tick like `shots`.
   * Read-only output for the renderer; no game rule depends on it.
   */
  events: GameEvent[];
}

/**
 * A ground zone (milestone 30) left by the Tar Barrel or Fire Arrows at the
 * aimed point. While `ticksLeft` > 0, every wave tick (step 3, game.ts) it
 * slows or burns every live enemy within `radius` of (x, y), flyers
 * included, then counts down; at 0 it is removed.
 */
export interface Zone {
  /** Unique for the game, in firing order from 0. */
  id: number;
  type: 'tarBarrel' | 'fireArrows';
  x: number;
  y: number;
  radius: number;
  ticksLeft: number;
}

export interface WavePreviewEntry {
  road?: string;
  type: EnemyType;
  count: number;
}

/**
 * A stretch of mud (mud.ts): trail distances [from, to) along one road, in
 * that road's own distance from its entrance. No road: the main road. A
 * stretch on a shared part of the road is mud for every road that shares it.
 */
export interface MudStretch {
  readonly road?: string;
  readonly from: number;
  readonly to: number;
}
