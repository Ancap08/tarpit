// The citadel's third and fourth tiers, levels 33 and 34 (docs/SCOPE-v5.md,
// "The citadel, tiers two to five, batch one", step T2), on level 32's
// pattern: the boards, where a tower may stand, the gate, the taxes on the
// wall spots and the reach behind the wall. Exact values.
import { describe, expect, it } from 'vitest';
import { buildTower } from './actions';
import { CITADEL_FOUR, CITADEL_FOUR_GATE, CITADEL_FOUR_WALL_SPOTS } from './citadelFour';
import { CITADEL_THREE, CITADEL_THREE_GATE, CITADEL_THREE_WALL_SPOTS } from './citadelThree';
import { createGame } from './game';
import { buildableCells, cellCenter, cellFromKey, isBuildable, isBuildableTerrain, terrainBlock, type Cell } from './grid';
import { KEEP_LEVELS } from './keepLevels';
import { levelMap, pathLength, positionAlongPath, resolveMap, TIER_BOARDS } from './map';
import { roadIds, roadLength, roadPath } from './roads';
import { payQuartering } from './siege';
import { cellRise, groundHeight } from './shapedGround';
import { towerStatsAt } from './towers';
import type { GameState, MapDef } from './types';

const [, , survey, quartering] = KEEP_LEVELS;
const key = ({ col, row }: Cell) => `${col},${row}`;
const open = (map: MapDef) => buildableCells(map).flatMap((ok, k) => ok ? [cellFromKey(k)] : []);
const rowsOf = (cells: Cell[]) => Object.fromEntries([...new Set(cells.map(c => c.row))].map(row => [row, cells.filter(c => c.row === row).length]));
const reachers = (state: GameState, p: { x: number; y: number }) =>
  state.towers.filter(t => {
    const c = cellCenter(t.cell);
    return Math.hypot(c.x - p.x, c.y - p.y) <= towerStatsAt(state, t).range;
  });
/** Every point of the yard road, 1 px apart, from the gate to the keep's door. */
const yardOf = (map: MapDef, gate: number) => Array.from({ length: pathLength(map) - gate + 1 }, (_, i) => positionAlongPath(map, gate + i));

