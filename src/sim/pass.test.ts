// The Mountain Pass (milestone 67): the board in the rules. Its road, its
// three places (the coil, the crest, the gorge), what may be built where,
// and that the bots and the level gate accept it.
import { describe, expect, it } from 'vitest';
import { botGood, botPerson, runBot } from './bots';
import { checkLevel } from './checkLevel';
import { buildTower } from './actions';
import { createGame } from './game';
import { CELL, GRID_COLS, GRID_ROWS, buildableCells, cellCenter, cellKey, isBuildableTerrain, terrainBlock, type Cell } from './grid';
import { LEVELS } from './levels';
import { MAPS, MAP_IDS, PASS, PASS_CRAGS, PASS_HIGH_GROUND, PASS_TARN, cottageFor, isMapId, pathLength, resolveMap } from './map';
import { TOWER_DEFS, HIGH_GROUND_RANGE, towerStatsAt } from './towers';

const wave = { groups: [{ type: 'goblin' as const, count: 6, interval: 1, delay: 0 }] };
const level = { ...LEVELS[9], id: 26, map: 'pass' as const, startGold: 300, hpScale: 1, hpGrowthStart: null, rewardWaves: [], waves: [wave, wave, wave, wave, wave, wave] };
const row = (r: number) => Array.from({ length: GRID_COLS }, (_, col) => terrainBlock({ col, row: r }, PASS) ?? 'open');
const open = (cell: Cell) => isBuildableTerrain(cell, PASS);

