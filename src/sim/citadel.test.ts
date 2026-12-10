// The citadel's first tier (docs/SCOPE-v5.md, "The citadel, tier one", step
// C1): level 31's own board. Exact values from round four's plan
// (citadel_plan.py on branch citadel-stills) as the rules place them.
import { describe, expect, it } from 'vitest';
import { ACT_THREE_LEVELS } from './actThreeLevels';
import { KEEP_MARKER, parseProgress, serializeProgress } from './campaignProgress';
import { checkLevel } from './checkLevel';
import { CITADEL, CITADEL_GROUND_SITES, CITADEL_HIGH_SITES } from './citadel';
import { createGame } from './game';
import { cellCenter, isBuildableTerrain, nearestPathPoint, type Cell } from './grid';
import { KEEP_FIRST_LEVEL, KEEP_LEVELS } from './keepLevels';
import { isSiegeLevel } from './levelTypes';
import { LEVELS } from './levels';
import { levelMap, MAP_IDS, MAPS, pathLength, PASS, resolveMap, SIEGE_BOARDS } from './map';
import { roadIds } from './roads';
import { HIGH_GROUND_RANGE, TOWER_DEFS, TOWER_PATHS } from './towers';
import type { TowerType } from './types';

const [rent] = KEEP_LEVELS;
const key = ({ col, row }: Cell) => `${col},${row}`;
const round = (n: number) => Math.round(n * 100) / 100;

describe('the citadel board', () => {
  it('is level 31\'s board only; 32 to 34 are on tiers two to four, 35 stays on the Old Keep and 1 to 30 on their own maps', () => {
    expect(rent.id).toBe(KEEP_FIRST_LEVEL);
    expect(rent.map).toBe('citadel');
    expect(levelMap(rent)).toBe(CITADEL);
    expect(resolveMap('citadel')).toBe(CITADEL);
    expect(KEEP_LEVELS.slice(1).map(level => [level.id, levelMap(level).id])).toEqual([[32, 'citadel2'], [33, 'citadel3'], [34, 'citadel4'], [35, 'keep']]);
    expect([...LEVELS, ...ACT_THREE_LEVELS].some(level => SIEGE_BOARDS.includes(level.map))).toBe(false);
    // Free play's maps are the same three, and the citadel is not one of them.
    expect(MAP_IDS).toEqual(['meadow', 'switchback', 'riverbend']);
    expect(Object.keys(MAPS)).toEqual(['meadow', 'switchback', 'riverbend']);
  });

  it('has the road from the east edge over the bridge to the yard, one road named east', () => {
    expect(CITADEL.path[0]).toEqual({ x: 960, y: 424 });
    expect(CITADEL.path.at(-1)).toEqual({ x: 180, y: 34 });
    expect(CITADEL.path).toContainEqual({ x: 590, y: 222 });
    expect(CITADEL.path).toContainEqual({ x: 452, y: 104 });
    expect(round(pathLength(CITADEL))).toBe(1608.84);
    expect(roadIds(CITADEL)).toEqual(['east']);
    expect(CITADEL.otherRoads).toBeUndefined();
  });

  it('takes towers on its ten cells and nowhere else; four are high ground', () => {
    expect(CITADEL_HIGH_SITES.map(key)).toEqual(['12,6', '17,1', '29,6', '14,12']);
    expect(CITADEL_GROUND_SITES.map(key)).toEqual(['20,11', '19,8', '24,8', '28,14', '13,5', '16,2']);
    const open: string[] = [];
    for (let row = 0; row < 15; row++) for (let col = 0; col < 30; col++) if (isBuildableTerrain({ col, row }, CITADEL)) open.push(key({ col, row }));
    expect(open.sort()).toEqual([...CITADEL_HIGH_SITES, ...CITADEL_GROUND_SITES].map(key).sort());
    // Each cell's centre to the road's centreline.
    expect(Object.fromEntries(CITADEL.buildSites!.map(cell => [key(cell), round(nearestPathPoint(cellCenter(cell), CITADEL).distance)]))).toEqual({
      '12,6': 112.84, '17,1': 112.75, '29,6': 77.25, '14,12': 93.38,
      '20,11': 48, '19,8': 48, '24,8': 48, '28,14': 40, '13,5': 67.72, '16,2': 67.63,
    });
  });
});

