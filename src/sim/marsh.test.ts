// The Marsh Causeway, levels 86 to 95 (docs/SCOPE-v5.md, step 1): the tide
// rule with exact values, the board's cells in each layout, and the bots'
// pinned results on the ten levels.
import { describe, expect, it } from 'vitest';
import { buildTower } from './actions';
import { botBeginner, botGood, botPerson, runBot } from './bots';
import { levelStars } from './campaignProgress';
import { createGame, startWave, tick } from './game';
import { isBuildableTerrain, terrainBlock, type Cell } from './grid';
import { cottageFor, levelMap, MAPS, MAP_IDS, pathLength, PASS, resolveMap, WOOD } from './map';
import {
  dryShare, isFlooded, isHighTide, isHighTideWave, isLowBank, marshGround, MARSH_COTTAGE, MARSH_LAYOUT_IDS, MARSH_LAYOUTS,
  MARSH_MAPS, MARSH_PATH, nextWaveHighTide, type MarshLayoutId,
} from './marsh';
import { MARSH_FIRST_LEVEL, MARSH_LAST_LEVEL, MARSH_LEVELS, type MarshLevel } from './marshLevels';
import type { GameState, GroupDef } from './types';

const BANK: Cell = { col: 10, row: 5 };
const ISLAND: Cell = { col: 14, row: 6 };
const g = (type: GroupDef['type'], count: number, interval: number): GroupDef => ({ type, count, interval, delay: 0 });

/** A small marsh level: wave 1 is a high tide, wave 2 is not. */
const TEST_LEVEL: MarshLevel = {
  ...MARSH_LEVELS[0], id: 999, startGold: 500, hpScale: 1, tide: { layout: 'four', highWaves: [1] },
  waves: [{ groups: [g('goblin', 6, 1)] }, { groups: [g('goblin', 6, 1)] }],
};

/** Shots fired from each cell (by "col,row") until the current wave ends. */
function playWave(state: GameState): Map<string, number> {
  const shots = new Map<string, number>();
  expect(startWave(state)).toMatchObject({ ok: true });
  while (state.phase === 'wave') {
    tick(state);
    for (const shot of state.shots) shots.set(`${shot.cell.col},${shot.cell.row}`, (shots.get(`${shot.cell.col},${shot.cell.row}`) ?? 0) + 1);
  }
  return shots;
}

function testGame(): GameState {
  const state = createGame({ level: TEST_LEVEL });
  expect(buildTower(state, BANK, 'musketeer')).toMatchObject({ ok: true });
  expect(buildTower(state, ISLAND, 'musketeer')).toMatchObject({ ok: true });
  return state;
}

/** npm run sim's rows for the ten levels (stars/lives): Good, Person, Beginner. */
const EXPECT_ROWS = [
  [86, '3/20', '3/20', '3/20'], [87, '3/20', '3/19', '3/20'], [88, '3/19', '3/19', '2/17'], [89, '3/18', '3/18', '2/15'],
  [90, '3/18', '2/17', '2/12'], [91, '3/18', '2/17', '2/15'], [92, '3/18', '2/16', '2/13'], [93, '3/18', '2/15', '1/9'],
  [94, '3/20', '2/15', '2/12'], [95, '3/18', '2/14', '1/3'],
];

describe('the marsh', () => {
  it('is one 1344 px causeway west to east, with the cottage at its end', () => {
    expect(resolveMap('marsh')).toBe(MARSH_MAPS.four);
    expect(pathLength(MARSH_MAPS.four)).toBe(1344);
    expect(MARSH_COTTAGE).toEqual(cottageFor(MARSH_PATH[MARSH_PATH.length - 1]));
    for (const id of MARSH_LAYOUT_IDS) {
      const map = MARSH_MAPS[id];
      expect(map.id).toBe('marsh');
      expect(map.path).toBe(MARSH_PATH);
      expect(map.buildSites).toBeUndefined();
      expect(map.trees).toBeUndefined();
    }
  });

  it('marks every cell as road, cottage, water, low bank or island, with fewer islands in later layouts', () => {
    const counts = (id: MarshLayoutId) => {
      const map = MARSH_MAPS[id];
      const found = { road: 0, cottage: 0, water: 0, bank: 0, island: 0 };
      for (let row = 0; row < 15; row++) for (let col = 0; col < 30; col++) {
        const cell = { col, row }, block = terrainBlock(cell, map), ground = marshGround(id, cell);
        found[ground]++;
        // The sim's grid and the marsh's own reading agree on every cell.
        expect(block).toBe({ road: 'path', cottage: 'landmark', water: 'water', bank: undefined, island: undefined }[ground]);
        expect(isLowBank(map, cell)).toBe(ground === 'bank');
        expect(isBuildableTerrain(cell, map)).toBe(ground === 'bank' || ground === 'island');
      }
      return found;
    };
    expect(counts('four')).toEqual({ road: 122, cottage: 2, water: 116, bank: 126, island: 84 });
    expect(counts('three')).toEqual({ road: 122, cottage: 2, water: 131, bank: 126, island: 69 });
    expect(counts('two')).toEqual({ road: 122, cottage: 2, water: 106, bank: 167, island: 53 });
    expect(counts('one')).toEqual({ road: 122, cottage: 2, water: 115, bank: 183, island: 28 });
    expect(MARSH_LAYOUTS.four.islands).toHaveLength(4);
    expect(MARSH_LAYOUTS.one.islands).toEqual(['loop']);
    expect(marshGround('four', BANK)).toBe('bank');
    expect(marshGround('four', ISLAND)).toBe('island');
    // The causeway's edge is road: it never floods.
    expect(marshGround('four', { col: 10, row: 4 })).toBe('road');
  });

  it('leaves every earlier board without low banks', () => {
    for (const map of [...MAP_IDS.map(id => MAPS[id]), PASS, WOOD]) {
      expect(map.lowBanks).toBeUndefined();
      expect(isLowBank(map, BANK)).toBe(false);
    }
  });
});

