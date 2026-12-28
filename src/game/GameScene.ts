// The playing field: renders the simulation and runs it on a fixed step.
//
// Time: update() accumulates real time and runs one simulation tick per
// 1/60 s, times the speed (1x or 2x), at most MAX_TICKS_PER_FRAME per frame
// (the accumulator and the cap live in loop.ts, ticksDue()).
// In test mode (?test=1) update() runs no ticks; tests drive time with
// advance() through window.__tarpit.step().
//
// Build UI (milestone 9): the HUD's build bar picks a tower type. With a
// pick active, the hovered map cell is tinted green (buildable) or red (not),
// and a buildable cell shows a ghost of the tower with its range circle.
// Clicking a buildable cell builds there and keeps the pick, so the player
// can keep placing; the pick clears when the same bar button is clicked
// again, on Escape, when gold drops below its cost, or when a tower is
// clicked (which selects that tower instead). Without a pick, clicking a
// tower selects it and opens the tower panel; clicking empty map or pressing
// Escape deselects. A pick and a selection never coexist. Everything works in
// setup and mid-wave. The scene changes the simulation only through its
// exported actions.
//
// Touch (milestone 14): a pointerdown from a touch sets touch mode, a mouse
// pointerdown or move clears it. On touch there is no hover, so with a pick
// active the first tap on a buildable cell arms it (ghost and range show
// there), a second tap on the armed cell builds and disarms it (the pick
// stays), a tap on another buildable cell moves the ghost there, and a tap
// on a blocked cell shows the red cell and arms nothing. Changing or clearing
// the pick disarms. Taps on towers, empty map without a pick, and the HUD
// behave as clicks do. The tower panel has a close button for touch.
//
// Drag (milestone 25a): a press on an affordable build bar button, or in
// setup on an unlocked tower, becomes a drag once the pointer moves more than
// 8 px (input.ts DRAG_THRESHOLD). A bar drag picks that type (the pick stays
// after the release, as after a bar click) and a ghost follows the pointer,
// snapped to the cell it aims at, green or red as for placement; release on
// a buildable cell builds there, anywhere else cancels. A tower drag dims the
// tower at its origin and releases into moveTower. On touch the drag aims 48
// px above the finger (DRAG_LIFT) and a thin line joins finger and ghost. A
// press without a drag is a click or tap as before: a bar click toggles the
// pick, a tower press selects it. Drags from the bar work mid-wave too
// (building then makes a locked tower); tower drags only in setup.
//
// Specials (milestone 25b, aim flow reworked in milestone 30): the HUD's
// Special button is live while a wave runs and the charge is ready.
// Pressing it selects the only unlocked special directly, or opens a popup
// listing the unlocked ones; picking one starts aiming. While aiming, a
// banner over the map says what to do (names.ts aimBannerText) and a circle
// of the special's radius follows the mouse over the map. A mouse click on
// the map fires there. On touch, a tap on the map fires at the tap; a press
// held AIM_HOLD_MS or moved past the drag threshold shows the circle 48 px
// above the finger (DRAG_LIFT, with the finger line) and its release fires
// there when that point is on the map (the finger may be over the HUD, so
// the bottom rows are reachable), or cancels when the lifted point is off
// the map or the finger is on the Special button. Escape, pressing
// Special again, or a press anywhere else on the HUD cancels aiming (and
// closes the popup); a cancel spends nothing. Aiming, the popup, the tower
// pick and the tower panel are mutually exclusive: opening one clears the
// others. A special that lands shows its effects (draw/specials.ts), and
// the keg shakes the camera (not in test mode).
//
// Speed (milestone 30): a tap on the speed button toggles 1x and 2x; a press
// held SPEED_HOLD_MS runs 3x while held and reads "3x", and its release
// returns to the speed before it without toggling.
//
// Gold cheat (milestone 30): CHEAT_TAPS presses on the Gold readout within
// CHEAT_WINDOW_MS call grantCheatGold. A cheated game records no best score
// (recordScore) for the rest of that game; Play again starts a clean one.
//
// Hidden helps (milestone 71, sim/helps.ts), in a campaign level only and,
// in test mode, only with &helps=1: CHEAT_TAPS presses on the Gold readout
// within CHEAT_WINDOW_MS find the coin purse instead of the cheat, and later
// ones do nothing; the gold cheat does not answer there (Kyle, goldTaps.ts).
// Once the purse is found, a press on the Special button held
// QUICK_HANDS_HOLD_MS while it recharges readies it; the release after that
// hold does not also open the Special popup.
//
// Layouts (milestone 32b): the scene is built for the layout of the window
// at create() (layoutSwitch.ts currentLayout): landscape, or portrait with
// the map turned a quarter turn. When the window changes shape,
// relayout() restarts the scene on the same GameState (and its waves
// cleared record and tick accumulator), so no tick is lost or run twice;
// the pick, a drag, an aim, the popup, the panel and the speed (back to 1x)
// clear, and the effects in flight start fresh.
//
// Animation (milestone 16): enemies are sprites (anim/enemySprites.ts). The
// scene hands the simulation's events (state.events) to them through an
// EventCursor after every tick (advance) and after every action (startWave,
// build, upgrade, sell), so each event is seen once. Tower recoil and
// tracers still read state.shots. In test mode the sprites are frozen: no
// walk cycle, tweens or particles.
//
// Sound (milestone 33, audio/): Effects plays the sounds of the events it
// routes; this scene adds a tower select, a refused action (a failed
// action, or a click or tap on a blocked cell with a pick) and the charge
// becoming ready. The HUD's mute button and the M key mute (audio/engine.ts).
//
// Effects (milestone 31, fx/effects.ts): in play the scene feeds every tick's
// shots and every event batch to Effects instead of straight to the sprites;
// it draws projectiles, turns and kicks the towers, delays each hit's flash
// and each kill's puff to the projectile's arrival, and draws the banners,
// gold labels and the boss and exit moments. Test mode creates no Effects
// and draws exactly as before (tracers, snapping barrels, instant reactions).
//
// End of game: every redraw checks the sim's phase; once it is 'won' or
// 'lost' the end screen shows (once), the pick and panel clear, the bar greys
// and map input is ignored.
// [Play again] restarts this scene: Phaser shuts it down (destroying every
// game object and the input and keyboard listeners) and runs create() again,
// which makes a fresh createGame() and resets speed to 1x.
// Difficulty (milestone 25): the scene is always started with a
// GameStartData ({ difficulty }) from the title menu, the test hook or
// [Play again] (which passes the level just played). Phaser keeps a scene's
// last start data, so every start passes it explicitly. [Menu] goes back to
// the title menu.
// Maps (milestone 27): GameStartData also carries the map; the game is
// created on it, [Play again] passes it on, and [Menu] returns to a title
// that still has it selected. Everything map-dependent reads state.map.
// Endless (milestone 26): the win screen's [Keep going] runs continueEndless
// and hides the end screen; the game plays on until it is lost. After every
// run of ticks and every early call, a waves-cleared count above the one
// already recorded this game goes to the high score store (highScore.ts),
// which keeps it if it beats the stored best for this map and level.

import { SPOT_MARK, TIER_SPOT_MARK } from './ui/spotMarks';
import Phaser from 'phaser';
import { KEEP_FIRST_LEVEL, KEEP_LEVELS } from '../sim/keepLevels';
import { PUBLIC_ACT_FOUR, actThreeEnabled, campaignAccess } from './keep/switch';
import type { AimMark, BoardView, CastState, Contrast, Layout3d, Look3d, Quality, UiMarks, ViewState } from './look3d/index';
import { ownerMode } from './ownerMode';
import { broadsideStore } from './seenTips';
import { duringKeepLoad, finishKeepLoad } from './keep/status';
import { panel, THEME } from './ui/theme';
import {
  areaSpecialTargets,
  TOWER_DEFS,
  type Point,
  buildTower,
  callEarlyStatus,
  callNextWave,
  continueEndless,
  cellCenter,
  createGame,
  levelStars,
  ENEMY_STATS,
  DEFAULT_DIFFICULTY,
  DEFAULT_MAP,
  barricadePlacement,
  guardsPlacement,
  isFlying,
  enemyMaxHp,
  pathLength,
  distanceOnRoad,
  shakeWindow,
  lightLeafPile,
  payQuartering,
  isBuildable,
  isMoveTarget,
  buildableCells,
  standingTree,
  cellFromKey,
  isCitadelBoard,
  isTierBoard,
  moveTower,
  sellTower,
  setTargeting,
  grantCheatGold,
  findPurse,
  useQuickHandsHelp,
  quickHandsRefusal,
  pickBoon,
  specialRadius,
  startWave,
  tick,
  towerAt,
  towerStatsAt,
  repairGate,
  undoUpgrade,
  availableSpecials,
  upgradeTower,
  useSpecial,
  wavesCleared,
  isSiegeLevel,
  CELL,
} from '../sim';
import type {
  BoonId,
  BuildResult,
  CallNextWaveResult,
  ContinueEndlessResult,
  Cell,
  Difficulty,
  GameEvent,
  GameState,
  DrawnMapId,
  LevelMapId,
  MoveResult,
  SellResult,
  SpecialResult,
  SpecialType,
  StartWaveResult,
  TargetingMode,
  TargetingResult,
  TowerLevelStats,
  TowerType,
  UndoUpgradeResult,
  UpgradeResult,
  UpgradePath,
} from '../sim';
import { EventCursor } from './anim/effects';
import { sound } from './audio/engine';
import { SiegeAudio } from './audio/siegeAudio';
import { Moments } from './fx/moments';
import { BoonReward, HeldBoons } from './ui/boons';
import { Effects, type FxState } from './fx/effects';
import { EnemySprites, type AnimState } from './anim/enemySprites';
import { FeatherPuffs } from './draw/feathers';
import { drawHpBars, drawShadows, drawStatusRings } from './draw/enemies';
import { TowerLabels } from './draw/labels';
import { Town } from './decor/town';
import { LivingMap, type DecorState } from './decor/livingMap';
import { BarricadeEffects, drawBarricadeAim } from './draw/barricade';
import { GuardEffects, drawGuardsAim, guardFoot, type DrawnGuard } from './draw/guards';
import { drawPlacementCell } from './draw/placement';
import { ShotEffects } from './draw/shots';
import { SpecialEffects } from './draw/specials';
import { Aim, DRAG_ORIGIN_ALPHA, drawTowerShape, drawTowerPathBadge, drawTowers } from './draw/towers';
import { campaignProgress } from './campaignProgress';
import { highScores } from './highScore';
import { SIEGE_HUD_CAMERA, SiegeView } from './keep/siegeView';
import { RentHeldBadge } from './keep/rentHeldBadge';
import { RoadBanners } from './ui/roadBanners';
import { SiegeControls } from './ui/siegeControls';
import { drawGateMarker, drawSiegeRoads, SiegeGateEffects, type GateHistory } from './draw/siege';
import { SiegeActors } from './draw/siegeActors';
import { callEarlyInfo, CHEAT_TAPS, CHEAT_WINDOW_MS, Hud, specialReady, specialRecharge } from './hud';
import { goldTapsAnswer, helpsAnswerGestures } from './goldTaps';
import { Button } from './ui/button';
import { PANEL_TEXT, WOOD_TEXT } from './names';
import { HitNumbers } from './ui/hitNumbers';
import { HitGate } from './draw/barThin';
import { uiBounds, uiObject } from './ui/devicePixels';
import { BakedPaint, CLEAN, PRINT, battleFont, battleWeight, newInterface, pressFeel, roundPoints, rounded, skinFor, textMetrics, useInterface, woodFor } from './ui/newTheme';
import { DeviceTextFit, textSlot } from './ui/deviceText';
import { AIM_BANNER, aimBannerText, BARRICADE_AIM_REASONS, PAINTED_FALLBACK, REWARD_KEYS } from './names';
import {
  cellAt,
  cellRect,
  classifyClick,
  contains,
  dragTargetCell,
  liftPx,
  mouseDragLost,
  pastDragThreshold,
  type Rect,
} from './input';
import { DetailGovernor } from './showpiece/governor';
import { LANDSCAPE, CLEAN_LANDSCAPE, CLEAN_SIEGE_LANDSCAPE, cleanBattlefield, cleanPortrait, floatingLandscape, landscapePhone, TAXED_PORTRAIT, uprightPhone, type Layout, type LayoutKind } from './layout';
import { guardSpot } from './look3d/guardFile';
import { HUSH, VOLLEY, hushFactor } from './look3d/volley';
import { floatingRequested } from './look3d/switch';
import type { GateAvoid } from './ui/gatePlace';
import { COLORS, FONT, TEXT } from './palette';
import { redrawMarsh } from './draw/marsh';
import { redrawTrees } from './draw/trees';
import { drawIce } from './draw/ice';
import { drawMud } from './draw/mud';
import { operate } from '../sim/works';
import { drawWorks, worksKey } from './draw/works';
import { WorksControls } from './ui/worksControls';
import { signal } from '../sim/beacons';
import { beaconKey, drawBeacons } from './draw/beacons';
import { BeaconControls } from './ui/beaconControls';
import { drawWrecks, wreckKey } from './draw/wrecks';
import { drawSaltTide, tideMark } from './draw/saltTide';
import { drawLeafPiles, leafKey } from './draw/leafPiles';
import { LeafControls } from './ui/leafControls';
import { treeBuildLabel, treePriceTag } from './ui/treePrice';
import { currentLayout } from './layoutSwitch';
import { isPerfMode, isTestMode } from './testMode';
import { fitKeepPieces, setFieldArtDensity } from './skin/fieldBuffer';
import { makeTowerIcon, PaintedSkin, type PaintedState, type TowerIcon } from './skin/painted';
import { towerArt } from './skin/frames';
import { releasePaintedTextures, type ClassicTowerIcons, type PaintedAssets } from './skin/loading';
import type { GameStartData as TitleStartData } from './TitleScene';
import { GameClock, STEP_MS } from './loop';
import { PausePanel } from './ui/pausePanel';
import { PlaceDust } from './ui/placeDust';
import { DenyMark } from './ui/denyMark';
import { markerAlpha } from './ui/feel';
import { PanelMotion } from './ui/panelMotion';
import { BAR_TYPES, canPick } from './ui/buildBarModel';
import { EndScreen } from './ui/endScreen';
import { campaignResultText, endKind, type EndKind } from './ui/endText';
import { TowerPanel } from './ui/towerPanel';
import type { PathChoice } from './ui/towerPanelModel';
import {
  magnifierCentre,
  magnifierWanted,
  MAGNIFIER_ZOOM,
  nearestTower,
  placeMagnifier,
  snapCell,
  type MagnifierBox,
  type MagnifierSide,
  type SnapContext,
} from './touchAssist';

const sameCell = (a: Cell, b: Cell): boolean => a.col === b.col && a.row === b.row;


const PAUSED = { ok: false, reason: 'paused' } as const;
export type PlayAction<T> = T | typeof PAUSED;

export type Speed = 1 | 2 | 3;

/** A press on the speed button held this long runs 3x while held (milestone 30). */
export const SPEED_HOLD_MS = 300;
/** A touch press while aiming held this long, unmoved, becomes a hold: the lifted circle shows (milestone 30). */
export const AIM_HOLD_MS = 300;
/** Milestone 71: a press on the recharging Special button held this long uses quick hands. */
export const QUICK_HANDS_HOLD_MS = 1000;
/** Ignore the map half of a double tap when the first tap closes the reward panel. */
const REWARD_MAP_GUARD_MS = 300;

/** Build UI state, as the test hook ui() reports it. */
export interface UiState {
  rangeRadius: number | null;
  boonTooltip: BoonId | null;
  momentBanner: string | null;
  packCue: boolean;
  /** The build bar's active pick, or null. */
  pick: TowerType | null;
  /**
   * The cell the placement highlight is on, or null: under the mouse (not
   * under the panel), or on touch the last tapped map cell while a pick is
   * active.
   */
  hoverCell: Cell | null;
  /** On touch, the buildable cell a second tap builds on, or null. */
  armedCell: Cell | null;
  /** True when the last pointer input was a touch. */
  isTouch: boolean;
  /** The map this game is played on (milestone 27). */
  map: LevelMapId;
  /** Milestone 32b: the layout the scene is drawn in. */
  layout: LayoutKind;
  /** Milestone 32b follow-up: the touch lift in canvas px (48 in landscape; 48 CSS px on screen in portrait). */
  lift: number;
  /**
   * Milestone 35, touch only: the ghost snapped from the point it was lifted
   * to (`from`, canvas px) to `cell`, or null when it sits where it points.
   */
  snap: { from: { x: number; y: number }; cell: Cell } | null;
  /**
   * Milestone 35: the drag or aim magnifier on a small touch screen, or
   * null: its box on the canvas, its side, and the canvas point it centres on.
   */
  magnifier: { x: number; y: number; width: number; height: number; side: MagnifierSide; top: boolean; centre: { x: number; y: number } } | null;
  /** The selected tower's cell (its panel is open), or null. */
  selectedCell: Cell | null;
  panelOpen: boolean;
  /** The selected tower's targeting mode (milestone 24), or null with no tower selected. */
  selectedTargeting: TargetingMode | null;
  /** The panel's targeting button label ("Target: First"), or null while closed. */
  targetLabel: string | null;
  /** The panel's Upgrade and Sell slot labels ("Undo upgrade  +35", "Remove  +50"), or null while closed. */
  upgradeLabel: string | null;
  pathChoices: PathChoice[];
  towerTitle: string | null;
  sellLabel: string | null;
  /**
   * A drag in progress (milestone 25a), or null: placing a tower from the
   * bar or moving the tower from `from`; `cell` is the cell it aims at
   * (48 px above a finger), or null over the HUD or off the map.
   */
  dragging: null | { kind: 'place' | 'move'; tower: TowerType; from?: Cell; cell: Cell | null };
  /**
   * Specials (milestone 25b): the charges left this wave, the special being
   * aimed (or null), the specials unlocked on this wave, whether the popup
   * is open, and the aim circle's centre in canvas px (null while aiming
   * with nowhere to show it, or not aiming).
   */
  special: {
    charges: number;
    aiming: SpecialType | null;
    unlocked: SpecialType[];
    menuOpen: boolean;
    aimPoint: { x: number; y: number } | null;
    barricadeAim: { point: { x: number; y: number }; valid: boolean; reason: string | null } | null;
    blocker: { point: { x: number; y: number }; hp: number; maxHp: number; attackers: number[]; shake: number } | null;
    barricadeCrash: { x: number; y: number } | null;
    guardsAim: (NonNullable<UiState['special']['barricadeAim']> & { marks: { x: number; y: number }[] }) | null;
    guards: DrawnGuard[];
    /** Milestone 30: the charge is ready now (a wave runs and it is not refilling). */
    ready: boolean;
    /** Milestone 30: wave ticks until the charge is ready again; 0 when ready or not refilling. */
    rechargeTicks: number;
    /** Milestone 30: the aim banner's two lines while aiming, else null. */
    banner: { main: string; hint: string } | null;
    /** Milestone 30: on touch, a press is held and the lifted circle shows. */
    holding: boolean;
    /** Milestone 30: the "3 hit" or "Missed" labels showing, with their canvas positions. */
    labels: { text: string; x: number; y: number }[];
    /** Milestone 30: the zones drawn now (the simulation's state.zones). */
    zones: { id: number; type: 'tarBarrel' | 'fireArrows'; x: number; y: number; ticksLeft: number }[];
  };
  /**
   * Call early (milestone 25c): whether Start Wave now calls the next wave
   * (callNextWave would succeed) and the early bonus it would pay (0 when
   * not available).
   */
  callEarly: { available: boolean; bonus: number };
  /** The panel's kill count line ("Kills 43"), or null while closed (milestone 25c). */
  killsLabel: string | null;
}

