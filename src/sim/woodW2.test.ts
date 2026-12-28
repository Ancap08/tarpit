// The wood, levels 67 to 75 (docs/SCOPE-v5.md, "The King's Wood", step W2):
// each level's board and clearings, the roads it opens, and the bots' pinned
// results against the scope's difficulty line. Level 66 stays as built (wood.test.ts).
import { describe, expect, it } from 'vitest';
import { buildTower } from './actions';
import { botBeginner, botGood, botPerson, runBot } from './bots';
import { levelStars } from './campaignProgress';
import { createGame } from './game';
import { cellKey, isBuildableTerrain, standingTree, standingTrees, terrainBlock, type Cell } from './grid';
import { levelMap, MAPS, PASS, PASS_GOAT_ROAD, PASS_GOAT_TRACK, WOOD, WOOD_CHARCOAL, WOOD_CHARCOAL_ROAD, WOOD_CLEARINGS } from './map';
import { roadIds } from './roads';
import type { LevelDef } from './levelTypes';
import type { MapDef, Rect } from './types';
import { WOOD_BEGINNER_WINS_TO, WOOD_BOARDS, WOOD_FIRST_LEVEL, WOOD_LAST_LEVEL, WOOD_LEVELS } from './woodLevels';

const level = (id: number): LevelDef => WOOD_LEVELS.find(l => l.id === id)!;
const LATER = WOOD_LEVELS.filter(l => l.id > WOOD_FIRST_LEVEL);
const allCells = (): Cell[] => Array.from({ length: 450 }, (_, key) => ({ col: key % 30, row: Math.floor(key / 30) }));
const inside = (cell: Cell, r: Rect) => cell.col * 32 >= r.x && cell.col * 32 < r.x + r.width && cell.row * 32 >= r.y && cell.row * 32 < r.y + r.height;

/** The board each level is played on, the old board it is a wooded variant of, its tree price and its open cells. */
const DESIGN: Record<number, { base: MapDef; map: LevelDef['map']; treePrice: number; open: number; roads: readonly (string | undefined)[] }> = {
  67: { base: WOOD, map: 'wood', treePrice: 20, open: 14, roads: [undefined] },
  68: { base: MAPS.meadow, map: 'meadow', treePrice: 20, open: 23, roads: [undefined] },
  69: { base: WOOD_CHARCOAL, map: 'wood', treePrice: 20, open: 22, roads: [undefined, WOOD_CHARCOAL_ROAD] },
  70: { base: MAPS.switchback, map: 'switchback', treePrice: 20, open: 23, roads: [undefined] },
  71: { base: WOOD, map: 'wood', treePrice: 30, open: 22, roads: [undefined] },
  72: { base: MAPS.riverbend, map: 'riverbend', treePrice: 30, open: 15, roads: [undefined] },
  73: { base: WOOD, map: 'wood', treePrice: 40, open: 6, roads: [undefined] },
  74: { base: PASS_GOAT_TRACK, map: 'pass', treePrice: 40, open: 10, roads: [undefined, PASS_GOAT_ROAD] },
  75: { base: WOOD_CHARCOAL, map: 'wood', treePrice: 40, open: 6, roads: [undefined, WOOD_CHARCOAL_ROAD] },
};

