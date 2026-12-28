// Optional stops in the save (docs/SCOPE-v5.md, step S): stars under IDs
// 1001 to 1999 survive parsing, the Old Keep's star move and a rewrite.
import { describe, expect, it } from 'vitest';
import { KEEP_MARKER, moveKeepStars, parseProgress, serializeProgress } from './campaignProgress';
import { KEEP_FIRST_LEVEL } from './keepLevels';
import { LEVELS } from './levels';
import { isOptionalStopId, OPTIONAL_STOPS, optionalStop, optionalStopErrors, optionalStopOpen, type OptionalStop } from './optionalStops';

const SAMPLE: readonly OptionalStop[] = [{ id: 1001, openedBy: 5 }, { id: 1066, openedBy: 66 }];
const MAIN = Array.from({ length: 66 }, (_, i) => i + 1);

describe('optional stop IDs', () => {
  it('reserves 1001 to 1999', () => {
    expect([1000, 1001, 1500, 1999, 2000, 66, 1001.5, -1001].map(isOptionalStopId)).toEqual([false, true, true, true, false, false, false, false]);
  });

  it('has no stop built in production, and that empty list is sound', () => {
    expect(OPTIONAL_STOPS).toEqual([]);
    expect(optionalStopErrors(OPTIONAL_STOPS, MAIN)).toEqual([]);
    expect(optionalStop(1001)).toBeUndefined();
  });

  it('names each stop by the main level that opens it, and checks a list', () => {
    expect(optionalStopErrors(SAMPLE, MAIN)).toEqual([]);
    expect(optionalStop(1066, SAMPLE)).toEqual({ id: 1066, openedBy: 66 });
    expect(optionalStopErrors([{ id: 67, openedBy: 5 }, { id: 1001, openedBy: 5 }, { id: 1001, openedBy: 6 }, { id: 1002, openedBy: 1001 }, { id: 1003, openedBy: 99 }], MAIN))
      .toEqual(['67: outside 1001 to 1999', '1001: repeated', '1002: opened by 1001, not a main level', '1003: opened by 99, not a main level']);
  });

  it('opens on any pass of its opener, a zero-star win included, or for the owner', () => {
    const [stop] = SAMPLE;
    expect(optionalStopOpen({}, stop)).toBe(false);
    expect(optionalStopOpen({ 4: 3 }, stop)).toBe(false);
    expect(optionalStopOpen({ 5: 0 }, stop)).toBe(true);
    expect(optionalStopOpen({}, stop, true)).toBe(true);
  });
});

describe('optional stops in the save', () => {
  it('round-trips stars under their own IDs in the version 2 save', () => {
    const progress = { 1: 3, 5: 2, 1001: 3, 1066: 0, 1999: 1 } as const;
    const raw = serializeProgress(progress);
    expect(JSON.parse(raw)).toEqual({ v: 2, stars: { 1: 3, 5: 2, 1001: 3, 1066: 0, 1999: 1 }, [KEEP_MARKER]: KEEP_FIRST_LEVEL });
    expect(parseProgress(raw)).toEqual(progress);
  });

  it('leaves IDs 1001 to 1999 alone when the Old Keep stars move', () => {
    const old = LEVELS.length + 1;
    expect(old).toBe(21);
    // An unmarked save from before Act Three: 21 moves to the Keep's first level; the optional IDs stay.
    const unmarked = JSON.stringify({ v: 2, stars: { 20: 3, [old]: 2, 1001: 3, 1021: 1, 1999: 2 } });
    expect(parseProgress(unmarked)).toEqual({ 20: 3, [KEEP_FIRST_LEVEL]: 2, 1001: 3, 1021: 1, 1999: 2 });
    expect(moveKeepStars({ 1001: 3, 1021: 1, 1025: 2, 1999: 0 })).toEqual({ 1001: 3, 1021: 1, 1025: 2, 1999: 0 });
    // A marked save keeps every ID where it is.
    const marked = JSON.stringify({ v: 2, [KEEP_MARKER]: KEEP_FIRST_LEVEL, stars: { [old]: 2, 1001: 3, 1999: 2 } });
    expect(parseProgress(marked)).toEqual({ [old]: 2, 1001: 3, 1999: 2 });
  });

  it('keeps an ID it does not know when it parses and writes the save again', () => {
    const saved = JSON.stringify({ v: 2, [KEEP_MARKER]: KEEP_FIRST_LEVEL, stars: { 1: 3, 1001: 2, 1500: 1 } });
    const rewritten = serializeProgress(parseProgress(saved));
    expect(JSON.parse(rewritten)).toEqual(JSON.parse(saved));
  });
});