describe('level 33 on the citadel\'s tier three', () => {
  it('has two roads, west and east, from the board\'s two edges, meeting at the stair\'s foot', () => {
    expect(survey.id).toBe(33);
    expect(survey.map).toBe('citadel3');
    expect(levelMap(survey)).toBe(CITADEL_THREE);
    expect(resolveMap('citadel3')).toBe(CITADEL_THREE);
    expect(TIER_BOARDS.citadel3.map).toBe(CITADEL_THREE);
    expect(roadIds(CITADEL_THREE)).toEqual(['west', 'east']);
    expect(roadPath(CITADEL_THREE, 'west').path[0]).toEqual({ x: 0, y: 448 });
    expect(roadPath(CITADEL_THREE, 'east').path[0]).toEqual({ x: 960, y: 448 });
    expect(CITADEL_THREE.path.at(-1)).toEqual({ x: 288, y: 100 });
    expect([pathLength(CITADEL_THREE), roadLength(CITADEL_THREE, 'west'), roadLength(CITADEL_THREE, 'east')]).toEqual([1468, 1468, 1468]);
    expect(CITADEL_THREE.buildSites).toBeUndefined();
    expect(CITADEL_THREE.highSites!.map(key)).toEqual(['7,6', '10,6', '13,6', '16,6', '19,6', '22,6']);
  });

  it('puts the gate at (480, 208), 1,168 px in on the shared road, with a 300 px yard; the gate mends', () => {
    const { gate } = createGame({ level: survey });
    expect(gate!.distance).toBe(1168);
    expect({ x: gate!.x, y: gate!.y }).toEqual(CITADEL_THREE_GATE);
    expect(survey.gate.yardLength).toBe(300);
    expect(survey.gate.mendShare).toBe(0.1);
  });

  it('steps the ground as level 32 does, with a ravine down the middle between the roads and one at the east end', () => {
    const ground = CITADEL_THREE.ground!;
    expect(groundHeight(ground, 100, 380)).toBe(24);
    expect(groundHeight(ground, 480, 400)).toBe(-40); // the ravine
    expect(groundHeight(ground, 480, 300)).toBe(48); // the berm over the ravine's head, where the roads meet
    expect(groundHeight(ground, 96, 324)).toBe(36); // the west road's ramp onto the berm, half way
    expect(groundHeight(ground, 800, 324)).toBe(36); // the east road's
    expect(groundHeight(ground, 896, 300)).toBe(-40); // the east end's ravine
    expect(groundHeight(ground, 288, 60)).toBe(168); // the keep's ward
  });

  const cases: [string, Cell, string | undefined, number][] = [
    ['the berm between the roads\' runs and the bank', { col: 5, row: 9 }, undefined, 0],
    ['the middle shelf west of the ravine', { col: 6, row: 12 }, undefined, 0],
    ['the middle shelf east of the ravine', { col: 23, row: 12 }, undefined, 0],
    ['the ravine', { col: 14, row: 12 }, 'ravine', 0],
    ['the ravine\'s west lip on the low ground', { col: 12, row: 14 }, undefined, 5],
    ['the bank below the berm', { col: 12, row: 10 }, 'steep', 22.5],
    ['the east road on the low ground', { col: 25, row: 14 }, 'path', 5],
    ['a wall spot the Royal Survey takes', { col: 10, row: 6 }, undefined, 0],
    ['the yard shelf', { col: 14, row: 1 }, undefined, 0],
    ['the castle\'s top right', { col: 20, row: 1 }, 'castle', 0],
    ['the east end\'s ravine', { col: 28, row: 9 }, 'ravine', 0],
  ];
  it.each(cases)('%s', (_, cell, block, rise) => {
    expect(terrainBlock(cell, CITADEL_THREE)).toBe(block);
    expect(cellRise(CITADEL_THREE.ground!, cell)).toBe(rise);
  });

  it('opens 93 cells: six wall spots, 37 on the yard shelf, 50 below the wall', () => {
    const cells = open(CITADEL_THREE);
    expect(cells.length).toBe(93);
    expect(rowsOf(cells)).toEqual({ 0: 4, 1: 4, 2: 4, 3: 15, 4: 10, 6: 6, 7: 2, 8: 2, 9: 22, 11: 4, 12: 18, 14: 2 });
  });

  it('has the Royal Survey take two wall spots, one each side of the gate', () => {
    const state = createGame({ level: survey });
    expect(state.wallSiteTax).toEqual({ kind: 'royalSurvey', sites: [{ col: 10, row: 6 }, { col: 19, row: 6 }] });
    for (const site of [{ col: 10, row: 6 }, { col: 19, row: 6 }]) {
      expect(CITADEL_THREE_WALL_SPOTS).toContainEqual(site);
      expect(isBuildableTerrain(site, state.map)).toBe(true);
      expect(isBuildable(state, site)).toBe(false);
    }
  });
});