describe('the boards of levels 67 to 75', () => {
  it('are nine levels after 66, with the scope table\'s boards and tree prices', () => {
    expect(WOOD_LEVELS.map(l => l.id)).toEqual([66, 67, 68, 69, 70, 71, 72, 73, 74, 75]);
    expect(WOOD_LAST_LEVEL).toBe(75);
    for (const l of LATER) {
      const design = DESIGN[l.id];
      expect(l.map, `map of ${l.id}`).toBe(design.map);
      expect(l.treePrice, `tree price of ${l.id}`).toBe(design.treePrice);
      expect(levelMap(l)).toBe(WOOD_BOARDS[l.id as keyof typeof WOOD_BOARDS]);
      expect(roadIds(levelMap(l))).toEqual(design.roads);
    }
    // Level 66 keeps its own board, with no board of its own named.
    expect(level(66).board).toBeUndefined();
    expect(levelMap(level(66))).toBe(WOOD);
  });

  it('share the old boards\' roads, water, landmarks and look, and leave the old boards alone', () => {
    for (const l of LATER) {
      const { base } = DESIGN[l.id];
      const board = levelMap(l);
      expect(board).not.toBe(base);
      expect(board.id).toBe(base.id);
      expect(board.path).toBe(base.path);
      expect(board.otherRoads).toBe(base.otherRoads);
      expect(board.water).toBe(base.water);
      expect(board.landmarks).toBe(base.landmarks);
      expect(board.buildSites).toBe(base.buildSites);
      expect(board.highSites).toBe(base.highSites);
      // The same terrain everywhere: the trees change only who may build where for free.
      expect(allCells().map(cell => terrainBlock(cell, board))).toEqual(allCells().map(cell => terrainBlock(cell, base)));
    }
    for (const map of [MAPS.meadow, MAPS.switchback, MAPS.riverbend, PASS, PASS_GOAT_TRACK]) expect(map.trees).toBeUndefined();
    expect(WOOD.trees).toHaveLength(450 - 30);
    expect(WOOD_CLEARINGS).toHaveLength(4);
  });

  it('put no tree on a road, a landmark, water or a crag, and every tree cell can be felled', () => {
    for (const l of LATER) {
      const board = levelMap(l);
      const state = createGame({ level: l });
      expect(board.trees!.length, `trees on ${l.id}`).toBeGreaterThan(0);
      for (const cell of board.trees!) {
        expect(terrainBlock(cell, board), `tree ${cell.col},${cell.row} on ${l.id}`).toBeUndefined();
        expect(standingTree(state, cell)).toBe(true);
      }
      expect(standingTrees(state)).toHaveLength(board.trees!.length);
      // Felling each tree with a Longbow on a fresh game: the total price, and the cell open afterwards.
      for (const cell of board.trees!) {
        const game = createGame({ level: l });
        game.gold = 1000;
        expect(buildTower(game, cell, 'longbow')).toMatchObject({ ok: true, gold: 1000 - 40 - l.treePrice! });
        expect(game.felled).toEqual([cellKey(cell)]);
        expect(standingTree(game, cell)).toBe(false);
      }
    }
  });

  it('keep the clearings as designed: open ground in the clearings only, the rest of the open ground wooded', () => {
    for (const l of LATER) {
      const board = levelMap(l) as MapDef & { clearings: readonly Rect[] };
      const state = createGame({ level: l });
      const open = allCells().filter(cell => isBuildableTerrain(cell, board) && !standingTree(state, cell));
      expect(open.length, `open cells on ${l.id}`).toBe(DESIGN[l.id].open);
      expect(open.every(cell => board.clearings.some(clearing => inside(cell, clearing)))).toBe(true);
      expect(board.trees!.some(cell => board.clearings.some(clearing => inside(cell, clearing)))).toBe(false);
    }
    // Level 72: every clearing is on the river's east bank.
    const river = MAPS.riverbend.water![0];
    expect((levelMap(level(72)) as MapDef & { clearings: readonly Rect[] }).clearings.every(r => r.x >= river.x + river.width)).toBe(true);
    // The clearings shrink on the wood: 30 open cells on 66, then 14, 22, 22, 6 and 6.
    expect([67, 69, 71, 73, 75].map(id => DESIGN[id].open)).toEqual([14, 22, 22, 6, 6]);
  });

  it('open the charcoal road on 69 and 75, both Pass roads on 74, and end 75 with two bosses', () => {
    const roads = (id: number) => [...new Set(level(id).waves.flatMap(wave => wave.groups.map(group => group.road)))];
    expect(roads(67)).toEqual([undefined]);
    expect(roads(69).sort()).toEqual([WOOD_CHARCOAL_ROAD, undefined]);
    expect(roads(74).sort()).toEqual([PASS_GOAT_ROAD, undefined]);
    expect(roads(75).sort()).toEqual([WOOD_CHARCOAL_ROAD, undefined]);
    const last = level(75).waves.at(-1)!.groups.map(group => group.type);
    expect(last.filter(type => type === 'boss' || type === 'grumblemaw')).toEqual(['boss', 'grumblemaw']);
    expect(level(75).endingBoss).toBe('grumblemaw');
    // No other wood level brings a boss.
    expect(LATER.filter(l => l.id !== 75).some(l => l.waves.some(wave => wave.groups.some(g => g.type === 'boss' || g.type === 'grumblemaw')))).toBe(false);
    // Level 70 starts with less gold than the levels either side of it.
    expect(level(70).startGold).toBeLessThan(level(69).startGold);
    expect(level(70).startGold).toBeLessThan(level(71).startGold);
    // Level 71 brings more Royal Harpies than any other wood level.
    const harpies = (l: LevelDef) => l.waves.reduce((sum, wave) => sum + wave.groups.filter(g => g.type === 'harpy').reduce((n, g) => n + g.count, 0), 0);
    expect(Math.max(...WOOD_LEVELS.filter(l => l.id !== 71).map(harpies))).toBeLessThan(harpies(level(71)));
  });
});

