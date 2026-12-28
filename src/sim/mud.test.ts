// Mud Season, step 1 (docs/SCOPE-v5.md, "Mud Season, levels 96 to 105"): the
// mud rule with exact values, the spring boards' cells, and the ten levels'
// pinned bot results against the chapter's difficulty line.
import { describe, expect, it } from 'vitest';
import { botBeginner, botGood, botPerson, runBot, type BotPolicy } from './bots';
import { levelStars } from './campaignProgress';
import { createGame, startWave, tick } from './game';
import { buildableCells, cellKey, terrainBlock } from './grid';
import type { LevelDef } from './levelTypes';
import { levelMap, MAPS, PASS, resolveMap } from './map';
import { mudCells, mudLength, mudLines, mudPace, MUD_PACE, mudTimeWeight, onMud } from './mud';
import { MUD_FIRST_LEVEL, MUD_LAST_LEVEL, MUD_LEVELS, SPRING_MUD, type SpringBoardId } from './mudLevels';
import type { EnemyType, GameState, MapDef } from './types';

const BOARDS: Record<SpringBoardId, MapDef> = { meadow: MAPS.meadow, switchback: MAPS.switchback, riverbend: MAPS.riverbend, pass: PASS };

/** A one-enemy level on Meadow with mud from 100 to 200 px (or none). */
function lone(type: EnemyType, mud = true): GameState {
  const level: LevelDef = {
    ...MUD_LEVELS[0], hpScale: 1,
    mud: mud ? [{ from: 100, to: 200 }] : undefined,
    waves: [{ groups: [{ type, count: 1, interval: 1, delay: 0 }] }],
  };
  const state = createGame({ level });
  startWave(state);
  return state;
}

/** Distance along the road after each tick, until the enemy leaves or `ticks` pass. */
function walk(state: GameState, ticks: number, before?: (state: GameState) => void): number[] {
  const seen: number[] = [];
  for (let i = 0; i < ticks && state.phase === 'wave'; i++) {
    before?.(state);
    tick(state);
    if (state.enemies[0]) seen.push(state.enemies[0].distance);
  }
  return seen;
}

describe('the mud rule', () => {
  it('moves a walker at 0.6 of its speed while it starts a tick on mud', () => {
    expect(MUD_PACE).toBe(0.6);
    const goblin = walk(lone('goblin'), 400);
    // A Goblin walks 60 px a second: 1 px a tick off the mud.
    const step = (i: number) => goblin[i] - goblin[i - 1];
    const enter = goblin.findIndex(d => d >= 100);
    const leave = goblin.findIndex(d => d >= 200);
    expect(goblin[enter]).toBe(100);
    expect(step(enter)).toBe(1);
    expect(step(enter + 1)).toBeCloseTo(0.6, 12);
    expect(step(leave)).toBeCloseTo(0.6, 12);
    expect(step(leave + 1)).toBe(1);
    // 100 px of mud take 167 ticks instead of 100.
    expect(leave - enter).toBe(167);
    const dry = walk(lone('goblin', false), 400);
    expect(dry.findIndex(d => d >= 200) - dry.findIndex(d => d >= 100)).toBe(100);
  });

  it('stacks with tar by multiplying: a 0.5 tar slow on mud leaves 0.3 of the speed', () => {
    const state = lone('goblin');
    const tarred = (s: GameState) => {
      const enemy = s.enemies[0];
      if (enemy) Object.assign(enemy, { slow: 0.5, slowTicksLeft: 10 });
    };
    const seen = walk(state, 400, tarred);
    const enter = seen.findIndex(d => d >= 100);
    // Off the mud: 0.5 px a tick under tar; on it: 0.3 px.
    expect(seen[enter - 1] - seen[enter - 2]).toBe(0.5);
    expect(seen[enter + 2] - seen[enter + 1]).toBeCloseTo(0.3, 12);
    // Mud is not a slow: the tar slow is neither refreshed nor capped by it.
    expect(state.enemies[0].slow).toBe(0.5);
  });

  it('is ground, not a slow: a boss\'s slow cap does not limit it', () => {
    const boss = walk(lone('boss'), 600);
    // Grumblefoot walks 25 px a second; on mud 15 px a second, below his 0.3 slow cap's 17.5.
    const enter = boss.findIndex(d => d >= 100);
    expect(boss[enter + 2] - boss[enter + 1]).toBeCloseTo(0.25, 12);
    expect(boss[enter - 1] - boss[enter - 2]).toBeCloseTo(25 / 60, 12);
  });

  it('leaves flyers alone: a Harpy crosses mud as it crosses dry road', () => {
    expect(walk(lone('harpy'), 2000)).toEqual(walk(lone('harpy', false), 2000));
  });

  it('gives a map without mud no mud pace, and a level without mud its old board', () => {
    for (const map of Object.values(BOARDS)) {
      expect(map.mud).toBeUndefined();
      expect(mudPace(map)).toBeUndefined();
      expect(mudCells(map)).toEqual([]);
      expect(mudTimeWeight(map, undefined, 400)).toBe(1);
    }
    expect(levelMap({ ...MUD_LEVELS[0], mud: undefined })).toBe(MAPS.meadow);
    expect(levelMap({ ...MUD_LEVELS[0], mud: [] })).toBe(MAPS.meadow);
  });

  it('marks the stretch by trail distance, start inclusive, end exclusive', () => {
    const map: MapDef = { ...MAPS.meadow, mud: [{ from: 100, to: 200 }] };
    expect([99.999, 100, 199.999, 200].map(d => onMud(map, undefined, d))).toEqual([false, true, true, false]);
    expect(mudTimeWeight(map, undefined, 150)).toBe(1 / 0.6);
    expect(mudLength(map)).toBe(100);
  });

  it('plays the same game on a rerun', () => {
    const once = runBot(createGame({ level: MUD_LEVELS[0] }), botGood).state;
    const again = runBot(createGame({ level: MUD_LEVELS[0] }), botGood).state;
    expect(JSON.stringify(again)).toBe(JSON.stringify(once));
  });
});