/** A touch press while aiming a special (milestone 25b): a tap or, past the threshold, a lifted drag. */
interface AimPress {
  x0: number;
  y0: number;
  x: number;
  y: number;
  /** A hold (moved past the threshold, or held AIM_HOLD_MS): the lifted circle shows and the release fires there. */
  active: boolean;
  /** Scene time of the press (milestone 30). */
  t0: number;
}

/** A press that may become a drag (milestone 25a). */
interface Press {
  kind: 'place' | 'move';
  tower: TowerType;
  /** The tower's cell, for a move. */
  from: Cell | null;
  touch: boolean;
  /** Where the press went down, and where the pointer is now (canvas px). */
  x0: number;
  y0: number;
  x: number;
  y: number;
  /** True once the pointer has moved past the drag threshold. */
  active: boolean;
  /** The cell the drag aims at, or null. */
  cell: Cell | null;
  /** Milestone 35: on touch, the lifted point (canvas px) when the ghost snapped away from it, else null. */
  snapFrom: { x: number; y: number } | null;
}

/** Placement ghost opacity. */
const GHOST_ALPHA = 0.6;
/** A drag's ghost over a blocked cell (milestone 25a follow-up): faint, under a red wash of this opacity. */
const BLOCKED_GHOST_ALPHA = 0.35;
const BLOCKED_GHOST_TINT = 0.3;
/** The touch drag's finger-to-ghost line width (milestone 25a). */
const DRAG_LINE = 1.5;
/** Milestone 35: the snap mark, a line and a ring from the lifted point to the snapped cell. */
const SNAP_LINE = 2;
const SNAP_RING = 5;
/** Milestone 35: the magnifier's frame width (canvas px), drawn just outside its view. */
const MAG_FRAME = 3;
/** Aim circle (milestone 25b): outline width and fill opacity; milestone 30: half-length of the centre cross. */
const AIM_LINE = 3;
const AIM_FILL_ALPHA = 0.22;
const AIM_CROSS = 9;
/** The aim banner's box (milestone 30): top edge and height, centred across the map. */
const BANNER_Y = AIM_BANNER.top;
const BANNER_H = AIM_BANNER.height;
const BANNER_MAIN_Y = 14;
/** The aim circle's colour per special. */
export const SPECIAL_COLORS: Readonly<Record<SpecialType, number>> = {
  keg: COLORS.specialKeg,
  tarBarrel: COLORS.specialTar,
  fireArrows: COLORS.specialFire,
  barricade: COLORS.cellOk,
  guards: COLORS.cellOk,
};

/**
 * A touch hold's aim point (milestone 30), in canvas px: `lift` px (DRAG_LIFT, or in portrait 48 CSS px)
 * above the finger (milestone 32b: always up the screen), or null when that
 * point is off `layout`'s map (edges included). As for tower drags
 * (milestone 25a) the lifted point decides, so a finger on the HUD aims at
 * the map's bottom rows.
 */
function liftedAim(x: number, y: number, layout: Layout, lift: number): { x: number; y: number } | null {
  return layout.onMap(x, y - lift) ? { x, y: y - lift } : null;
}

/** Dashes in the Mortar's minimum-range circle (each dash half of its slot). */
const MIN_RANGE_DASHES = 24;

type GameStartData = TitleStartData & { level?: GameState['level'] };

/** ?perf=1 in the 3D look: the scope's measure is 40 enemies and 6 towers. */
const PERF_HORDE_3D = 40;

export class GameScene extends Phaser.Scene {
  state: GameState = createGame();
  speed: Speed = 1;
  /** Milestone 32b: where the map and controls sit; every map conversion goes through it. */
  private layout: Layout = LANDSCAPE;
  get boardLayout(): Layout { return this.layout; }
  /** The level this game runs on (set in init from the start data). */
  private difficulty: Difficulty = DEFAULT_DIFFICULTY;
  /** The map this game runs on (milestone 27; set in init from the start data). */
  private currentMap: DrawnMapId = DEFAULT_MAP;
  private campaignLevel?: GameState['level'];
  private clock = new GameClock();
  private clean = false;
  private towerBadges?: Phaser.GameObjects.Graphics;
  private badgeKey = '';
  private hitNumbers?: HitNumbers;
  /** Milestone 63, the 3D look: of damage numbers raised close together at once, one is shown (draw/barThin.ts). */
  private readonly hitGate = new HitGate();
  private buildConfirm?: Button;
  private readonly bannerMainFit = new DeviceTextFit();
  private readonly bannerHintFit = new DeviceTextFit();
  private bannerFitScale = 0;
  private bannerRect?: Rect;
  private pausePanel!: PausePanel;
  private readonly autoPause = !isTestMode() || new URLSearchParams(window.location.search).get('autoPause') === '1';
  private dynamic!: Phaser.GameObjects.Graphics;
  private enemySprites!: EnemySprites;
  /** Shot effects, over the enemy sprites. */
  private shotFx!: Phaser.GameObjects.Graphics;
  /** Hp bars, over the sprites and shot effects. */
  private bars!: Phaser.GameObjects.Graphics;
  private eventCursor = new EventCursor();
  private labels!: TowerLabels;
  private overlay!: Phaser.GameObjects.Graphics;
  private hud!: Hud;
  private siegeControls?: SiegeControls;
  private siegeView?: SiegeView;
  private rentHeldBadge?: RentHeldBadge;
  private roadBanners?: RoadBanners;
  private reward!: BoonReward;
  private mapBlockedUntil = 0;
  private held!: HeldBoons;
  private moments!: Moments;
  private featherPuffs = new FeatherPuffs();
  private frozenMs = 0;
  private drawnRange: number | null = null;
  private panel!: TowerPanel;
  private endScreen!: EndScreen;
  private town!: Town;
  /** The build bar's active pick, or null. */
  private pick: TowerType | null = null;
  /** Last pointer position over the canvas, or null once it leaves. */
  private pointer: { x: number; y: number } | null = null;
  /** The map cell under the pointer (recomputed on every redraw), or null. */
  private hoverCell: Cell | null = null;
  /** The wood's standing trees in the flat looks (draw/trees.ts), redrawn when one is felled; the 3D look draws its own. */
  private treeLayer?: Phaser.GameObjects.Graphics;
  /** The marsh's cells in the flat looks (draw/marsh.ts) and the tide they were last drawn at. */
  private marshLayer?: Phaser.GameObjects.Graphics;
  private marshDrawn?: boolean;
  private treesDrawn = -1;
  /** Harvest Fires: the leaf piles in the flat looks (draw/leafPiles.ts), redrawn when one is lit or goes out; the 3D look draws its own. */
  private leafLayer?: Phaser.GameObjects.Graphics;
  private tideLayer?: Phaser.GameObjects.Graphics;
  private tideDrawn = '';
  private leafDrawn = '';
  /** Harvest Fires: the taps that light the piles (ui/leafControls.ts). */
  private works?: WorksControls;
  private beacons?: BeaconControls;
  private leafControls?: LeafControls;
  /** On the wood, the total price (tower and tree) over the cell a picked tower would be built on, or a refusal naming it. */
  private priceTag?: Phaser.GameObjects.Text;
  private priceRefusal?: { cell: Cell; text: string; until: number };
  /** True when the last pointerdown was a touch (cleared by any mouse input). */
  private touch = false;
  /** On touch with a pick: the last tapped map cell (green or red highlight), or null. */
  private tapCell: Cell | null = null;
  /** On touch with a pick: the buildable cell the next tap on builds, or null. */
  private armed: Cell | null = null;
  /** Milestone 35: a tap that snapped: the tapped point and the cell it snapped to (shown while that cell is the tap cell). */
  private tapSnap: { from: { x: number; y: number }; cell: Cell } | null = null;
  /** Milestone 35: the magnifier's camera and frame while one shows, else null. */
  private mag: { cam: Phaser.Cameras.Scene2D.Camera; frame: Phaser.GameObjects.Graphics; box: MagnifierBox; centre: { x: number; y: number } } | null = null;
  private cursor = 'default';
  /** A press on a bar button or an unlocked tower that may become a drag (milestone 25a), or null. */
  private press: Press | null = null;
  private shots = new ShotEffects();
  private specialFx!: SpecialEffects;
  private barricadeFx!: BarricadeEffects;
  /**
   * Citadel: what the gate plate and Repair keep clear of (ui/gatePlace.ts): the ten cells, the road's ends and,
   * where a corner allows it, the road. In the 3D look a tower stands up from its cell (1.4 times life size), so the
   * space it is drawn in, up to 75 px over its ground, is kept clear too.
   */
  private citadelGateAvoid(): GateAvoid {
    // Level 31's ten cells; on tier two (step T1) every cell a tower may stand on, the wall spots among them.
    const map = this.state.map, cells = map.buildSites ?? buildableCells(map).flatMap((open, key) => open ? [cellFromKey(key)] : []);
    const layout = this.look3d ? this.layout as Layout3d : undefined;
    const columns = layout ? cells.map((cell) => {
      const foot = layout.cellRect(cell), centre = { x: cell.col * CELL + CELL / 2, y: cell.row * CELL + CELL / 2 };
      const top = layout.camera.project(centre, layout.heightAt(centre) + 75);
      return { x: foot.x - foot.width * 0.2, y: top.y, width: foot.width * 1.4, height: foot.y + foot.height - top.y };
    }) : [];
    // Tier two's pillow windows (step T1): their buttons stand at the houses; the pair keeps clear of them
    // (siegeControls.ts sizes them up to 154 x 96 turned, 116 x 80 otherwise).
    // Kept on the canvas as the buttons are (siegeControls.ts), so a house near the board's edge is avoided where its button is.
    const windows = (this.state.windows ?? []).map((w) => {
      const p = this.layout.toScreen(w.position), width = this.layout.turned ? 154 : 116, height = this.layout.turned ? 96 : 80;
      return {
        x: Math.max(0, Math.min(this.layout.width - width, p.x - width / 2)),
        y: Math.max(0, Math.min(this.layout.height - height, p.y - height / 2)), width, height,
      };
    });
    // The main road's mouth and the keep's door. Step T2: the east road's mouth on tiers three and four is not kept
    // clear; upright, the pair stands at the board's east end, by that mouth (the west's is under the windows).
    // Step F1: the other road, to where it joins, is kept clear with the main road where a place allows it; the
    // tiers' upright camera leaves such a place in the 3D look (look3d/citadel/tierCameras.ts).
    const otherRoads = (map.otherRoads ?? []).map((r) => [...r.approach, map.path[r.joinIndex]]);
    return { ends: [map.path[0], map.path.at(-1)!], cells, others: columns, controls: windows, road: map.path, otherRoads, fewest: !map.buildSites };
  }

  /** Where the 3D look stands a guard: down the road's crown, the file stretched along the road (look3d/guardFile.ts). */
  private readonly guardSpot3d = (p: Point & { angle: number; distance?: number; road?: string }, id: number): Point => guardSpot(p, id, { x: 0, y: 0 }, this.state.map);
  private guardFx!: GuardEffects;
  /** The aim circle's centre cross, above the sprites (milestone 30 follow-up). */
  private aimCross!: Phaser.GameObjects.Graphics;
  /** Ground layer over the map (milestone 30): zones and scorch marks. */
  private ground!: Phaser.GameObjects.Graphics;
  /** The aim banner (milestone 30): its backing and two lines. */
  private bannerBg!: Phaser.GameObjects.Graphics;
  private bannerMain!: Phaser.GameObjects.Text;
  private bannerHint!: Phaser.GameObjects.Text;
  /** A press on the speed button (milestone 30): when it started, the speed before it, and whether it became a 3x hold. */
  private speedPress: { t0: number; before: Speed; holding: boolean } | null = null;
  /** Scene times of the recent presses on the Gold readout (milestone 30, the cheat). */
  private goldTaps: number[] = [];
  /** Milestone 71: a press on the recharging Special button that may become quick hands (when it started), or null. */
  private specialHold: { t0: number } | null = null;
  /** Milestone 71: quick hands fired during this press, so its release must not open the Special popup. */
  private swallowSpecialClick = false;
  /** A 3x hold ended without its release (milestone 30 review): the button's late click must not toggle. */
  private speedHoldLost = false;
  /** The special being aimed (milestone 25b), or null. */
  private aiming: SpecialType | null = null;
  /** The clock's slow moment: the tick it starts on, and the real time it started (-1 before). */
  private hush: { tick: number; sinceMs: number } | null = null;
  /** The special popup is open. */
  private specialMenuOpen = false;
  /** On touch: the lifted aim circle's centre during a hold, or null. */
  private touchAim: { x: number; y: number } | null = null;
  /** On touch while aiming: the press in progress, or null. */
  private aimPress: AimPress | null = null;
  private aim!: Aim;
  /** Milestone 32b: the game a relayout() carries into the restarted scene, until create() takes it. */
  private resume: { state: GameState; speed: Speed; recordedCleared: number; clock: GameClock; gateHistory?: GateHistory; siegeAudio?: SiegeAudio } | null = null;
  /** A relayout's restart is queued and its create() has not run yet. */
  private restartPending = false;
  /** Play again or Menu was requested: this scene is going, so a layout switch leaves it alone. */
  private leaving = false;
  /** Waves cleared already sent to the high score store this game (milestone 26). */
  private recordedCleared = 0;
  private readonly autoTick = !isTestMode();
  /** Milestone 31: the play-mode effects; null in test mode. */
  private fx: Effects | null = null;
  /** Milestone 64: the dust under a placed tower (new interface, flat boards, play only). */
  private placeDust?: PlaceDust;
  /** Milestone 64: the mark on a cell that refused a tower (new interface, play only, not the Old Keep). */
  private denyMark?: DenyMark;
  /** Milestone 64: the build-site markers, each hidden while a tower stands on its cell. */
  private siteMarks: { cell: Cell; image: Phaser.GameObjects.Image; alpha: number }[] = [];
  private siteMarksAt = 0;
  /** Milestone 64: the build confirm slides and fades in and out. */
  private confirmMotion?: PanelMotion;
  private confirmShown = false;
  /** Milestone 34: the map's ground, growth and moving things. */
  private living: LivingMap | PaintedSkin | null = null;
  private paintedAssets?: PaintedAssets;
  private classicTowerIcons?: ClassicTowerIcons;
  private keepModule?: GameStartData['keep'];
  /** Milestone 60: the 3D look (?look=3d), and its renderer under the transparent canvas. */
  private look3d?: Look3d;
  private view3d?: BoardView;
  private rings3d: { cell: Cell; range: number; inner?: boolean }[] = [];
  private readonly marks3d: UiMarks = { hover: null, ok: false, ghost: null, selected: null, rings: [] };
  private readonly aim3d: AimMark = { type: 'keg', x: 0, y: 0, radius: 0 };
  private readonly barAnchor3d = (id: number): Point | null => this.view3d?.barAnchor(id) ?? null;
  private perfHorde3d = false;
  private keep?: import('./keep/oldKeep').KeepView;
  private keepAssets?: GameStartData['keepAssets'];
  private keepLoading = false;
  private campaignKeep = false;
  /** Opened by a plain ?keep= link to a tier level: nothing is saved (TitleScene GameStartData.privateLink). */
  private privateLink = false;
  private readonly keepReview = actThreeEnabled(window.location.search, ownerMode);
  private readonly modernInterface = newInterface();
  /**
   * The new interface's tower drawer keeps clear of the gate plate, Repair and the siege buttons: on the Old Keep,
   * and on the citadel's tier two (step T1 fix round), whose wall spots stand by the gate.
   */
  private get drawerClearsGate(): boolean { return this.clean && (this.siegeScreens || isTierBoard(this.state.map.id)); }
  private get siegeScreens(): boolean { return (this.keepReview || this.modernInterface) && this.campaignLevel?.map === 'keep'; }
  private siegeActors?: SiegeActors;
  private siegeGate?: SiegeGateEffects;
  private siegeAudio?: SiegeAudio;
  private showpieceType?: GameStartData['showpiece'];
  private showpiece?: import('./showpiece/showpiece').Showpiece;
  private paintedFallback = false;
  private painted?: PaintedSkin;

  constructor() {
    super('game');
  }

  init(data?: Partial<GameStartData>): void {
    this.difficulty = data?.difficulty ?? DEFAULT_DIFFICULTY;
    this.campaignLevel = data?.level;
    const levelMap = this.campaignLevel?.map;
    this.currentMap = (levelMap === 'keep' ? undefined : levelMap) ?? data?.map ?? DEFAULT_MAP;
    this.paintedAssets = data?.painted;
    this.classicTowerIcons = data?.classicTowerIcons;
    this.showpieceType = data?.showpiece;
    this.keepModule = data?.keep;
    this.look3d = data?.look3d;
    this.perfHorde3d = false;
    this.campaignKeep = data?.campaignKeep ?? false;
    this.privateLink = data?.privateLink ?? false;
    this.keepAssets = data?.keepAssets;
    this.paintedFallback = data?.paintedFallback ?? false;
  }

  /**
   * Milestone 32b: rebuild the scene for the window's new layout and keep
   * the game. layoutSwitch.ts calls this after it resized the canvas.
   */
  /** Milestone 63, the floating layout: a panel's veil ends at the canvas, so the scenery outside it is dimmed to match. */
  private veilAround(): void {
    if (!this.view3d || !this.layout.frame) return;
    const end = this.endScreen.veilShown;
    const dim = Math.max(this.pausePanel.veilAlpha, this.reward.veilAlpha);
    this.view3d.veilAround(end.alpha > dim ? end.color : COLORS.endVeil, Math.max(end.alpha, dim));
  }

