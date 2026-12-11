// The citadel's fifth tier, level 35 (docs/SCOPE-v5.md, "The citadel, tiers
// two to five, batch one", step T3), on level 32's pattern: the board, where a
// tower may stand, the gate, the siege ramp the ram climbs and rolls back
// down when feathered, and the reach behind the wall. Exact values.
import { describe, expect, it } from 'vitest';
import { buildTower } from './actions';
import { CITADEL_FIVE, CITADEL_FIVE_GATE, CITADEL_FIVE_WALL_SPOTS } from './citadelFive';
import { ENEMY_STATS } from './enemies';
import { createGame, startWave, tick } from './game';
import { buildableCells, cellCenter, cellFromKey, isBuildable, terrainBlock, type Cell } from './grid';
import { KEEP_LEVELS } from './keepLevels';
import { levelMap, pathLength, positionAlongPath, resolveMap, TIER_BOARDS } from './map';
import { enemyPosition } from './combat';
import { roadIds, roadLength, roadPath } from './roads';
import { shakeWindow } from './siege';
import { cellRise, groundHeight } from './shapedGround';
import { towerStatsAt } from './towers';
import type { Enemy, EnemyType, GameState, MapDef } from './types';

const finale = KEEP_LEVELS[4];
const key = ({ col, row }: Cell) => `${col},${row}`;
const open = (map: MapDef) => buildableCells(map).flatMap((ok, k) => ok ? [cellFromKey(k)] : []);
const rowsOf = (cells: Cell[]) => Object.fromEntries([...new Set(cells.map(c => c.row))].map(row => [row, cells.filter(c => c.row === row).length]));
const reachers = (state: GameState, p: { x: number; y: number }) =>
  state.towers.filter(t => {
    const c = cellCenter(t.cell);
    return Math.hypot(c.x - p.x, c.y - p.y) <= towerStatsAt(state, t).range;
  });
const yardOf = (map: MapDef, gate: number) => Array.from({ length: pathLength(map) - gate + 1 }, (_, i) => positionAlongPath(map, gate + i));
const walker = (id: number, road: string, distance: number, type: EnemyType = 'goblin'): Enemy =>
  ({ id, road, type, distance, hp: ENEMY_STATS[type].hp, slow: 0, slowTicksLeft: 0 });
/** Level 35 in mid-wave with only the enemies given, and nothing left to spawn. */
function inWave(enemies: Enemy[]): GameState {
  const state = createGame({ level: finale });
  startWave(state);
  state.enemies = enemies;
  state.spawnedPerGroup = finale.waves[0].groups.map(group => group.count);
  state.nextEnemyId = 100;
  return state;
}
const heightOf = (state: GameState, enemy: Enemy) => {
  const p = enemyPosition(enemy, state.map);
  return groundHeight(state.map.ground!, p.x, p.y);
};

describe('level 35 on the citadel\'s tier five', () => {
  it('has two roads meeting on the berm at the siege ramp\'s foot and one shared road up it', () => {
    expect(finale.id).toBe(35);
    expect(finale.map).toBe('citadel5');
    expect(levelMap(finale)).toBe(CITADEL_FIVE);
    expect(resolveMap('citadel5')).toBe(CITADEL_FIVE);
    expect(TIER_BOARDS.citadel5.map).toBe(CITADEL_FIVE);
    expect(roadIds(CITADEL_FIVE)).toEqual(['west', 'east']);
    // Step T4: the east road joins at (800, 256), 368 px before the gate (it joined at (576, 352), 688 px before).
    expect(roadPath(CITADEL_FIVE, 'east').path.slice(0, 4)).toEqual([{ x: 960, y: 448 }, { x: 864, y: 448 }, { x: 864, y: 256 }, { x: 800, y: 256 }]);
    expect(CITADEL_FIVE.path.at(-1)).toEqual({ x: 288, y: 100 });
    expect([roadLength(CITADEL_FIVE, 'west'), roadLength(CITADEL_FIVE, 'east')]).toEqual([1660, 1020]); // step T4: the east road was 1,468
    expect(CITADEL_FIVE.highSites!.map(key)).toEqual(['7,6', '10,6', '13,6', '17,6', '20,6', '23,6']);
  });

  it('puts the gate at (480, 208), 1,360 px in, with a 300 px yard; the gate mends; the ram and the King are the finale\'s', () => {
    const { gate } = createGame({ level: finale });
    expect(gate!.distance).toBe(1360);
    expect({ x: gate!.x, y: gate!.y }).toEqual(CITADEL_FIVE_GATE);
    expect(finale.gate.yardLength).toBe(300);
    expect(finale.gate.mendShare).toBe(0.1);
    expect(finale.gate.ramGateDps).toBe(220); // step T4: 400 before, on a 16,900 gate (8,500 now)
    expect(finale.endingBoss).toBe('grumblemaw');
    expect(finale.waves.at(-1)!.groups.filter(g => g.type === 'ram' || g.type === 'grumblemaw').map(g => [g.type, g.road, g.count]))
      .toEqual([['ram', 'west', 1], ['grumblemaw', 'east', 1]]);
  });

  it('has no stair to the gate: the siege ramp rises along the wall from the berm to the plateau, then a level landing', () => {
    const ground = CITADEL_FIVE.ground!;
    expect(groundHeight(ground, 800, 256)).toBe(48); // the berm at the ramp's foot
    expect(groundHeight(ground, 768, 256)).toBe(48);
    expect(groundHeight(ground, 648, 256)).toBe(72); // half way
    expect(groundHeight(ground, 528, 256)).toBe(96); // the top: the plateau's height
    expect(groundHeight(ground, 480, 256)).toBe(96); // the landing before the gate
    expect(groundHeight(ground, 480, 216)).toBe(96); // the gate's passage
    expect(groundHeight(ground, 400, 256)).toBe(48); // the berm west of the landing: open ground
    expect(groundHeight(ground, 928, 300)).toBe(-40); // the east end's ravine (from x 896, step T4)
    expect(groundHeight(ground, 864, 256)).toBe(48); // the east road's run along the berm
    expect(groundHeight(ground, 864, 296)).toBe(48); // the top of its ramp from the middle shelf
    expect(groundHeight(ground, 288, 60)).toBe(168); // the keep's ward
  });

  const cases: [string, Cell, string | undefined, number][] = [
    ['the berm west of the landing', { col: 12, row: 8 }, undefined, 0],
    ['the berm under the ramp', { col: 20, row: 9 }, undefined, 0],
    ['the siege ramp', { col: 19, row: 7 }, 'path', 6],
    ['the middle shelf between the roads\' ramps', { col: 14, row: 12 }, undefined, 0],
    ['the bank below the berm', { col: 5, row: 10 }, 'steep', 22.5],
    ['a wall spot over the siege ramp', { col: 20, row: 6 }, undefined, 0],
    ['the yard shelf', { col: 14, row: 1 }, undefined, 0],
    ['the east end\'s ravine', { col: 28, row: 9 }, 'ravine', 0],
  ];
  it.each(cases)('%s', (_, cell, block, rise) => {
    expect(terrainBlock(cell, CITADEL_FIVE)).toBe(block);
    expect(cellRise(CITADEL_FIVE.ground!, cell)).toBe(rise);
  });

  it('opens 143 cells: six wall spots, 37 on the yard shelf, 100 below the wall', () => {
    const cells = open(CITADEL_FIVE);
    // Step T4: 132 before; the low ground and the middle shelf's east end are free of the east road now.
    expect(cells.length).toBe(143);
    expect(rowsOf(cells)).toEqual({ 0: 4, 1: 4, 2: 4, 3: 15, 4: 10, 6: 6, 7: 14, 8: 14, 9: 24, 11: 9, 12: 24, 14: 15 });
  });
});

