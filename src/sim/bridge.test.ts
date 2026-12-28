// The toll-bridge town, levels 106 to 115 (docs/SCOPE-v5.md, "The Toll-Bridge
// Town", step 1): the board's cells and roads, the split each wave announces,
// the bots' pinned results and the difficulty line.
import { describe, expect, it } from 'vitest';
import { bridgeLineMisses, bridgeRow, bridgeRows, type BridgeRow } from './bridgeBalance';
import { beginnerCellOrder } from './bridgeBots';
import { BRIDGE_FIRST_LEVEL, BRIDGE_LAST_LEVEL, BRIDGE_LEVELS } from './bridgeLevels';
import {
  BRIDGE_FORD, BRIDGE_HOUSES, BRIDGE_NORTH, BRIDGE_RIVER, BRIDGE_SOUTH, BRIDGES, BRIDGETOWN, BRIDGETOWN_FORD, BRIDGETOWN_HOUSES,
  BRIDGETOWN_HOUSES_FORD, cellsOf,
} from './bridgetown';
import { createGame } from './game';
import { cellKey, terrainBlock, type Cell } from './grid';
import { trailCellOrder } from './headless';
import { levelMap, MAPS, PASS_GOAT_TRACK, resolveMap } from './map';
import { roadIds, roadLength, roadPath } from './roads';
import type { MapDef } from './types';
import { nextWavePreview } from './waves';

/** The board as text: `.` open, `=` road, `~` water, `H` landmark, row by row. */
function picture(map: MapDef): string[] {
  const rows: string[] = [];
  for (let row = 0; row < 15; row++) {
    let line = '';
    for (let col = 0; col < 30; col++) {
      const block = terrainBlock({ col, row }, map);
      line += block === undefined ? '.' : block === 'path' ? '=' : block === 'water' ? '~' : block === 'landmark' ? 'H' : '?';
    }
    rows.push(line);
  }
  return rows;
}

function count(map: MapDef, char: string): number {
  return picture(map).join('').split('').filter(c => c === char).length;
}