describe('the difficulty line for 66 to 75', () => {
  const result = (l: LevelDef, bot: typeof botGood) => {
    const run = runBot(createGame({ level: l }), bot);
    return [levelStars(run.state), Math.max(0, run.state.lives), run.state.felled?.length ?? 0, run.refused];
  };
  const rows = WOOD_LEVELS.map(l => [l.id, ...[botGood, botPerson, botBeginner].map(bot => result(l, bot))] as const);

  it('pins every bot row: stars, lives, trees felled and refusals', () => {
    expect(rows).toEqual(PINNED);
  });

  it('meets the scope\'s line: Good three stars, Person two or more with lives rising by at most 2 and 14 or fewer on 75, Beginner wins to 71', () => {
    let previous: number | undefined;
    for (const [id, good, person, beginner] of rows) {
      expect(good[0], `Good on ${id}`).toBe(3);
      expect(person[0], `Person on ${id}`).toBeGreaterThanOrEqual(2);
      if (previous !== undefined) expect(person[1] - previous, `Person's lives rise on ${id}`).toBeLessThanOrEqual(2);
      previous = person[1];
      if (id <= WOOD_BEGINNER_WINS_TO) expect(beginner[0], `Beginner on ${id}`).toBeGreaterThanOrEqual(1);
    }
    expect(rows.at(-1)![2][1]).toBeLessThanOrEqual(14);
  });
});

// [id, Good, Person, Beginner], each [stars, lives, trees felled, refused actions]; `npm run sim` prints the same rows.
const PINNED: readonly (readonly [number, ...(readonly number[])[]])[] = [
  [66, [3, 20, 1, 0], [3, 20, 1, 0], [2, 14, 13, 0]],
  [67, [3, 20, 3, 0], [3, 20, 3, 0], [2, 13, 13, 0]],
  [68, [3, 20, 2, 0], [3, 20, 1, 0], [2, 13, 14, 0]],
  [69, [3, 19, 4, 0], [3, 19, 3, 0], [2, 12, 12, 0]],
  [70, [3, 20, 4, 0], [3, 18, 4, 0], [2, 12, 12, 0]],
  [71, [3, 19, 3, 0], [3, 19, 3, 0], [1, 5, 13, 0]],
  [72, [3, 19, 1, 0], [2, 16, 1, 0], [0, 0, 8, 0]],
  [73, [3, 20, 2, 0], [2, 15, 3, 0], [0, 0, 11, 0]],
  [74, [3, 20, 4, 0], [2, 15, 5, 0], [0, 0, 10, 0]],
  [75, [3, 18, 4, 0], [2, 14, 3, 0], [0, 0, 10, 0]],
];
