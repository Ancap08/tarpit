import { describe, expect, it } from 'vitest';
import {
  bonfireChoices, chooseBonfire, createBonfire, gaps, lightFuse, spareWheel,
  startBonfireWave, tickBonfire, wheels, type BonfireChoice, type BonfireState,
} from './bonfire';
import { cellCenter, isBuildableTerrain } from './grid';
import { secondsToTicks } from './time';

type Plan = readonly [seconds: number, choice?: BonfireChoice][];
const wins: Record<number, Plan> = {
  1: [[7.75], [8]],
  2: [[12.75], [7.25]],
  3: [[8.25], [15.25], [17.5]],
  4: [[9, 'forward'], [9, 'reverse'], [13.75, 'reverse']],
  5: [[10], [13.5], [16.5]],
  6: [[12.5, 'early'], [14.5, 'late'], [16, 'early']],
  7: [[13.75, 'reverse'], [7.5, 'reverse'], [9.5, 'reverse']],
  8: [[11.75, 'upper'], [8.75, 'lower'], [13.25, 'upper']],
  9: [[11.75, 'lower'], [15, 'upper'], [15.5, 'lower']],
  10: [[11.25, 'forward'], [14.75, 'reverse'], [21.5, 'reverse']],
};
const boards = Object.keys(wins).map(Number);

function advance(s: BonfireState, ticks: number) {
  for (let i = 0; i < ticks; i++) tickBonfire(s);
}

function play(id: number, plan = wins[id], offset = 0, skip = false) {
  const s = createBonfire(id);
  const hits: number[][] = [];
  for (const [seconds, choice] of plan) {
    if (s.phase === 'lost') break;
    if (choice) expect(chooseBonfire(s, choice)).toBe(true);
    expect(startBonfireWave(s)).toBe(true);
    while (s.phase === 'wave' && s.waveTick < secondsToTicks(80)) {
      if (!skip && s.waveTick === secondsToTicks(seconds) + offset) expect(lightFuse(s)).toBe(true);
      tickBonfire(s);
    }
    expect(s.phase).not.toBe('wave');
    hits.push(s.fuse.hits);
  }
  return { s, hits };
}