describe('the spring boards', () => {
  it('share the old roads, scenery and open ground: only the mud is new', () => {
    for (const level of MUD_LEVELS) {
      const board = levelMap(level);
      const old = BOARDS[level.map];
      expect(board).not.toBe(old);
      expect(board).toEqual({ ...old, mud: level.mud });
      expect(levelMap(level)).toBe(board);
      // Mud changes no cell's building: open ground, road, landmarks and water are the old board's.
      expect(buildableCells(board)).toEqual(buildableCells(old));
      // Every mud cell is road.
      expect(mudCells(board).every(cell => terrainBlock(cell, board) === 'path')).toBe(true);
    }
    expect(resolveMap('meadow')).toBe(MAPS.meadow);
  });

  it('lay each board\'s mud on two of its straights, with these road cells under it', () => {
    const counts = Object.fromEntries(Object.entries(SPRING_MUD).map(([id, mud]) => {
      const board = { ...BOARDS[id as SpringBoardId], mud };
      return [id, [mudLength(board), mudCells(board).length]];
    }));
    expect(counts).toEqual({ meadow: [520, 32], switchback: [480, 30], riverbend: [576, 36], pass: [672, 42] });
    // Open ground on each board: every cell off the road, the landmarks and the water (and the Pass's crags).
    expect(Object.fromEntries(Object.entries(BOARDS).map(([id, map]) => [id, buildableCells(map).filter(Boolean).length])))
      .toEqual({ meadow: 344, switchback: 334, riverbend: 312, pass: 109 });
  });

  it('lays every level\'s mud inside its board\'s spring mud: long early, short later', () => {
    for (const level of MUD_LEVELS) {
      for (const stretch of level.mud) {
        expect(stretch.from).toBeLessThan(stretch.to);
        expect(SPRING_MUD[level.map].some(s => s.from <= stretch.from && stretch.to <= s.to)).toBe(true);
      }
    }
    expect(MUD_LEVELS.map(level => [level.id, level.map, mudLength(levelMap(level)), mudCells(levelMap(level)).length])).toEqual([
      [96, 'meadow', 520, 32], [97, 'switchback', 480, 30], [98, 'riverbend', 576, 36], [99, 'pass', 672, 42],
      [100, 'meadow', 248, 16], [101, 'switchback', 224, 14], [102, 'riverbend', 192, 12], [103, 'pass', 128, 8],
      [104, 'meadow', 80, 4], [105, 'pass', 96, 6],
    ]);
  });

  it('draws each stretch along the road, corners included', () => {
    expect(mudLines(levelMap(MUD_LEVELS[0]))).toEqual([[{ x: 160, y: 96 }, { x: 420, y: 96 }], [{ x: 420, y: 384 }, { x: 680, y: 384 }]]);
    // Level 98's climb ends on Riverbend's top corner; 105's short stretch lies on the Pass's crest.
    expect(mudLines(levelMap(MUD_LEVELS[2]))[0]).toEqual([{ x: 300, y: 384 }, { x: 300, y: 96 }]);
    expect(mudLines({ ...MAPS.meadow, mud: [{ from: 100, to: 200 }] })).toEqual([[{ x: 100, y: 240 }, { x: 160, y: 240 }, { x: 160, y: 200 }]]);
    expect(mudLines(levelMap(MUD_LEVELS[9]))).toEqual([[{ x: 528, y: 96 }, { x: 624, y: 96 }]]);
  });

  it('draws the first level\'s mud on these cells', () => {
    // Meadow's top lane (rows 2 and 3, either side of y 96) and bottom lane (rows 11 and 12, either side of y 384).
    expect(mudCells(levelMap(MUD_LEVELS[0])).map(cellKey)).toEqual([
      64, 65, 66, 67, 68, 69, 70, 71, 72, 96, 97, 98, 99, 100, 101, 102,
      344, 345, 346, 347, 348, 349, 350, 372, 373, 374, 375, 376, 377, 378, 379, 380,
    ]);
  });
});

