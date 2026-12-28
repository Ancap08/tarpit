import { describe, expect, it } from 'vitest';
import {
  BEAT_TICKS, canLightFuse, createBonfire, lightFuse, startBonfireWave, tickBonfire, type BonfireState,
} from './bonfire';
import { areaSpecialTargets } from './actions';
import { secondsToTicks } from './time';

function advance(s: BonfireState, ticks: number) {
  for (let t = 0; t < ticks; t++) tickBonfire(s);
}

function play(times: readonly (number | null)[]) {
  const s = createBonfire();
  const hits: number[][] = [];
  for (const seconds of times) {
    if (s.phase === 'lost') break;
    expect(startBonfireWave(s)).toBe(true);
    expect(s.fuse.hits).toEqual([]);
    while (s.phase === 'wave' && s.waveTick < secondsToTicks(60)) {
      if (seconds !== null && s.waveTick === secondsToTicks(seconds)) expect(lightFuse(s)).toBe(true);
      tickBonfire(s);
    }
    expect(s.phase).not.toBe('wave');
    hits.push(s.fuse.hits);
  }
  return { s, hits };
}

describe('Bonfire Night B3', () => {
  it('lights once per wave with an immediate hit and two exact 75-tick beats', () => {
    const s = createBonfire();
    expect(lightFuse(s)).toBe(false);
    startBonfireWave(s);
    advance(s, secondsToTicks(8.25));
    expect(canLightFuse(s)).toBe(true);
    expect(lightFuse(s)).toBe(true);
    expect(s.fuse.hits).toEqual([3]);
    expect(s.events.filter(e => e.kind === 'kill' && e.cause === 'special')).toHaveLength(3);
    expect(lightFuse(s)).toBe(false);
    advance(s, 74);
    expect(s.fuse.hits).toEqual([3]);
    expect(s.fuse.remainingTicks).toBe(1);
    tickBonfire(s);
    expect(s.fuse.hits).toEqual([3, 3]);
    expect(s.fuse.remainingTicks).toBe(75);
    advance(s, 74);
    expect(s.fuse.hits).toEqual([3, 3]);
    expect(s.crowns).toBe(0);
    tickBonfire(s);
    expect(s.fuse).toEqual({ used: true, remainingTicks: 0, hits: [3, 3, 2], crown: true });
    expect(s.crowns).toBe(1);
    expect(lightFuse(s)).toBe(false);
    tickBonfire(s);
    expect(s.phase).toBe('setup');
    expect(startBonfireWave(s)).toBe(true);
    expect(s.fuse.used).toBe(false);
    expect(s.fuse.crown).toBe(false);
    expect(s.crowns).toBe(1);
  });

  it('uses the current circle, including the edge, and removes only enemies inside it', () => {
    const s = createBonfire();
    startBonfireWave(s);
    advance(s, 108); // First Hound at x 214, exactly 74 px from the first centre.
    const before = structuredClone(s);
    lightFuse(s);
    expect(s.fuse.hits).toEqual([1]);
    expect(s.enemies).toEqual(before.enemies.slice(1));
    advance(s, 2 * BEAT_TICKS);
    expect(s.fuse.hits).toEqual([1, 0, 0]);
    expect(s.crowns).toBe(0);
  });

  it('gives time to react to the formations without watching a clock', () => {
    const s = createBonfire();
    for (const wave of [1, 2, 3]) {
      startBonfireWave(s);
      const circle = wave === 1 ? { x: 288, y: 336 } : { x: 464, y: 224 };
      const needed = wave === 1 ? 3 : 1;
      while (s.waveTick < secondsToTicks(20)) {
        const reds = areaSpecialTargets(s, circle, 74).filter(e => e.type === 'shieldbearer');
        if (reds.length >= needed) break;
        tickBonfire(s);
      }
      expect(s.waveTick).toBeLessThan(secondsToTicks(20));
      // Every tick over the next 1.5 seconds is a valid full-life, three-hit tap.
      for (let response = 0; response <= 90; response++) {
        const run = structuredClone(s);
        advance(run, response);
        lightFuse(run);
        while (run.phase === 'wave' && run.waveTick < secondsToTicks(60)) tickBonfire(run);
        expect(run.phase).toBe(wave === 3 ? 'won' : 'setup');
        expect(run.lives).toBe(5);
        expect(run.fuse.crown).toBe(true);
      }
      advance(s, 30);
      lightFuse(s);
      while (s.phase === 'wave' && s.waveTick < secondsToTicks(60)) tickBonfire(s);
    }
  });

  it('replays all three waves exactly, including tower kills and crown awards', () => {
    const script = [8.25, 15.25, 17.5];
    const run = play(script);
    expect(run.hits).toEqual([[3, 3, 2], [3, 4, 3], [2, 5, 4]]);
    expect(run.s.phase).toBe('won');
    expect(run.s.crowns).toBe(3);
    expect(run.s.lives).toBe(5);
    expect(run.s.towers[0].kills).toBe(5);
    expect(play(script)).toEqual(run);
    expect(lightFuse(run.s)).toBe(false);
  });

  it('makes the largest first blast on wave three cost three lives and the crown', () => {
    const early = play([8.25, 15.25, 9.5]);
    expect(early.hits[2]).toEqual([5, 0, 0]);
    expect(early.s.crowns).toBe(2);
    expect(early.s.lives).toBe(2);
  });

  it('loses if the fuse is ignored, rushed, or lit on the teaching beat every time', () => {
    for (const script of [[null, null, null], [0, 0, 0], [8.25, 8.25, 8.25]]) {
      const { s } = play(script);
      expect(s.phase).toBe('lost');
      expect(lightFuse(s)).toBe(false);
    }
  });

  it('finishes an already lit chain on the last beat even if the road empties sooner', () => {
    const s = createBonfire();
    startBonfireWave(s);
    advance(s, secondsToTicks(36));
    expect(lightFuse(s)).toBe(true);
    advance(s, 149);
    expect(s.enemies).toHaveLength(0);
    expect(s.phase).toBe('wave');
    expect(s.fuse.hits).toEqual([0, 0]);
    expect(s.events).toEqual([]);
    tickBonfire(s);
    expect(s.phase).toBe('setup');
    expect(s.fuse.hits).toEqual([0, 0, 0]);
    expect(s.events.filter(e => e.kind === 'waveClear')).toHaveLength(1);
    expect(s.gold).toBe(play([null]).s.gold);
  });
});
