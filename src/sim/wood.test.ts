// The wood and level 66 (docs/SCOPE-v5.md, "The King's Wood", step W1): the
// tree rule with exact values, the board, and the bots' pinned results.
import { describe, expect, it } from 'vitest';
import { buildPrice, buildTower, moveTower, sellTower, treePriceAt, useSpecial } from './actions';
import { enemyPosition } from './combat';
import { botBeginner, botGood, botPerson, runBot } from './bots';
import { levelStars } from './campaignProgress';
import { createGame, startWave, tick } from './game';
import { cellKey, isBuildable, isBuildableTerrain, isMoveTarget, standingTree, standingTrees, terrainBlock, type Cell } from './grid';
import { levelMap, MAPS, MAP_IDS, pathLength, PASS, resolveMap, WOOD, WOOD_CHARCOAL, WOOD_CHARCOAL_ROAD, WOOD_CLEARINGS } from './map';
import { roadPath } from './roads';
import type { GameState, MapDef } from './types';
import { WOOD_FIRST_LEVEL, WOOD_LEVELS, WOOD_TREE_PRICE } from './woodLevels';

const level = WOOD_LEVELS[0];
const TREE: Cell = { col: 10, row: 4 };
const CLEARING: Cell = { col: 12, row: 7 };

function game(gold?: number): GameState {
  const state = createGame({ level });
  if (gold !== undefined) state.gold = gold;
  return state;
}

describe('the wood', () => {
  it('is one 1664 px road west to east, four clearings and trees everywhere else off the road and the cottage', () => {
    expect(resolveMap('wood')).toBe(WOOD);
    expect(levelMap(level)).toBe(WOOD);
    expect(pathLength(WOOD)).toBe(1664);
    expect(WOOD.buildSites).toBeUndefined();
    expect(WOOD.otherRoads).toBeUndefined();
    expect(WOOD_CLEARINGS).toHaveLength(4);
    const state = game();
    const open: number[] = [];
    let road = 0, landmark = 0;
    for (let row = 0; row < 15; row++) for (let col = 0; col < 30; col++) {
      const cell = { col, row }, block = terrainBlock(cell, WOOD);
      if (block === 'path') road++;
      else if (block === 'landmark') landmark++;
      else {
        expect(block).toBeUndefined();
        if (!standingTree(state, cell)) open.push(cellKey(cell));
      }
    }
    // The clearings: 8 + 4 + 9 + 9 cells.
    expect(open).toHaveLength(30);
    expect(road + landmark + open.length + standingTrees(state).length).toBe(450);
    expect(standingTrees(state)).toHaveLength(450 - road - landmark - 30);
  });

  it('keeps the charcoal road closed on level 66 and lays it over tree cells only', () => {
    expect(level.waves.every(wave => wave.groups.every(group => group.road === undefined))).toBe(true);
    const track = roadPath(WOOD_CHARCOAL, WOOD_CHARCOAL_ROAD);
    expect(track.path[0]).toEqual({ x: 672, y: 0 });
    expect(track.path.at(-1)).toEqual(WOOD.path.at(-1));
    // Every cell the open track takes from building is a tree cell of the closed board.
    const state = game();
    const taken: Cell[] = [];
    for (let row = 0; row < 15; row++) for (let col = 0; col < 30; col++) {
      const cell = { col, row };
      if (isBuildableTerrain(cell, WOOD) && !isBuildableTerrain(cell, WOOD_CHARCOAL)) taken.push(cell);
    }
    expect(taken.length).toBeGreaterThan(0);
    expect(taken.every(cell => standingTree(state, cell))).toBe(true);
  });

  it('leaves every earlier board without trees', () => {
    for (const map of [...MAP_IDS.map(id => MAPS[id]), PASS]) {
      expect(map.trees).toBeUndefined();
      expect(standingTrees({ map })).toEqual([]);
    }
  });
});

