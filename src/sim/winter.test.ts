// Hard Winter, levels 76 to 85 (docs/SCOPE-v5.md "Hard Winter", step 1):
// the ice rule with exact values, each winter board's cells, the shortcut
// across the ice, and the bots' pinned rows against the difficulty line.
import { describe, expect, it } from 'vitest';
import { buildTower } from './actions';
import { botGood, runBot } from './bots';
import { createGame, startWave, tick } from './game';
import { isBuildableTerrain, terrainBlock, type Cell } from './grid';
import { levelMap, MAPS, PASS, PASS_TARN, pathLength, RIVER } from './map';
import { roadIds, roadLength } from './roads';
import type { MapDef } from './types';
import { isWinterBoard, onIce, WINTER_BOARDS, WINTER_ICE_ROAD, WINTER_PLANS, winterMap } from './winter';
import { winterLine, winterMisses, winterRows } from './winterBalance';
import { WINTER_FIRST_LEVEL, WINTER_LAST_LEVEL, WINTER_LEVELS } from './winterLevels';

const BASES: Readonly<Record<string, MapDef>> = { meadow: MAPS.meadow, switchback: MAPS.switchback, riverbend: MAPS.riverbend, pass: PASS };
const level = (id: number) => WINTER_LEVELS.find(entry => entry.id === id)!;
/** A river cell under Riverbend's arch: water on the old board, ice in winter. */
const RIVER_CELL: Cell = { col: 14, row: 10 };

function census(map: MapDef) {
  const count: Record<string, number> = {};
  let ice = 0, iceOpen = 0;
  for (let row = 0; row < 15; row++) for (let col = 0; col < 30; col++) {
    const block = terrainBlock({ col, row }, map) ?? 'open';
    count[block] = (count[block] ?? 0) + 1;
    if (onIce({ col, row }, map)) {
      ice++;
      if (block === 'open') iceOpen++;
    }
  }
  return { ...count, ice, iceOpen };
}

describe('the winter boards', () => {
  it('keep each old board\'s id, road, landmarks, crags and high ground, with its water as ice', () => {
    expect(WINTER_BOARDS).toEqual(['meadow', 'switchback', 'riverbend', 'pass']);
    for (const id of WINTER_BOARDS) {
      const base = BASES[id], winter = winterMap(base, false);
      expect(winter).not.toBe(base);
      expect(winter.id).toBe(id);
      expect(winter.path).toBe(base.path);
      expect(winter.landmarks).toBe(base.landmarks);
      expect(winter.buildSites).toBe(base.buildSites);
      expect(winter.highSites).toBe(base.highSites);
      expect(winter.water).toBeUndefined();
      expect(winter.otherRoads).toBeUndefined();
      expect(winter.trees).toBeUndefined();
      // The same object every time, so the grid's masks are made once.
      expect(winterMap(base, false)).toBe(winter);
      expect(winterMap(base, true)).toBe(winterMap(base, true));
    }
    expect(winterMap(MAPS.riverbend, false).ice).toEqual([RIVER]);
    expect(winterMap(PASS, false).ice).toEqual([PASS_TARN]);
    expect(winterMap(MAPS.meadow, false).ice).toEqual([{ x: 96, y: 320, width: 224, height: 128 }]);
    expect(winterMap(MAPS.switchback, false).ice).toEqual([{ x: 64, y: 320, width: 192, height: 128 }]);
    expect(isWinterBoard('wood')).toBe(false);
    expect(() => winterMap({ ...MAPS.meadow, id: 'wood' }, false)).toThrow(RangeError);
  });

  it('leave the old boards as they were', () => {
    expect(MAPS.riverbend.water).toEqual([RIVER]);
    expect(PASS.water).toEqual([PASS_TARN]);
    for (const base of Object.values(BASES)) {
      expect(base.ice).toBeUndefined();
      expect(base.otherRoads).toBeUndefined();
    }
    expect(terrainBlock(RIVER_CELL, MAPS.riverbend)).toBe('water');
  });

  it('count each board\'s cells: no water, and every ice cell off the road open', () => {
    // Closed shortcut: road strip, landmarks (the cottage; the Pass's crags too) and open ground; all the ice is open.
    expect(census(winterMap(MAPS.meadow, false))).toEqual({ open: 344, path: 104, landmark: 2, ice: 28, iceOpen: 28 });
    expect(census(winterMap(MAPS.switchback, false))).toEqual({ open: 334, path: 114, landmark: 2, ice: 24, iceOpen: 24 });
    expect(census(winterMap(MAPS.riverbend, false))).toEqual({ open: 352, path: 96, landmark: 2, ice: 40, iceOpen: 40 });
    expect(census(winterMap(PASS, false))).toEqual({ open: 172, path: 126, landmark: 152, ice: 63, iceOpen: 63 });
    // Open shortcut: its strip takes cells, on the ice and off it.
    expect(census(winterMap(MAPS.meadow, true))).toEqual({ open: 320, path: 128, landmark: 2, ice: 28, iceOpen: 14 });
    expect(census(winterMap(MAPS.switchback, true))).toEqual({ open: 302, path: 146, landmark: 2, ice: 24, iceOpen: 12 });
    expect(census(winterMap(MAPS.riverbend, true))).toEqual({ open: 308, path: 140, landmark: 2, ice: 40, iceOpen: 32 });
    expect(census(winterMap(PASS, true))).toEqual({ open: 146, path: 152, landmark: 152, ice: 63, iceOpen: 41 });
    // The old boards' water, for comparison: 40 river cells and 63 tarn cells refused.
    expect(census(MAPS.riverbend)).toMatchObject({ water: 40, ice: 0 });
    expect(census(PASS)).toMatchObject({ water: 63, ice: 0 });
  });

  it('lay each shortcut from the board\'s edge across the ice to the main road, shorter than the main road', () => {
    const lengths = WINTER_BOARDS.map(id => {
      const open = winterMap(BASES[id], true);
      expect(roadIds(open)).toEqual([undefined, WINTER_ICE_ROAD]);
      expect(open.otherRoads).toEqual([{ id: WINTER_ICE_ROAD, ...WINTER_PLANS[id].shortcut }]);
      const start = WINTER_PLANS[id].shortcut.approach[0];
      expect(start.x === 0 || start.y === 480).toBe(true);
      return [pathLength(open), roadLength(open, WINTER_ICE_ROAD)];
    });
    expect(lengths).toEqual([[1584, 1152], [1728, 960], [1536, 1024], [2016, 592]]);
  });
});

