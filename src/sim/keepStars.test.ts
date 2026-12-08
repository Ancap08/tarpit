// The Old Keep's stars were saved under 21 to 25 before Act Three took those
// numbers (milestone 66). They move to 31 to 35 once, by a marker in the save.
import { describe, expect, it } from 'vitest';
import { KEEP_MARKER, moveKeepStars, parseProgress, serializeProgress, type CampaignProgress } from './campaignProgress';
import { KEEP_FIRST_LEVEL } from './keepLevels';

const twenty: CampaignProgress = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [i + 1, 2] as const));

describe('moving saved Old Keep stars', () => {
  it('moves an unmarked save\'s stars from 21 to 25 onto 31 to 35', () => {
    const old = JSON.stringify({ v: 2, stars: { ...twenty, 21: 3, 22: 0, 23: 1, 24: 2, 25: 3 } });
    expect(parseProgress(old)).toEqual({ ...twenty, 31: 3, 32: 0, 33: 1, 34: 2, 35: 3 });
  });

  it('moves only the levels that were won', () => {
    expect(parseProgress(JSON.stringify({ v: 2, stars: { ...twenty, 21: 2, 22: 1 } }))).toEqual({ ...twenty, 31: 2, 32: 1 });
  });

  it('leaves a marked save where it is, so the move happens once', () => {
    const moved = parseProgress(JSON.stringify({ v: 2, stars: { ...twenty, 21: 3, 25: 1 } }));
    const saved = serializeProgress(moved);
    expect(JSON.parse(saved)).toEqual({ v: 2, stars: { ...twenty, 31: 3, 35: 1 }, [KEEP_MARKER]: KEEP_FIRST_LEVEL });
    expect(parseProgress(saved)).toEqual(moved);
    const actThree = serializeProgress({ ...moved, 21: 2, 22: 3 });
    expect(parseProgress(actThree)).toEqual({ ...twenty, 21: 2, 22: 3, 31: 3, 35: 1 });
    expect(parseProgress(serializeProgress(parseProgress(actThree)))).toEqual(parseProgress(actThree));
  });

  it('writes a save of levels 1 to 20 byte for byte as before, with no marker', () => {
    expect(serializeProgress({ 1: 3, 2: 1 })).toBe('{"v":2,"stars":{"1":3,"2":1}}');
    expect(serializeProgress(twenty)).toBe(JSON.stringify({ v: 2, stars: twenty }));
    expect(serializeProgress({})).toBe('{"v":2,"stars":{}}');
    expect(serializeProgress({ 1: 3 }, { 16: 3 })).toBe('{"v":2,"stars":{"1":3},"ownerStars":{"16":3}}');
  });

  it('marks a save as soon as it holds any level after 20, in either table', () => {
    expect(JSON.parse(serializeProgress({ ...twenty, 21: 1 }))[KEEP_MARKER]).toBe(KEEP_FIRST_LEVEL);
    expect(JSON.parse(serializeProgress(twenty, { 22: 3 }))).toEqual({ v: 2, stars: twenty, [KEEP_MARKER]: KEEP_FIRST_LEVEL, ownerStars: { 22: 3 } });
  });

  it('keeps the version at 2 and still refuses versions it does not know', () => {
    expect(JSON.parse(serializeProgress({ ...twenty, 31: 3 })).v).toBe(2);
    expect(parseProgress(JSON.stringify({ v: 3, stars: { 21: 3 } }))).toEqual({});
  });

  it('moves a version 1 save too, and ignores a marker of another value', () => {
    expect(parseProgress(JSON.stringify({ v: 1, stars: { 1: 3, 21: 2 } }))).toEqual({ 1: 3, 31: 2 });
    expect(parseProgress(JSON.stringify({ v: 2, stars: { 21: 2 }, [KEEP_MARKER]: 21 }))).toEqual({ 31: 2 });
    expect(parseProgress(JSON.stringify({ v: 2, stars: { 21: 2 }, [KEEP_MARKER]: '31' }))).toEqual({ 31: 2 });
  });

  it('keeps the better result when both numbers hold a star, and leaves every other level alone', () => {
    expect(moveKeepStars({ 21: 3, 31: 1 })).toEqual({ 31: 3 });
    expect(moveKeepStars({ 21: 1, 31: 2 })).toEqual({ 31: 2 });
    expect(moveKeepStars({ 20: 3, 26: 2, 30: 1, 36: 3 })).toEqual({ 20: 3, 26: 2, 30: 1, 36: 3 });
    expect(moveKeepStars(twenty)).toEqual(twenty);
  });
});