describe('the citadel gate', () => {
  it('stands 1,324.84 px along the road, 284 px before its end, at the bridge\'s gate end', () => {
    const { gate } = createGame({ level: rent });
    expect(rent.gate.yardLength).toBe(284);
    expect(round(gate!.distance)).toBe(1324.84);
    expect([round(gate!.x), round(gate!.y)]).toEqual([451.64, 103.81]);
    expect(Math.hypot(gate!.x - 452, gate!.y - 104)).toBeLessThan(0.5);
    expect(gate).toMatchObject({ maxHp: rent.gate.maxHp, hp: rent.gate.maxHp, fallen: false });
  });

  it('is reached from four cells: the two bastions and the two wall-foot platforms', () => {
    const { gate, map } = createGame({ level: rent });
    const types = Object.keys(TOWER_DEFS) as TowerType[];
    const reach = (cell: Cell, range: (type: TowerType) => number) => {
      const c = cellCenter(cell);
      const d = Math.hypot(c.x - gate!.x, c.y - gate!.y);
      const high = map.highSites!.some(site => key(site) === key(cell)) ? HIGH_GROUND_RANGE : 1;
      return types.filter(type => d >= TOWER_DEFS[type].base.minRange && d <= range(type) * high);
    };
    const table = (range: (type: TowerType) => number) => Object.fromEntries(map.buildSites!.map(cell => [key(cell), reach(cell, range)])
      .filter(([, list]) => list.length));
    const all = ['musketeer', 'cannon', 'tarpit', 'longbow', 'mortar', 'firepot'];
    expect(table(type => TOWER_DEFS[type].base.range)).toEqual({
      '12,6': ['musketeer', 'longbow', 'mortar'], '17,1': ['longbow', 'mortar'], '13,5': all, '16,2': all,
    });
    expect(table(type => TOWER_DEFS[type].upgraded.range)).toEqual({
      '12,6': ['musketeer', 'longbow', 'mortar'], '17,1': ['musketeer', 'longbow', 'mortar'], '13,5': all, '16,2': all,
    });
    const third = (type: TowerType) => Math.max(TOWER_PATHS[type].A.range, TOWER_PATHS[type].B.range);
    expect(table(third)).toEqual({
      '12,6': ['musketeer', 'tarpit', 'longbow', 'mortar', 'firepot'], '17,1': ['musketeer', 'tarpit', 'longbow', 'mortar', 'firepot'],
      '13,5': all, '16,2': all,
    });
    // (17,1) to the gate: 121.89 px. The balance spike's 127.2 px measured to a gate placed with the old yard of 275 px.
    expect(round(Math.hypot(560 - gate!.x, 48 - gate!.y))).toBe(121.89);
  });
});

describe('the siege level check', () => {
  it('is true exactly for the levels with a gate, on a board with a gate', () => {
    expect(SIEGE_BOARDS).toEqual(['keep', 'citadel', 'citadel2', 'citadel3', 'citadel4']);
    for (const level of [...LEVELS, ...ACT_THREE_LEVELS]) expect(isSiegeLevel(level), String(level.id)).toBe(false);
    for (const level of KEEP_LEVELS) expect(isSiegeLevel(level), String(level.id)).toBe(true);
    expect(isSiegeLevel(createGame({ level: rent }))).toBe(true);
    expect(isSiegeLevel(createGame({ map: 'meadow' }))).toBe(false);
    expect(isSiegeLevel(undefined)).toBe(false);
  });

  it('refuses a gate off a siege board and a siege board without a gate', () => {
    const { gate, ...noGate } = rent;
    void gate;
    expect(checkLevel({ ...noGate }, { band: 'late', introduces: null }).failed).toEqual(['L7']);
    expect(checkLevel({ ...LEVELS[10], gate: rent.gate }, { band: 'late', introduces: null }).failed).toEqual(['L7']);
    expect(checkLevel({ ...rent, map: 'pass' }, { band: 'late', introduces: null }).failed).toEqual(['L7']);
    expect(PASS.id).toBe('pass');
  });
});

describe('level 31\'s saved stars', () => {
  it('stay on level 31 when a save from the Old Keep\'s level 31 loads', () => {
    const stars = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [i + 1, 3] as const));
    const saved = JSON.stringify({ v: 2, [KEEP_MARKER]: KEEP_FIRST_LEVEL, stars: { ...stars, 31: 3, 32: 2 } });
    const loaded = parseProgress(saved);
    expect(loaded[31]).toBe(3);
    expect(loaded[32]).toBe(2);
    expect(parseProgress(serializeProgress(loaded))).toEqual(loaded);
    // A save from before the Keep's numbers moved (its level 31 stored as 21) lands on 31 too.
    expect(parseProgress(JSON.stringify({ v: 2, stars: { ...Object.fromEntries(Array.from({ length: 20 }, (_, i) => [i + 1, 2])), 21: 3 } }))[31]).toBe(3);
  });
});