describe('the ice rule', () => {
  it('builds on frozen water at the tower\'s own price, where the old board refuses water', () => {
    const state = createGame({ level: level(78) });
    expect(state.map).toBe(winterMap(MAPS.riverbend, false));
    expect(state.gold).toBe(240);
    expect(onIce(RIVER_CELL, state.map)).toBe(true);
    expect(isBuildableTerrain(RIVER_CELL, state.map)).toBe(true);
    expect(buildTower(state, RIVER_CELL, 'musketeer')).toMatchObject({ ok: true, gold: 190 });
    expect(state.towers.map(t => [t.cell, t.spent])).toEqual([[RIVER_CELL, 50]]);
    expect(state.felled).toBeUndefined();

    const summer = createGame({ level: { ...level(78), winter: false } });
    expect(summer.map).toBe(MAPS.riverbend);
    expect(buildTower(summer, RIVER_CELL, 'musketeer')).toEqual({ ok: false, reason: 'water' });
    expect(summer.gold).toBe(240);
  });

  it('gives the shortcut\'s strip to the road only on a level that sends a group by it', () => {
    // Meadow's pond cell (5,12) lies under the shortcut.
    const pond: Cell = { col: 5, row: 12 };
    const closed = createGame({ level: level(76) }), open = createGame({ level: level(79) });
    expect(closed.map.otherRoads).toBeUndefined();
    expect(terrainBlock(pond, closed.map)).toBeUndefined();
    expect(buildTower(closed, pond, 'longbow')).toMatchObject({ ok: true });
    expect(open.map).toBe(winterMap(MAPS.meadow, true));
    expect(terrainBlock(pond, open.map)).toBe('path');
    expect(buildTower(open, pond, 'longbow')).toEqual({ ok: false, reason: 'not-buildable' });
    // Beside the strip the pond still takes a tower.
    expect(buildTower(open, { col: 5, row: 10 }, 'longbow')).toMatchObject({ ok: true });
  });

  it('leaves shots, ranges, specials and flyers alone: the same fight on the old board with towers off the water', () => {
    const fight = (winter: boolean) => {
      const state = createGame({ level: { ...level(78), winter } });
      for (const cell of [{ col: 8, row: 5 }, { col: 11, row: 6 }, { col: 18, row: 6 }]) buildTower(state, cell, 'longbow');
      buildTower(state, { col: 11, row: 8 }, 'musketeer');
      const log: string[] = [];
      for (let wave = 0; wave < 3; wave++) {
        startWave(state);
        while (state.phase === 'wave') tick(state);
        log.push(`${state.wave} ${state.lives} ${state.gold} ${state.tick}`);
      }
      return log;
    };
    const winter = fight(true);
    expect(winter).toEqual(fight(false));
    expect(winter).toEqual(WINTER_FIGHT);
  });

  it('plays the same game on a rerun, with towers on the ice', () => {
    const once = runBot(createGame({ level: level(82) }), botGood).state;
    const again = runBot(createGame({ level: level(82) }), botGood).state;
    expect(JSON.stringify(again)).toBe(JSON.stringify(once));
    expect(once.towers.filter(t => onIce(t.cell, once.map)).length).toBe(3);
  });
});

