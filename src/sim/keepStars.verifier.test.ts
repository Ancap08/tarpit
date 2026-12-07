// Verifier cases for the Old Keep star move (milestone 66). Tests only.
import { describe, expect, it } from 'vitest';
import { parseProgress, serializeProgress } from './campaignProgress';

// What the old build (11d35ef) wrote: version 2, no marker, any level id >= 1 kept.
const oldBuildWrite = (stars: Record<number, number>, ownerStars?: Record<number, number>) =>
  JSON.stringify({ v: 2, stars, ...(ownerStars ? { ownerStars } : {}) });

describe('Keep star move edge cases (verifier)', () => {
  it('running the move twice changes nothing', () => {
    const once = parseProgress(oldBuildWrite({ 1: 2, 21: 3, 22: 1 }));
    const twice = parseProgress(serializeProgress(once));
    expect(twice).toEqual(once);
  });

  it('a corrupt marker, a null marker and a missing stars table do not throw', () => {
    expect(parseProgress(JSON.stringify({ v: 2, stars: { 21: 2 }, keepFrom: null }))).toEqual({ 31: 2 });
    expect(parseProgress(JSON.stringify({ v: 2, stars: { 21: 2 }, keepFrom: [31] }))).toEqual({ 31: 2 });
    expect(parseProgress(JSON.stringify({ v: 2, keepFrom: 31 }))).toEqual({});
    expect(parseProgress('{"v":2,"stars":{"21":9,"abc":1,"22":2}}')).toEqual({ 32: 2 });
  });

  // The design keeps the version at 2, so an old build that loads a new save and then saves
  // drops the marker. It keeps the numeric ids (it accepts any id >= 1), so the next load by the
  // new build sees an unmarked save with Act Three stars under 21 to 25 and moves them onto the
  // Keep. This case documents that: the desired result is that the Act Three stars stay put.
  it.fails('a new save, rewritten by the old build, then loaded by the new build keeps Act Three stars at 21 to 25', () => {
    const twenty = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [i + 1, 2]));
    const written = serializeProgress({ ...twenty, 21: 3, 22: 2, 31: 1 });
    const data = JSON.parse(written) as { stars: Record<number, number> };
    const rewrittenByOld = oldBuildWrite(data.stars); // old build ignores and drops keepFrom
    const reloaded = parseProgress(rewrittenByOld);
    expect(reloaded[21]).toBe(3);
    expect(reloaded[22]).toBe(2);
    expect(reloaded[31]).toBe(1);
  });
});
