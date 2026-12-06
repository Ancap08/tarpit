import { describe, expect, it } from 'vitest';
import { enemyTint, FLASH_TICKS, NO_TINT, type Tint } from './tint';

const tint = (sinceHit: number, tarred: boolean, burning: boolean, t = 0): Tint => enemyTint(sinceHit, tarred, burning, t, 1, { ...NO_TINT });

describe('what an enemy shows when it is hit, tarred or burning', () => {
  it('is its own colours when nothing has happened to it', () => {
    expect(tint(-1e9, false, false)).toEqual(NO_TINT);
    expect(tint(1e9, false, false)).toEqual(NO_TINT);
  });

  it('flashes brightest on the tick it is hit and is back to itself after the flash', () => {
    const levels = Array.from({ length: FLASH_TICKS + 1 }, (_, i) => tint(i, false, false).er);
    expect(levels[0]).toBeGreaterThan(0.6);
    for (let i = 1; i < levels.length; i++) expect(levels[i]).toBeLessThan(levels[i - 1]);
    expect(levels[FLASH_TICKS]).toBe(0);
    // The flash is light, not a recolouring.
    expect(tint(0, false, false).r).toBe(1);
  });

  it('is coated dark while tarred, with no light of its own', () => {
    const tarred = tint(-1e9, true, false);
    expect(tarred.r).toBeLessThan(0.6);
    expect(tarred.g).toBeLessThan(tarred.r);
    expect(tarred.er + tarred.eg + tarred.eb).toBe(0);
  });

  it('glows orange while burning, wavering but never out', () => {
    const levels = Array.from({ length: 60 }, (_, t) => tint(-1e9, false, true, t));
    for (const level of levels) {
      expect(level.er).toBeGreaterThan(0.15);
      expect(level.er).toBeGreaterThan(level.eg * 2);
      expect(level.eg).toBeGreaterThan(level.eb);
    }
    expect(new Set(levels.map((level) => level.er.toFixed(3))).size).toBeGreaterThan(10);
  });

  it('shows tar and fire together, and a hit on top of both', () => {
    const both = tint(0, true, true);
    expect(both.r).toBeLessThan(0.6);
    expect(both.er).toBeGreaterThan(tint(0, false, false).er);
  });
});