describe('private Bonfire Night set', () => {
  it.each(boards)('B%i clears with all crowns and lives, including half a second early or late, and loses without the fuse', id => {
    for (const offset of [0, -30, 30]) {
      const { s, hits } = play(id, wins[id], offset);
      expect(s.phase).toBe('won');
      expect(s.lives).toBe(5);
      expect(s.crowns).toBe(id <= 2 ? 2 : 3);
      for (const chain of hits) expect(chain.length).toBe(Math.min(id, 3));
    }
    expect(play(id, wins[id], 0, true).s.phase).toBe('lost');
  });

  it('has distinct roads, legal support pads and a setup-only choice where offered', () => {
    const roads = new Set<string>();
    for (const id of boards) {
      const s = createBonfire(id);
      roads.add(JSON.stringify(s.map.path));
      for (const cell of s.map.buildSites!) expect(isBuildableTerrain(cell, s.map)).toBe(true);
      for (const choice of bonfireChoices(s)) {
        expect(chooseBonfire(s, choice)).toBe(true);
        expect(s.choice).toBe(choice);
      }
      expect(gaps(s).length).toBe(wheels(s).length - 1);
      startBonfireWave(s);
      const before = structuredClone(s);
      for (const choice of bonfireChoices(s)) expect(chooseBonfire(s, choice)).toBe(false);
      expect(s).toEqual(before);
    }
    expect(roads.size).toBe(10);
  });

  it('B4 rewards opposite directions at the same time on the first two waves', () => {
    expect(play(4).hits.slice(0, 2)).toEqual([[4, 3, 2], [2, 3, 4]]);
    const wrong = play(4, [[9, 'reverse'], [9, 'forward']]);
    expect(wrong.hits).toEqual([[0, 3, 0], [0, 3, 0]]);
    expect(wrong.s.phase).toBe('lost');
  });

  it('B5 takes two beats across the canal and catches a surviving Troll', () => {
    const s = createBonfire(5);
    startBonfireWave(s);
    advance(s, secondsToTicks(10));
    lightFuse(s);
    advance(s, 75);
    expect(s.fuse.hits).toEqual([3, 4]);
    expect(s.fuse.remainingTicks).toBe(150);
    advance(s, 149);
    expect(s.fuse.hits).toHaveLength(2);
    tickBonfire(s);
    expect(s.fuse.hits).toEqual([3, 4, 1]);
    expect(s.enemies).toMatchObject([{ type: 'troll', hp: 30 }]);
  });

  it('B6 moves the same working Tar Pit and changes which crowds arrive together', () => {
    const early = createBonfire(6);
    const late = structuredClone(early);
    const pit = late.towers.find(t => t.type === 'tarpit')!;
    pit.cooldownTicks = 10;
    expect(chooseBonfire(late, 'late')).toBe(true);
    expect(pit.cooldownTicks).toBe(10);
    for (const s of [early, late]) {
      startBonfireWave(s);
      advance(s, secondsToTicks(4));
    }
    expect(early.enemies.some(e => e.slowTicksLeft > 0)).toBe(true);
    expect(late.enemies.every(e => e.slowTicksLeft === 0)).toBe(true);
    expect(play(6, [[12.5, 'late']]).s.lives).toBe(3);
  });

  it('B7 turns the same three survivors back into the second burst', () => {
    const s = createBonfire(7);
    chooseBonfire(s, 'reverse');
    startBonfireWave(s);
    advance(s, secondsToTicks(13.75));
    lightFuse(s);
    const retreat = s.enemies.filter(e => e.feathered);
    expect(retreat).toHaveLength(3);
    const start = retreat.map(e => e.distance);
    advance(s, 74);
    expect(retreat.every((e, i) => e.distance < start[i])).toBe(true);
    tickBonfire(s);
    expect(s.fuse.hits).toEqual([3, 3]);
    expect(s.enemies.every(e => !retreat.includes(e))).toBe(true);
    expect(play(7, [[13.75, 'forward']]).s.crowns).toBe(0);
  });

  it('B8 and B9 move the middle link and cover only the opposite stand with the extra tower', () => {
    for (const id of [8, 9]) {
      const s = createBonfire(id);
      const original = wheels(s);
      const spare = spareWheel(s);
      expect(spare).toBeDefined();
      expect(chooseBonfire(s, 'lower')).toBe(true);
      expect(wheels(s)).toEqual([original[0], spare, original[2]]);
      expect(spareWheel(s)).toEqual(original[1]);
      const tower = s.towers.find(t => cellCenter(t.cell).x === original[1].x)!;
      expect(Math.abs(cellCenter(tower.cell).y - original[1].y)).toBe(64);
    }
    expect(play(8, [[11.75, 'lower']]).s.lives).toBe(3);
    expect(play(9, [[11.75, 'upper']]).s.crowns).toBe(0);
  });

  it('B9 awards the crown while a Troll is still walking', () => {
    const s = createBonfire(9);
    chooseBonfire(s, 'lower');
    startBonfireWave(s);
    advance(s, secondsToTicks(11.75));
    lightFuse(s);
    advance(s, 150);
    expect(s.fuse.crown).toBe(true);
    expect(s.enemies.some(e => e.type === 'troll' && e.hp === 30)).toBe(true);
  });

  it('B10 lets the King survive the first blast, then catches his two Hound packs in reverse', () => {
    const s = play(10, wins[10].slice(0, 2)).s;
    chooseBonfire(s, 'reverse');
    startBonfireWave(s);
    advance(s, secondsToTicks(21.5));
    const king = s.enemies.find(e => e.type === 'grumblemaw')!;
    expect(king.hp).toBe(110);
    lightFuse(s);
    expect(king.hp).toBe(40);
    expect(s.packs).toEqual([]);
    advance(s, 150);
    expect(s.fuse.hits).toEqual([6, 4, 5]);
    expect(s.crowns).toBe(3);
    expect(play(10, [...wins[10].slice(0, 2), [21.5, 'forward']]).s.phase).toBe('lost');
  });
});