describe('levels 76 to 85', () => {
  it('are ten winter levels on the four boards, the shortcut on more waves from 79, a boss at the end of 85', () => {
    expect(WINTER_LEVELS.map(l => l.id)).toEqual([76, 77, 78, 79, 80, 81, 82, 83, 84, 85]);
    expect([WINTER_FIRST_LEVEL, WINTER_LAST_LEVEL]).toEqual([76, 85]);
    expect(WINTER_LEVELS.map(l => l.map)).toEqual(['meadow', 'switchback', 'riverbend', 'meadow', 'pass', 'switchback', 'riverbend', 'pass', 'meadow', 'riverbend']);
    expect(WINTER_LEVELS.every(l => l.winter && !l.feat && !l.treePrice && !l.taxes)).toBe(true);
    const shortcutWaves = WINTER_LEVELS.map(l => l.waves.filter(wave => wave.groups.some(group => group.road === WINTER_ICE_ROAD)).length);
    expect(shortcutWaves).toEqual([0, 0, 0, 1, 2, 3, 3, 4, 4, 5]);
    expect(WINTER_LEVELS.every(l => l.waves.every(wave => wave.groups.every(group => group.road === undefined || group.road === WINTER_ICE_ROAD)))).toBe(true);
    for (const l of WINTER_LEVELS) expect(levelMap(l)).toBe(winterMap(BASES[l.map], shortcutWaves[l.id - 76] > 0));
    const last = WINTER_LEVELS.at(-1)!;
    expect(last.endingBoss).toBe('boss');
    expect(last.waves.at(-1)!.groups.some(group => group.type === 'boss')).toBe(true);
    expect(WINTER_LEVELS.slice(0, -1).every(l => l.waves.every(wave => wave.groups.every(group => group.type !== 'boss')))).toBe(true);
    expect(WINTER_LEVELS.map(l => [l.startGold, l.hpScale])).toEqual([
      [260, 0.9], [250, 1], [240, 0.85], [240, 0.85], [230, 0.9], [220, 0.65], [220, 1.25], [150, 1.1], [220, 0.8], [230, 1],
    ]);
  });

  it('pin the bots\' rows, which meet the difficulty line', () => {
    const rows = winterRows();
    // id, board, then Good, Person and Beginner as stars/lives,towers on the ice at the end.
    expect(rows.map((row, i) => winterLine(row, WINTER_LEVELS[i]))).toEqual(WINTER_ROWS);
    expect(winterMisses(rows)).toEqual([]);
  });

  it('report a miss of the difficulty line', () => {
    const row = (id: number, good: number, person: number, beginner: number) => {
      const run = (lives: number, stars: number) => ({ stars, lives, onIce: 0, refused: 0 });
      return { id, good: run(good, good >= 18 ? 3 : 2), person: run(person, person >= 18 ? 3 : person >= 12 ? 2 : 1), beginner: run(beginner, beginner > 0 ? 1 : 0) };
    };
    expect(winterMisses([row(76, 20, 14, 5), row(77, 17, 17, 0), row(78, 20, 11, 5)])).toEqual([
      '77 Good 2 stars', '77 Person lives rise 14 to 17', '77 Beginner loses', '78 Person 1 stars',
    ]);
  });
});

// Wave 3 (shieldbearers and harpies) overruns four towers, the same on both boards.
const WINTER_FIGHT: readonly string[] = ['1 20 187 1827', '2 20 268 3353', '3 0 288 6481'];
const WINTER_ROWS: readonly string[] = [
  '76  meadow  3/20,0  3/20,0  3/18,0',
  '77  switchback  3/20,0  3/20,0  3/18,0',
  '78  riverbend  3/20,2  3/20,2  3/19,0',
  '79  meadow  3/20,0  3/19,0  3/20,2',
  '80  pass  3/20,0  3/20,0  1/9,2',
  '81  switchback  3/20,0  2/16,0  1/9,2',
  '82  riverbend  3/18,3  2/16,4  0/0,0',
  '83  pass  3/18,0  2/16,0  0/0,0',
  '84  meadow  3/20,0  2/15,0  0/0,0',
  '85  riverbend  3/19,1  2/14,2  0/0,0',
];