  /** Milestone 63: the page the canvas is fitted in (inside the phone's safe areas), in CSS px. */
  private pageSize(): { width: number; height: number } {
    this.scale.getParentBounds();
    return { width: this.scale.parentSize.width, height: this.scale.parentSize.height };
  }

  /** Milestone 63: the floating layout is asked for (?layout=a) and applies: the 3D look, the new interface, a phone on its side. */
  private floats(): boolean {
    return !!this.look3d && this.modernInterface && !this.siegeScreens && floatingRequested(location.search) && landscapePhone(this.pageSize());
  }

  /**
   * Milestone 76 (Kyle's pick): an upright phone's controls are drawn in timber, brass and parchment, as the sideways
   * ones are. A tablet held upright and the Old Keep's siege screens keep the dark glass.
   */
  private uprightTimber(): boolean {
    return this.modernInterface && !this.siegeScreens && uprightPhone(this.pageSize());
  }

  relayout(): void {
    if (!this.dynamic || this.keepLoading) return;
    // Follow-up (verifier): requests coalesce. The game to carry is refreshed on every
    // request and kept until the one queued restart's create() takes it; that create()
    // reads the newest layout, so a burst of resizes ends on the window's final shape.
    // A scene already leaving (Menu, Play again) is not brought back: the next scene reads the layout itself.
    if (this.leaving) return;
    // Preserve the chosen speed across rotation. A held 3x ends with the old pointer.
    this.resume = { state: this.state, speed: this.speedPress?.before ?? (this.speed === 3 ? 1 : this.speed), recordedCleared: this.recordedCleared, clock: this.clock,
      gateHistory: this.siegeGate?.history, siegeAudio: this.siegeAudio };
    if (this.restartPending) return;
    this.restartPending = true;
    const data: GameStartData = {
      difficulty: this.state.difficulty, level: this.state.level, map: this.currentMap, painted: this.paintedAssets, classicTowerIcons: this.classicTowerIcons, showpiece: this.showpieceType, keep: this.keepModule, campaignKeep: this.campaignKeep, privateLink: this.privateLink, look3d: this.look3d,
      paintedFallback: this.paintedFallback,
      keepAssets: this.keepAssets?.id === this.keepModule?.currentKeepPlateSet(this.game, currentLayout().turned, this.campaignLevel, this.keepReview || this.siegeScreens).id ? this.keepAssets : undefined,
    };
    this.keepAssets = data.keepAssets;
    this.scene.restart(data);
  }