describe('the ram on tier five\'s siege ramp', () => {
  it('climbs the ramp to the gate: its ground rises from the berm to the plateau and never drops', () => {
    const ram = walker(1, 'west', 980, 'ram');
    const state = inWave([ram]);
    const heights: number[] = [];
    while (ram.distance < 1358 && state.tick < 60 * 120) {
      tick(state);
      heights.push(heightOf(state, ram));
    }
    expect(heights[0]).toBe(48);
    expect(heights.at(-1)).toBe(96);
    expect(heights.every((h, i) => i === 0 || h >= heights[i - 1])).toBe(true);
  });

  it('rolls back down the ramp when a window feathers it, and climbs again after', () => {
    const ram = walker(1, 'west', 1280, 'ram');
    const state = inWave([ram]);
    const top = heightOf(state, ram);
    expect(top).toBe(96);
    expect(shakeWindow(state, 0)).toEqual({ ok: true, hits: 1 });
    expect(ram.feathered).toBe(true);
    const start = ram.distance;
    let lowest = Infinity, least = top;
    while (ram.runTicksLeft! > 0) {
      tick(state);
      lowest = Math.min(lowest, ram.distance);
      least = Math.min(least, heightOf(state, ram));
    }
    expect(lowest).toBeLessThan(start - 25); // 31.5 px: the ram is slow
    expect(least).toBeLessThan(top);
    const back = ram.distance;
    for (let i = 0; i < 120; i++) tick(state);
    expect(ram.distance).toBeGreaterThan(back);
  });
});

describe('reach behind the wall on tier five', () => {
  it('every point of the yard road is in range of at least two towers; from the wall spots alone, at least one', () => {
    const state = createGame({ level: finale });
    state.gold = 100_000;
    const shelf = open(state.map).filter(c => c.row < 5);
    for (const cell of [...CITADEL_FIVE_WALL_SPOTS, ...shelf]) if (isBuildable(state, cell)) expect(buildTower(state, cell, 'musketeer').ok).toBe(true);
    const yard = yardOf(CITADEL_FIVE, 1360);
    expect(yard.length).toBe(301);
    expect(Math.min(...yard.map(p => reachers(state, p).length))).toBeGreaterThanOrEqual(2);
    const walls = createGame({ level: finale });
    walls.gold = 100_000;
    for (const spot of CITADEL_FIVE_WALL_SPOTS) buildTower(walls, spot, 'musketeer');
    expect(Math.min(...yard.map(p => reachers(walls, p).length))).toBeGreaterThanOrEqual(1);
  });

  it('fails when the wall spots are moved away and the yard shelf is closed', () => {
    const state = createGame({ level: finale });
    state.map = { ...CITADEL_FIVE, highSites: [{ col: 1, row: 6 }, { col: 28, row: 6 }] };
    state.gold = 100_000;
    for (const spot of state.map.highSites!) buildTower(state, spot, 'musketeer');
    expect(Math.min(...yardOf(CITADEL_FIVE, 1360).map(p => reachers(state, p).length))).toBe(0);
  });
});
