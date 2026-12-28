// Harvest Fires, levels 116 to 125 (docs/SCOPE-v5.md, step 1): the leaf pile
// rule with exact values, the four autumn boards' cells, the ten levels, and
// the bots' pinned results against the scope's difficulty line.
import { describe, expect, it } from 'vitest';
import { buildTower } from './actions';
import { botBeginner, botGood, botPerson, runBot } from './bots';
import { levelStars } from './campaignProgress';
import { createGame, startWave, tick } from './game';
import { isBuildable, isBuildableTerrain, terrainBlock } from './grid';
import { chooseLeafPile, LEAF, leafStretches, lightLeafPile } from './harvest';
import { AUTUMN_BOARDS } from './harvestBoards';
import { HARVEST_LEVELS } from './harvestLevels';
import { levelMap, MAPS, PASS, resolveMap } from './map';
import type { LevelDef } from './levelTypes';
import type { GameState, GroupDef } from './types';
import type { HarvestLevel } from './harvestLevels';

const first = HARVEST_LEVELS[0];
const g = (type: GroupDef['type'], count: number, interval: number, delay = 0): GroupDef => ({ type, count, interval, delay });

/** Level 116's board and piles with one wave of the given groups, no towers. */
function trial(...groups: GroupDef[]): GameState {
  const level: HarvestLevel = { ...first, waves: [{ groups }] };
  const state = createGame({ level });
  expect(startWave(state).ok).toBe(true);
  return state;
}

function tickUntil(state: GameState, done: () => boolean, limit = 5000): void {
  for (let i = 0; i < limit && !done(); i++) tick(state);
  expect(done()).toBe(true);
}

describe('the autumn boards', () => {
  const old = { meadow: MAPS.meadow, switchback: MAPS.switchback, riverbend: MAPS.riverbend, pass: PASS } as const;

  it('keep the old board\'s id, road, cottage, water and build sites, and leave the old board without piles', () => {
    for (const [id, board] of Object.entries(AUTUMN_BOARDS) as [keyof typeof old, typeof AUTUMN_BOARDS.meadow][]) {
      const { leafPiles, ...rest } = board;
      expect(rest).toEqual(old[id]);
      expect(board).not.toBe(old[id]);
      expect(leafPiles?.length).toBeGreaterThan(0);
      expect(old[id].leafPiles).toBeUndefined();
      expect(resolveMap(id)).toBe(old[id]);
      // Every cell is open ground on both, or blocked for the same reason.
      for (let row = 0; row < 15; row++) for (let col = 0; col < 30; col++) {
        expect(terrainBlock({ col, row }, board)).toBe(terrainBlock({ col, row }, old[id]));
      }
    }
  });

  it('lays every pile on open ground beside the road, with these exact cells and burning stretches', () => {
    const table = Object.fromEntries(Object.entries(AUTUMN_BOARDS).map(([id, board]) => [id, board.leafPiles!.map(cell => {
      expect(isBuildableTerrain(cell, board)).toBe(true);
      return [cell.col, cell.row, leafStretches(board, cell).map(s => [s.from, s.to])];
    })]));
    expect(table).toEqual({
      meadow: [[3, 5, [[64, 288]]], [8, 4, [[352, 480]]], [17, 10, [[928, 1056]]], [25, 7, [[1376, 1504]]],
        [16, 13, [[896, 1024]]], [8, 1, [[352, 480]]], [2, 9, [[32, 128]]]],
      switchback: [[10, 4, [[272, 400], [816, 926.3836717690617]]], [14, 7, [[688, 816], [1072, 1200]]], [12, 10, [[1008, 1136]]],
        [19, 5, [[592, 670.3836717690617]]], [5, 1, [[112, 240]]], [24, 13, [[1488, 1616]]]],
      riverbend: [[4, 10, [[80, 208]]], [15, 4, [[720, 848]]], [10, 7, [[372.557715602033, 515.442284397967]]],
        [19, 8, [[1052.557715602033, 1195.442284397967]]], [25, 10, [[1328, 1456]]], [15, 1, [[720, 848]]], [4, 13, [[80, 208]]]],
      pass: [[2, 7, [[673.6163282309383, 784]]], [6, 7, [[784, 912]]], [11, 7, [[944, 1072]]], [16, 4, [[1296, 1424]]],
        [21, 7, [[1648, 1776]]], [26, 11, [[1840, 1968]]]],
    });
  });

  it('measures a stretch as the road within the reach: a pile 48 px off a lane burns 128 px of it, 64 px off 96 px', () => {
    expect(LEAF.reach).toBe(80);
    // Meadow's first lane runs along y = 240. Cell (2, 9)'s centre is 64 px under it, at x = 80.
    expect(leafStretches(MAPS.meadow, { col: 2, row: 9 })).toEqual([{ from: 32, to: 128 }]);
    // Switchback's top lane runs along y = 96: cell (5, 1)'s centre is 48 px over it, at x = 176.
    expect(leafStretches(MAPS.switchback, { col: 5, row: 1 })).toEqual([{ from: 112, to: 240 }]);
    // Far from every road: no stretch.
    expect(leafStretches(MAPS.meadow, { col: 29, row: 14 })).toEqual([]);
  });
});