  create(): void {
    if (this.keepModule) {
      if (this.keepAssets?.id !== this.keepModule.currentKeepPlateSet(this.game, currentLayout().turned, this.campaignLevel, this.keepReview || this.siegeScreens).id) {
        this.keepAssets?.release();
        this.keepAssets = undefined;
        this.keepLoading = true;
        const module = this.keepModule;
        void duringKeepLoad((signal, progress) => module.loadKeep(this.game, currentLayout().turned, signal, progress, this.campaignLevel, this.keepReview || this.siegeScreens, !!this.paintedAssets?.sharp), () => this.toMenu())
          .then(assets => {
            if (!assets) return;
            this.keepAssets = assets;
            this.create();
          });
        return;
      }
      this.keepLoading = false;
      this.events.once(Phaser.Scenes.Events.RENDER, () => {
        finishKeepLoad();
        if (this.modernInterface) document.getElementById('loading')?.remove();
      });
    }
    if (this.keepModule || this.look3d) this.cameras.main.setBackgroundColor('rgba(0,0,0,0)');
    else if (this.game.config.transparent) this.cameras.main.setBackgroundColor('#111418');
    // Only a relayout's restart resumes; Play again, the title and a first start begin a new game.
    const resume = this.restartPending ? this.resume : null;
    this.restartPending = false;
    this.leaving = false;
    this.resume = null;
    this.state = resume?.state ?? (this.keepModule && !this.campaignLevel
      ? this.keepModule.createKeep(new URLSearchParams(location.search).get('survey') === '1')
      : createGame({ difficulty: this.difficulty, map: this.currentMap, level: this.campaignLevel }));
    const base = currentLayout();
    // Level 31's Rent Overdue art belongs to the Painted Old Keep; on the citadel level 31 is drawn plainly.
    const rentOverdue = this.state.level?.id === KEEP_FIRST_LEVEL && this.state.map.id === 'keep';
    this.siegeView = undefined;
    const clean = this.modernInterface && (this.state.map.id !== 'keep' || this.siegeScreens);
    const flat = clean ? (base.turned ? cleanPortrait(this.scale.parentSize, !!this.state.level?.taxes, this.siegeScreens)
      : this.siegeScreens ? CLEAN_SIEGE_LANDSCAPE : this.floats() ? floatingLandscape(this.pageSize()) : CLEAN_LANDSCAPE)
      : base.turned && this.state.level?.taxes ? TAXED_PORTRAIT : base;
    // Milestone 61a: the 3D look keeps the layout's canvas and map box and sees the board through its own
    // camera, one for each orientation. In the new interface its picture also fills the ground around the map box.
    this.layout = this.look3d ? this.look3d.layout(flat, flat.frame ? { x: 0, y: 0, width: flat.width, height: flat.height } : clean ? cleanBattlefield(flat, false) : undefined) : flat;
    this.clean = clean;
    setFieldArtDensity(this, this.paintedAssets?.sharp ? this.keepModule ? 3 : 2 : undefined);
    if (clean) {
      useInterface(this, 'battle', () => this.clock.nowMs,
        this.siegeScreens && this.layout.turned ? SIEGE_HUD_CAMERA : undefined, !!flat.frame || this.layout.turned && this.uprightTimber());
      if (this.layout.turned && !this.siegeScreens) {
        const { y } = this.layout.map;
        const matte = uiObject(this.add.graphics()).fillStyle(CLEAN.ground);
        const w = this.layout.width;
        matte.fillRect(0, 0, w, y);
        uiBounds(matte, { x: 0, y: 0, width: w, height: y });
      }
    }
    if (this.scale.width !== this.layout.width || this.scale.height !== this.layout.height) this.scale.setGameSize(this.layout.width, this.layout.height);
    if (!clean && this.keepModule && this.paintedAssets?.sharp) fitKeepPieces(this);
    if (!resume) this.mapBlockedUntil = 0;
    this.recordedCleared = resume?.recordedCleared ?? 0;
    this.speed = resume?.speed ?? 1;
    this.clock = resume?.clock ?? new GameClock();
    // The siege sounds (drum, creak, bell, ram, the gate's repair, the pillow windows) on the Old Keep's siege screens and, from the
    // citadel finishing batch (step F3), on every citadel tier (levels 31 to 35), with the same cues.
    const siegeSounds = this.siegeScreens || (isCitadelBoard(this.state.map.id) && !!this.state.gate);
    this.siegeAudio = siegeSounds && this.autoTick ? resume?.siegeAudio ?? new SiegeAudio(true, true) : undefined;
    this.shots = new ShotEffects();
    const placeFieldLabel = (label: Phaser.GameObjects.Text) => this.siegeView?.fieldOnly(label);
    this.specialFx = new SpecialEffects(this, isTestMode(), this.layout, !!this.paintedAssets,
      clean && this.siegeScreens ? placeFieldLabel : undefined, !!this.look3d);
    this.speedPress = null;
    this.speedHoldLost = false;
    this.goldTaps = [];
    this.specialHold = null;
    this.swallowSpecialClick = false;
    this.aim = new Aim(this.state.map);
    this.eventCursor = new EventCursor();
    // A resumed game's current events were already handed out before the relayout.
    if (resume) this.eventCursor.take(this.state);
    this.aiming = null;
    this.hush = null;
    this.specialMenuOpen = false;
    this.touchAim = null;
    this.aimPress = null;

    this.pick = null;
    this.pointer = null;
    this.hoverCell = null;
    this.touch = false;
    this.tapCell = null;
    this.armed = null;
    this.tapSnap = null;
    this.press = null;
    this.cursor = 'default';
    // The old scene's cameras and objects went with its shutdown.
    this.mag = null;

    // Draw order: map (milestone 34: the living map's ground, trees and
    // bushes, and its moving things), ground zones, overlay (cell highlight, range circles, ghost), towers,
    // status rings and flyer shadows, walking enemy sprites (sorted by y) and
    // their particles, shot effects, hp bars, tower labels, flying enemy
    // sprites (milestone 22), HUD (which covers any range circle
    // reaching below the map), then the panel and the end screen on top.
    // Milestone 32b: world-space layers take the layout's transform (placeWorld); the rest is placed through it.
    const world = () => this.layout.placeWorld(this.add.graphics());
    // Milestone 34: the living map (decor/livingMap.ts): the baked ground, trees and bushes, and the moving things, under everything else.
    this.painted = this.paintedAssets ? new PaintedSkin(this, this.paintedAssets, this.layout, this.state.map, isTestMode(), this.clock, !this.keepModule, clean, rentOverdue) : undefined;
    if (this.state.cheated) this.painted?.unlockTowers();
    this.living = this.painted ?? (this.keepModule || this.look3d ? null : new LivingMap(this, this.state.map, this.layout, isTestMode(), this.clock, clean));
    this.town = new Town(this, this.state.map, this.layout, isTestMode(), this.siegeScreens ? undefined : this.painted);
    // Hard Winter: the ice and its shortcut in the flat looks, drawn once (draw/ice.ts); the 3D look draws its own.
    if (this.state.map.ice?.length && !this.look3d && !this.keepModule) drawIce(world(), this.state.map);
    this.ground = world();
    this.painted?.placeGround(this.ground);
    // The marsh (draw/marsh.ts): water, banks and islands in the flat looks, under the trees' layer; the 3D look draws its own.
    this.marshLayer = this.state.map.lowBanks?.length && !this.look3d && !this.keepModule ? world() : undefined;
    this.marshDrawn = undefined;
    // Mud Season (draw/mud.ts): the mud, drawn once, under the trees and everything that moves; the 3D look draws its own.
    if (this.state.map.mud?.length && !this.look3d && !this.keepModule) drawMud(world(), this.state.map);
    this.treeLayer = this.state.map.trees?.length && !this.look3d && !this.keepModule ? world() : undefined;
    this.treesDrawn = -1;
    this.leafLayer = this.state.leafPiles && !this.look3d && !this.keepModule ? world() : undefined;
    this.tideLayer = (this.state.level?.tideGates || this.state.level?.wrecks || this.state.level?.fog || this.state.map.works) && !this.look3d ? world() : undefined;
    this.tideDrawn = '';
    this.leafDrawn = '';
    if (this.keepModule) {
      sound.beginSessionMute();
      const assets = this.keepAssets!;
      const refitKeep = () => {
        if (this.keepAssets?.id !== this.keepModule?.currentKeepPlateSet(this.game, currentLayout().turned, this.campaignLevel, this.keepReview || this.siegeScreens).id) this.relayout();
      };
      this.scale.on(Phaser.Scale.Events.RESIZE, refitKeep);
      this.town.layer.setVisible(false);
      this.keep = new this.keepModule.KeepView(this, this.layout, this.state.map, this.clock, !this.autoTick,
        DetailGovernor, assets, this.siegeScreens && this.layout.turned, this.siegeScreens);
      if (this.painted) {
        this.painted.worldTexture = this.keep.light.key;
        this.painted.siegeNotices = this.siegeScreens;
      }
      this.children.moveBelow(this.keep.layer, this.ground);
      this.events.once('shutdown', () => {
        this.scale.off(Phaser.Scale.Events.RESIZE, refitKeep);
        this.keep?.destroy();
        this.keep = undefined;
        if (this.keepAssets !== assets) assets.release();
      });
    }
    if (this.look3d) {
      this.town.layer.setVisible(false);
      this.view3d = this.look3d.view(this.game.canvas, this.layout as Layout3d, this.state.map, this.state.level?.keepSky, !this.autoTick,
        isPerfMode() ? { load: () => this.perfLoad3d() } : undefined);
      this.events.once('shutdown', () => {
        this.view3d?.destroy();
        this.view3d = undefined;
      });
    }
    this.siteMarks = [];
    if (clean && !this.siegeScreens) {
      const plate = new BakedPaint(this, this.add.graphics());
      const square = { x: 0, y: 0, width: 24, height: 24 };
      const spots = plate.begin(square);
      const points = roundPoints({ x: 2, y: 2, width: 20, height: 20 }, 5);
      // A translucent centre and two-tone edge read on both bright grass and dusk; solid on the tiers in 3D (F4).
      const mark = this.look3d && isTierBoard(this.state.map.id) ? TIER_SPOT_MARK : SPOT_MARK;
      spots.fillStyle(mark.fill.color, mark.fill.alpha).fillPoints(points, true);
      spots.lineStyle(mark.edge.width, mark.edge.color, mark.edge.alpha).strokePoints(points, true);
      spots.lineStyle(mark.line.width, mark.line.color, mark.line.alpha).strokePoints(points, true);
      spots.fillStyle(mark.line.color, mark.line.alpha).fillCircle(12, 12, 1.7);
      plate.finish();
      plate.image.setVisible(false);
      const sites = buildableCells(this.state.map);
      for (const [key, open] of sites.entries()) {
        if (!open) continue;
        const cell = cellFromKey(key);
        if ((cell.col + 2 * cell.row) % 19 !== 0 || standingTree(this.state, cell)) continue;
        const p = this.layout.cellCenter(cell);
        const image = this.add.image(p.x, p.y, plate.image.texture)
          .setDisplaySize(plate.image.displayWidth, plate.image.displayHeight).setName('clean-tower-spots');
        this.siteMarks.push({ cell, image, alpha: 1 });
      }
    }
    this.overlay = world();
    this.dynamic = world();
    this.priceTag = this.state.map.trees?.length ? this.add.text(0, 0, '', {
      fontFamily: clean ? battleFont() : FONT, fontSize: this.layout.turned ? '22px' : '16px', fontStyle: 'bold',
      color: TEXT.treeTag, backgroundColor: TEXT.treeTagPaper, padding: { x: 6, y: 3 },
    }).setOrigin(0.5, 1).setDepth(4).setVisible(false) : undefined;
    this.priceRefusal = undefined;
    this.enemySprites = new EnemySprites(this, isTestMode(), this.layout, this.painted, this.clock, this.siegeScreens, rentOverdue);
    if ((this.state.level?.waves ?? this.state.fixedWaves ?? []).some(wave => wave.groups.some(group => group.type === 'ram'))) {
      this.enemySprites.prepareRam();
    }
    this.shotFx = world();
    this.towerBadges = clean ? uiObject(world()) : undefined;
    if (this.towerBadges) uiBounds(this.towerBadges, this.layout.map);
    this.badgeKey = '';
    this.hitNumbers = clean ? new HitNumbers(this, () => this.animationTime, this.layout, placeFieldLabel) : undefined;
    this.fx = this.autoTick ? new Effects(this, this.enemySprites, this.state.map, (flash, dx) => this.hud.livesFx(flash, dx), this.layout, this.clock,
      this.keep ? 'rgba(0,0,0,0)' : clean ? CLEAN.ground : undefined, this.siegeScreens && this.layout.turned,
      this.hitNumbers ? (point, damage) => this.hitNumber(point, damage) : undefined, !!this.look3d) : null;
    this.placeDust = clean && this.autoTick && !this.look3d && !this.keepModule ? new PlaceDust(this, this.layout, () => this.clock.nowMs) : undefined;
    this.denyMark = clean && this.autoTick && !this.keepModule ? new DenyMark(this, this.layout, () => this.clock.nowMs, pressFeel(this) === 'full') : undefined;
    if (this.showpieceType && this.paintedAssets) {
      // Put the entire town, including its sack and flag, under the pasture daylight.
      this.children.moveBelow(this.town.layer, this.ground);
      this.showpiece = new this.showpieceType(this, this.layout, this.paintedAssets.density, this.ground, !this.autoTick, this.clock);
      if (this.fx) this.fx.showpiece = this.showpiece.battle;
      this.events.once('shutdown', () => {
        if (this.fx) this.fx.showpiece = undefined;
        this.showpiece?.destroy();
        this.showpiece = undefined;
      });
    }
    this.guardFx = new GuardEffects(this, this.layout, this.enemySprites.layer, this.painted);
    this.bars = this.add.graphics();
    this.rentHeldBadge = rentOverdue && this.state.gate ? new RentHeldBadge(this, this.layout, this.state.gate) : undefined;
    this.barricadeFx = new BarricadeEffects(this, this.layout, this.painted);
    this.labels = new TowerLabels(this, this.layout);
    // Flyers (Harpies) draw above every walker and label, below the HUD.
    this.enemySprites.setAirLayer(this.painted?.air ?? this.add.layer());
    // The aim banner (milestone 30): over the map's top edge, under the HUD and panels.
    // The aim circle's centre cross (milestone 30 follow-up), above every sprite.
    // Milestone 31: the boss veil, gold labels and wave banners, under the HUD.
    this.frozenMs = 0;
    this.featherPuffs = new FeatherPuffs();
    this.moments = this.fx?.createOverlays() ?? new Moments(this, this.layout, this.state.map);
    this.aimCross = world();
    this.siegeGate = this.siegeScreens ? new SiegeGateEffects(this, this.layout, !this.autoTick, resume?.gateHistory) : undefined;
    const fixed = this.siegeScreens && this.layout.turned ? [...this.moments.screenObjects, ...this.siegeGate!.fixed] : undefined;
    const fixedVeil = clean && fixed && this.fx?.screenVeil;
    if (fixedVeil) fixed!.push(fixedVeil);
    const field = fixed ? this.children.list.filter(object => !fixed.includes(object)) : undefined;
    const fieldObjects = clean ? new Set(this.children.list) : undefined;
    if (fixedVeil) fieldObjects?.delete(fixedVeil);
    this.bannerBg = this.add.graphics().setDepth(4);
    const bannerTop = this.layout.map.y + BANNER_Y;
    const bannerText = (y: number, size: string, color: string, heading: boolean) =>
      this.add.text(this.bannerX, y, '', { fontFamily: clean ? battleFont() : FONT, fontSize: size, fontStyle: clean ? battleWeight(heading, 'bold') : 'bold', color, ...(clean ? { metrics: textMetrics(parseInt(size)) } : {}) }).setOrigin(0.5, 0.5).setAlign('center').setDepth(4);
    // Portrait (32b follow-up) shows the aim instruction in the status strip instead (Hud).
    this.bannerMain = bannerText(bannerTop + BANNER_MAIN_Y, `${AIM_BANNER.mainPx}px`, TEXT.aimBanner, true);
    this.bannerHint = bannerText(bannerTop + 34, `${AIM_BANNER.hintPx}px`, TEXT.aimHint, false);
    const classicIcons = this.classicTowerIcons;
    const towerIcon: TowerIcon | undefined = classicIcons
      ? (type, width, height) => makeTowerIcon(this, classicIcons.sheets[towerArt(type)]!, width, height)
      : this.painted?.towerIcon;
    this.hud = new Hud(this, {
      onRepair: this.state.gate ? () => {
        if (this.paused || this.state.pendingBoon) return;
        const result = repairGate(this.state);
        if (result.ok) this.siegeAudio?.repair(this.clock.nowMs);
        this.redraw();
      } : undefined,
      // Milestone 25c: mid-wave, Start Wave reads "Call next  +N" and calls the next wave.
      onStartWave: () => (callEarlyStatus(this.state).ok ? this.callNextWave() : this.startWave()),
      onPause: () => this.setPaused(true),
      onToggleSpeed: () => this.onSpeedClick(),
      onSpeedPress: () => this.onSpeedPress(),
      onPick: (type) => this.togglePick(type),
      onSpecial: () => this.onSpecialButton(),
      onSpecialPick: (type) => this.selectSpecial(type),
    }, this.layout, towerIcon, this.pauseOnResult, this.siegeScreens, this.state.map.path[0],
      isCitadelBoard(this.state.map.id) ? this.citadelGateAvoid() : undefined);
    // The Old Keep's signs at the road mouths. On an upper tier with two roads (step T2) the HUD's next-wave line
    // names each road's groups (hud.ts previewText); the signs are not shown there, as they would cover open cells.
    this.roadBanners = this.siegeScreens ? new RoadBanners(this, this.layout, this.state) : undefined;
    const actorsStart = this.children.length;
    this.siegeActors = this.siegeScreens && (this.state.windows || this.state.wallSiteTax)
      ? new SiegeActors(this, this.layout, this.state, !this.autoTick) : undefined;
    // The projected art belongs on the battle renderer. Its glow and
    // particles should not invalidate the retained controls on every frame.
    if (fieldObjects && this.siegeActors) for (const actor of this.children.list.slice(actorsStart)) fieldObjects.add(actor);
    this.works = this.state.map.works ? new WorksControls(this, this.layout, index => {
      if (!this.paused && operate(this.state, index)) this.redraw();
    }) : undefined;
    this.beacons = this.state.level?.fog ? new BeaconControls(this, this.layout, index => {
      if (!this.paused && signal(this.state, index)) this.redraw();
    }) : undefined;
    this.leafControls = this.state.leafPiles ? new LeafControls(this, this.layout, this.state, index => {
      if (this.paused || this.state.pendingBoon || this.state.phase !== 'wave') return;
      lightLeafPile(this.state, index);
      this.redraw();
    }) : undefined;
    this.siegeControls = this.state.windows || this.state.wallSiteTax
      ? new SiegeControls(this, this.layout, this.state, index => {
        if (this.paused || this.state.pendingBoon || this.state.phase !== 'wave') return;
        const attempt = shakeWindow(this.state, index);
        if (!attempt.ok && attempt.reason === 'empty-window') {
          this.siegeControls?.showEmptyWindow(index, this.state.tick);
          this.siegeActors?.emptyWindow(index, this.clock.nowMs);
        }
        if (attempt.ok) this.siegeAudio?.pillow(this.clock.nowMs);
        this.takeEvents(this.siegeScreens && attempt.ok);
        this.redraw();
      }, () => {
        if (this.paused || this.state.pendingBoon) return;
        payQuartering(this.state);
        this.redraw();
      }, this.siegeScreens) : undefined;
    this.panel = new TowerPanel(this, this.layout, {
      onUpgrade: (path) => {
        if (this.panel.cell !== null) this.upgrade(this.panel.cell, path);
      },
      onUndoUpgrade: () => {
        if (this.panel.cell !== null) this.undoUpgrade(this.panel.cell);
      },
      onClose: () => {
        this.panel.close();
        this.redraw();
      },
      onSell: () => {
        const cell = this.panel.cell;
        if (cell === null) return;
        this.panel.close();
        this.sell(cell);
      },
      onTarget: (next) => {
        if (this.panel.cell !== null) this.setTargeting(this.panel.cell, next);
      },
      onShort: () => this.hud.goldShort(),
    }, towerIcon);
    this.buildConfirm = clean ? new Button(this, { x: 0, y: 0, width: 170, height: 94 }, PANEL_TEXT.build,
      () => {
        const type = this.pick, cell = this.armed;
        if (!type || !cell || this.paused) return;
        this.armed = null;
        this.tapCell = null;
        this.build(cell, type);
      }, { fontSize: this.layout.turned ? '24px' : '16px', primary: true }) : undefined;
    this.buildConfirm?.setShown(false);
    this.confirmShown = false;
    this.confirmMotion = this.buildConfirm
      ? new PanelMotion(this, pressFeel(this), () => [this.buildConfirm!], () => undefined, () => this.buildConfirm?.setShown(false)) : undefined;
    this.held = new HeldBoons(this, this.layout);
    this.reward = new BoonReward(this, this.layout, (id) => this.pickBoon(id), this.siegeScreens, () => Object.values(this.held.rects()));
    this.endScreen = new EndScreen(
      this,
      this.layout,
      () => this.playAgain(),
      () => this.toMenu(),
      () => {
        const next = this.campaignResult()?.nextId;
        if (next) this.leaveForTitle({ screen: 'levelCard', levelId: next });
        else this.continueEndless();
      },
      this.showpiece?.battle.victoryLayer,
    );

    this.pausePanel = new PausePanel(this, this.layout, !!this.state.level, {
      muteBounds: () => this.hud.rects().mute,
      setMuteDepth: depth => this.hud.setMuteDepth(depth),
      onResume: () => this.setPaused(false),
      onRestart: () => this.playAgain(),
      onMenu: () => this.toMenu(),
    });

    if (fieldObjects) {
      for (const object of this.children.list) if (!fieldObjects.has(object)) uiObject(object);
    }

    if (field) {
      this.siegeView = new SiegeView(this, this.layout, field, !this.autoTick, this.state.phase, !!resume, rentOverdue);
    }
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.paused) return;
      const { x, y } = this.mapInput(p);
      const screen = this.siegeView ? p : { x, y };
      this.press = null;
      this.aimPress = null;
      if (this.state.pendingBoon || this.held.contains(screen.x, screen.y)) return;
      if (this.buildConfirm && this.armed && contains(this.buildConfirm.rect, screen.x, screen.y)) return;
      const repair = this.hud.repairRect;
      if (repair && contains(repair, screen.x, screen.y)) return;
      if (this.siegeControls && Object.values(this.siegeControls.rects()).some(rect => contains(rect, screen.x, screen.y))) return;
      if (this.works && Object.values(this.works.rects()).some(rect => contains(rect, screen.x, screen.y))) return;
      if (this.beacons && Object.values(this.beacons.rects()).some(rect => contains(rect, screen.x, screen.y))) return;
      if (this.leafControls && Object.values(this.leafControls.rects()).some(rect => contains(rect, screen.x, screen.y))) return;
      if (this.siegeView && this.panel.rect && contains(this.panel.rect, p.x, p.y)) return;
      if (this.layout.onMap(x, y) && performance.now() < this.mapBlockedUntil) return;
      this.held.dismiss();
      if (contains(this.hud.rects().gold, screen.x, screen.y)) this.goldTap();
      this.swallowSpecialClick = false;
      this.specialHold = contains(this.hud.rects().special, screen.x, screen.y) && this.quickHandsOpen() ? { t0: this.time.now } : null;
      if (this.specialPointerDown(x, y, p.wasTouch, screen)) return;
      if (p.wasTouch) this.onTap(x, y);
      else this.onPointerDown(x, y);
      this.beginPress(x, y, p.wasTouch, screen);
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.paused) return;
      const { x, y } = this.mapInput(p);
      // A mouse press whose button was released unseen (mouseup outside the
      // page) cancels, so the drag does not stick to the pointer.
      if (this.press !== null && !this.press.touch && !p.wasTouch && mouseDragLost(p.isDown, p.buttons)) {
        this.press = null;
      }
      // Milestone 71: a quick-hands press that leaves the Special button ends.
      if (this.specialHold !== null) {
        const screen = this.siegeView ? p : { x, y };
        if (!contains(this.hud.rects().special, screen.x, screen.y)) this.specialHold = null;
      }
      // The same for a 3x speed hold (PR review): its release was lost, so it ends here.
      if (this.speedPress !== null && !p.wasTouch && mouseDragLost(p.isDown, p.buttons)) this.releaseLostHolds();
      if (this.aimPress !== null && p.wasTouch) {
        this.aimMove(x, y);
        return;
      }
      if (this.press !== null && this.press.touch === p.wasTouch) {
        this.dragMove(x, y);
        if (p.wasTouch) return;
      }
      // A finger has no hover: touch moves change nothing else.
      if (!p.wasTouch) this.onPointerMove({ x, y });
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (this.paused) return;
      const { x, y } = this.mapInput(p);
      this.endSpeedPress();
      this.specialHold = null;
      if (this.aimPress !== null) this.endAimPress(x, y);
      else this.endPress(x, y, true);
    });
    this.input.on('pointerupoutside', () => {
      if (this.paused) return;
      this.endSpeedPress();
      this.specialHold = null;
      // A touch aim released outside the canvas fires nothing.
      this.aimPress = null;
      this.touchAim = null;
      this.endPress(0, 0, false);
      // Milestone 35: the magnifier goes with the hold even when no frame follows (test mode).
      this.redraw();
    });
    this.input.on('gameout', () => {
      if (this.paused) return;
      if (this.press?.active) this.press.cell = null;
      // The pointer left the canvas with no button down: a speed hold has lost its release.
      if (this.speedPress !== null && this.input.activePointer.buttons === 0) this.releaseLostHolds();
      this.onPointerMove(null);
    });
    // A cancelled touch or lost focus ends the press. Leaving the visible
    // page pauses the run, even if no animation frame follows the event.
    const lost = () => this.releaseLostHolds();
    const pageAway = () => {
      if (this.autoPause) this.setPaused(true);
      else lost();
    };
    const hidden = () => {
      if (document.hidden || document.visibilityState === 'hidden') pageAway();
    };
    const canvas = this.game.canvas;
    canvas.addEventListener('pointercancel', lost);
    canvas.addEventListener('touchcancel', lost);
    window.addEventListener('blur', lost);
    window.addEventListener('pagehide', pageAway);
    document.addEventListener('visibilitychange', hidden);
    const refitClean = () => {
      if (this.clean && this.layout.turned && currentLayout().turned && (woodFor(this) !== this.uprightTimber() ||
        cleanPortrait(this.scale.parentSize, !!this.state.level?.taxes, this.siegeScreens).width !== this.layout.width)) this.relayout();
      // The floating layout has its page's shape, so it is rebuilt when the page changes (Safari's bars), and taken up or left when the page starts or stops being a phone on its side.
      else if (this.clean && !this.layout.turned && !currentLayout().turned && !this.leaving) {
        const next = this.floats() ? floatingLandscape(this.pageSize()) : null;
        if (!!next !== !!this.layout.frame || next && (next.width !== this.layout.width || next.height !== this.layout.height)) this.relayout();
      }
    };
    if (clean) this.scale.on('resize', refitClean);
    this.events.once('shutdown', () => {
      if (clean) this.scale.off('resize', refitClean);
      if ((this.layout === TAXED_PORTRAIT || this.clean) && this.scale.height === this.layout.height) {
        const next = currentLayout();
        this.scale.setGameSize(next.width, next.height);
      }
      canvas.removeEventListener('pointercancel', lost);
      canvas.removeEventListener('touchcancel', lost);
      window.removeEventListener('blur', lost);
      window.removeEventListener('pagehide', pageAway);
      if (!this.restartPending) sound.setPaused(false);
      document.removeEventListener('visibilitychange', hidden);
    });
    const handled = new WeakSet<KeyboardEvent>();
    this.input.keyboard?.on('keydown', (key: KeyboardEvent) => {
      if (handled.has(key)) return;
      handled.add(key);
      if (key.repeat || key.altKey || key.ctrlKey || key.metaKey) return;
      if ((key.key.toLowerCase() === 'p' && (!this.endScreen.handleKey || this.pauseOnResult)) || (this.paused && key.key === 'Escape')) {
        this.setPaused(!this.paused);
        return;
      }
      if (this.paused) return this.pausePanel.handleKey(key);
      if (this.endScreen.handleKey) return this.endScreen.handleKey(key);
      if (key.key === 'Escape') return this.closeUi();
      const id = this.state.pendingBoon?.options[REWARD_KEYS.indexOf(key.key)];
      if (id) this.pickBoon(id);
    });
    if (this.view3d) {
      // The board is drawn in 3D: Phaser's own field layers stay empty of pixels.
      for (const layer of [this.ground, this.overlay, this.dynamic, this.shotFx, this.aimCross]) layer.setVisible(false);
      this.enemySprites.hideBodies();
    }
    this.time.paused = this.paused;
    if (this.paused) this.freezePlay();
    this.redraw();
    hidden();
  }

  private get animationTime(): number {
    return this.autoTick ? this.clock.nowMs : this.frozenMs;
  }

  private get pauseOnResult(): boolean {
    return !!(this.keep || this.showpiece);
  }

  get paused(): boolean {
    return this.clock.paused;
  }

  setPaused(paused: boolean): void {
    if (paused === this.paused || this.leaving || !this.pausePanel || (!this.pauseOnResult && endKind(this.state))) return;
    this.clock.paused = paused;
    this.time.paused = paused;
    sound.setPaused(paused);
    if (paused) {
      if (this.speedPress) this.speed = this.speedPress.before;
      this.speedHoldLost = this.speedPress !== null;
      this.speedPress = null;
      this.goldTaps = [];
      this.specialHold = null;
      this.clearPickAndPanel();
      this.cancelSpecial();
      this.held.dismiss();
      this.pointer = null;
      this.freezePlay();
    } else {
      this.showpiece?.resumed();
      this.keep?.resumed();
      // Discard the tween manager's wall time since its last running frame.
      this.tweens.getDelta(true);
      this.tweens.resumeAll();
      const list = this.sys.updateList;
      this.events.on(Phaser.Scenes.Events.UPDATE, list.sceneUpdate, list);
      this.pausePanel.setShown(false);
    }
    this.redraw();
  }

  private freezePlay(): void {
    // The scene keeps receiving menu input. Stop the Phaser systems that
    // independently advance sprite frames, particle emitters and fades.
    const list = this.sys.updateList;
    this.events.off(Phaser.Scenes.Events.UPDATE, list.sceneUpdate, list);
    this.tweens.pauseAll();
    this.pausePanel.setShown(true);
  }

  private onPointerDown(x: number, y: number): void {
    this.setTouch(false);
    this.pointer = { x, y };
    if (this.endScreen.kind) return; // the veil swallows map clicks
    const target = classifyClick(x, y, this.siegeView ? null : this.panel.rect, this.state, this.layout);
    switch (target.kind) {
      case 'ui':
        return; // the panel buttons handle it
      case 'tower':
        this.pick = null;
        this.panel.open(target.cell, this.state);
        sound.play('select');
        break;
      case 'buildable':
        if (this.pick) this.build(target.cell, this.pick);
        else this.panel.close();
        break;
      case 'blocked':
        if (!this.pick) this.panel.close();
        else this.refuseCell(target.cell);
        break;
      case 'outside':
        // The HUD: its buttons act on their own; the pick stays (the bar
        // toggles it), and a selection closes as on any other click away.
        this.panel.close();
        break;
    }
    this.redraw();
  }

  /**
   * A touch tap: as a click, except that with a pick a buildable cell is
   * armed by the first tap and built on by a second tap on the same cell.
   */
  private onTap(x: number, y: number): void {
    this.setTouch(true);
    if (this.endScreen.kind) return;
    let target = classifyClick(x, y, this.siegeView ? null : this.panel.rect, this.state, this.layout);
    // Milestone 35: with no pick, a tap near a tower (within 0.75 of a cell of its centre) selects the nearest one.
    if (this.pick === null && (target.kind === 'buildable' || target.kind === 'blocked')) {
      const near = nearestTower(this.layout.toWorld({ x, y }), this.state.towers.map((t) => t.cell));
      if (near !== null) target = { kind: 'tower', cell: near };
    }
    // Milestone 35: with a pick, a tap on a cell that cannot take the tower snaps to the nearest one that can.
    this.tapSnap = null;
    if (this.pick !== null && target.kind === 'blocked') {
      const snapped = snapCell(target.cell, this.layout.toWorld({ x, y }), (c) => isBuildable(this.state, c), this.snapContext);
      if (snapped !== null) {
        this.tapSnap = { from: { x, y }, cell: snapped };
        target = { kind: 'buildable', cell: snapped };
      }
    }
    switch (target.kind) {
      case 'ui':
        return;
      case 'tower':
        this.pick = null;
        this.panel.open(target.cell, this.state);
        sound.play('select');
        break;
      case 'buildable':
        if (!this.pick) {
          this.panel.close();
        } else if (this.armed !== null && sameCell(this.armed, target.cell)) {
          this.build(target.cell, this.pick);
          this.armed = null;
          this.tapCell = null;
        } else {
          this.armed = target.cell;
          this.tapCell = target.cell;
        }
        break;
      case 'blocked':
        if (!this.pick) this.panel.close();
        else {
          this.armed = null;
          this.tapCell = target.cell;
          this.refuseCell(target.cell);
        }
        break;
      case 'outside':
        this.panel.close();
        break;
    }
    this.redraw();
  }

  /** Switch between touch and mouse mode; each mode starts with no hover or armed cell. */
  private setTouch(touch: boolean): void {
    if (this.touch === touch) return;
    this.touch = touch;
    this.pointer = null;
    this.tapCell = null;
    this.armed = null;
  }

  /** Track the pointer (null once it leaves the canvas); the hover cell follows on redraw. */
  private onPointerMove(p: { x: number; y: number } | null): void {
    if (p !== null) this.setTouch(false);
    this.pointer = p;
    this.redraw();
  }

  /**
   * Specials (milestone 25b) at a pointerdown. Returns true when the press
   * belongs to a special (aiming or the popup) and normal handling is
   * skipped. A press on the popup belongs to its buttons. A press on the
   * HUD, other than on the Special button (whose click toggles), cancels
   * aiming and closes the popup, then is handled as usual. While aiming, a
   * mouse press on the map fires at it; a touch press on the map starts an
   * aim press, resolved on release (endAimPress).
   */
  private specialPointerDown(x: number, y: number, touch: boolean, screen: { x: number; y: number }): boolean {
    if (this.endScreen.kind) return false;
    const menu = this.hud.specialMenuRect;
    if (menu !== null && contains(menu, screen.x, screen.y)) return true;
    const onSpecialButton = contains(this.hud.rects().special, screen.x, screen.y);
    if (!this.layout.inMap(x, y)) {
      if (!onSpecialButton) this.cancelSpecial();
      return false;
    }
    if (this.specialMenuOpen) this.specialMenuOpen = false;
    if (this.aiming === null) return false;
    this.setTouch(touch);
    if (touch) {
      this.aimPress = { x0: x, y0: y, x, y, active: false, t0: this.time.now };
      this.touchAim = null;
    } else {
      this.pointer = { x, y };
      this.fireSpecial(this.aiming, { x, y });
    }
    this.redraw();
    return true;
  }

  /** A touch moved during an aim press: past the threshold it becomes a hold, aiming DRAG_LIFT px above the finger. */
  private aimMove(x: number, y: number): void {
    const d = this.aimPress;
    if (d === null) return;
    d.x = x;
    d.y = y;
    if (!d.active && pastDragThreshold(d.x0, d.y0, x, y)) d.active = true;
    if (d.active) {
      this.touchAim = liftedAim(x, y, this.layout, this.lift);
      this.redraw();
    }
  }

  /** Every frame: a touch aim press held AIM_HOLD_MS without moving becomes a hold (milestone 30). */
  private checkAimHold(): void {
    const d = this.aimPress;
    if (d === null || d.active || this.time.now - d.t0 < AIM_HOLD_MS) return;
    d.active = true;
    this.touchAim = liftedAim(d.x, d.y, this.layout, this.lift);
  }

  /**
   * A touch released while aiming (milestone 30). A tap fires at the tap
   * point. A hold fires at its lifted aim point when that point is on the
   * map (the finger may be over the HUD); it cancels aiming and spends
   * nothing when the lifted point is off the map or the finger is on the
   * Special button.
   */
  private endAimPress(x: number, y: number): void {
    const d = this.aimPress;
    this.aimPress = null;
    if (d === null || this.aiming === null) return;
    if (!d.active) {
      this.fireSpecial(this.aiming, { x: d.x0, y: d.y0 });
    } else {
      const aimAt = liftedAim(x, y, this.layout, this.lift);
      if (aimAt === null || contains(this.hud.rects().special, x, y)) this.cancelSpecial();
      else this.fireSpecial(this.aiming, aimAt);
    }
    this.redraw();
  }

  /** Fire at a canvas point. A refused trail placement stays aimed so the player can adjust. */
  private fireSpecial(type: SpecialType, point: { x: number; y: number }): PlayAction<SpecialResult> {
    const at = this.layout.toWorld(point);
    if (type === 'barricade' || type === 'guards') {
      const place = type === 'barricade' ? barricadePlacement : guardsPlacement;
      const placement = place(this.state.map, at);
      if (!placement.ok) {
        this.specialFx.addLabel(at, BARRICADE_AIM_REASONS[placement.reason], false);
        this.touchAim = null;
        return this.useSpecialAt(type, at.x, at.y);
      }
    }
    this.cancelSpecial();
    return this.useSpecialAt(type, at.x, at.y);
  }

  private barricadeAim(centre = this.aimCentre()) {
    if (this.aiming !== 'barricade' || centre === null) return null;
    const pointer = this.layout.toWorld(centre);
    return { pointer, placement: barricadePlacement(this.state.map, pointer) };
  }

  private guardsAim(centre = this.aimCentre()) {
    if (this.aiming !== 'guards' || centre === null) return null;
    const pointer = this.layout.toWorld(centre);
    const placement = guardsPlacement(this.state.map, pointer);
    const marks = placement.ok ? placement.points.map((p, i) => this.guardFx.foot(p, this.state.nextGuardId + i)) : [];
    return { pointer, placement, marks };
  }

  private aimBanner() {
    if (this.aiming === null) return null;
    const text = aimBannerText(this.aiming, this.touch, this.layout === TAXED_PORTRAIT);
    const preview = this.barricadeAim()?.placement ?? this.guardsAim()?.placement;
    const reason = preview?.ok === false ? BARRICADE_AIM_REASONS[preview.reason] : null;
    return reason === null ? text : { ...text, main: reason };
  }

  private get barricadeMotion(): boolean {
    return !!this.fx && !this.fx.reducedMotion;
  }

  /** The HUD's Special button: cancel aiming or the popup if either is on, else select the only special or open the popup. */
  private onSpecialButton(): void {
    // Milestone 71: the release that ends a quick-hands hold is not a tap.
    if (this.swallowSpecialClick) {
      this.swallowSpecialClick = false;
      return;
    }
    if (this.paused || this.endScreen.kind || !specialReady(this.state)) return;
    if (this.aiming !== null || this.specialMenuOpen) {
      this.cancelSpecial();
      this.redraw();
      return;
    }
    const unlocked = availableSpecials(this.state);
    if (unlocked.length === 1) {
      this.selectSpecial(unlocked[0]);
      return;
    }
    this.clearPickAndPanel();
    this.specialMenuOpen = true;
    this.redraw();
  }

  /** Start aiming `type` (from the popup, or directly with one special unlocked); clears the tower pick and panel. */
  private hitNumber(point: { x: number; y: number }, damage: number): void {
    if (this.look3d && !this.hitGate.pass(point.x, point.y, this.animationTime)) return;
    this.hitNumbers?.hit(point, damage);
  }

  private selectSpecial(type: SpecialType): void {
    if (this.paused || this.endScreen.kind || !specialReady(this.state)) return;
    this.clearPickAndPanel();
    this.specialMenuOpen = false;
    // Milestone 63: the archers' horn as they raise their arrows (3D look).
    if (type === 'fireArrows' && this.aiming !== type && this.view3d) sound.play('special.horn');
    // Any other special chosen: the choice's own chime (it lands with its own sound, fx/effects.ts).
    else if (this.aiming !== type) sound.play('select');
    this.aiming = type;
    this.touchAim = null;
    this.aimPress = null;
    this.redraw();
  }

  private clearPickAndPanel(): void {
    this.press = null;
    this.pick = null;
    this.tapCell = null;
    this.armed = null;
    this.panel.close();
  }

  /** Stop aiming and close the popup. */
  private cancelSpecial(): void {
    this.aiming = null;
    this.specialMenuOpen = false;
    this.touchAim = null;
    this.aimPress = null;
  }

  /** Where the aim circle shows, or null: the mouse over the map, or on touch the lifted point of a hold. */
  private aimCentre(): { x: number; y: number } | null {
    if (this.aiming === null) return null;
    if (this.touch) return this.touchAim;
    const p = this.pointer;
    return p !== null && this.layout.inMap(p.x, p.y) ? p : null;
  }

  /** A press started on the speed button: it may become a 3x hold (milestone 30). */
  private onSpeedPress(): void {
    if (this.paused || this.endScreen.kind) return;
    this.speedHoldLost = false;
    this.speedPress = { t0: this.time.now, before: this.speed, holding: false };
  }

  /** Every frame: a speed press held SPEED_HOLD_MS runs 3x while held. */
  private checkSpeedHold(): void {
    const d = this.speedPress;
    if (d === null || d.holding || this.time.now - d.t0 < SPEED_HOLD_MS) return;
    d.holding = true;
    this.speed = 3;
  }

  /** The speed button's click (its release over it): toggles 1x and 2x, unless the press was a 3x hold. */
  private onSpeedClick(): void {
    // A hold that ended without its release (blur, cancel) may still get the button's late click: it toggles nothing.
    if (this.speedPress?.holding || this.speedHoldLost) {
      this.speedHoldLost = false;
      return;
    }
    this.speedPress = null;
    this.setSpeed(this.speed === 1 ? 2 : 1);
  }

  /** Any release: a 3x hold ends and the speed goes back to what it was. */
  private endSpeedPress(): void {
    const d = this.speedPress;
    this.speedPress = null;
    if (d?.holding) this.setSpeed(d.before);
  }

  /** End every hold whose release was lost: the speed hold, the touch aim hold and a drag (see create()). */
  releaseLostHolds(): void {
    if (this.paused) return;
    if (this.speedPress?.holding) this.speedHoldLost = true;
    this.endSpeedPress();
    this.specialHold = null;
    this.aimPress = null;
    this.touchAim = null;
    this.press = null;
    this.redraw();
  }

  /**
   * A press on the Gold readout (milestones 30 and 71): the CHEAT_TAPS-th
   * within CHEAT_WINDOW_MS finds the purse, grants the cheat gold or does
   * nothing (goldTaps.ts goldTapsAnswer).
   */
  private goldTap(): void {
    const now = this.time.now;
    this.goldTaps = [...this.goldTaps.filter((t) => now - t <= CHEAT_WINDOW_MS), now];
    if (this.goldTaps.length < CHEAT_TAPS) return;
    this.goldTaps = [];
    const answer = goldTapsAnswer(this.state, this.helpsAllowed);
    if (answer === 'purse') this.findPurse();
    else if (answer === 'cheat') this.cheatGold();
  }

  /**
   * Milestone 71: the hidden helps answer gestures in a campaign level only
   * (Free play and the Keep exhibition have no level), and in test mode only
   * when the page asks for them with &helps=1.
   */
  private get helpsAllowed(): boolean {
    return helpsAnswerGestures(this.state, isTestMode(), window.location.search);
  }

  /** Milestone 71: a press on the Special button now could become quick hands. */
  private quickHandsOpen(): boolean {
    return this.helpsAllowed && !this.paused && !this.endScreen.kind && quickHandsRefusal(this.state) === null;
  }

  /** Every frame (milestone 71): a quick-hands press held QUICK_HANDS_HOLD_MS readies the special; one that can no longer work ends. */
  private checkSpecialHold(): void {
    const d = this.specialHold;
    if (d === null) return;
    if (!this.quickHandsOpen()) {
      this.specialHold = null;
      return;
    }
    if (this.time.now - d.t0 < QUICK_HANDS_HOLD_MS) return;
    this.specialHold = null;
    if (this.quickHandsHelp().ok) this.swallowSpecialClick = true;
  }

  /** The coin purse through the sim (milestone 71); also the test hook. */
  findPurse(): PlayAction<ReturnType<typeof findPurse>> {
    if (this.paused) return PAUSED;
    const result = findPurse(this.state);
    this.takeEvents();
    this.redraw();
    return result;
  }

  /** Quick hands through the sim (milestone 71); also the test hook. */
  quickHandsHelp(): PlayAction<ReturnType<typeof useQuickHandsHelp>> {
    if (this.paused) return PAUSED;
    const result = useQuickHandsHelp(this.state);
    this.takeEvents();
    this.redraw();
    return result;
  }

  /** The gold cheat through the sim (milestone 30); also the test hook. */
  cheatGold(): PlayAction<ReturnType<typeof grantCheatGold>> {
    if (this.paused) return PAUSED;
    const result = grantCheatGold(this.state);
    if (result.ok) this.painted?.unlockTowers();
    this.takeEvents();
    this.redraw();
    return result;
  }

  /** A build bar click: pick that type, or clear the pick if it is already active. */
  private togglePick(type: TowerType): void {
    if (this.paused || this.endScreen.kind) return;
    // The release of a drag that ended back on its bar button is not a click.
    if (this.press?.active) return;
    this.cancelSpecial();
    this.tapCell = null;
    this.armed = null;
    if (this.pick === type) this.pick = null;
    else if (canPick(this.state, type)) {
      this.pick = type;
      this.panel.close();
    }
    this.redraw();
  }

  /**
   * After a pointerdown: remember a press on an affordable bar button, or in
   * setup on an unlocked tower, so that moving past the threshold drags it.
   */
  private beginPress(x: number, y: number, touch: boolean, screen: { x: number; y: number }): void {
    if (this.endScreen.kind) return;
    const rects = this.hud.rects();
    const barType = BAR_TYPES.find((type) => contains(rects[`bar:${type}`], screen.x, screen.y));
    const base = { touch, x0: x, y0: y, x, y, active: false, cell: null, snapFrom: null };
    if (barType !== undefined) {
      if (canPick(this.state, barType)) this.press = { ...base, kind: 'place', tower: barType, from: null };
      return;
    }
    if (this.panel.rect !== null && contains(this.panel.rect, screen.x, screen.y)) return;
    const cell = cellAt(x, y, this.layout);
    const tower = cell === null ? undefined : towerAt(this.state, cell);
    if (tower && !tower.locked && this.state.phase === 'setup') {
      this.press = { ...base, kind: 'move', tower: tower.type, from: { ...tower.cell } };
    }
  }

  /** Pointer moved during a press: start the drag past the threshold, then follow. */
  private dragMove(x: number, y: number): void {
    const d = this.press;
    if (d === null) return;
    d.x = x;
    d.y = y;
    if (!d.active) {
      if (!pastDragThreshold(d.x0, d.y0, x, y)) return;
      d.active = true;
      this.panel.close();
      this.tapCell = null;
      this.armed = null;
      // A bar drag picks the type, so the pick stays after the release.
      this.pick = d.kind === 'place' ? d.tower : null;
      this.cancelSpecial();
    }
    this.aimDrag(d, x, y);
    this.redraw();
  }

  /**
   * Set a drag's target cell for the pointer at (x, y). Mouse: the cell
   * under it, exact. Touch (milestone 35): the cell under the lifted point,
   * snapped to the nearest cell that can take the tower (touchAssist.ts
   * snapCell; a move may also go back home), with snapFrom set when it moved.
   */
  private aimDrag(d: Press, x: number, y: number): void {
    d.snapFrom = null;
    d.cell = dragTargetCell(x, y, d.touch, this.layout, this.lift);
    if (!d.touch || d.cell === null) return;
    const from = d.kind === 'move' ? d.from : null;
    const lifted = { x, y: y - this.lift };
    // A move never takes a standing tree (only a build fells one), so it never snaps to one.
    const canTake = (c: Cell) => from !== null ? isMoveTarget(this.state, from, c) : isBuildable(this.state, c);
    const snapped = snapCell(d.cell, this.layout.toWorld(lifted), canTake, this.snapContext);
    if (snapped !== null && !sameCell(snapped, d.cell)) {
      d.cell = snapped;
      d.snapFrom = lifted;
    }
  }

  /**
   * Pointer released. An active drag builds or moves on the cell it aims at
   * (the sim refuses a cell that is not buildable) and otherwise cancels;
   * `inside` is false for a release outside the canvas, which cancels.
   */
  private endPress(x: number, y: number, inside: boolean): void {
    const d = this.press;
    this.press = null;
    if (d === null || !d.active) return;
    if (inside) this.aimDrag(d, x, y);
    const cell = inside ? d.cell : null;
    if (cell !== null && this.endScreen.kind === null) {
      if (d.kind === 'place' && isBuildable(this.state, cell)) this.build(cell, d.tower);
      else if (d.kind === 'move' && d.from !== null) this.move(d.from, cell);
    }
    this.redraw();
  }

  /** Escape: clear the pick, the selection, and any special aiming or popup. */
  closeUi(): void {
    this.press = null;
    this.cancelSpecial();
    this.pick = null;
    this.panel.close();
    this.redraw();
  }

  uiState(): UiState {
    return {
      layout: this.layout.kind,
      rangeRadius: this.drawnRange,
      boonTooltip: this.held.tooltip,
      momentBanner: this.moments.text,
      packCue: this.moments.packCue,
      lift: this.lift,
      snap: this.currentSnap(),
      magnifier:
        this.mag === null
          ? null
          : { x: this.mag.box.x, y: this.mag.box.y, width: this.mag.box.width, height: this.mag.box.height, side: this.mag.box.side, top: this.mag.box.top, centre: { ...this.mag.centre } },
      map: this.mapId,
      pick: this.pick,
      hoverCell: this.hoverCell,
      armedCell: this.armed,
      isTouch: this.touch,
      selectedCell: this.panel.cell,
      panelOpen: this.panel.cell !== null,
      selectedTargeting: this.panel.cell === null ? null : (towerAt(this.state, this.panel.cell)?.targeting ?? null),
      targetLabel: this.panel.targetText,
      upgradeLabel: this.panel.upgradeText,
      pathChoices: this.panel.choices,
      towerTitle: this.panel.title,
      sellLabel: this.panel.sellText,
      killsLabel: this.panel.killsLine,
      callEarly: callEarlyInfo(this.state),
      dragging:
        this.press === null || !this.press.active
          ? null
          : {
              kind: this.press.kind,
              tower: this.press.tower,
              ...(this.press.from !== null ? { from: { ...this.press.from } } : {}),
              cell: this.press.cell === null ? null : { ...this.press.cell },
            },
      special: {
        charges: this.state.specialCharges,
        aiming: this.aiming,
        unlocked: availableSpecials(this.state),
        menuOpen: this.specialMenuOpen,
        aimPoint: (() => {
          const c = this.aimCentre();
          return c === null ? null : { x: c.x, y: c.y };
        })(),
        ready: specialReady(this.state),
        rechargeTicks: specialRecharge(this.state) === null ? 0 : this.state.specialRechargeTicks,
        barricadeAim: (() => {
          const aim = this.barricadeAim();
          if (!aim) return null;
          return {
            point: this.layout.toScreen(aim.placement.ok ? aim.placement.point : aim.pointer),
            valid: aim.placement.ok,
            reason: aim.placement.ok ? null : BARRICADE_AIM_REASONS[aim.placement.reason],
          };
        })(),
        blocker: (() => {
          const blocker = this.state.blockers.find((b) => b.kind === 'barricade') ?? null;
          if (!blocker) return null;
          return {
            point: this.layout.toScreen(blocker),
            hp: blocker.hp,
            maxHp: blocker.maxHp,
            attackers: this.state.enemies.filter((e) => !isFlying(e) && e.distance === distanceOnRoad(this.state.map, e.road, blocker)).map((e) => e.id),
            shake: this.barricadeFx.wallShake(this.barricadeMotion),
          };
        })(),
        barricadeCrash: this.barricadeFx.crash ? this.layout.toScreen(this.barricadeFx.crash) : null,
        guardsAim: (() => {
          const aim = this.guardsAim();
          if (!aim) return null;
          const { placement, pointer } = aim;
          return {
            point: this.layout.toScreen(placement.ok ? placement.point : pointer),
            valid: placement.ok,
            reason: placement.ok ? null : BARRICADE_AIM_REASONS[placement.reason],
            marks: aim.marks.map(p => this.layout.toScreen(p)),
          };
        })(),
        guards: this.guardFx.snapshot(),
        banner: this.aimBanner(),
        holding: this.aimPress?.active ?? false,
        labels: this.specialFx.labelInfo(),
        zones: this.state.zones.map((z) => ({ id: z.id, type: z.type, x: z.x, y: z.y, ticksLeft: z.ticksLeft })),
      },
    };
  }

  /** Every clickable rectangle by name: HUD and bar buttons, the open panel's buttons, and `playAgain` and `menu`. */
  uiRects(): Record<string, Rect> {
    if (this.paused) return { mute: this.hud.rects().mute, ...this.pausePanel.rects() };
    return { ...this.hud.rects(), ...this.siegeControls?.rects(), ...this.works?.rects(), ...this.beacons?.rects(), ...this.leafControls?.rects(), ...(!this.clean && this.roadBanners?.rects()), ...this.reward.rects(), ...this.held.rects(), ...this.panel.rects(), ...(this.buildConfirm && this.armed ? { buildConfirm: this.buildConfirm.rect } : {}), ...this.endScreen.rects() };
  }

  /** The end screen showing, or null. */
  endScreenKind(): EndKind | null {
    return this.endScreen?.kind ?? null;
  }

  campaignResult() {
    return this.endScreen?.result ?? null;
  }

  /** The map this game runs on (milestone 27). */
  get mapId(): LevelMapId {
    return this.keepModule ? 'keep' : this.currentMap;
  }

  /** Start a brand-new game in a fresh scene, on the same level and map. */
  playAgain(): void {
    if (this.leaving || this.openEnding(true)) return;
    this.leaving = true;
    this.restartPending = false;
    this.resume = null;
    const data: GameStartData = { difficulty: this.state.difficulty, level: this.state.level, map: this.currentMap, painted: this.paintedAssets, classicTowerIcons: this.classicTowerIcons, showpiece: this.showpieceType, keep: this.keepModule, campaignKeep: this.campaignKeep, privateLink: this.privateLink, keepAssets: this.keepAssets, paintedFallback: this.paintedFallback, look3d: this.look3d };
    this.scene.restart(data);
  }

  /** Back to the title menu (milestone 25), which still shows the level and (milestone 27) map just played. */
  toMenu(): void {
    if (this.openEnding(false)) return;
    this.leaveForTitle({ screen: this.keepModule && !this.campaignKeep ? 'first' : this.state.level ? 'levelMap' : 'freePlay' });
  }

  private openEnding(replayLevel: boolean): boolean {
    // The illustrated siege ending replays the last Keep level. Later
    // chapters have their own closing line and must replay their own board.
    if ((this.state.level?.id ?? 0) > KEEP_LEVELS.at(-1)!.id) return false;
    // The finale's ending follows the Keep levels wherever they are played: since step T3 level 35 is on the
    // citadel's tier five, which has no Keep module.
    const screen = this.campaignKeep || (this.state.level?.id ?? 0) >= KEEP_FIRST_LEVEL ? 'siegeEnding' : 'ending';
    // A plain test link saves nothing, so it does not open the campaign's ending either.
    const result = this.campaignResult();
    const wonSiege = result?.kind === 'won' && result.levelId === 35;
    if (this.privateLink || (!wonSiege && !result?.complete) || broadsideStore(screen).has(screen)) return false;
    this.leaveForTitle({ screen, replayLevel });
    return true;
  }

  private leaveForTitle(destination: { screen: 'first' | 'levelMap' | 'freePlay' | 'levelCard' | 'ending' | 'siegeEnding'; levelId?: number; replayLevel?: boolean }): void {
    if (this.leaving) return;
    this.leaving = true;
    this.restartPending = false;
    this.resume = null;
    // The title loads its own sheets. An in-place restart reuses this set.
    if (this.classicTowerIcons) this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.classicTowerIcons.release);
    if (this.siegeScreens || this.paintedAssets?.sharp) {
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => releasePaintedTextures(this.textures));
    }
    if (this.keepModule) {
      if (destination.screen !== 'siegeEnding') sound.endSessionMute();
      this.keepAssets = undefined; // The view releases its set when Phaser shuts it down.
      this.keepLoading = false;
    }
    this.scene.start('title', destination);
  }

  update(_time: number, delta: number): void {
    if (this.keepLoading) return;
    // Self-check (32b follow-up): a scene drawn for another layout than the window's rebuilds.
    if (this.layout.kind !== currentLayout().kind && !this.leaving) {
      this.relayout();
      return;
    }
    // The pause sheet's veil fades while the game stands still.
    if (this.paused) this.veilAround();
    if (this.paused || this.leaving) return;
    this.checkSpeedHold();
    this.checkAimHold();
    this.checkSpecialHold();
    if (this.autoTick) {
      // Ticks beyond the cap are dropped (see loop.ts for why).
      const ticks = this.clock.frame(delta * this.hushNow(), this.speed, this.game.loop.rawDelta);
      this.showpiece?.frame();
      delta = this.clock.deltaMs;
      this.fx?.advanceClock(delta, this.speed);
      this.advance(ticks, false);
      this.siegeAudio?.update(this.state, this.clock.nowMs);
      // Effects age in real time in play (milestone 30), so a label lasts 1.5 s at any speed.
      this.specialFx.advance(delta);
      this.barricadeFx.advance(delta);
      this.guardFx.advance(delta);
    }
    this.redraw();
  }

  /** Run `n` simulation ticks, feeding each tick's shots and events to the effects. */
  advance(n: number, redraw = true): void {
    if (this.paused) return;
    for (let i = 0; i < n; i++) {
      // Milestone 30: once won or lost nothing ticks, so nothing replays after the win.
      if (this.state.phase === 'won' || this.state.phase === 'lost') break;
      const recharging = this.state.specialRechargeTicks > 0;
      tick(this.state);
      this.view3d?.afterTick(this.state);
      // Milestone 33: the spent charge became ready again (a wave start's fresh charge has the horn).
      if (recharging && this.state.specialRechargeTicks === 0 && this.state.specialCharges > 0) sound.play('chargeReady');
      this.fx?.onTick(this.state.shots);
      if (this.state.shots.length) this.showpiece?.shots(this.state.shots);
      for (const shot of this.state.shots) this.aim.pointAt(shot.cell, shot.to);
      this.shots.afterTick(this.state.shots);
      // In test mode effects age by tick (milestone 30), so step(n) frames are always the same.
      if (!this.autoTick) {
        this.specialFx.advance(1000 / 60);
        this.barricadeFx.advance(1000 / 60);
        this.guardFx.advance(1000 / 60);
        this.frozenMs += 1000 / 60;
        this.moments.advance(this.frozenMs);
      }
      // Milestone 30: a sprite for every enemy spawned this tick, before its
      // events, so a hit or kill on the next tick of the same frame is not lost.
      this.enemySprites.addNew(this.state);
      this.takeEvents();
    }
    this.recordScore();
    if (redraw) this.redraw();
  }

  /**
   * Milestone 26: send the waves cleared to the high score store when it
   * went up since the last call. A wave clears only in a tick or an early
   * call, and the count never goes down in a game, so checking after each
   * run of ticks and each call saves every clear, in a lost or abandoned
   * run too.
   */
  private recordScore(): void {
    // Milestone 60: the 3D look's review scenario is not a campaign level; nothing about it is stored. Milestone 65: a game in the 3D look is.
    if ((this.keepModule && !this.campaignKeep) || this.privateLink || this.look3d?.scenario) return;
    const cleared = wavesCleared(this.state);
    if (cleared <= this.recordedCleared) return;
    this.recordedCleared = cleared;
    if (this.state.level) {
      if (this.state.phase === 'won') campaignProgress.record(this.state.level.id, levelStars(this.state), ownerMode);
    } else if (!this.state.cheated) {
      highScores.record(this.state.difficulty, cleared, this.currentMap);
    }
  }

  /** Keep going after the win (milestone 26): the game turns endless and the end screen goes away. */
  continueEndless(): PlayAction<ContinueEndlessResult> {
    if (this.paused) return PAUSED;
    const result = continueEndless(this.state);
    if (result.ok) this.endScreen.hide();
    this.takeEvents();
    this.redraw();
    return result;
  }

  /** Hand the events not yet seen to the sprites (after every tick and action). */
  private takeEvents(silentFeathers = false): void {
    if (!this.enemySprites) return;
    const { events, newTick } = this.eventCursor.take(this.state);
    this.view3d?.onEvents(events, this.state);
    if (newTick) this.enemySprites.newTick();
    let puff = false;
    for (const event of events) {
      if (event.kind === 'feathered') {
        if (this.autoTick) {
          const point = this.layout.toScreen(event);
          this.featherPuffs.add({ x: point.x, y: point.y - 10 }, this.clock.nowMs);
        }
        puff = true;
      }
      if (this.hitNumbers && !this.fx && event.kind === 'hit') {
        const spot = this.enemySprites.spot(event.enemyId);
        if (spot) this.hitNumber(spot, event.damage);
      }
      if (event.kind !== 'exit') continue;
      const spot = this.enemySprites.spot(event.enemyId);
      if (spot && !this.keepModule) this.town.sacks.release(ENEMY_STATS[spot.type].livesCost, this.animationTime);
    }
    if (puff && !silentFeathers) sound.play('impact.feathers');
    this.barricadeFx.onEvents(events);
    this.guardFx.onEvents(events);
    if (this.fx) this.fx.onEvents(events, this.state);
    else {
      this.enemySprites.onEvents(events);
      this.moments.onEvents(events, this.frozenMs, false, this.state);
    }
    if (events.some((event) => event.kind === 'boonOffered')) {
      this.clearPickAndPanel();
      this.cancelSpecial();
      this.held.dismiss();
    }
  }

  /** Test hook: the current simulation events. */
  simEvents(): GameEvent[] {
    return this.state.events;
  }

  /** Test hook (milestone 31, play only): the effects' counts, or null in test mode. */
  fxState(): FxState | null {
    return this.fx?.snapshot() ?? null;
  }

  /** Test hook (milestone 34, also in test mode): the map decoration's state. */
  decorState(): DecorState | null {
    const decor = this.living?.snapshot();
    if (!decor) return null;
    return { ...decor, moving: { ...decor.moving, smoke: [...this.town.smokeAlpha] } };
  }

  townState() {
    return this.town.snapshot();
  }

  /** Test hook (milestone 31, play only): the drawn barrel angle of the tower on `cell`, or null. */
  towerAngle(cell: Cell): number | null {
    return this.fx?.towerAngle(cell) ?? null;
  }

  keepState() { return this.keep?.snapshot() ?? null; }

  showpieceState() { return this.showpiece?.snapshot() ?? null; }

  displayedMapPoint(p: { x: number; y: number }) {
    return this.siegeView?.displayed(p) ?? this.showpiece?.camera.displayed(p) ?? p;
  }

  private mapInput(p: { x: number; y: number }) {
    if (this.siegeView && this.layout.onMap(p.x, p.y)) return this.siegeView.input(p);
    return this.showpiece?.camera.mapInput(p) ?? p;
  }

  paintedState(): PaintedState {
    return this.painted?.state() ?? { active: false, density: null, sprites: [] };
  }

  /** Test hook: an enemy sprite's animation state, or null if it has none. */
  animState(enemyId: number): AnimState | null {
    return this.enemySprites?.animState(enemyId) ?? null;
  }

  pickBoon(id: BoonId): PlayAction<ReturnType<typeof pickBoon>> {
    if (this.paused) return PAUSED;
    const result = pickBoon(this.state, id);
    if (result.ok) this.mapBlockedUntil = performance.now() + REWARD_MAP_GUARD_MS;
    this.takeEvents();
    this.redraw();
    return result;
  }

  startWave(): PlayAction<StartWaveResult> {
    if (this.paused) return PAUSED;
    const result = startWave(this.state);
    this.takeEvents();
    this.redraw();
    return result;
  }

  /**
   * Test only (milestone 25c, e2e/perf.spec.ts): inject `n` Goblins spread
   * evenly along the path, starting wave 1 first if in setup. Ordinary
   * enemies with fresh ids and the level's hp; nothing else changes.
   * Reachable outside test mode through window.__tarpit.game, so the perf
   * test can run on the live loop. Only in test mode (?test=1) or perf mode
   * (?perf=1); otherwise it does nothing and returns false. With `span`
   * (px of path from the spawn, default the whole path) the horde is packed
   * into the first `span` px: the pile-up case.
   */
  spawnHorde(n: number, span?: number): boolean {
    if (this.paused || (!isTestMode() && !isPerfMode())) return false;
    if (this.state.phase === 'setup') startWave(this.state);
    const length = Math.min(span ?? pathLength(this.state.map), pathLength(this.state.map));
    for (let i = 0; i < n; i++) {
      this.state.enemies.push({
        id: this.state.nextEnemyId++,
        type: 'goblin',
        hp: enemyMaxHp('goblin', this.state.difficulty),
        distance: ((i + 0.5) * length) / n,
        slow: 0,
        slowTicksLeft: 0,
        specialSlow: 0,
        specialSlowTicksLeft: 0,
        burnDps: 0,
        burnTicksLeft: 0,
      });
    }
    this.takeEvents();
    this.redraw();
    return true;
  }

  /** Call the next wave early (milestone 25c). */
  callNextWave(): PlayAction<CallNextWaveResult> {
    if (this.paused) return PAUSED;
    const result = callNextWave(this.state);
    this.takeEvents();
    this.recordScore();
    this.redraw();
    return result;
  }

  setSpeed(speed: Speed): void {
    if (this.paused) return;
    this.speed = speed;
    this.redraw();
  }

  build(cell: Cell, type: TowerType): PlayAction<BuildResult> {
    if (this.paused) return PAUSED;
    const result = buildTower(this.state, cell, type);
    if (!result.ok) {
      this.refuseCell(cell);
      if (result.reason === 'not-enough-gold') this.hud.goldShort();
      // On a tree the refusal names the total price, tower and tree (docs/SCOPE-v5.md, step W1).
      if ('price' in result) this.priceRefusal = { cell, text: WOOD_TEXT.short(result.price), until: this.clock.nowMs + 1800 };
    } else this.placeDust?.puff(cell);
    this.takeEvents();
    this.redraw();
    return result;
  }

  /**
   * The wood (docs/SCOPE-v5.md, step W1): with a tower picked, the cell it would
   * go on shows the total price when a tree stands there, before the tap that
   * builds; after a refusal for too little gold, that refusal and its total.
   */
  private showPriceTag(hover: Cell | null): void {
    const tag = this.priceTag;
    if (!tag) return;
    const refusal = this.priceRefusal && this.priceRefusal.until > this.clock.nowMs ? this.priceRefusal : undefined;
    const quiet = this.paused || this.endScreen.kind !== null || this.state.pendingBoon !== null;
    const cell = refusal?.cell ?? (!quiet && this.pick !== null && hover !== null && standingTree(this.state, hover) ? hover : null);
    // On touch in the new interface the Build confirmation beside the cell carries the total instead.
    const confirming = !refusal && !!this.buildConfirm && this.armed !== null && cell !== null && sameCell(this.armed, cell);
    if (cell === null || confirming || this.pick === null && !refusal) {
      tag.setVisible(false);
      return;
    }
    tag.setText(refusal?.text ?? treePriceTag(this.state, cell, this.pick!) ?? '');
    const p = this.layout.cellCenter(cell), top = this.layout.map.y;
    const above = p.y - 22 - tag.height >= top;
    tag.setOrigin(0.5, above ? 1 : 0).setPosition(p.x, above ? p.y - 22 : p.y + 22).setVisible(true);
  }

  /** A cell refused a tower: the refusal sound and, in the new interface, the mark on the cell (milestone 64). */
  private refuseCell(cell: Cell): void {
    sound.play('refuse');
    this.denyMark?.show(cell);
  }

  /**
   * Milestone 64: a build-site marker fades out while a tower stands on its
   * cell (the 3D look draws its towers under these Phaser pictures, so the
   * marker used to stay in view on top of the tower); at once without
   * motion. Test mode on the flat boards leaves them as they were, so no
   * frozen frame of Classic or Painted changes.
   */
  private drawSiteMarks(): void {
    if (!this.siteMarks.length || (!this.autoTick && !this.look3d)) return;
    const now = performance.now();
    const delta = now - this.siteMarksAt;
    this.siteMarksAt = now;
    const fade = pressFeel(this) === 'full';
    for (const mark of this.siteMarks) {
      const target = towerAt(this.state, mark.cell) ? 0 : 1;
      if (mark.alpha === target) continue;
      mark.alpha = fade ? markerAlpha(mark.alpha, target, delta) : target;
      mark.image.setAlpha(mark.alpha).setVisible(mark.alpha > 0);
    }
  }

  upgrade(cell: Cell, path?: UpgradePath): PlayAction<UpgradeResult> {
    if (this.paused) return PAUSED;
    const result = upgradeTower(this.state, cell, path);
    if (!result.ok) sound.play('refuse');
    this.takeEvents();
    this.redraw();
    return result;
  }

  sell(cell: Cell): PlayAction<SellResult> {
    if (this.paused) return PAUSED;
    const result = sellTower(this.state, cell);
    if (!result.ok) sound.play('refuse');
    this.takeEvents();
    this.redraw();
    return result;
  }

  /** Move an unlocked tower in setup (milestone 25a). */
  move(from: Cell, to: Cell): PlayAction<MoveResult> {
    if (this.paused) return PAUSED;
    const result = moveTower(this.state, from, to);
    // A standing tree refuses a move as a cell refuses a build: the sound and the mark on the cell.
    if (!result.ok && result.reason === 'tree') this.refuseCell(to);
    else if (!result.ok) sound.play('refuse');
    this.takeEvents();
    this.redraw();
    return result;
  }

  /** Undo an upgrade bought this setup phase (milestone 25a). */
  undoUpgrade(cell: Cell): PlayAction<UndoUpgradeResult> {
    if (this.paused) return PAUSED;
    const result = undoUpgrade(this.state, cell);
    if (!result.ok) sound.play('refuse');
    this.takeEvents();
    this.redraw();
    return result;
  }

  /**
   * The share of real time the clock takes this frame: under 1 for 0.3 s as
   * the Fire Arrows land. The sim counts ticks, so a slower clock changes
   * when they run and nothing they do; the speed (1x, 2x) multiplies whole
   * steps as before (loop.ts).
   */
  private hushNow(): number {
    const hush = this.hush;
    if (!hush || this.state.tick < hush.tick) return 1;
    if (hush.sinceMs < 0) hush.sinceMs = this.clock.nowMs;
    const ms = this.clock.nowMs - hush.sinceMs;
    if (ms >= HUSH.ms) this.hush = null;
    return hushFactor(ms);
  }

  /** Use a special aimed at (x, y) through the sim (milestone 25b); a success starts its effects (30: and the keg shakes the camera). */
  useSpecialAt(type: SpecialType, x: number, y: number): PlayAction<SpecialResult> {
    if (this.paused) return PAUSED;
    const from = this.state.events.length;
    const result = useSpecial(this.state, type, { x, y });
    if (!result.ok) sound.play('refuse');
    if (result.ok) {
      const landed = this.state.events.slice(from).find((e) => e.kind === 'special');
      if (landed?.kind === 'special') this.specialFx.add(landed);
      // Milestone 31: the map-only shake (fx/effects.ts), off under reduced motion; none in test mode.
      if (type === 'keg') this.fx?.shakeKeg();
      // Milestone 63: as the Fire Arrows land in the 3D look the clock runs slow for a moment (look3d/volley.ts). Play only.
      if (type === 'fireArrows' && this.autoTick && this.view3d?.showpiece) this.hush = { tick: this.state.tick + VOLLEY.land, sinceMs: -1 };
    }
    this.takeEvents();
    this.redraw();
    return result;
  }

  setTargeting(cell: Cell, mode: TargetingMode): PlayAction<TargetingResult> {
    if (this.paused) return PAUSED;
    const result = setTargeting(this.state, cell, mode);
    this.takeEvents();
    this.redraw();
    return result;
  }

  hudStrings() {
    return this.hud.strings();
  }

  redraw(): void {
    if (!this.dynamic || this.keepLoading) return;
    this.siegeView?.update(this.state.phase, this.clock.nowMs);
    const project = this.siegeView?.displayed;
    this.keep?.frame(this.pick !== null || this.press !== null || this.aiming !== null || this.specialMenuOpen);
    this.showpiece?.draw(this.state, this.pick !== null || this.press?.active === true,
      !this.press?.active && !this.aimPress?.active && !this.panel?.cell && !this.state.pendingBoon && !this.specialMenuOpen && !this.held?.tooltip);
    this.aim.prune(this.state);
    // Milestone 34: growth on a tower's cell hides; all of it fades while a tower is being placed (a pick or a drag).
    if (!this.keepModule) this.town.update(this.state, this.animationTime);
    this.living?.update(this.state, this.pick !== null || this.press?.active === true);
    if (this.marshLayer) this.marshDrawn = redrawMarsh(this.marshLayer, this.state, this.marshDrawn);
    if (this.treeLayer) this.treesDrawn = redrawTrees(this.treeLayer, this.state, this.treesDrawn);
    if (this.tideLayer && this.state.map.works) {
      if (this.tideDrawn !== worksKey(this.state)) {
        drawWorks(this.tideLayer, this.state);
        this.tideDrawn = worksKey(this.state);
      }
    } else if (this.tideLayer && this.state.level?.fog) {
      if (this.tideDrawn !== beaconKey(this.state)) {
        drawBeacons(this.tideLayer, this.state);
        this.tideDrawn = beaconKey(this.state);
      }
    } else if (this.tideLayer && this.state.level?.wrecks) {
      if (this.tideDrawn !== wreckKey(this.state)) {
        drawWrecks(this.tideLayer, this.state);
        this.tideDrawn = wreckKey(this.state);
      }
    } else if (this.tideLayer && tideMark(this.state) !== this.tideDrawn) {
      drawSaltTide(this.tideLayer, this.state);
      this.tideDrawn = tideMark(this.state);
    }
    if (this.leafLayer && this.state.leafPiles && leafKey(this.state.leafPiles) !== this.leafDrawn) {
      drawLeafPiles(this.leafLayer, this.state);
      this.leafDrawn = leafKey(this.state.leafPiles);
    }
    this.ground.clear();
    // The 3D look draws the citadel's gate itself (look3d/citadel/gate.ts).
    if (isSiegeLevel(this.state) && !this.look3d) {
      // The citadel's tiers draw every road on their own ground (step T2: levels 33 and 34 have two).
      if (!this.keep?.outerGate && !isTierBoard(this.state.map.id)) drawSiegeRoads(this.ground, this.state);
      drawGateMarker(this.ground, this.state.gate, this.layout, this.keep?.outerGate);
      if (this.siegeGate && this.keep?.outerGate) {
        this.siegeGate.update(this.state, this.keep.outerGate, this.clock.nowMs, project ?? (p => p),
          this.state.phase === 'wave' && !this.paused);
      }
    }
    this.specialFx.drawGround(this.ground, this.state);
    const g = this.dynamic;
    g.clear();
    const moving = this.press?.active && this.press.kind === 'move' ? this.press.from : null;
    const fx = this.fx;
    fx?.update(this.state);
    const pose = fx ? (cell: Cell, type: TowerType) => fx.towerPose(cell, type) : undefined;
    drawTowers(g, this.state, this.aim, moving, pose, this.layout, this.painted?.towerBody, this.clean, !!this.rentHeldBadge);
    this.drawTowerBadges(moving);
    const blocker = this.state.blockers.find((b) => b.kind === 'barricade') ?? null;
    const motion = this.barricadeMotion;
    const stopped = this.barricadeFx.stoppedPositions(this.state, motion, !this.siegeScreens);
    drawStatusRings(g, this.state, this.layout, stopped);
    if (!this.painted) drawShadows(g, this.state, this.layout, stopped);
    this.enemySprites.sync(this.state, this.speed, stopped);
    this.rentHeldBadge?.update(this.enemySprites.representedAtRentGate);
    this.shotFx.clear();
    this.painted?.beginEffects();
    if (fx) fx.draw(this.shotFx, this.painted);
    else this.shots.draw(this.shotFx, this.painted);
    this.painted?.endEffects();
    this.specialFx.draw(this.shotFx);
    // Milestone 63: the 3D look draws the Barricade and the Guards as models; their bars stay here.
    const drawn3d = this.view3d?.blockersDrawn;
    // The 3D look stands the Guards down the road's crown: their bars and aim marks follow.
    this.guardFx.foot = drawn3d?.guards ? this.guardSpot3d : guardFoot;
    if (!drawn3d?.barricade) {
      this.barricadeFx.drawWall(this.shotFx, blocker, this.layout, motion);
      this.barricadeFx.drawCrash(this.shotFx, this.layout, motion);
    }
    this.bars.clear();
    if (this.siegeScreens && (this.aiming !== null || this.panel.cell !== null || this.pick !== null)) {
      this.enemySprites.drawSiegeFeet(this.bars);
    }
    const aimAt = this.siegeScreens && this.aimCentre();
    if (aimAt && this.aiming !== null) {
      const radius = specialRadius(this.aiming, this.state.boons);
      if (radius > 0) {
        const targets = areaSpecialTargets(this.state, this.layout.toWorld(aimAt), radius);
        this.enemySprites.drawSpecialTargets(this.bars, this.state.enemies, new Set(targets.map(enemy => enemy.id)));
      }
    }
    this.featherPuffs.draw(this.bars, this.clock.nowMs);
    // Milestone 61a: the 3D view places its figures first, so each health bar hangs over the figure it belongs to.
    this.view3d?.pose(this.state, this.autoTick && !this.paused ? this.clock.accMs / STEP_MS : 0);
    drawHpBars(this.bars, this.state, this.layout, stopped, this.painted ? id => this.enemySprites.paintedBar(id) : undefined, this.siegeScreens, this.clean,
      this.view3d ? this.barAnchor3d : undefined);
    this.hitNumbers?.draw();
    const held = blocker ? this.state.enemies.filter(enemy =>
      !isFlying(enemy) && enemy.distance === distanceOnRoad(this.state.map, enemy.road, blocker)).length : 0;
    this.barricadeFx.drawHp(this.bars, blocker, this.layout, held);
    this.guardFx.draw(this.bars, this.state, motion, !drawn3d?.guards);
    if (!this.painted && !this.clean && !this.view3d) this.labels.update(this.state);
    this.syncEndScreen();
    this.endScreen.animate(this.clock.nowMs);
    this.redrawUi();
    this.drawSiteMarks();
    const banner = this.aimBanner();
    this.hud.update(this.state, this.speed, this.pick, {
      menuOpen: this.specialMenuOpen, aiming: this.aiming, banner, paused: this.paused,
      calm: !this.paused && this.pick === null && this.panel.cell === null && !this.specialMenuOpen && this.aiming === null
        && this.endScreen.kind === null && !this.press?.active,
    }, this.autoTick ? this.clock.nowMs : undefined);
    this.moments.draw(this.animationTime);
    const hasSiegeDrawer = this.clean && this.siegeScreens;
    const { gate, repair } = this.drawerClearsGate ? this.hud.siegeRects() : {};
    const modal = this.paused || !!this.state.pendingBoon || this.aiming !== null || this.specialMenuOpen;
    const covered = modal || this.panel.cell !== null;
    this.siegeActors?.update(this.state, this.clock.nowMs, project ?? (p => p),
      this.state.phase === 'setup' || this.state.phase === 'wave', this.layout.turned ? gate : undefined);
    this.siegeControls?.update(this.state, hasSiegeDrawer ? modal : covered, this.siegeView?.verticalScale, this.siegeView?.displayed);
    this.works?.update(this.state, covered || this.pick !== null || this.endScreen.kind !== null);
    this.beacons?.update(this.state, covered || this.pick !== null || this.endScreen.kind !== null);
    this.leafControls?.update(this.state, covered || this.pick !== null || this.endScreen.kind !== null);
    if (this.drawerClearsGate && this.panel.cell !== null) {
      const siege = this.siegeControls?.rects() ?? {};
      const quartering = this.state.wallSiteTax?.kind === 'quartering' ? siege.wallSite : undefined;
      const reserved = Object.entries(siege)
        .filter(([key]) => key.startsWith('window:'))
        .map(([, rect]) => rect);
      if (gate) reserved.push(gate);
      if (repair) reserved.push(repair);
      if (quartering) reserved.push(quartering);
      this.panel.update(this.state, { reserved, quartering });
    }
    this.roadBanners?.update(this.state, covered, this.siegeView?.verticalScale, this.siegeView?.displayed);
    // The held-reward chips first: the reward panel is laid out clear of them.
    this.held.update(this.state.boons);
    this.reward.update(this.paused ? null : this.state.pendingBoon);
    this.drawBanner();
    if (this.view3d) {
      const drag = this.press?.active ? this.press : null;
      const hover = this.hoverCell;
      const placing = this.pick !== null || drag?.kind === 'move';
      const moveFrom = drag?.kind === 'move' ? drag.from : null;
      const marks = this.marks3d;
      marks.hover = hover;
      marks.ok = hover !== null && (moveFrom !== null ? isMoveTarget(this.state, moveFrom, hover) : isBuildable(this.state, hover));
      marks.ghost = !placing ? null : this.pick ?? (drag?.kind === 'move' && drag.from !== null ? towerAt(this.state, drag.from)?.type ?? null : null);
      marks.selected = this.panel.cell;
      marks.rings = this.rings3d;
      // Milestone 61b: the circle of a special being aimed.
      const centre = this.aiming === null ? null : this.aimCentre();
      if (centre && this.aiming) {
        const world = this.layout.toWorld(centre);
        this.aim3d.type = this.aiming;
        this.aim3d.x = world.x;
        this.aim3d.y = world.y;
        this.aim3d.radius = specialRadius(this.aiming, this.state.boons);
        // Milestone 63: the Guards' four places or the Barricade snapped to the road, or the sim's refusal and its reason.
        const wall = this.barricadeAim(centre), squad = this.guardsAim(centre), placement = wall?.placement ?? squad?.placement;
        this.aim3d.ok = placement?.ok;
        this.aim3d.reason = placement && !placement.ok ? BARRICADE_AIM_REASONS[placement.reason] : null;
        this.aim3d.places = wall?.placement.ok ? [wall.placement.point] : squad?.placement.ok ? squad.marks : undefined;
        marks.aim = this.aim3d;
      } else marks.aim = null;
      // Milestone 63: the special chosen, aimed anywhere yet or not (on touch the circle shows only on a hold).
      marks.aiming = this.aiming;
      this.veilAround();
      this.view3d.frame(marks);
    }
    if (this.perfHorde3d) this.keepPerfHorde3d();
  }

  /** Test hook (milestone 60): the 3D view's state, or null in any other look. */
  look3dState(): ViewState | null {
    return this.view3d?.snapshot() ?? null;
  }

  /** Test and review hook (milestone 61a): pin the 3D look's setting, or hand it back to the measured speed. */
  look3dQuality(choice: Quality | 'auto'): void {
    this.view3d?.setQuality(choice);
  }

  /** Test hook: the 3D look's speed gauge sees every drawn frame as `ms` long (null: the real clock). */
  look3dFrameGap(ms: number | null): void {
    this.view3d?.frameGap(ms);
  }

  /** Test hook (milestone 61b): the range rings handed to the 3D view this frame. */
  look3dRings(): { range: number; inner?: boolean }[] {
    return this.rings3d.map(({ range, inner }) => (inner ? { range, inner } : { range }));
  }

  /** Test hook (milestone 61b): the 3D look's machines and effects, posed for this tick but not drawn. */
  look3dCast(): CastState | null {
    if (!this.view3d) return null;
    this.view3d.pose(this.state, 0);
    return this.view3d.cast();
  }

  /** Test hook (milestone 63): how well a tower or an enemy stands out from the ground at a sim point, from drawn pixels. */
  look3dContrast(what: { tower?: TowerType; enemy?: import('../sim').EnemyType; blocker?: 'guard' | 'barricade' }, x: number, y: number): Contrast | null {
    return this.view3d?.contrast(what, x, y) ?? null;
  }

  /** Test hook (milestone 61a): where the 3D look hangs enemy `id`'s health bar, in canvas px. */
  look3dBar(id: number): Point | null {
    const at = this.view3d?.barAnchor(id);
    return at ? { x: at.x, y: at.y } : null;
  }

  /**
   * ?perf=1 in the 3D look (milestone 61a): the readout's load button. The
   * scope's measure is 40 enemies and 6 towers; a phone has no console to
   * call spawnHorde from. It builds six Longbows on the board's cells (granting
   * their cost, in perf mode only) and keeps 40 Goblins on the trail.
   */
  private perfLoad3d(): void {
    if (!isPerfMode() || this.paused || this.perfHorde3d) return;
    for (const cell of this.look3d?.cells ?? []) {
      if (towerAt(this.state, cell) || !isBuildable(this.state, cell)) continue;
      this.state.gold += TOWER_DEFS.longbow.cost;
      buildTower(this.state, cell, 'longbow');
    }
    this.perfHorde3d = true;
    this.spawnHorde(PERF_HORDE_3D);
  }

  private keepPerfHorde3d(): void {
    if (this.paused || this.state.phase === 'won' || this.state.phase === 'lost') return;
    this.state.lives = Math.max(this.state.lives, 20);
    const missing = PERF_HORDE_3D - this.state.enemies.length;
    if (missing > 0) this.spawnHorde(missing);
  }

  /**
   * The touch lift in canvas px (32b follow-up): DRAG_LIFT in landscape; in
   * portrait LIFT_CSS CSS px at the canvas's current fit (input.ts liftPx).
   */
  private get lift(): number {
    return liftPx(this.layout, this.scale.displayScale.y) / (this.siegeView?.verticalScale ?? 1);
  }

  /** The aim banner's centre line: the middle of the map on the screen (milestone 32b). */
  private get bannerX(): number {
    return this.layout.map.x + this.layout.map.width / 2;
  }

  /** Setup fallback or landscape aim instructions, above the map. */
  private drawBanner(): void {
    // Portrait shows aim instructions in the HUD status strip.
    const text = this.layout.kind === 'portrait' ? null : this.aimBanner();
    const showFallback = this.paintedFallback && this.state.wave === 0 && this.aiming === null;
    const main = text?.main ?? (showFallback ? PAINTED_FALLBACK : '');
    const clean = skinFor(this) === 'battle';
    const scale = this.scale.displayScale.y;
    if (this.bannerMain.text !== main || this.bannerHint.text !== (text?.hint ?? '') || (clean && scale !== this.bannerFitScale)) {
      this.bannerFitScale = scale;
      if (!clean) this.bannerMain.setWordWrapWidth(showFallback ? this.layout.map.width - 2 * AIM_BANNER.padX : 0);
      this.bannerMain.setText(main);
      this.bannerHint.setText(text?.hint ?? '');
      this.bannerBg.clear();
      this.bannerRect = undefined;
      if (clean && showFallback) {
        const map = this.layout.map;
        const pad = this.layout.turned ? 22 : 14;
        const size = this.layout.turned ? 26 : 17;
        this.bannerMain.setStyle({
          fontFamily: FONT, fontSize: size, fontStyle: 'normal', metrics: textMetrics(size), color: PRINT.ink,
        }).setWordWrapWidth(map.width - 4 * pad).setVisible(true);
        this.bannerHint.setVisible(false);
        const width = this.bannerMain.width + 2 * pad;
        const height = this.bannerMain.height + pad;
        const y = map.y + BANNER_Y;
        this.bannerMain.setY(y + height / 2);
        this.bannerRect = { x: this.bannerX - width / 2, y, width, height };
        uiBounds(this.bannerBg, this.bannerRect);
        rounded(this.bannerBg, this.bannerRect, PRINT.sheet, PRINT.edge, 12);
        return;
      }
      if (clean) {
        if (this.bannerMain.style.fontFamily === FONT) {
          this.bannerMain.setStyle({
            fontFamily: battleFont(), fontSize: AIM_BANNER.mainPx, fontStyle: battleWeight(true, 'bold'),
            metrics: textMetrics(AIM_BANNER.mainPx), color: TEXT.aimBanner,
          }).setWordWrapWidth(0);
        }
        const map = this.layout.map;
        const top = map.y + BANNER_Y;
        const area = { x: map.x + AIM_BANNER.padX, y: top, width: map.width - 2 * AIM_BANNER.padX, height: BANNER_H };
        this.bannerMain.setY(top + BANNER_MAIN_Y);
        const mainSlot = textSlot(this.bannerMain, area, true);
        this.bannerMain.setVisible(!!main && this.bannerMainFit.fit(AIM_BANNER.mainPx, [mainSlot]));
        this.bannerHint.setVisible(!!text?.hint && this.bannerHintFit.fit(AIM_BANNER.hintPx,
          [textSlot(this.bannerHint, area, true)]));
      }
      if (main && (!clean || this.bannerMain.visible || this.bannerHint.visible)) {
        const w = Math.max(!clean || this.bannerMain.visible ? this.bannerMain.width : 0,
          !clean || this.bannerHint.visible ? this.bannerHint.width : 0) + AIM_BANNER.padX;
        const top = this.layout.map.y + BANNER_Y;
        const h = showFallback ? this.bannerMain.height + BANNER_MAIN_Y : BANNER_H;
        this.bannerMain.setY(top + (showFallback ? h / 2 : BANNER_MAIN_Y));
        const rect = { x: this.bannerX - w / 2, y: top, width: w, height: h };
        if (clean) {
          this.bannerRect = rect;
          uiBounds(this.bannerBg, rect);
          rounded(this.bannerBg, this.bannerRect);
        }
        else panel(this.bannerBg, rect, THEME.wood);
        if (text !== null) {
          this.bannerBg.fillStyle(SPECIAL_COLORS[this.aiming!]).fillCircle(this.bannerX - w / 2 + 6, top + h / 2, 3);
        }
      }
    }
  }

  /** Show the end screen once the game is won or lost. Idempotent. */
  private syncEndScreen(): void {
    const kind = endKind(this.state);
    if (kind === null || this.endScreen.kind !== null) return;
    this.panel.close();
    this.pick = null;
    this.press = null;
    this.cancelSpecial();
    const campaignVisit = !this.keepModule || this.campaignKeep;
    const campaign = this.state.level ? campaignResultText(this.state, campaignProgress.table(), campaignAccess(PUBLIC_ACT_FOUR && campaignVisit && !this.privateLink), ownerMode && campaignVisit) : null;
    const before = this.siegeView ? new Set(this.children.list) : undefined;
    this.endScreen.show(kind, this.state, campaign);
    if (before) this.siegeView?.fix(this.children.list.filter(object => !before.has(object)));
  }

  private drawTowerBadges(moving: Cell | null): void {
    const ink = this.towerBadges;
    if (!ink) return;
    const marks = this.state.towers.filter(tower => tower.path);
    const key = marks.map(({ cell, path }) => `${cell.col}:${cell.row}:${path}:${moving !== null && sameCell(cell, moving)}`).join(';');
    if (key === this.badgeKey) return;
    this.badgeKey = key;
    ink.clear();
    for (const { cell, path } of marks) {
      if (path) drawTowerPathBadge(ink, cellCenter(cell), this.layout, path,
        moving !== null && sameCell(cell, moving) ? DRAG_ORIGIN_ALPHA : 1, this.layout.turned);
    }
  }

  private redrawUi(): void {
    // Keep the UI consistent if the state changed under it (a sale, a test
    // hook, or gold spent below the pick's cost).
    if (this.panel.cell !== null && !towerAt(this.state, this.panel.cell)) this.panel.close();
    if (this.pick !== null && !canPick(this.state, this.pick)) this.pick = null;
    // Aiming and the popup end once no special can be used (charge spent, wave over).
    if (!specialReady(this.state) || (this.aiming !== null && !availableSpecials(this.state).includes(this.aiming))) this.cancelSpecial();
    if (!this.drawerClearsGate) this.panel.update(this.state);
    // A drag whose source went away (gold spent elsewhere, the tower sold or
    // locked by a test hook) ends without acting.
    const d = this.press;
    if (d !== null) {
      const source = d.from === null ? undefined : towerAt(this.state, d.from);
      if (d.kind === 'place' ? !canPick(this.state, d.tower) : !source || source.locked || this.state.phase !== 'setup') this.press = null;
    }
    const drag = this.press?.active ? this.press : null;

    // Touch: nothing is armed or highlighted without a pick, and an armed
    // cell that stopped being buildable (a test hook built there) disarms.
    if (this.pick === null) {
      this.tapCell = null;
      this.armed = null;
    }
    if (this.armed !== null && !isBuildable(this.state, this.armed)) {
      this.armed = null;
      this.tapCell = null;
    }

    if (this.buildConfirm) {
      const show = !!this.armed && !!this.pick && !this.paused && !this.endScreen.kind;
      if (show) {
        // On the wood the confirmation on a standing tree carries the total price, tower and tree.
        if (this.priceTag) {
          const label = treeBuildLabel(this.state, this.armed!, this.pick!);
          if (this.buildConfirm.text !== label) this.buildConfirm.set(label, true);
        }
        const map = this.layout.map;
        const { width, height } = this.buildConfirm.rect;
        const p = this.layout.cellCenter(this.armed!);
        const right = p.x + 32;
        const x = right + width < map.x + map.width ? right : Math.max(map.x + 4, p.x - 32 - width);
        const y = Math.max(map.y + 4, Math.min(map.y + map.height - height - 4, p.y - height - 23));
        this.buildConfirm.moveTo(x, y);
      }
      if (show !== this.confirmShown) {
        this.confirmShown = show;
        if (!show) this.confirmMotion!.leave();
        else {
          if (this.confirmMotion!.leaving) this.confirmMotion!.cut();
          this.buildConfirm.setShown(true);
          this.confirmMotion!.enter();
        }
      }
    }

    const panelRect = this.panel.rect;
    const p = this.pointer;
    if (this.endScreen.kind !== null || this.state.pendingBoon) this.hoverCell = null;
    else if (drag !== null) this.hoverCell = drag.cell;
    else if (this.touch) this.hoverCell = this.tapCell;
    else this.hoverCell = p === null || (panelRect !== null && contains(panelRect, p.x, p.y)) ? null : cellAt(p.x, p.y, this.layout);
    const hover = this.hoverCell;
    const hoverTower = hover !== null && towerAt(this.state, hover) !== undefined;
    // A moved tower may be dropped back on its own cell (a no-op), never on a standing tree.
    const moveFrom = drag?.kind === 'move' ? drag.from : null;
    const hoverBuildable = hover !== null && (moveFrom !== null ? isMoveTarget(this.state, moveFrom, hover) : isBuildable(this.state, hover));
    this.showPriceTag(hover);
    const aimAt = this.aimCentre();
    const barricade = this.barricadeAim(aimAt);
    const guards = this.guardsAim(aimAt);
    if (drag !== null) this.setCursor('grabbing');
    else if (aimAt !== null) this.setCursor('crosshair');
    else this.setCursor(hoverTower || (this.pick !== null && hoverBuildable) ? 'pointer' : 'default');

    const g = this.overlay;
    g.clear();
    this.aimCross.clear();
    this.painted?.clearGhost();

    this.drawnRange = null;
    this.rings3d.length = 0;
    const selected = this.panel.cell === null ? undefined : towerAt(this.state, this.panel.cell);
    if (selected) {
      this.rangeCircles(selected.cell, towerStatsAt(this.state, selected), this.panel.arrival);
      const s = cellCenter(selected.cell);
      if (this.clean) {
        const points = roundPoints({ x: s.x - 22, y: s.y - 22, width: 44, height: 44 }, 12);
        g.lineStyle(3, CLEAN.ground).strokePoints(points, true);
        g.lineStyle(1.5, CLEAN.mint).strokePoints(points, true);
      } else {
        g.lineStyle(3, COLORS.selectRing, 1);
        g.strokeCircle(s.x, s.y, 22);
      }
    }

    // What a ghost would show: the pick, or the tower being moved (its level).
    const moved = drag?.kind === 'move' && drag.from !== null ? towerAt(this.state, drag.from) : undefined;
    const ghostType = moved ? moved.type : this.pick;
    if (ghostType !== null && hover !== null) {
      drawPlacementCell(g, cellRect(hover), hoverBuildable, !!this.painted);
      const upgraded = moved?.upgraded ?? false;
      const angle = this.aim.angle(moved ? moved.cell : hover);
      if (hoverBuildable) {
        this.rangeCircles(hover, towerStatsAt(this.state, {
          type: ghostType, upgraded: moved?.upgraded ?? false, path: moved?.path, cell: hover,
        }));
        if (this.painted) this.painted.drawGhost(ghostType, cellCenter(hover), GHOST_ALPHA);
        drawTowerShape(g, this.painted ? null : ghostType, cellCenter(hover), angle, upgraded, GHOST_ALPHA, 0, this.layout, moved?.path);
      } else if (drag !== null) {
        // During a drag a blocked cell also shows a faint red-tinted ghost,
        // so the player sees where it would land. Click and two-tap
        // placement keep the red cell only (no ghost, no range).
        const c = cellCenter(hover);
        if (this.painted) this.painted.drawGhost(ghostType, c, BLOCKED_GHOST_ALPHA);
        drawTowerShape(g, this.painted ? null : ghostType, c, angle, upgraded, BLOCKED_GHOST_ALPHA, 0, this.layout, moved?.path);
        g.fillStyle(COLORS.cellBad, BLOCKED_GHOST_TINT);
        g.fillCircle(c.x, c.y, 15);
      }
    }
    // The special's aim circle (milestone 25b), and on a touch drag the
    // finger line to its lifted centre.
    if (this.aiming !== null && aimAt !== null) {
      const w = this.layout.toWorld(aimAt);
      if (barricade) {
        drawBarricadeAim(this.aimCross, w, barricade.placement.ok ? barricade.placement.point : null);
      } else if (guards) {
        drawGuardsAim(this.aimCross, w, guards.marks);
      } else {
        const color = SPECIAL_COLORS[this.aiming];
        const r = specialRadius(this.aiming, this.state.boons);
        // The overlay and cross layers are world-space (milestone 32b): the canvas aim point and finger go through the layout.
        g.fillStyle(color, AIM_FILL_ALPHA);
        g.fillCircle(w.x, w.y, r);
        // A pale outer edge under the coloured one, so the dark tar circle reads on the path too.
        g.lineStyle(AIM_LINE + 2, COLORS.dragLine, 0.7);
        g.strokeCircle(w.x, w.y, r);
        g.lineStyle(AIM_LINE, color, 1);
        g.strokeCircle(w.x, w.y, r);
        // The landing point: a light cross with a dark outline at the centre,
        // drawn on the cross layer above the sprites (milestone 30 follow-up).
        const c = this.aimCross;
        c.lineStyle(6, COLORS.aimCrossDark, 0.9);
        c.lineBetween(w.x - AIM_CROSS - 1, w.y, w.x + AIM_CROSS + 1, w.y);
        c.lineBetween(w.x, w.y - AIM_CROSS - 1, w.x, w.y + AIM_CROSS + 1);
        c.lineStyle(2.5, COLORS.dragLine, 1);
        c.lineBetween(w.x - AIM_CROSS, w.y, w.x + AIM_CROSS, w.y);
        c.lineBetween(w.x, w.y - AIM_CROSS, w.x, w.y + AIM_CROSS);
      }
      const ap = this.aimPress;
      if (ap?.active) {
        const f = this.layout.toWorld(ap);
        g.lineStyle(DRAG_LINE, COLORS.dragLine, 0.85);
        g.lineBetween(f.x, f.y, w.x, w.y);
        g.fillStyle(COLORS.dragLine, 0.85);
        g.fillCircle(f.x, f.y, 3);
      }
    }
    // On touch, a thin line from the fingertip to the lifted ghost's cell.
    if (drag !== null && drag.touch && hover !== null) {
      const c = cellCenter(hover);
      const f = this.layout.toWorld(drag);
      g.lineStyle(DRAG_LINE, COLORS.dragLine, 0.85);
      g.lineBetween(f.x, f.y, c.x, c.y);
      g.fillStyle(COLORS.dragLine, 0.85);
      g.fillCircle(f.x, f.y, 3);
    }
    // Milestone 35: a snapped ghost shows where it was pointed: a ring there and a line to the cell it took.
    const snap = this.currentSnap();
    if (snap !== null) {
      const c = cellCenter(snap.cell);
      const f = this.layout.toWorld(snap.from);
      g.lineStyle(SNAP_LINE + 2, COLORS.aimCrossDark, 0.6);
      g.lineBetween(f.x, f.y, c.x, c.y);
      g.strokeCircle(f.x, f.y, SNAP_RING);
      g.lineStyle(SNAP_LINE, COLORS.cellOk, 1);
      g.lineBetween(f.x, f.y, c.x, c.y);
      g.strokeCircle(f.x, f.y, SNAP_RING);
    }
    const snapAim = barricade?.placement ?? guards?.placement;
    this.updateMagnifier(drag, snapAim?.ok ? this.layout.toScreen(snapAim.point) : aimAt);
  }

  /** The snap's barriers and finger direction (milestone 35 follow-up): this map, and the screen's bottom in world terms. */
  private get snapContext(): SnapContext {
    return { map: this.state.map, down: { x: -this.layout.up.x, y: -this.layout.up.y } };
  }

  /** The snap shown now (milestone 35): a touch drag's, or a snapped tap's while its cell is still the tap cell. */
  private currentSnap(): UiState['snap'] {
    const d = this.press?.active ? this.press : null;
    if (d !== null) return d.snapFrom !== null && d.cell !== null ? { from: { ...d.snapFrom }, cell: { ...d.cell } } : null;
    const t = this.tapSnap;
    if (t === null || !this.touch || this.tapCell === null || !sameCell(t.cell, this.tapCell)) return null;
    return { from: { ...t.from }, cell: { ...t.cell } };
  }

  /**
   * Milestone 35: the magnifier. On a touch drag or a touch aim hold, when a
   * cell is under MAGNIFIER_BELOW_CSS CSS px on screen, a second camera
   * shows the map around the target at MAGNIFIER_ZOOM in a box placed by
   * placeMagnifier (top of the map, away from the finger). It draws the same
   * live scene (the cell highlight, ghost, range and aim cross included),
   * takes no input, and goes the moment nothing is held. Any other exit (a
   * scene restart for a layout switch or Play again) destroys it with the
   * scene's cameras and objects.
   */
  private updateMagnifier(drag: Press | null, aimAt: { x: number; y: number } | null): void {
    let target: { x: number; y: number } | null = null;
    let finger: { x: number; y: number } | null = null;
    if (drag !== null && drag.touch && drag.cell !== null) {
      target = this.layout.cellCenter(drag.cell);
      finger = { x: drag.x, y: drag.y };
    } else if (this.aiming !== null && this.aimPress?.active && aimAt !== null) {
      target = aimAt;
      finger = { x: this.aimPress.x, y: this.aimPress.y };
    }
    if (target === null || finger === null || this.endScreen.kind !== null || !magnifierWanted(this.scale.displayScale.x)) {
      this.removeMagnifier();
      return;
    }
    const box = placeMagnifier(this.layout.map, this.siegeView?.displayed(finger) ?? finger, this.siegeView?.displayed(target) ?? target, this.mag?.box.side ?? null);
    const centre = magnifierCentre(this.layout.map, target);
    this.keep?.showMagnifiedGround(centre);
    if (this.mag === null) {
      const frame = this.add.graphics().setDepth(1000);
      const cam = this.cameras.add(box.x, box.y, box.width, box.height, false, 'magnifier');
      cam.inputEnabled = false;
      cam.setZoom(MAGNIFIER_ZOOM).setBackgroundColor(this.keep ? '#111418' : COLORS.grass);
      this.siegeView?.fix([frame]);
      this.siegeView?.hideFixedFrom(cam, this.children.list);
      cam.ignore([frame, this.bannerBg, this.bannerMain, this.bannerHint]);
      this.mag = { cam, frame, box, centre };
    }
    const m = this.mag;
    m.box = box;
    m.centre = centre;
    m.cam.setViewport(box.x, box.y, box.width, box.height);
    m.cam.centerOn(centre.x, centre.y);
    // The frame sits just outside the view (the main camera draws it; the magnifier's camera draws over its inside).
    m.frame.clear();
    m.frame.fillStyle(COLORS.aimCrossDark, 0.9);
    m.frame.fillRect(box.x - MAG_FRAME - 1, box.y - MAG_FRAME - 1, box.width + 2 * MAG_FRAME + 2, box.height + 2 * MAG_FRAME + 2);
    m.frame.lineStyle(MAG_FRAME, COLORS.dragLine, 1);
    m.frame.strokeRect(box.x - MAG_FRAME / 2, box.y - MAG_FRAME / 2, box.width + MAG_FRAME, box.height + MAG_FRAME);
  }

  private removeMagnifier(): void {
    if (this.mag === null) return;
    this.cameras.remove(this.mag.cam);
    this.mag.frame.destroy();
    this.keep?.hideMagnifiedGround();
    this.mag = null;
  }

  private setCursor(cursor: string): void {
    if (cursor === this.cursor) return;
    this.cursor = cursor;
    this.input.setDefaultCursor(cursor);
  }

  /**
   * A tower's reach: faint fill, strong pale-yellow edge that reads on grass
   * and path. A tower with a minimum range (the Mortar) also gets a dashed
   * muted-red circle at that minimum.
   */
  private rangeCircles(cell: Cell, stats: TowerLevelStats, alpha = 1): void {
    this.drawnRange = stats.range;
    this.rings3d.push({ cell, range: stats.range });
    if (stats.minRange > 0) this.rings3d.push({ cell, range: stats.minRange, inner: true });
    const s = cellCenter(cell);
    const g = this.overlay;
    g.fillStyle(this.clean ? CLEAN.mint : COLORS.range, this.clean ? .075 * alpha : .12);
    g.fillCircle(s.x, s.y, stats.range);
    if (this.clean) g.lineStyle(3, CLEAN.ground, .58 * alpha).strokeCircle(s.x, s.y, stats.range);
    g.lineStyle(this.clean ? 1.5 : 2, this.clean ? CLEAN.mint : COLORS.range, .9 * alpha);
    g.strokeCircle(s.x, s.y, stats.range);
    if (stats.minRange > 0) {
      g.lineStyle(2, COLORS.minRange, 1);
      for (let i = 0; i < MIN_RANGE_DASHES; i++) {
        const a = (i * 2 * Math.PI) / MIN_RANGE_DASHES;
        g.beginPath();
        g.arc(s.x, s.y, stats.minRange, a, a + Math.PI / MIN_RANGE_DASHES);
        g.strokePath();
      }
    }
  }
}