describe('level 34 on the citadel\'s tier four', () => {
  it('has two roads meeting on the low ground and one shared climb', () => {
    expect(quartering.id).toBe(34);
    expect(quartering.map).toBe('citadel4');
    expect(levelMap(quartering)).toBe(CITADEL_FOUR);
    expect(TIER_BOARDS.citadel4.map).toBe(CITADEL_FOUR);
    expect(roadIds(CITADEL_FOUR)).toEqual(['west', 'east']);
    expect(roadPath(CITADEL_FOUR, 'east').path.slice(0, 2)).toEqual([{ x: 960, y: 448 }, { x: 384, y: 448 }]);
    expect(CITADEL_FOUR.path.at(-1)).toEqual({ x: 480, y: 100 });
    expect([roadLength(CITADEL_FOUR, 'west'), roadLength(CITADEL_FOUR, 'east')]).toEqual([1468, 1660]);
    expect(CITADEL_FOUR.highSites!.map(key)).toEqual(['13,6', '16,6', '19,6', '22,6', '25,6']);
  });

  it('puts the gate at (672, 208), 1,168 px in, with a 300 px yard; the gate mends', () => {
    const { gate } = createGame({ level: quartering });
    expect(gate!.distance).toBe(1168);
    expect({ x: gate!.x, y: gate!.y }).toEqual(CITADEL_FOUR_GATE);
    expect(quartering.gate.mendShare).toBe(0.1);
  });

  it('cuts both ends of the shelves with ravines and raises the ward in the middle', () => {
    const ground = CITADEL_FOUR.ground!;
    expect(groundHeight(ground, 60, 300)).toBe(-40);
    expect(groundHeight(ground, 896, 300)).toBe(-40);
    expect(groundHeight(ground, 736, 300)).toBe(48); // the berm west of the east ravine
    expect(groundHeight(ground, 480, 60)).toBe(168);
    expect(groundHeight(ground, 672, 232)).toBe(72); // the stair to the gate, half way
  });

  const cases: [string, Cell, string | undefined, number][] = [
    ['the berm west of the gate', { col: 8, row: 8 }, undefined, 0],
    ['the middle shelf by the shared road', { col: 15, row: 12 }, undefined, 0],
    ['the ravine', { col: 2, row: 9 }, 'ravine', 0],
    ['the low ground, all road', { col: 20, row: 14 }, 'path', 5],
    ['the yard shelf over the gate', { col: 18, row: 3 }, undefined, 0],
    ['the castle over the yard shelf', { col: 18, row: 1 }, 'castle', 0],
    ['the castle\'s top right', { col: 22, row: 1 }, 'castle', 0],
    ['the castle east of the yard shelf', { col: 26, row: 3 }, 'castle', 0],
    ['the wall spot Quartering holds', { col: 19, row: 6 }, undefined, 0],
  ];
  it.each(cases)('%s', (_, cell, block, rise) => {
    expect(terrainBlock(cell, CITADEL_FOUR)).toBe(block);
    expect(cellRise(CITADEL_FOUR.ground!, cell)).toBe(rise);
  });

  it('opens 97 cells: five wall spots, 13 on the yard shelf, 79 below the wall', () => {
    const cells = open(CITADEL_FOUR);
    expect(cells.length).toBe(97);
    expect(rowsOf(cells)).toEqual({ 3: 9, 4: 4, 6: 5, 7: 16, 8: 16, 9: 20, 11: 7, 12: 20 });
  });

  it('has Quartering hold a wall spot over the yard until it is paid', () => {
    const state = createGame({ level: quartering });
    const site = { col: 19, row: 6 }; // step T4: the spot the Good bot builds first when all are free (16, 6 before)
    expect(CITADEL_FOUR_WALL_SPOTS).toContainEqual(site);
    expect(isBuildable(state, site)).toBe(false);
    state.gold = 1000;
    expect(payQuartering(state).ok).toBe(true);
    expect(isBuildable(state, site)).toBe(true);
  });
});

describe('reach behind the wall on tiers three and four', () => {
  /** Musketeers on every wall spot the tax leaves and every open cell of the yard shelf (rows 0 to 4). */
  function defended(level: typeof survey, spots: readonly Cell[]) {
    const state = createGame({ level });
    state.gold = 100_000;
    const shelf = open(state.map).filter(c => c.row < 5);
    for (const cell of [...spots, ...shelf]) if (isBuildable(state, cell)) expect(buildTower(state, cell, 'musketeer').ok).toBe(true);
    return state;
  }

  it.each([
    ['33, with the Royal Survey\'s spots taken', survey, CITADEL_THREE, CITADEL_THREE_WALL_SPOTS, 4],
    ['34, with Quartering\'s spot held', quartering, CITADEL_FOUR, CITADEL_FOUR_WALL_SPOTS, 4],
  ] as const)('level %s: every point of the yard road is in range of at least two towers', (_, level, map, spots, usable) => {
    const state = defended(level, spots);
    expect(state.towers.filter(t => spots.some(s => key(s) === key(t.cell))).length).toBe(usable);
    const yard = yardOf(map, 1168);
    expect(yard.length).toBe(301);
    expect(Math.min(...yard.map(p => reachers(state, p).length))).toBeGreaterThanOrEqual(2);
    // From the wall spots alone, at least one.
    const walls = createGame({ level });
    walls.gold = 100_000;
    for (const spot of spots) if (isBuildable(walls, spot)) buildTower(walls, spot, 'musketeer');
    expect(Math.min(...yard.map(p => reachers(walls, p).length))).toBeGreaterThanOrEqual(1);
  });

  it('fails when the wall spots are moved away and the yard shelf is closed', () => {
    for (const [level, map] of [[survey, CITADEL_THREE], [quartering, CITADEL_FOUR]] as const) {
      const state = createGame({ level });
      state.map = { ...map, highSites: [{ col: 1, row: 6 }, { col: 28, row: 6 }] };
      state.gold = 100_000;
      for (const spot of state.map.highSites!) buildTower(state, spot, 'musketeer');
      expect(Math.min(...yardOf(map, 1168).map(p => reachers(state, p).length))).toBe(0);
    }
  });
});