describe('the ten levels', () => {
  it('are 116 to 125 on the autumn boards, many piles early and few late, 125 ending with two bosses', () => {
    expect(HARVEST_LEVELS.map(l => [l.id, l.map, l.leafPiles?.length])).toEqual([
      [116, 'meadow', 6], [117, 'switchback', 6], [118, 'riverbend', 5], [119, 'pass', 5], [120, 'meadow', 4],
      [121, 'switchback', 4], [122, 'riverbend', 3], [123, 'pass', 3], [124, 'meadow', 2], [125, 'pass', 2],
    ]);
    for (const level of HARVEST_LEVELS) {
      expect(level.board).toBe(AUTUMN_BOARDS[level.map]);
      expect(levelMap(level)).toBe(level.board);
      expect(level.feat).toBeUndefined();
      expect(level.treePrice).toBeUndefined();
      const state = createGame({ level });
      expect(state.leafPiles?.map(p => p.cell)).toEqual(level.leafPiles!.map(i => level.board!.leafPiles![i]));
      expect(state.leafPiles?.every(p => !p.used && p.burnTicksLeft === 0 && p.stretches.length > 0)).toBe(true);
    }
    const last = HARVEST_LEVELS[9].waves.at(-1)!.groups.map(group => group.type);
    expect(last.filter(type => type === 'boss' || type === 'grumblemaw')).toEqual(['boss', 'grumblemaw']);
    expect(HARVEST_LEVELS[9].endingBoss).toBe('grumblemaw');
    // No other wave of the chapter holds a boss.
    expect(HARVEST_LEVELS.flatMap(l => l.waves).flatMap(w => w.groups).filter(g => g.type === 'boss' || g.type === 'grumblemaw')).toHaveLength(2);
  });

  it('lays no pile on any older level', () => {
    const plain: LevelDef = { ...first, board: undefined, leafPiles: undefined };
    expect(createGame({ level: plain }).leafPiles).toBeUndefined();
    expect(createGame().leafPiles).toBeUndefined();
  });
});

