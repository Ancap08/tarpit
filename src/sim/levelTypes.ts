import type { LevelMapId } from './map';
import type { Cell } from './grid';
import type { SpecialType } from './specials';
import type { Point, TowerLevel, TowerType, WaveDef } from './types';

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
  readonly featherBarrels?: boolean;
  readonly taxes?: LevelTaxes;
  readonly feat?: LevelFeat;
  readonly id: number;
  readonly map: LevelMapId;
  readonly endingBoss?: 'boss' | 'grumblemaw';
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
