// The citadel's second tier, level 32 (docs/SCOPE-v5.md, "The citadel, tiers
// two to five, batch one", step T1): where a tower may stand on shaped ground,
// the board's road and gate, and the reach behind the wall. Exact values.
import { describe, expect, it } from 'vitest';
import { buildTower } from './actions';
import {
  CITADEL_TWO, CITADEL_TWO_GATE, CITADEL_TWO_GROUND, CITADEL_TWO_WALL_SPOTS,
} from './citadelTwo';
import { createGame } from './game';
import { buildableCells, CELL, cellCenter, cellFromKey, isBuildableTerrain, terrainBlock, type Cell } from './grid';
import { KEEP_LEVELS } from './keepLevels';
import { levelMap, pathLength, positionAlongPath, resolveMap } from './map';
import { roadIds } from './roads';
import { cellRise, groundBlock, groundHeight, STEEP_RISE } from './shapedGround';
import { HIGH_GROUND_RANGE, TOWER_DEFS, towerStatsAt } from './towers';

const beds = KEEP_LEVELS[1];
const key = ({ col, row }: Cell) => `${col},${row}`;
const ground = CITADEL_TWO_GROUND;

describe('the citadel\'s tier two board', () => {
  it('is level 32\'s board, with one road named west from the west edge to the keep\'s door', () => {
    expect(beds.id).toBe(32);
    expect(beds.map).toBe('citadel2');
    expect(levelMap(beds)).toBe(CITADEL_TWO);
    expect(resolveMap('citadel2')).toBe(CITADEL_TWO);
    expect(CITADEL_TWO.path[0]).toEqual({ x: 0, y: 352 });
    expect(CITADEL_TWO.path.at(-1)).toEqual({ x: 464, y: 64 });
    expect(pathLength(CITADEL_TWO)).toBe(976);
    expect(roadIds(CITADEL_TWO)).toEqual(['west']);
    // Free placement: no list of build cells; the wall's spots are its only high ground.
    expect(CITADEL_TWO.buildSites).toBeUndefined();
    expect(CITADEL_TWO.highSites!.map(key)).toEqual(['13,3', '16,3', '19,3', '22,3']);
  });

  it('puts the gate on the wall at (576, 112), 816 px in, with a 160 px yard behind it', () => {
    const { gate } = createGame({ level: beds });
    expect(beds.gate.yardLength).toBe(160);
    expect(gate!.distance).toBe(816);
    expect({ x: gate!.x, y: gate!.y }).toEqual(CITADEL_TWO_GATE);
  });
});

describe('the ground\'s heights', () => {
  it('steps from the low ground to the castle\'s plateau', () => {
    const at = (x: number, y: number) => groundHeight(ground, x, y);
    expect(at(100, 470)).toBe(1.25); // the low ground, rising 8 px over 64 toward the bank
    expect(at(100, 400)).toBe(16); // the bank up to the middle shelf, half way
    expect(at(100, 300)).toBe(24); // the middle shelf
    expect(at(100, 240)).toBe(36); // the bank up to the berm, half way
    expect(at(100, 160)).toBe(48); // the berm at the wall's foot
    expect(at(100, 60)).toBe(96); // the plateau inside the wall
    expect(at(832, 300)).toBe(-40); // the ravine's floor
    expect(at(576, 256)).toBe(36); // the road's ramp onto the berm, half way
    expect(at(576, 168)).toBe(72); // the stair to the gate, half way
    expect(at(100, 600)).toBe(0); // past the board's south edge the low ground is level
  });
});