describe('a leaf pile', () => {
  it('takes no tower on its cell, burnt or not', () => {
    const state = createGame({ level: first });
    const cell = state.leafPiles![0].cell;
    expect(isBuildableTerrain(cell, state.map)).toBe(true);
    expect(isBuildable(state, cell)).toBe(false);
    expect(buildTower(state, cell, 'musketeer')).toEqual({ ok: false, reason: 'not-buildable' });
    // A pile the level does not lay leaves its cell open (level 116 lays piles 0 to 5 of Meadow's seven).
    expect(isBuildable(state, AUTUMN_BOARDS.meadow.leafPiles![6])).toBe(true);
  });

  it('is lit only in a wave, once per level', () => {
    const state = createGame({ level: first });
    expect(lightLeafPile(state, 0)).toEqual({ ok: false, reason: 'not-in-wave' });
    startWave(state);
    expect(lightLeafPile(state, 9)).toEqual({ ok: false, reason: 'no-pile' });
    expect(lightLeafPile(state, 0)).toEqual({ ok: true, walkers: 0 });
    expect(state.leafPiles![0]).toMatchObject({ used: true, burnTicksLeft: 360 });
    expect(lightLeafPile(state, 0)).toEqual({ ok: false, reason: 'spent-pile' });
  });

  it('burns walkers on its stretch for 360 ticks at 40 a second, a second more from the last, and never a flyer', () => {
    // A Toll Troll walks 35 px a second: lit as it reaches pile 0's stretch (64 to 288), it stays on it the whole burn.
    const state = trial(g('troll', 1, 1), g('harpy', 1, 1));
    const troll = () => state.enemies.find(e => e.type === 'troll')!;
    const harpy = () => state.enemies.find(e => e.type === 'harpy')!;
    tickUntil(state, () => state.enemies.length === 2 && troll().distance >= 64);
    // The Royal Harpy flies over the same stretch: 1.5 px a tick to the troll's 7/12.
    expect(harpy().distance).toBeGreaterThan(64);
    expect(harpy().distance).toBeLessThan(288);
    const trollHp = troll().hp, harpyHp = harpy().hp;
    expect(lightLeafPile(state, 0)).toEqual({ ok: true, walkers: 1 });
    let burns = 0;
    for (let i = 0; i < 360; i++) {
      tick(state);
      burns += state.events.filter(e => e.kind === 'burn' && e.enemyId === troll().id).length;
      expect(state.events.some(e => e.kind === 'burn' && e.enemyId === harpy().id)).toBe(false);
    }
    expect(burns).toBe(360);
    expect(state.leafPiles![0].burnTicksLeft).toBe(0);
    expect(troll().distance).toBeLessThan(288);
    expect(troll()).toMatchObject({ burnDps: 40, burnTicksLeft: 59, specialBurn: true });
    expect(trollHp - troll().hp).toBeCloseTo(240, 9);
    // The fire is out; the troll burns the rest of its last second (60 ticks from the last fire tick), as after a Fire Arrows zone.
    for (let i = 0; i < 59; i++) tick(state);
    expect(trollHp - troll().hp).toBeCloseTo(419 * 40 / 60, 9);
    expect(troll().burnTicksLeft).toBe(0);
    expect(harpy().hp).toBe(harpyHp);
  });

  it('kills a Goblin Collector on its 24th burning tick and pays its bounty', () => {
    const state = trial(g('goblin', 1, 1));
    tickUntil(state, () => state.enemies.length === 1 && state.enemies[0].distance >= 64);
    // 23 hp at level 116's scale 0.7 is 16 (rounded): 16 / (40 / 60) = 24.
    expect(state.enemies[0].hp).toBe(16);
    const gold = state.gold;
    lightLeafPile(state, 0);
    for (let i = 0; i < 23; i++) tick(state);
    expect(state.enemies).toHaveLength(1);
    tick(state);
    expect(state.enemies).toHaveLength(0);
    expect(state.gold).toBe(gold + 2 + 25);
  });

  it('goes out when the wave clears, and stays spent in the next wave', () => {
    const state = trial(g('goblin', 1, 1));
    tickUntil(state, () => state.enemies.length === 1 && state.enemies[0].distance >= 64);
    lightLeafPile(state, 0);
    tickUntil(state, () => state.phase !== 'wave');
    expect(state.phase).toBe('won');
    expect(state.leafPiles![0]).toMatchObject({ used: true, burnTicksLeft: 0 });
  });

  it('is chosen by the bots\' rule: the unlit pile with the most walkers, at least the minimum, first on a tie', () => {
    const state = trial(g('goblin', 3, 0));
    tickUntil(state, () => state.enemies.length === 3 && state.enemies[0].distance >= 64);
    expect(chooseLeafPile(state, 4)).toBeUndefined();
    expect(chooseLeafPile(state, 3)).toBe(0);
    lightLeafPile(state, 0);
    expect(chooseLeafPile(state, 1)).toBeUndefined();
  });
});