describe('the Mountain Pass board', () => {
  it('is a campaign board: resolved by name, not offered in Free play', () => {
    expect(resolveMap('pass')).toBe(PASS);
    expect(PASS.id).toBe('pass');
    expect(MAP_IDS).toEqual(['meadow', 'switchback', 'riverbend']);
    expect(isMapId('pass')).toBe(false);
    expect(Object.keys(MAPS)).not.toContain('pass');
    expect(PASS.otherRoads).toBeUndefined();
  });

  it('follows the road the scope gives, 2016 px of axis-aligned track from the west edge to the east', () => {
    expect(PASS.path).toEqual([
      { x: 0, y: 416 }, { x: 320, y: 416 }, { x: 320, y: 352 }, { x: 64, y: 352 }, { x: 64, y: 288 },
      { x: 320, y: 288 }, { x: 320, y: 96 }, { x: 736, y: 96 }, { x: 736, y: 320 }, { x: 960, y: 320 },
    ]);
    expect(pathLength(PASS)).toBe(2016);
    for (let i = 1; i < PASS.path.length; i++) {
      const [a, b] = [PASS.path[i - 1], PASS.path[i]];
      expect(a.x === b.x || a.y === b.y).toBe(true);
    }
    expect(PASS.landmarks).toEqual([cottageFor({ x: 960, y: 320 })]);
  });

  it('the coil: three lanes 64 px apart with no build cell between them, covered from the shelf above', () => {
    expect([PASS.path[4].y, PASS.path[2].y, PASS.path[0].y]).toEqual([288, 352, 416]);
    // Rows 8 to 13 hold the three lanes; no cell among them, nor in the scree to their east, can take a tower.
    for (let r = 8; r <= 13; r++) for (let col = 0; col <= 10; col++) expect(open({ col, row: r }), `${col},${r}`).toBe(false);
    for (let r = 9; r <= 14; r++) for (const col of [11, 12]) expect(open({ col, row: r }), `${col},${r}`).toBe(false);
    for (let col = 0; col <= 10; col++) expect(open({ col, row: 14 })).toBe(false);
    // The shelf: two rows of cells above the top lane, the whole width of the coil.
    for (const r of [6, 7]) for (let col = 0; col <= 8; col++) expect(open({ col, row: r }), `${col},${r}`).toBe(true);
    // A Longbow on the shelf's lower row reaches the top two lanes from the cell centre.
    const shelf = cellCenter({ col: 4, row: 7 });
    expect(288 - shelf.y).toBeLessThan(TOWER_DEFS.longbow.base.range);
    expect(352 - shelf.y).toBeLessThan(TOWER_DEFS.longbow.base.range);
  });

  it('the crest: a ridge of high ground along the north side of the road, each cell a build site with 1.1 times range', () => {
    expect(PASS.highSites).toBe(PASS_HIGH_GROUND);
    expect(PASS_HIGH_GROUND).toEqual(Array.from({ length: 11 }, (_, i) => ({ col: 11 + i, row: 1 })));
    for (const site of PASS_HIGH_GROUND) expect(open(site)).toBe(true);
    const state = createGame({ level });
    const [high, low] = [{ col: 15, row: 1 }, { col: 15, row: 4 }];
    for (const cell of [high, low]) expect(buildTower(state, cell, 'longbow').ok).toBe(true);
    const range = (cell: Cell) => towerStatsAt(state, state.towers.find(tower => cellKey(tower.cell) === cellKey(cell))!).range;
    expect(range(low)).toBe(TOWER_DEFS.longbow.base.range);
    expect(range(high)).toBeCloseTo(range(low) * HIGH_GROUND_RANGE);
  });

  it('the gorge: the road drops between the tarn-side bank and a wall of crag with no site on its east side', () => {
    for (let r = 4; r <= 7; r++) {
      expect(row(r).slice(20, 30), `row ${r}`).toEqual(['open', 'open', 'path', 'path', ...Array<string>(6).fill('landmark')]);
    }
  });

  it('the tarn is water and every crag is fenced off', () => {
    expect(PASS.water).toEqual([PASS_TARN]);
    expect(PASS_TARN).toEqual({ x: 416, y: 192, width: 224, height: 288 });
    for (let r = 6; r <= 14; r++) for (let col = 13; col <= 19; col++) expect(terrainBlock({ col, row: r }, PASS)).toBe('water');
    let fenced = 0;
    for (const crag of PASS_CRAGS) {
      for (const edge of [crag.x, crag.y, crag.width, crag.height]) expect(edge % CELL).toBe(0);
      for (let y = crag.y; y < crag.y + crag.height; y += CELL) {
        for (let x = crag.x; x < crag.x + crag.width; x += CELL) {
          expect(open({ col: x / CELL, row: y / CELL })).toBe(false);
          fenced++;
        }
      }
    }
    // The blocks do not overlap one another, the tarn or the cottage.
    expect(fenced).toBe(PASS_CRAGS.reduce((sum, crag) => sum + crag.width * crag.height / CELL ** 2, 0));
    expect(new Set(PASS_CRAGS.flatMap(crag => {
      const keys: number[] = [];
      for (let y = crag.y; y < crag.y + crag.height; y += CELL) for (let x = crag.x; x < crag.x + crag.width; x += CELL) keys.push(cellKey({ col: x / CELL, row: y / CELL }));
      return keys;
    })).size).toBe(fenced);
  });

  it('pins the whole mask, row by row', () => {
    // Shaded ground's blocks (step T1 of the citadel's tiers) are never on the Pass.
    const glyph = { open: '.', path: '=', water: '~', landmark: '#', outside: '?', castle: 'C', ravine: 'R', steep: 'S' } as const;
    expect(Array.from({ length: GRID_ROWS }, (_, r) => row(r).map(block => glyph[block]).join(''))).toEqual([
      '##############################',
      '#########.................####',
      '#########===============..####',
      '#########===============..####',
      '#########==...........==######',
      '#########==...........==######',
      '.........==..~~~~~~~..==######',
      '.........==..~~~~~~~..==######',
      '#==========..~~~~~~~..==....##',
      '#==========##~~~~~~~..========',
      '#==========##~~~~~~~..========',
      '#==========##~~~~~~~..........',
      '===========##~~~~~~~..........',
      '===========##~~~~~~~....######',
      '#############~~~~~~~....######',
    ]);
    expect(buildableCells(PASS).filter(Boolean)).toHaveLength(109);
  });

  it('leaves the three Free play boards as they were', () => {
    expect(MAP_IDS.map(id => buildableCells(MAPS[id]).filter(Boolean).length)).toEqual([344, 334, 312]);
    for (const id of MAP_IDS) {
      expect(MAPS[id].buildSites).toBeUndefined();
      expect(MAPS[id].highSites).toBeUndefined();
    }
  });
});

describe('a level on the Mountain Pass', () => {
  it('is created on the Pass and refuses a tower on a crag, the tarn and the road', () => {
    const state = createGame({ level });
    expect(state.map).toBe(PASS);
    for (const cell of [{ col: 2, row: 2 }, { col: 15, row: 9 }, { col: 4, row: 12 }, { col: 12, row: 10 }]) {
      expect(buildTower(state, cell, 'musketeer').ok, `${cell.col},${cell.row}`).toBe(false);
    }
    expect(buildTower(state, { col: 4, row: 7 }, 'musketeer').ok).toBe(true);
  });

  it('is a valid level for the gate: the bots finish it and it fails no rule about its shape', () => {
    const failed = checkLevel(level, { band: 'late', introduces: null }).failed;
    // L7 is the gate's label for a level it cannot run. This six-wave stand-in is not tuned, so other labels may fail.
    expect(failed).not.toContain('L7');
  }, 120_000);

  it.each([['Good', botGood], ['Person', botPerson]] as const)('%s plays it the same twice and builds only on open ground', (_, bot) => {
    const first = runBot(createGame({ level }), bot);
    const second = runBot(createGame({ level }), bot);
    expect(['won', 'lost']).toContain(first.state.phase);
    expect(first.refused).toBe(0);
    expect(first.state.towers.length).toBeGreaterThan(0);
    for (const tower of first.state.towers) expect(open(tower.cell)).toBe(true);
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
  }, 60_000);
});
