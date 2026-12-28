import type { LevelMapId } from './map';
import type { Cell } from './grid';
import type { SpecialType } from './specials';
import type { TideDef } from './marsh';
import type { MapDef, MudStretch, Point, TowerLevel, TowerType, WaveDef } from './types';

export const CAMPAIGN_START_LIVES = 20;
export const TWO_STAR_LIVES = 12;
export const THREE_STAR_LIVES = 18;

export interface LevelTaxes {
  readonly windowTax?: number;   // Extra share of base cost per previous build
  readonly frozenPurse?: number; // Total gold per wave clear
  readonly forcedMarch?: number; // Extra share of normal movement speed
  readonly curfew?: number;      // Share removed from maximum tower range
  readonly noLoitering?: number; // Seconds of setup between waves
  readonly rationing?: number;   // Towers standing
}
export type TaxKind = keyof LevelTaxes;

export type LevelFeat =
  | { readonly kind: 'noLeaks' }
  | { readonly kind: 'noSpecials' }
  | { readonly kind: 'unbroken' }
  | { readonly kind: 'noRepairs' }
  | { readonly kind: 'maxTowers'; readonly limit: number };

export interface GateDef {
  readonly maxHp: number;
  readonly repairCost: number;
  readonly repairHp: number;
  /** Trail pixels from the gate to the exit. */
  readonly yardLength: number;
  readonly ramGateDps?: number;
  /**
   * The share of maxHp the gate mends by itself in each break between waves
   * (gate.ts). 0 or absent: the gate does not mend.
   */
  readonly mendShare?: number;
}

/**
 * A siege level: one with a gate to hold, on the Old Keep or the citadel. Takes
 * a level or a game (a game carries its gate, so the Old Keep exhibition, which
 * has no level, counts too). This is the one test for "a level with a gate";
 * a test of a board's name means that board's own drawing or roads.
 */
export function isSiegeLevel(level: { readonly gate?: unknown } | undefined): boolean {
  return level?.gate !== undefined;
}

export type KeepRoads = 'east' | 'west' | 'both';
export type KeepSky = 'dusk' | 'night storm' | 'dawn';

export interface PillowWindowDef {
  readonly position: Point;
  readonly road?: string;
  /** Inclusive distances along this road, in trail pixels from its entrance. */
  readonly from: number;
  readonly to: number;
}

export type WallSiteTax =
  | { readonly kind: 'quartering'; readonly site: Cell; readonly price: number }
  | { readonly kind: 'royalSurvey'; readonly sites: readonly [Cell, ...Cell[]] };

export interface SiegeDef {
  readonly windows?: readonly PillowWindowDef[];
  readonly wallSiteTax?: WallSiteTax;
}

export interface LevelDef extends SiegeDef {
  readonly gate?: GateDef;
  readonly keepRoads?: KeepRoads;
  readonly keepSky?: KeepSky;
  /** Hard Winter (winter.ts): played on the winter version of `map`, its water frozen. */
  readonly winter?: boolean;
  readonly featherBarrels?: boolean;
  /** Gold to fell a tree (MapDef.trees), added to the tower's price when it is built on a standing tree. */
  readonly treePrice?: number;
  /**
   * The board this level is played on, when it is not `map` itself (map.ts
   * levelMap returns it): a wooded variant of `map` with its own tree cells
   * (woodLevels.ts), or an autumn board of Harvest Fires (harvestBoards.ts),
   * which keeps the named board's id, road and scenery and adds leaf piles.
   * `map` still names the board's look (its drawing, 3D kit and camera).
   */
  readonly board?: MapDef;
  /** Mud on the level's board (MapDef.mud, mud.ts): the level is played on its board with these stretches. */
  readonly mud?: readonly MudStretch[];
  /** The toll-bridge town (bridgetown.ts): landmark houses stand beside the bridges. */
  readonly bridgeHouses?: boolean;
  /** Salt Coast. Fractions of the trail flooded by a Special, in wave order. */
  readonly tideGates?: readonly number[];
  /** Half-width of each fog bank, in world pixels. */
  readonly fog?: number;
  /** A pair of roadside wrecks. The first Special per wave commissions one deck gun. */
  readonly wrecks?: readonly [Cell, Cell];
  /** Which of the board's leaf piles (MapDef.leafPiles, by index) the level lays; all of them when absent. */
  readonly leafPiles?: readonly number[];
  readonly taxes?: LevelTaxes;
  readonly feat?: LevelFeat;
  readonly id: number;
  readonly map: LevelMapId;
  readonly endingBoss?: 'boss' | 'grumblemaw';
  /** The marsh's layout and high-tide waves (marsh.ts): towers on low banks do not fire during those waves. */
  readonly tide?: TideDef;
  readonly waves: readonly WaveDef[];
  readonly startGold: number;
  readonly hpScale: number;
  /** First wave with an HP growth step, or null for fixed HP. */
  readonly hpGrowthStart: number | null;
  readonly allowedTowers: readonly TowerType[];
  readonly maxTowerLevel: TowerLevel;
  readonly allowedSpecials: readonly SpecialType[];
  /** Waves in ascending order, paired with Free play reward menus in order. */
  readonly rewardWaves: readonly number[];
}
