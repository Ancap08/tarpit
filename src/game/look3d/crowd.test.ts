// Step F1: a crowd held at the gate is drawn as a queue (crowd.ts). Drawing only: the rules' places are not read back.
import { describe, expect, it } from 'vitest';
import { Crowd, CROWD, follow, placeOf, type Queued, type Walker } from './crowd';

const GATE = 1000;
const walker = (id: number, distance: number, extra: Partial<Walker> = {}): Walker => ({ id, distance, gateAt: GATE, flying: false, ...extra });

describe('the queue at the gate', () => {
  it('gives each walker within reach the next place, in the order they came, and none to a flyer, one far off or one on no gate\'s road', () => {
    const crowd = new Crowd();
    let places = crowd.places([walker(5, GATE), walker(2, GATE - 50)], true);
    expect([...places]).toEqual([[5, 0], [2, 1]]);
    places = crowd.places([walker(5, GATE), walker(2, GATE), walker(9, GATE - 20), walker(3, GATE, { flying: true }), walker(4, GATE - CROWD.reach - 1), walker(7, GATE, { gateAt: undefined })], true);
    expect([...places]).toEqual([[5, 0], [2, 1], [9, 2]]);
    // One killed in front: the rest move up a place.
    places = crowd.places([walker(2, GATE), walker(9, GATE)], true);
    expect([...places]).toEqual([[2, 0], [9, 1]]);
    // The gate falls: no queue.
    expect(crowd.places([walker(2, GATE), walker(9, GATE)], false).size).toBe(0);
  });

  it('stands three across, the first in the middle, a row every CROWD.step px back, and a large crowd in the last row', () => {
    expect([0, 1, 2, 3].map(placeOf)).toEqual([{ back: 0, side: 0 }, { back: 0, side: -CROWD.side }, { back: 0, side: CROWD.side }, { back: CROWD.step, side: 0 }]);
    expect(placeOf(1000).back).toBe((CROWD.rows - 1) * CROWD.step);
    // Twenty walkers stand on twenty different spots.
    const spots = new Set(Array.from({ length: 20 }, (_, i) => JSON.stringify(placeOf(i))));
    expect(spots.size).toBe(20);
  });

  it('draws a walker standing at its place while the rules have it walk on to the gate, and lets it catch up at a walking pace when the gate falls', () => {
    const q: Queued = { lag: 0, k: 0, side: 0 };
    const slot = 4, place = placeOf(slot), stand = GATE - place.back;
    // Far from its place: drawn where the rules have it.
    follow(q, stand - 100, GATE, slot, 1);
    expect(q.lag).toBe(0);
    // The rules walk it on to the gate; it is drawn standing at its place.
    for (const d of [stand, stand + 5, GATE]) {
      follow(q, d, GATE, slot, 1);
      expect(d - q.lag).toBeCloseTo(stand, 6);
    }
    // It turns to its place across the road over a few ticks, not at once.
    expect(q.k).toBeGreaterThan(0);
    expect(q.k).toBeLessThan(1);
    for (let i = 0; i < 40; i++) follow(q, GATE, GATE, slot, 1);
    expect(q.k).toBe(1);
    expect(q.side).toBe(place.side);
    // The gate falls: the lag closes at CROWD.close px a tick, never at once.
    const lag = q.lag;
    follow(q, GATE + 1, GATE, undefined, 1);
    expect(q.lag).toBeCloseTo(lag - CROWD.close, 6);
    for (let i = 0; i < 100; i++) follow(q, GATE + 2 + i, GATE, undefined, 1);
    expect(q.lag).toBe(0);
    expect(q.k).toBe(0);
  });
});