describe('levels 96 to 105', () => {
  it('are ten levels with permanent ids, a boss at the end and draft words', () => {
    expect(MUD_LEVELS.map(level => level.id)).toEqual([96, 97, 98, 99, 100, 101, 102, 103, 104, 105]);
    expect([MUD_FIRST_LEVEL, MUD_LAST_LEVEL]).toEqual([96, 105]);
    const last = MUD_LEVELS.at(-1)!;
    expect(last.endingBoss).toBe('boss');
    expect(last.waves.at(-1)!.groups.some(group => group.type === 'boss')).toBe(true);
    expect(MUD_LEVELS.every(level => level.feat === undefined && level.treePrice === undefined)).toBe(true);
  });

  it('brings more flyers later', () => {
    const harpies = (level: LevelDef) => level.waves.flatMap(wave => wave.groups).filter(group => group.type === 'harpy').reduce((sum, group) => sum + group.count, 0);
    expect(MUD_LEVELS.map(harpies)).toEqual([24, 30, 42, 48, 62, 78, 90, 102, 122, 126]);
  });

  // The pinned `npm run sim` rows: stars/lives for Good, Person and Beginner.
  const ROWS: Record<number, readonly string[]> = {
    96: ['3/20', '3/20', '2/14'],
    97: ['3/20', '3/20', '2/12'],
    98: ['3/20', '3/20', '1/10'],
    99: ['3/20', '3/20', '1/9'],
    100: ['3/20', '3/20', '1/7'],
    101: ['3/18', '3/18', '0/0'],
    102: ['3/18', '2/16', '0/0'],
    103: ['3/18', '2/16', '0/0'],
    104: ['3/19', '2/16', '0/0'],
    105: ['3/20', '2/13', '0/0'],
  };
  const result = (level: LevelDef, bot: BotPolicy) => {
    const { state, refused } = runBot(createGame({ level }), bot);
    expect(refused).toBe(0);
    return `${levelStars(state)}/${Math.max(0, state.lives)}`;
  };

  it('pins the bots and meets the difficulty line', () => {
    const rows = Object.fromEntries(MUD_LEVELS.map(level => [level.id, [botGood, botPerson, botBeginner].map(bot => result(level, bot))]));
    expect(rows).toEqual(ROWS);
    const parse = (cell: string) => cell.split('/').map(Number);
    const person = MUD_LEVELS.map(level => parse(rows[level.id][1]));
    // Good: three stars on every level.
    expect(MUD_LEVELS.every(level => parse(rows[level.id][0])[0] === 3)).toBe(true);
    // Person: at least two stars, lives never rising by more than 2 from one level to the next.
    expect(person.every(([stars]) => stars >= 2)).toBe(true);
    for (let i = 1; i < person.length; i++) expect(person[i][1] - person[i - 1][1]).toBeLessThanOrEqual(2);
    // Beginner: wins the first five.
    expect(MUD_LEVELS.slice(0, 5).every(level => parse(rows[level.id][2])[0] >= 1)).toBe(true);
  });

  it('makes the mud matter: without it the first level is harder for the Beginner', () => {
    const level = MUD_LEVELS[0];
    expect([result(level, botBeginner), result({ ...level, mud: undefined }, botBeginner)]).toEqual(['2/14', '1/3']);
  });
});