describe('the bridgetown board', () => {
  it('is a river down the middle, two bridge roads from the west edge and a town square on the far bank', () => {
    expect(resolveMap('bridgetown')).toBe(BRIDGETOWN);
    expect(BRIDGE_RIVER).toEqual({ x: 448, y: 0, width: 96, height: 480 });
    expect(BRIDGETOWN.water).toEqual([BRIDGE_RIVER]);
    expect(BRIDGETOWN.buildSites).toBeUndefined();
    expect(BRIDGETOWN.trees).toBeUndefined();
    expect(roadIds(BRIDGETOWN)).toEqual([BRIDGE_NORTH, BRIDGE_SOUTH]);
    expect(roadIds(BRIDGETOWN).map(id => roadLength(BRIDGETOWN, id))).toEqual([1104, 1104]);
    expect(roadPath(BRIDGETOWN, BRIDGE_NORTH).path).toEqual([{ x: 0, y: 96 }, { x: 800, y: 96 }, { x: 800, y: 240 }, { x: 960, y: 240 }]);
    expect(roadPath(BRIDGETOWN, BRIDGE_SOUTH).path).toEqual([{ x: 0, y: 384 }, { x: 800, y: 384 }, { x: 800, y: 240 }, { x: 960, y: 240 }]);
    expect(picture(BRIDGETOWN)).toEqual([
      '..............~~~.............',
      '..............~~~.............',
      '==========================....',
      '==========================....',
      '..............~~~.......==....',
      '..............~~~.......==..HH',
      '..............~~~.......======',
      '..............~~~.......======',
      '..............~~~.......======',
      '..............~~~.......==....',
      '..............~~~.......==....',
      '==========================....',
      '==========================....',
      '..............~~~.............',
      '..............~~~.............',
    ]);
    // Every cell that is not road, landmark or water is open ground.
    expect([count(BRIDGETOWN, '.'), count(BRIDGETOWN, '='), count(BRIDGETOWN, '~'), count(BRIDGETOWN, 'H')]).toEqual([285, 130, 33, 2]);
  });

  it('crosses the river by two bridges 288 px apart: a tower by one does not reach the other', () => {
    expect(BRIDGES.map(bridge => [bridge.road, bridge.from, bridge.to])).toEqual([
      [BRIDGE_NORTH, { x: 448, y: 96 }, { x: 544, y: 96 }],
      [BRIDGE_SOUTH, { x: 448, y: 384 }, { x: 544, y: 384 }],
    ]);
    for (const bridge of BRIDGES) {
      // Each bridge is on its road and over the river.
      expect(roadPath(BRIDGETOWN, bridge.road).path.some((p, i, path) => i > 0 && p.y === bridge.from.y && path[i - 1].y === bridge.from.y)).toBe(true);
      expect(bridge.from.x).toBe(BRIDGE_RIVER.x);
      expect(bridge.to.x).toBe(BRIDGE_RIVER.x + BRIDGE_RIVER.width);
    }
  });

  it('opens the ford straight across between the bridges, 144 px shorter', () => {
    expect(roadIds(BRIDGETOWN_FORD)).toEqual([BRIDGE_NORTH, BRIDGE_SOUTH, BRIDGE_FORD]);
    expect(roadLength(BRIDGETOWN_FORD, BRIDGE_FORD)).toBe(960);
    expect(roadPath(BRIDGETOWN_FORD, BRIDGE_FORD).path).toEqual([{ x: 0, y: 240 }, { x: 800, y: 240 }, { x: 960, y: 240 }]);
    expect(picture(BRIDGETOWN_FORD).slice(5, 10)).toEqual([
      '..............~~~.......==..HH',
      '==============================',
      '==============================',
      '==============================',
      '..............~~~.......==....',
    ]);
    expect([count(BRIDGETOWN_FORD, '.'), count(BRIDGETOWN_FORD, '='), count(BRIDGETOWN_FORD, '~')]).toEqual([222, 202, 24]);
  });

  it('builds six houses beside the bridges on the levels that ask, each on open ground', () => {
    expect(cellsOf(BRIDGE_HOUSES)).toHaveLength(32);
    for (const cell of cellsOf(BRIDGE_HOUSES)) {
      expect(terrainBlock(cell, BRIDGETOWN), `${cell.col},${cell.row}`).toBeUndefined();
      expect(terrainBlock(cell, BRIDGETOWN_HOUSES)).toBe('landmark');
    }
    expect(picture(BRIDGETOWN_HOUSES).slice(0, 5)).toEqual([
      '..............~~~HHH..........',
      '..............~~~HHH..........',
      '==========================....',
      '==========================....',
      '............HH~~~HHH....==....',
    ]);
    expect([count(BRIDGETOWN_HOUSES, '.'), count(BRIDGETOWN_HOUSES, 'H')]).toEqual([253, 34]);
    expect([count(BRIDGETOWN_HOUSES_FORD, '.'), count(BRIDGETOWN_HOUSES_FORD, 'H'), count(BRIDGETOWN_HOUSES_FORD, '=')]).toEqual([190, 34, 202]);
  });
});

describe('the ten levels', () => {
  it('are 106 to 115 on the bridgetown board, with the full kit and no feat or taxes', () => {
    expect(BRIDGE_LEVELS.map(level => level.id)).toEqual([106, 107, 108, 109, 110, 111, 112, 113, 114, 115]);
    expect([BRIDGE_FIRST_LEVEL, BRIDGE_LAST_LEVEL]).toEqual([106, 115]);
    for (const level of BRIDGE_LEVELS) {
      expect(level.map).toBe('bridgetown');
      expect(level.feat).toBeUndefined();
      expect(level.taxes).toBeUndefined();
      expect(level.treePrice).toBeUndefined();
    }
  });

  it('name a road for every group, so every wave preview says how the wave splits', () => {
    for (const level of BRIDGE_LEVELS) {
      const roads = roadIds(levelMap(level));
      for (const wave of level.waves) for (const group of wave.groups) expect(roads).toContain(group.road);
    }
    const state = createGame({ level: BRIDGE_LEVELS[0] });
    expect(nextWavePreview(state)).toEqual([{ type: 'goblin', count: 20, road: BRIDGE_NORTH }]);
  });

  it('play on the board their roads and houses ask for', () => {
    expect(BRIDGE_LEVELS.map(level => {
      const map = levelMap(level);
      return map === BRIDGETOWN ? 'bridges' : map === BRIDGETOWN_FORD ? 'ford' : map === BRIDGETOWN_HOUSES ? 'houses' : map === BRIDGETOWN_HOUSES_FORD ? 'houses+ford' : '?';
    })).toEqual(['bridges', 'bridges', 'bridges', 'bridges', 'houses', 'ford', 'houses+ford', 'bridges', 'houses+ford', 'houses+ford']);
  });

  it('send nearly everything over one bridge on 106 and end with a Grumblefoot on each bridge on 115', () => {
    const split = (id: number) => {
      const out: Record<string, number> = {};
      for (const wave of BRIDGE_LEVELS.find(level => level.id === id)!.waves) for (const group of wave.groups) out[group.road!] = (out[group.road!] ?? 0) + group.count;
      return out;
    };
    expect(split(106)).toEqual({ North: 160, South: 24 });
    expect(split(108)).toEqual({ North: 77, South: 77 });
    const last = BRIDGE_LEVELS.at(-1)!.waves.at(-1)!;
    expect(last.groups.filter(group => group.type === 'boss').map(group => group.road)).toEqual([BRIDGE_NORTH, BRIDGE_SOUTH]);
  });
});

