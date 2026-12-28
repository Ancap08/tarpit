import { describe, expect, it } from 'vitest';
import {
  berthPosition, berths, canStartMarketWave, chooseMarket, createMarket, crossingTicks, ferryPosition,
  marketChoices, sail, shoreTowers, startMarketWave, tickMarket, tide, type MarketChoice, type MarketState,
} from './floatingMarket';
import { isBuildableTerrain } from './grid';
import { secondsToTicks } from './time';
import { towerStats } from './towers';

type Plan = readonly [departure: number, choice?: MarketChoice][];
const wins: Record<number, Plan> = {
  1: [[5], [6]],
  2: [[5, 'longbow'], [5]],
  3: [[6], [8], [12]],
  4: [[6, 'near'], [5, 'far'], [5, 'far']],
  5: [[5], [11.5], [12]],
  6: [[5], [7], [11]],
  7: [[5, 'airDeck'], [6, 'airShore'], [8, 'airDeck']],
  8: [[11, 'coupled'], [13, 'coupled'], [15, 'ashore']],
  9: [[7.5, 'short'], [9, 'short'], [12, 'long']],
  10: [[6, 'short'], [11, 'long'], [13, 'short']],
};

function play(id: number, plan = wins[id]) {
  const s = createMarket(id);
  const clean: boolean[] = [];
  let strikes = 0;
  for (const [departure, choice] of plan) {
    if (s.phase === 'lost') break;
    if (choice) expect(chooseMarket(s, choice)).toBe(true);
    expect(startMarketWave(s)).toBe(true);
    while (s.phase === 'wave' && s.waveTick < secondsToTicks(60)) {
      if (s.waveTick === secondsToTicks(departure)) expect(sail(s)).toBe(true);
      const landing = s.ferry.remainingTicks === 1;
      tickMarket(s);
      if (landing) clean.push(s.cleanLanding);
      for (const event of s.events) if (event.kind === 'guardStrike') strikes++;
    }
    expect(s.phase).not.toBe('wave');
  }
  return { s, clean, strikes };
}

function advance(s: MarketState, ticks: number) {
  for (let t = 0; t < ticks; t++) tickMarket(s);
}