describe('the bots on Harvest Fires', () => {
  it('give the same result on a rerun', () => {
    for (const bot of [botGood, botPerson]) {
      const a = runBot(createGame({ level: HARVEST_LEVELS[4] }), bot).state;
      const b = runBot(createGame({ level: HARVEST_LEVELS[4] }), bot).state;
      expect(JSON.stringify(b)).toBe(JSON.stringify(a));
      expect(a.leafPiles!.some(p => p.used)).toBe(true);
    }
  });

  it('meet the difficulty line, with these pinned rows', () => {
    const rows = HARVEST_LEVELS.map(level => [level.id, ...[botGood, botPerson, botBeginner].map(bot => {
      const { state, refused } = runBot(createGame({ level }), bot);
      expect(refused).toBe(0);
      return `${levelStars(state)}/${Math.max(0, state.lives)},${state.leafPiles!.filter(p => p.used).length}`;
    })]);
    expect(rows).toEqual(PINNED);
    const parse = (cell: string | number) => String(cell).split(/[/,]/).map(Number);
    rows.forEach(([, good, person, beginner], index) => {
      const [goodStars, , goodLit] = parse(good);
      const [personStars, personLives, personLit] = parse(person);
      const beginnerLives = parse(beginner)[1];
      expect(goodStars).toBe(3);
      expect(personStars).toBeGreaterThanOrEqual(2);
      // Each bot lights at least one pile on every level.
      expect(goodLit).toBeGreaterThanOrEqual(1);
      expect(personLit).toBeGreaterThanOrEqual(1);
      if (index < 4) expect(parse(beginner)[0]).toBeGreaterThanOrEqual(1);
      if (index > 0) {
        const [, before, beginnerBefore] = rows[index - 1];
        expect(personLives).toBeLessThanOrEqual(parse(before)[1] + 2);
        expect(beginnerLives).toBeLessThanOrEqual(parse(beginnerBefore)[1] + 3);
        // Once Beginner loses a level, it wins no later one.
        if (parse(beginnerBefore)[1] === 0) expect(beginnerLives).toBe(0);
      }
    });
    // Person falls from 20 on 116 to 13 or fewer on 125.
    expect(parse(rows[0][2])[1]).toBe(20);
    expect(parse(rows[9][2])[1]).toBeLessThanOrEqual(13);
  }, 120_000);

  it('do clearly worse without the piles: the Person bot loses a star or at least 3 lives on every level', () => {
    const rows = HARVEST_LEVELS.map(level => {
      const { state } = runBot(createGame({ level: { ...level, leafPiles: [] } }), botPerson);
      expect(state.leafPiles).toBeUndefined();
      return [level.id, `${levelStars(state)}/${Math.max(0, state.lives)}`];
    });
    expect(rows).toEqual(WITHOUT_PILES);
    rows.forEach(([, bare], index) => {
      const [stars, lives] = String(bare).split('/').map(Number);
      const [withStars, withLives] = String(PINNED[index][2]).split(/[/,]/).map(Number);
      expect(stars < withStars || lives <= withLives - 3).toBe(true);
    });
  }, 120_000);
});

/** Stars/lives,piles lit for Good, Person and Beginner (npm run sim prints the same). */
const PINNED: (string | number)[][] = [
  [116, '3/20,2', '3/20,2', '3/19,6'],
  [117, '3/18,3', '3/19,4', '2/17,6'],
  [118, '3/19,1', '3/19,1', '2/17,5'],
  [119, '3/19,2', '3/18,3', '3/19,5'],
  [120, '3/20,1', '2/17,2', '2/12,4'],
  [121, '3/18,4', '2/17,3', '0/0,4'],
  [122, '3/18,2', '2/16,2', '0/0,3'],
  [123, '3/20,1', '2/15,3', '0/0,3'],
  [124, '3/18,2', '2/13,2', '0/0,2'],
  [125, '3/20,1', '2/12,1', '0/0,2'],
];

/** Stars/lives for the Person bot on each level with its piles taken away. */
const WITHOUT_PILES: (string | number)[][] = [
  [116, '2/12'], [117, '2/14'], [118, '1/11'], [119, '2/13'], [120, '1/1'],
  [121, '2/13'], [122, '1/1'], [123, '0/0'], [124, '1/6'], [125, '1/5'],
];