describe('the bots on the bridges', () => {
  it('leave Beginner its usual cell order on every other board', () => {
    for (const map of [MAPS.meadow, MAPS.riverbend, PASS_GOAT_TRACK]) {
      const state = createGame({ map });
      expect(beginnerCellOrder(state)).toBe(trailCellOrder(state.map));
    }
  });

  it('send Beginner to the road that needs towers most', () => {
    const keys = (cells: readonly Cell[]) => cells.slice(0, 3).map(cellKey);
    // 107's first wave comes all by the South bridge.
    const state = createGame({ level: BRIDGE_LEVELS[1] });
    const south = keys(beginnerCellOrder(state));
    expect(south.every(key => Math.floor(key / 30) >= 9)).toBe(true);
    // 106's first wave comes all by the North bridge.
    const north = keys(beginnerCellOrder(createGame({ level: BRIDGE_LEVELS[0] })));
    expect(north.every(key => Math.floor(key / 30) <= 7)).toBe(true);
  });

  // Good, Person and Beginner, each as stars/lives (npm run sim prints the same rows).
  const PINNED: readonly (readonly [number, string, string, string])[] = [
    [106, '3/20', '3/20', '2/17'],
    [107, '3/18', '3/20', '3/18'],
    [108, '3/20', '3/20', '1/10'],
    [109, '3/18', '3/18', '1/7'],
    [110, '3/18', '3/18', '0/0'],
    [111, '3/19', '3/20', '0/0'],
    [112, '3/19', '3/18', '0/0'],
    [113, '3/19', '3/18', '0/0'],
    [114, '3/18', '2/17', '0/0'],
    [115, '3/19', '2/15', '0/0'],
  ];
  const score = (r: BridgeRow['good']) => `${r.stars}/${r.lives}`;
  let rows: BridgeRow[];

  it('hold the pinned rows and the difficulty line', () => {
    rows = bridgeRows();
    expect(rows.map(row => [row.id, score(row.good), score(row.person), score(row.beginner)])).toEqual(PINNED);
    expect(rows.every(row => row.refused === 0)).toBe(true);
    expect(bridgeLineMisses(rows)).toEqual([]);
  });

  it('give the same result on a rerun', () => {
    expect(bridgeRow(BRIDGE_LEVELS[9])).toEqual(rows[9]);
    expect(bridgeRow(BRIDGE_LEVELS[0])).toEqual(rows[0]);
  });

  it('report a miss when the line does not hold', () => {
    const row = (id: number, good: number, person: number, beginner: number): BridgeRow => ({
      id, refused: 0,
      good: { stars: good >= 18 ? 3 : 2, lives: good },
      person: { stars: person >= 18 ? 3 : person >= 12 ? 2 : person > 0 ? 1 : 0, lives: person },
      beginner: { stars: beginner >= 18 ? 3 : beginner >= 12 ? 2 : beginner > 0 ? 1 : 0, lives: beginner },
    });
    expect(bridgeLineMisses([row(106, 20, 14, 5), row(107, 17, 17, 0), row(108, 20, 11, 3)])).toEqual([
      '107: Good 2 stars', '107: Person lives rise 14 to 17', '107: Beginner loses', '108: Person 1 stars',
    ]);
  });
});
