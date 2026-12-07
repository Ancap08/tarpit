import { describe, expect, it } from 'vitest';
import { createGame, MAP_HEIGHT, MAP_IDS, MAPS, SPECIAL_DEFS, tick, useSpecial, startWave } from '../../sim';
import { GameClock, STEP_MS } from '../loop';
import {
  DUSK, HUSH, RAISE_MS, VOLLEY, archerPlace, arrowPlace, duskAfter, hushFactor, panicAt, raiseToward, blazeSettle, blazeStands, volleyArrow, volleyShade,
  type VolleyArrow,
} from './volley';

const arrow = (): VolleyArrow => ({ x: 0, z: 0, start: 0, land: 0 });
const radius = SPECIAL_DEFS.fireArrows.radius;

describe('the Fire Arrows as a showpiece (milestone 63)', () => {
  it.each([60, 24])('a wall of %i arrows lands inside the zone, spread over it, all within a few ticks', (count) => {
    const quarters = new Set<number>();
    let first = Infinity, last = 0;
    for (let i = 0; i < count; i++) {
      const a = volleyArrow(7, i, count, radius, arrow());
      expect(Math.hypot(a.x, a.z)).toBeLessThanOrEqual(radius * VOLLEY.inside + 1e-9);
      expect(a.land).toBe(a.start + VOLLEY.flight);
      first = Math.min(first, a.land);
      last = Math.max(last, a.land);
      quarters.add((a.x > 0 ? 1 : 0) + (a.z > 0 ? 2 : 0));
    }
    expect(quarters.size).toBe(4);
    expect(last - first).toBeLessThanOrEqual(VOLLEY.spread);
    expect(last).toBeLessThanOrEqual(VOLLEY.land);
    // The sim burns from the tap: the arrows are down in under half a second.
    expect(VOLLEY.land).toBeLessThan(30);
  });

  it('an arrow leaves its archer\'s bow, arcs high, and stays where it struck', () => {
    const a = volleyArrow(3, 5, 60, radius, arrow()), p = { x: 0, y: 0, z: 0 };
    expect(arrowPlace(a, a.start - 1, 500, -80, p)).toBe(false);
    expect(arrowPlace(a, a.start, 500, -80, p)).toBe(true);
    expect(p).toEqual({ x: 500, y: VOLLEY.bow, z: -80 });
    arrowPlace(a, a.start + VOLLEY.flight / 2, 500, -80, p);
    expect(p.y).toBeGreaterThan(VOLLEY.apex);
    for (const age of [a.land, a.land + 400]) {
      arrowPlace(a, age, 500, -80, p);
      expect(p.x).toBeCloseTo(a.x, 9);
      expect(p.z).toBeCloseTo(a.z, 9);
      expect(p.y).toBeCloseTo(0, 9);
    }
  });

  it.each(MAP_IDS)('on %s sixteen archers stand along the town edge, on the board, clear of the road and of each other', (id) => {
    const path = MAPS[id].path, exitY = path[path.length - 1].y;
    const places = Array.from({ length: 16 }, (_, i) => archerPlace(i, exitY, MAP_HEIGHT));
    expect(new Set(places).size).toBe(16);
    for (const z of places) {
      expect(z).toBeGreaterThanOrEqual(14);
      expect(z).toBeLessThanOrEqual(MAP_HEIGHT - 14);
      expect(Math.abs(z - exitY)).toBeGreaterThanOrEqual(46);
    }
    const sorted = [...places].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) expect(sorted[i] - sorted[i - 1]).toBeGreaterThanOrEqual(19);
  });

  it('the arrows come up while it is aimed and go down when the aim is cancelled', () => {
    let raise = 0;
    for (let ms = 0; ms < RAISE_MS; ms += 20) raise = raiseToward(raise, true, 20);
    expect(raise).toBeCloseTo(1, 9);
    expect(raiseToward(raise, true, 500)).toBe(1);
    expect(raiseToward(raise, false, RAISE_MS / 2)).toBeCloseTo(0.5, 9);
    expect(raiseToward(0.2, false, 5000)).toBe(0);
    expect(raiseToward(0.4, true, -30)).toBe(0.4);
  });

  it('the sky is a quarter dimmer until the arrows land, then comes back', () => {
    expect(DUSK).toBe(0.25);
    expect(duskAfter(-1)).toBe(0);
    expect(duskAfter(0)).toBe(1);
    expect(duskAfter(VOLLEY.land)).toBe(1);
    expect(duskAfter((VOLLEY.land + VOLLEY.skyBack) / 2)).toBeCloseTo(0.5, 9);
    expect(duskAfter(VOLLEY.skyBack)).toBe(0);
    expect(duskAfter(600)).toBe(0);
  });

  it('one great flame stands in the circle from half a second to two seconds after the tap, then settles', () => {
    expect(blazeStands(VOLLEY.blaze)).toBe(0);
    expect(blazeStands(VOLLEY.blaze + 6)).toBe(1);
    expect(blazeStands(VOLLEY.blazeEnd)).toBe(1);
    expect(blazeStands(VOLLEY.blazeEnd + VOLLEY.breakUp / 2)).toBeCloseTo(0.5, 9);
    expect(blazeStands(VOLLEY.blazeEnd + VOLLEY.breakUp)).toBe(0);
    expect(blazeSettle(VOLLEY.blaze)).toBe(0);
    expect(blazeSettle(VOLLEY.blazeEnd + VOLLEY.breakUp)).toBe(1);
    expect(VOLLEY.blaze).toBe(30);
    expect(VOLLEY.blazeEnd).toBe(120);
    // Then the ordinary burning ground for the rest of the zone's time.
    expect(VOLLEY.blazeEnd + VOLLEY.breakUp).toBeLessThan(SPECIAL_DEFS.fireArrows.zoneTicks / 4);
  });

  it('the shadow of the volley crosses from the town side to the point hit and is gone as the arrows land', () => {
    const at = { along: 0, dark: 0 };
    expect(volleyShade(0, at)).toEqual({ along: 0, dark: 0 });
    expect(volleyShade(4, at).dark).toBe(1);
    let last = -1;
    for (let age = 0; age <= VOLLEY.land; age++) {
      const along = volleyShade(age, at).along;
      expect(along).toBeGreaterThanOrEqual(last);
      last = along;
    }
    expect(last).toBe(1);
    expect(volleyShade(VOLLEY.land, at).dark).toBe(1);
    expect(volleyShade(VOLLEY.land + 6, at).dark).toBe(0);
  });

  it('enemies panic only while the great flame stands', () => {
    expect(panicAt(0)).toBe(0);
    expect(panicAt(VOLLEY.blaze)).toBe(0);
    expect(panicAt(80)).toBe(1);
    expect(panicAt(VOLLEY.blazeEnd + VOLLEY.breakUp)).toBe(0);
    expect(panicAt(400)).toBe(0);
  });
});