describe('private Floating Market set', () => {
  it.each(Object.keys(wins).map(Number))('A%i clears every wave without leaks via ordinary play', id => {
    const { s, clean, strikes } = play(id);
    expect(s.phase).toBe('won');
    expect(s.lives).toBe(5);
    expect(s.deckKills).toBeGreaterThan(0);
    expect(clean).toEqual(wins[id].map(() => id === 10));
    expect(strikes > 0).toBe(id === 6);
  });

  it('uses ten distinct roads with legal pads and distinct berth positions', () => {
    const roads = new Set<string>();
    for (const id of Object.keys(wins).map(Number)) {
      const s = createMarket(id);
      roads.add(JSON.stringify(s.map.path));
      for (const cell of s.map.buildSites!) expect(isBuildableTerrain(cell, s.map)).toBe(true);
      const docks = berths(s).map(b => berthPosition(s, b));
      expect(new Set(docks.map(p => JSON.stringify(p))).size).toBe(id >= 9 ? 3 : 2);
      for (const choice of marketChoices(s)) {
        expect(chooseMarket(s, choice)).toBe(true);
        expect(new Set(s.towers).size).toBe(s.towers.length);
      }
    }
    expect(roads.size).toBe(10);
  });

  it('A2 requires a purchase, refunds before wave 1, and locks the loadout thereafter', () => {
    const s = createMarket(2);
    expect(s.gold).toBe(80);
    expect(s.towers).toHaveLength(0);
    expect(canStartMarketWave(s)).toBe(false);
    expect(startMarketWave(s)).toBe(false);
    expect(chooseMarket(s, 'tarpit')).toBe(false);
    expect(chooseMarket(s, 'longbow')).toBe(true);
    expect(s.gold).toBe(0);
    expect(s.towers.map(t => t.spent)).toEqual([40, 40]);
    expect(towerStats(s.ferry.cannon).range).toBe(150);
    expect(chooseMarket(s, 'cannon')).toBe(true);
    expect(s.gold).toBe(0);
    expect(s.towers.map(t => t.spent)).toEqual([80]);
    expect(towerStats(s.ferry.cannon).range).toBe(105);
    expect(startMarketWave(s)).toBe(true);
    expect(chooseMarket(s, 'longbow')).toBe(false);
    expect(sail(s)).toBe(true);
    advance(s, secondsToTicks(25));
    expect(s.phase).toBe('setup');
    expect(chooseMarket(s, 'longbow')).toBe(false);
    expect(play(2, [[5, 'cannon'], [6]]).s.phase).toBe('won');
  });

  it('A4 reverses direction and the right-side entrance makes the starting bank matter', () => {
    const s = createMarket(4);
    chooseMarket(s, 'far');
    expect(ferryPosition(s)).toEqual(berthPosition(s, 'far'));
    startMarketWave(s);
    expect(chooseMarket(s, 'near')).toBe(false);
    sail(s);
    advance(s, 90);
    expect(ferryPosition(s)).toEqual(berthPosition(s, 'near'));
    expect(play(4, [[6], [5], [5]]).s.phase).toBe('lost');
  });

  it('A5 locks the tide at departure, including the tick just before high water', () => {
    const s = createMarket(5);
    startMarketWave(s);
    advance(s, 239);
    expect(tide(s)).toEqual({ fast: false, remainingTicks: 1 });
    const early = structuredClone(s);
    sail(early);
    tickMarket(early);
    expect(early.ferry.remainingTicks).toBe(179);
    expect(crossingTicks(early)).toBe(180);
    tickMarket(s);
    expect(tide(s)).toEqual({ fast: true, remainingTicks: 180 });
    expect(crossingTicks(s)).toBe(90);
    advance(s, 180);
    expect(tide(s)).toEqual({ fast: false, remainingTicks: 240 });
  });

  it('A7 moves the actual anti-air tower between shore and deck with its reload intact', () => {
    const s = createMarket(7);
    const gun = s.ferry.cannon;
    expect(gun.type).toBe('musketeer');
    gun.cooldownTicks = 31;
    expect(chooseMarket(s, 'airShore')).toBe(true);
    expect(shoreTowers(s)[0]).toBe(gun);
    expect(s.ferry.cannon.type).toBe('cannon');
    expect(chooseMarket(s, 'airDeck')).toBe(true);
    expect(s.ferry.cannon).toBe(gun);
    expect(gun.cooldownTicks).toBe(31);
    expect(play(7, [[5], [6], [8]]).s.lives).toBe(4);
  });

  it('A8 keeps both firing clocks and the burn tally when sailing and changing plans', () => {
    const s = createMarket(8);
    const [fire, tar] = s.ferry.decks;
    expect(crossingTicks(s)).toBe(240);
    chooseMarket(s, 'ashore');
    expect(crossingTicks(s)).toBe(180);
    expect(shoreTowers(s)).toEqual([tar]);
    chooseMarket(s, 'coupled');
    startMarketWave(s);
    advance(s, secondsToTicks(11));
    const clocks = [fire.cooldownTicks, tar.cooldownTicks];
    sail(s);
    expect(s.towers).toHaveLength(0);
    advance(s, 1);
    expect(s.ferry.decks.map(t => t.cooldownTicks)).toEqual(clocks.map(t => Math.max(0, t - 1)));
    advance(s, 149);
    expect(s.towers).toEqual([fire, tar]);
    advance(s, secondsToTicks(25));
    expect(s.deckKills).toBe(5);
    expect(chooseMarket(s, 'ashore')).toBe(true);
    expect(s.deckKills).toBe(5);
    expect(play(8, [[11, 'ashore'], [13, 'coupled'], [15, 'ashore']]).s.lives).toBe(3);
  });

  it('A9 and A10 trade a longer journey for coverage of the late bend', () => {
    const s = createMarket(9);
    const short = crossingTicks(s);
    chooseMarket(s, 'long');
    expect(crossingTicks(s)).toBe(short + 60);
    expect(play(9, [[7.5], [9, 'long'], [12]]).s.phase).toBe('lost');
    expect(play(9, [[7.5], [9], [12]]).s.lives).toBe(4);
    expect(play(10, [[6], [11], [13]]).s.lives).toBe(3);
    expect(play(10, [[6], [11, 'long'], [13]]).s.lives).toBe(4);
    expect(play(10, [[0]]).clean).toEqual([false]);
  });

  it.each([8, 9, 10])('A%i punishes blindly sailing at the first high tide', id => {
    expect(play(id, [[4], [4], [4]]).s.phase).toBe('lost');
  });
});