describe('where a tower may stand', () => {
  // Each case: the cell, why it is refused (undefined: a tower may stand), and how far its ground rises across it.
  const cases: [string, Cell, string | undefined, number][] = [
    ['a cell on the berm shelf', { col: 10, row: 5 }, undefined, 0],
    ['a cell on the berm at the wall\'s foot', { col: 14, row: 4 }, undefined, 0],
    ['a cell on the middle shelf', { col: 10, row: 8 }, undefined, 0],
    ['a cell on the low ground\'s gentle slope', { col: 10, row: 13 }, undefined, 3.75],
    ['a cell on the steep bank below the berm', { col: 10, row: 7 }, 'steep', 22.5],
    ['a cell on the steep bank below the middle shelf', { col: 10, row: 12 }, 'steep', 15],
    ['a cell in the ravine', { col: 25, row: 9 }, 'ravine', 0],
    ['a cell on the ravine\'s west lip', { col: 24, row: 9 }, undefined, 0],
    ['a cell on the ravine\'s east lip', { col: 27, row: 9 }, undefined, 0],
    ['a cell 48 px from the road\'s edge', { col: 10, row: 9 }, undefined, 0],
    ['a cell on the road\'s edge (16 px from its centre)', { col: 10, row: 10 }, 'path', 0],
    ['a cell beside the ramp onto the berm', { col: 16, row: 8 }, undefined, 0],
    ['a wall spot beside the gate', { col: 16, row: 3 }, undefined, 0],
    ['a wall spot further along the wall', { col: 22, row: 3 }, undefined, 0],
    ['the wall walk between two spots', { col: 15, row: 3 }, 'castle', 0],
    ['the gate\'s passage', { col: 17, row: 3 }, 'path', 0],
    ['inside the yard, off its road', { col: 10, row: 1 }, 'castle', 0],
    ['inside the yard, on its road', { col: 16, row: 1 }, 'path', 0],
  ];
  it.each(cases)('%s', (_, cell, block, rise) => {
    expect(terrainBlock(cell, CITADEL_TWO)).toBe(block);
    expect(isBuildableTerrain(cell, CITADEL_TWO)).toBe(block === undefined);
    expect(cellRise(ground, cell)).toBe(rise);
  });

  it('refuses a slope by its rise across the cell, over 8 px', () => {
    expect(STEEP_RISE).toBe(8);
    const steep = { ...ground, patches: [{ kind: 'slope' as const, poly: [{ x: 0, y: 0 }, { x: 960, y: 0 }, { x: 960, y: 480 }, { x: 0, y: 480 }], from: { x: 0, y: 0 }, to: { x: 30, y: 0 }, h0: 0, h1: 8.1 }], castle: [] };
    const gentle = { ...steep, patches: [{ ...steep.patches[0], h1: 8 }] };
    expect(groundBlock(steep, { col: 0, row: 5 })).toBe(undefined); // samples at x 1, 16, 31 rise 8.1 * 29 / 30 = 7.83
    expect(groundBlock({ ...steep, patches: [{ ...steep.patches[0], from: { x: 1, y: 0 }, to: { x: 31, y: 0 } }] }, { col: 0, row: 5 })).toBe('steep');
    expect(groundBlock({ ...gentle, patches: [{ ...gentle.patches[0], from: { x: 1, y: 0 }, to: { x: 31, y: 0 } }] }, { col: 0, row: 5 })).toBe(undefined);
  });

  it('builds on a shelf and on a wall spot, and refuses the bank, the ravine and the yard', () => {
    const state = createGame({ level: beds });
    state.gold = 10_000;
    expect(buildTower(state, { col: 10, row: 5 }, 'musketeer').ok).toBe(true);
    expect(buildTower(state, { col: 16, row: 3 }, 'musketeer').ok).toBe(true);
    expect(buildTower(state, { col: 10, row: 7 }, 'musketeer')).toEqual({ ok: false, reason: 'not-buildable' });
    expect(buildTower(state, { col: 25, row: 9 }, 'musketeer')).toEqual({ ok: false, reason: 'not-buildable' });
    expect(buildTower(state, { col: 10, row: 1 }, 'musketeer')).toEqual({ ok: false, reason: 'not-buildable' });
    // The wall spot has the high ground's range; the shelf does not.
    const shelf = state.towers.find(t => key(t.cell) === '10,5')!, spot = state.towers.find(t => key(t.cell) === '16,3')!;
    expect(towerStatsAt(state, shelf).range).toBe(110);
    expect(towerStatsAt(state, spot).range).toBe(110 * HIGH_GROUND_RANGE);
  });

  it('opens 210 cells: the four wall spots and 206 on the three shelves', () => {
    const open = buildableCells(CITADEL_TWO).flatMap((ok, k) => ok ? [cellFromKey(k)] : []);
    expect(open.length).toBe(210);
    const rows = Object.fromEntries([...new Set(open.map(c => c.row))].map(row => [row, open.filter(c => c.row === row).length]));
    // Rows 7 and 12 are the steep banks; the road takes rows 10 and 11 west of its turn and columns 17 and 18 north of it;
    // the ravine takes columns 25 and 26 from row 5 down.
    expect(rows).toEqual({ 3: 4, 4: 28, 5: 26, 6: 26, 8: 26, 9: 26, 10: 9, 11: 9, 13: 28, 14: 28 });
    for (const spot of CITADEL_TWO_WALL_SPOTS) expect(open).toContainEqual(spot);
  });
});