describe('the tree rule', () => {
  it('fells and builds in one action at the total price, and the cell stays open', () => {
    const state = game();
    expect(state.gold).toBe(250);
    expect(level.treePrice).toBe(WOOD_TREE_PRICE);
    expect(standingTree(state, TREE)).toBe(true);
    expect(isBuildable(state, TREE)).toBe(true);
    expect(treePriceAt(state, TREE)).toBe(10);
    expect(buildPrice(state, TREE, 'musketeer')).toBe(60);
    expect(buildPrice(state, CLEARING, 'musketeer')).toBe(50);
    const result = buildTower(state, TREE, 'musketeer');
    expect(result).toMatchObject({ ok: true, gold: 190 });
    expect(state.felled).toEqual([cellKey(TREE)]);
    expect(state.events.at(-1)).toEqual({ kind: 'build', cell: TREE, tower: 'musketeer', felled: 10 });
    // The tree price is not part of the tower's spend.
    expect(state.towers[0].spent).toBe(50);
    expect(standingTree(state, TREE)).toBe(false);
    // Selling refunds the tower (unlocked in setup: everything spent on it), not the tree; the cell stays open.
    expect(sellTower(state, TREE)).toEqual({ ok: true, refund: 50, gold: 240 });
    expect(standingTree(state, TREE)).toBe(false);
    expect(buildPrice(state, TREE, 'longbow')).toBe(40);
    expect(buildTower(state, TREE, 'longbow')).toMatchObject({ ok: true, gold: 200 });
    expect(state.felled).toEqual([cellKey(TREE)]);
    expect(state.events.at(-1)).toEqual({ kind: 'build', cell: TREE, tower: 'longbow' });
  });

  it('refuses too little gold with the total price and changes nothing', () => {
    const state = game(55);
    expect(buildTower(state, TREE, 'musketeer')).toEqual({ ok: false, reason: 'not-enough-gold', price: 60 });
    expect(state.gold).toBe(55);
    expect(state.felled).toBeUndefined();
    expect(state.towers).toEqual([]);
    expect(standingTree(state, TREE)).toBe(true);
    // Open ground at the same gold builds, and its refusal names no tree.
    expect(buildTower(state, CLEARING, 'musketeer')).toMatchObject({ ok: true, gold: 5 });
    expect(buildTower(state, { col: 13, row: 7 }, 'musketeer')).toEqual({ ok: false, reason: 'not-enough-gold' });
  });

  it('moves a tower off a felled cell, leaving it open, but never onto a standing tree', () => {
    const state = game();
    buildTower(state, TREE, 'musketeer');
    expect(moveTower(state, TREE, { col: 10, row: 5 })).toEqual({ ok: false, reason: 'tree' });
    expect(moveTower(state, TREE, CLEARING)).toMatchObject({ ok: true });
    expect(standingTree(state, TREE)).toBe(false);
    expect(moveTower(state, CLEARING, TREE)).toMatchObject({ ok: true });
    expect(state.gold).toBe(190);
  });

  it('fells and builds with exactly the total price, leaving 0 gold', () => {
    const state = game(60);
    expect(buildTower(state, TREE, 'musketeer')).toMatchObject({ ok: true, gold: 0 });
    expect(state.gold).toBe(0);
    expect(state.felled).toEqual([cellKey(TREE)]);
    expect(state.towers.map(t => [t.type, t.spent])).toEqual([['musketeer', 50]]);
  });

  it('leaves the tree standing and the gold alone on a tower-cap or locked-tower refusal', () => {
    const capped = createGame({ level: { ...level, taxes: { rationing: 1 } } });
    expect(buildTower(capped, CLEARING, 'musketeer')).toMatchObject({ ok: true, gold: 200 });
    expect(buildTower(capped, TREE, 'longbow')).toEqual({ ok: false, reason: 'tower-cap' });
    expect(capped.gold).toBe(200);
    expect(capped.felled).toBeUndefined();
    expect(standingTree(capped, TREE)).toBe(true);
    expect(capped.towers).toHaveLength(1);

    const locked = createGame({ level: { ...level, allowedTowers: ['longbow'] } });
    expect(buildTower(locked, TREE, 'musketeer')).toEqual({ ok: false, reason: 'tower-locked' });
    expect(locked.gold).toBe(250);
    expect(locked.felled).toBeUndefined();
    expect(standingTree(locked, TREE)).toBe(true);
    expect(locked.towers).toEqual([]);
  });

  it('brings every tree back when the level is restarted', () => {
    const played = game();
    const all = standingTrees(played);
    expect(all).toHaveLength(314);
    expect(buildTower(played, TREE, 'musketeer')).toMatchObject({ ok: true });
    expect(buildTower(played, { col: 11, row: 4 }, 'longbow')).toMatchObject({ ok: true });
    expect(standingTrees(played)).toHaveLength(312);
    // Play again starts a fresh game on the same level (GameScene create()).
    const again = game();
    expect(again.felled).toBeUndefined();
    expect(standingTrees(again)).toEqual(all);
    expect(standingTree(again, TREE)).toBe(true);
    expect(again.gold).toBe(250);
  });

  it('shows the total for a tree cell and the tower price for an open cell', () => {
    const state = game();
    const prices = (cell: Cell) => (['musketeer', 'longbow', 'tarpit', 'firepot', 'cannon', 'mortar'] as const).map(type => buildPrice(state, cell, type));
    const open = prices(CLEARING);
    expect(prices(TREE)).toEqual(open.map(price => price + 10));
    expect(buildPrice(state, TREE, 'musketeer')).toBe(60);
    expect(buildPrice(state, CLEARING, 'musketeer')).toBe(50);
    // The road is no tree: its price shows no tree price.
    expect(treePriceAt(state, { col: 0, row: 3 })).toBe(0);
  });

  it('takes a moved tower on open ground or back home, never on a standing tree', () => {
    const state = game();
    buildTower(state, CLEARING, 'musketeer');
    expect(isMoveTarget(state, CLEARING, CLEARING)).toBe(true);
    expect(isMoveTarget(state, CLEARING, { col: 13, row: 7 })).toBe(true);
    // A standing tree takes a build (isBuildable) but not a move.
    expect(isBuildable(state, TREE)).toBe(true);
    expect(isMoveTarget(state, CLEARING, TREE)).toBe(false);
    expect(moveTower(state, CLEARING, TREE)).toEqual({ ok: false, reason: 'tree' });
    // The road takes neither.
    expect(isMoveTarget(state, CLEARING, { col: 0, row: 3 })).toBe(false);
    // Once felled, the cell takes a move.
    buildTower(state, TREE, 'longbow');
    sellTower(state, TREE);
    expect(isMoveTarget(state, CLEARING, TREE)).toBe(true);
    expect(moveTower(state, CLEARING, TREE)).toMatchObject({ ok: true });
  });

  it('leaves shots, ranges, specials and flyers alone: the same fight on a board without trees', () => {
    const bare: MapDef = { ...WOOD, trees: undefined };
    const fight = (map: MapDef) => {
      const state = createGame({ level, map });
      for (const cell of [{ col: 12, row: 7 }, { col: 13, row: 8 }, { col: 20, row: 9 }]) buildTower(state, cell, 'longbow');
      buildTower(state, { col: 12, row: 8 }, 'musketeer');
      const log: string[] = [];
      for (let wave = 0; wave < 3; wave++) {
        startWave(state);
        while (state.phase === 'wave') {
          // Wave 3 brings the Royal Harpies; a keg lands on the first enemy, over the trees beside the road.
          if (state.wave === 3 && state.waveTick === 600) log.push(JSON.stringify(useSpecial(state, 'keg', enemyPosition(state.enemies[0], state.map))));
          tick(state);
        }
        log.push(`${state.wave} ${state.lives} ${state.gold} ${state.tick}`);
      }
      return log;
    };
    const wooded = fight(WOOD);
    expect(wooded).toEqual(fight(bare));
    // Every Royal Harpy of wave 3 is shot down over the trees: no life lost.
    expect(wooded).toEqual(['1 20 145 1900', '2 20 218 3414', '{"ok":true,"hits":3,"kills":3,"gold":229}', '3 20 301 5370']);
  });

  it('plays the same game on a rerun', () => {
    const once = runBot(createGame({ level }), botGood).state;
    const again = runBot(createGame({ level }), botGood).state;
    expect(JSON.stringify(again)).toBe(JSON.stringify(once));
    expect(once.felled?.length).toBeGreaterThan(0);
  });
});

describe('level 66, Into the Wood', () => {
  it('is the first level of the chapter, in the wood, with tree price 10 and six waves', () => {
    expect(level).toMatchObject({ id: WOOD_FIRST_LEVEL, map: 'wood', treePrice: 10, startGold: 250, hpScale: 0.9 });
    expect(level.waves).toHaveLength(6);
    expect(level.feat).toBeUndefined();
  });

  it('pins the bots: Good 3 stars, Person at least 2, Beginner wins', () => {
    const result = (bot: typeof botGood) => {
      const run = runBot(createGame({ level }), bot);
      return { stars: levelStars(run.state), lives: run.state.lives, felled: run.state.felled?.length ?? 0, refused: run.refused };
    };
    expect(result(botGood)).toEqual({ stars: 3, lives: 20, felled: 1, refused: 0 });
    expect(result(botPerson)).toEqual({ stars: 3, lives: 20, felled: 1, refused: 0 });
    expect(result(botBeginner)).toEqual({ stars: 2, lives: 14, felled: 13, refused: 0 });
  });
});