describe('the tide rule', () => {
  it('silences a tower on a low bank for a high-tide wave only; an island tower fires on both', () => {
    const state = testGame();
    expect(isHighTideWave(state.level, 1)).toBe(true);
    expect(isHighTideWave(state.level, 2)).toBe(false);
    expect(nextWaveHighTide(state)).toBe(true);
    // In setup nothing is flooded, even before a high tide.
    expect(isHighTide(state)).toBe(false);
    expect(isFlooded(state, BANK)).toBe(false);

    const high = playWave(state);
    // One Musketeer on the island alone, far from the first lane: five Goblins get through.
    expect(state.lives).toBe(15);
    expect(high.get('10,5')).toBeUndefined();
    expect(high.get('14,6')).toBe(7);
    expect(isHighTide(state)).toBe(false);
    expect(nextWaveHighTide(state)).toBe(false);

    const dry = playWave(state);
    // The tide is out: the bank tower, nearer the road, takes most of the shots, and nothing leaks.
    expect(state.lives).toBe(15);
    expect(dry.get('10,5')).toBe(10);
    expect(dry.get('14,6')).toBe(2);
    expect(state.phase).toBe('won');
  });

  it('floods the banks only while a high-tide wave is under way', () => {
    const state = testGame();
    startWave(state);
    expect(isHighTide(state)).toBe(true);
    expect(isFlooded(state, BANK)).toBe(true);
    expect(isFlooded(state, ISLAND)).toBe(false);
    // A level without a tide never floods, whatever its map.
    expect(isFlooded({ ...state, level: { ...TEST_LEVEL, tide: undefined } }, BANK)).toBe(false);
  });

  it('gives the same result on a rerun', () => {
    const run = () => {
      const state = testGame();
      return [playWave(state), playWave(state), state.lives, state.gold, state.tick];
    };
    expect(run()).toEqual(run());
    expect(run().slice(2)).toEqual([15, 464, 2485]);
  });

  it('values a bank tower for the bots by the dry share of the waves still to come', () => {
    const level = MARSH_LEVELS.find(entry => entry.id === 95)!;
    const state = createGame({ level });
    // Level 95: eight waves, high tides on 2, 4, 6, 7 and 8.
    expect(dryShare(state, BANK)).toBe(3 / 8);
    expect(dryShare(state, ISLAND)).toBe(1);
    expect(dryShare({ ...state, wave: 6 }, BANK)).toBe(0);
    expect(dryShare({ ...state, wave: 2 }, BANK)).toBe(2 / 6);
  });
});

describe('levels 86 to 95', () => {
  it('are ten levels on the marsh, each with its tide, layout and a boss to end on', () => {
    expect(MARSH_LEVELS.map(level => level.id)).toEqual([86, 87, 88, 89, 90, 91, 92, 93, 94, 95]);
    expect([MARSH_FIRST_LEVEL, MARSH_LAST_LEVEL]).toEqual([86, 95]);
    expect(MARSH_LEVELS.map(level => [level.tide?.layout, level.tide?.highWaves.length, level.waves.length, level.startGold, level.hpScale]))
      .toEqual([
        ['four', 1, 6, 230, 0.6], ['four', 2, 6, 230, 0.65], ['three', 2, 7, 230, 0.75], ['three', 3, 7, 230, 0.8],
        ['three', 3, 7, 310, 0.95], ['two', 3, 7, 230, 0.8], ['two', 4, 7, 250, 0.8], ['two', 4, 8, 270, 0.85],
        ['one', 4, 8, 290, 0.7], ['one', 5, 8, 230, 0.675],
      ]);
    for (const level of MARSH_LEVELS) {
      expect(levelMap(level)).toBe(MARSH_MAPS[level.tide!.layout]);
      expect(level.tide!.highWaves.every(wave => wave >= 1 && wave <= level.waves.length)).toBe(true);
    }
    expect(MARSH_LEVELS.at(-1)!.endingBoss).toBe('boss');
    expect(MARSH_LEVELS.at(-1)!.waves.at(-1)!.groups.some(group => group.type === 'boss')).toBe(true);
  });

  it('meet the difficulty line: Good three stars, Person two or more without a rise over 2 lives, Beginner wins 86 to 90', () => {
    const rows = MARSH_LEVELS.map(level => [level.id, ...[botGood, botPerson, botBeginner].map(bot => {
      const { state, refused } = runBot(createGame({ level }), bot);
      expect(refused).toBe(0);
      return `${levelStars(state)}/${Math.max(0, state.lives)}`;
    })]);
    expect(rows).toEqual(EXPECT_ROWS);
    const person = rows.map(row => Number(String(row[2]).split('/')[1]));
    const beginner = rows.map(row => Number(String(row[3]).split('/')[1]));
    for (const [index, row] of rows.entries()) {
      expect(row[1]).toMatch(/^3\//);
      expect(Number(String(row[2])[0])).toBeGreaterThanOrEqual(2);
      if (index > 0) expect(person[index] - person[index - 1]).toBeLessThanOrEqual(2);
      if (index > 0) expect(beginner[index] - beginner[index - 1]).toBeLessThanOrEqual(3);
      if (index < 5) expect(Number(String(row[3])[0])).toBeGreaterThanOrEqual(1);
    }
    // Difficulty rises: Person ends on 14 lives or fewer, Beginner has fewer lives on 90 than on 86.
    expect(person.at(-1)).toBeLessThanOrEqual(14);
    expect(beginner[4]).toBeLessThan(beginner[0]);
  }, 120_000);
});