describe('reach behind the wall', () => {
  // Every point of the yard road, 1 px apart, from the gate to the keep's door.
  const yard = Array.from({ length: 161 }, (_, i) => positionAlongPath(CITADEL_TWO, 816 + i));
  const reachers = (state: ReturnType<typeof createGame>, p: { x: number; y: number }) =>
    state.towers.filter(t => {
      const c = cellCenter(t.cell);
      return Math.hypot(c.x - p.x, c.y - p.y) <= towerStatsAt(state, t).range;
    });

  it('has every point of the yard road in range of at least two Musketeers on the wall spots, and of one on open ground', () => {
    const walls = createGame({ level: beds });
    walls.gold = 10_000;
    for (const spot of CITADEL_TWO_WALL_SPOTS) expect(buildTower(walls, spot, 'musketeer').ok).toBe(true);
    const fewest = Math.min(...yard.map(p => reachers(walls, p).length));
    expect(fewest).toBe(2);
    // Open ground at the wall's foot, outside the wall: each point of the yard is in range of at least one tower there.
    const outside = createGame({ level: beds });
    outside.gold = 10_000;
    const foot = buildableCells(CITADEL_TWO).flatMap((ok, k) => ok && cellFromKey(k).row === 4 ? [cellFromKey(k)] : []);
    for (const cell of foot) expect(buildTower(outside, cell, 'musketeer').ok).toBe(true);
    expect(Math.min(...yard.map(p => reachers(outside, p).length))).toBeGreaterThanOrEqual(1);
    // Together, as the scope's test puts it: every point in range of at least two towers.
    const both = createGame({ level: beds });
    both.gold = 10_000;
    for (const cell of [...CITADEL_TWO_WALL_SPOTS, ...foot]) expect(buildTower(both, cell, 'musketeer').ok).toBe(true);
    expect(Math.min(...yard.map(p => reachers(both, p).length))).toBeGreaterThanOrEqual(2);
  });

  it('fails when the wall spots are moved away from the yard', () => {
    const far = { ...CITADEL_TWO, highSites: [{ col: 4, row: 3 }, { col: 27, row: 3 }] };
    const state = createGame({ level: beds });
    state.map = far;
    state.gold = 10_000;
    for (const spot of far.highSites) expect(buildTower(state, spot, 'musketeer').ok).toBe(true);
    expect(Math.min(...yard.map(p => reachers(state, p).length))).toBe(0);
  });

  it('uses the Musketeer\'s first range, 110 px, 121 on a wall spot', () => {
    expect(TOWER_DEFS.musketeer.base.range).toBe(110);
    expect(CELL).toBe(32);
  });
});