describe('the clock\'s slow moment as the volley lands', () => {
  it('runs down to about a third of its speed for 0.3 s and is exactly 1 outside it', () => {
    expect(hushFactor(-1)).toBe(1);
    expect(hushFactor(HUSH.ms)).toBe(1);
    expect(hushFactor(5000)).toBe(1);
    expect(hushFactor(Number.NaN)).toBe(1);
    expect(hushFactor(0)).toBe(1);
    expect(hushFactor(HUSH.ms / 2)).toBeCloseTo(HUSH.least, 9);
    for (let ms = 0; ms < HUSH.ms; ms += 5) {
      expect(hushFactor(ms)).toBeGreaterThanOrEqual(HUSH.least - 1e-9);
      expect(hushFactor(ms)).toBeLessThanOrEqual(1);
    }
  });

  /** Ticks the clock gives over two seconds of 60 Hz frames at `speed`, with the slow moment starting `at` ms in (or never). */
  const run = (speed: number, at: number): number[] => {
    let now = 0;
    const clock = new GameClock(() => now), ticks: number[] = [];
    for (let frame = 0; frame < 120; frame++) {
      now += STEP_MS;
      ticks.push(clock.frame(STEP_MS * hushFactor(clock.nowMs - at), speed, STEP_MS));
    }
    return ticks;
  };

  it.each([1, 2])('at %ix it gives fewer ticks during the moment, whole steps of the speed always, and the speed again after', (speed) => {
    const plain = run(speed, Infinity), slowed = run(speed, 500);
    const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
    expect(sum(plain)).toBe(120 * speed);
    // 0.3 s at a mean of 0.675 of the speed: about six ticks of real time are not run.
    expect(sum(plain) - sum(slowed)).toBeGreaterThanOrEqual(5 * speed);
    expect(sum(plain) - sum(slowed)).toBeLessThanOrEqual(7 * speed);
    for (const n of slowed) expect(n % speed).toBe(0);
    expect(slowed.slice(0, 29)).toEqual(plain.slice(0, 29));
    expect(sum(slowed.slice(60))).toBeGreaterThanOrEqual(60 * speed - speed);
  });

  it('changes when ticks run and nothing they do: the game after the same ticks is the same', () => {
    const play = (frames: number[]) => {
      const state = createGame();
      startWave(state);
      let done = 0;
      for (const n of frames) {
        for (let i = 0; i < n; i++) {
          if (done === 300) useSpecial(state, 'keg', { x: state.map.path[1].x, y: state.map.path[1].y });
          tick(state);
          done++;
        }
      }
      return { done, state: JSON.stringify(state) };
    };
    const plain = run(1, Infinity), slowed = run(1, 500);
    // Six times over: twelve seconds of frames. The slowed run is given the frames it was short, so both run the same ticks.
    const a = play(Array.from({ length: 6 }, () => plain).flat());
    const slowFrames = Array.from({ length: 6 }, () => slowed).flat();
    const b = play([...slowFrames, ...Array.from({ length: a.done - slowFrames.reduce((x, y) => x + y, 0) }, () => 1)]);
    expect(b.done).toBe(a.done);
    expect(b.state).toBe(a.state);
  });
});
