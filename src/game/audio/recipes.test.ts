import { describe, expect, it } from 'vitest';
import { BUDGET_PRIORITY } from './mixer';
import { BLOCKER_HIT_THIN_MS, deathSound, EXIT_THIN_MS, FEEL_LIMITS, FEEL_SOUNDS, GUARD_STRIKE_THIN_MS, LEVEL_TIERS, levelTier, LOW_SOUNDS, RECIPES, recipeLength, SMALL_THIN_MS, SOUND_NAMES, type SoundName } from './recipes';

/** The stated length limits (docs/DESIGN.md "Sound"): 0.6 s unless noted. */
const LIMIT: Partial<Record<SoundName, number>> = {
  waveStart: 0.75,
  'special.keg': 0.8,
  bossArrive: 1.5,
  bossFall: 1.5,
  grumblemawArrive: 1.5,
  grumblemawFall: 1.5,
  act2: 0.75,
  win: 2,
  lose: 2,
};

describe('recipes', () => {
  it('every sound has a recipe and every recipe a name', () => {
    expect(Object.keys(RECIPES).sort()).toEqual([...SOUND_NAMES].sort());
  });

  it.each(SOUND_NAMES)('%s keeps its length limit and gentle filters', (name) => {
    const r = RECIPES[name];
    expect(recipeLength(r)).toBeGreaterThan(0.015);
    expect(recipeLength(r)).toBeLessThanOrEqual(LIMIT[name] ?? 0.6);
    for (const l of r.layers) {
      expect(l.env.a).toBeGreaterThan(0);
      expect(l.env.d).toBeGreaterThan(0);
      expect(l.filter?.q ?? 0.707).toBeLessThanOrEqual(1.2);
    }
  });

  it('the boss sounds and jingles are the longest', () => {
    const len = (n: SoundName) => recipeLength(RECIPES[n]);
    const others = SOUND_NAMES.filter((n) => !['bossArrive', 'bossFall', 'grumblemawArrive', 'grumblemawFall', 'win', 'lose'].includes(n));
    for (const n of others) expect(len(n)).toBeLessThan(len('bossFall'));
  });

  it('the level tiers rise: ticks under shots under impacts, moments under big moments', () => {
    const t = LEVEL_TIERS;
    expect(t.tick[1]).toBeLessThan(t.shot[0]);
    expect(t.shot[1]).toBeLessThan(t.impact[0]);
    expect(t.impact[1]).toBeLessThanOrEqual(t.moment[0]);
    expect(t.moment[1]).toBeLessThanOrEqual(t.big[0]);
    expect(levelTier('hit')).toBe('tick');
    expect(levelTier('shot.firepot')).toBe('shot');
    expect(levelTier('death.large')).toBe('impact');
    expect(levelTier('coin')).toBe('action');
    expect(levelTier('waveStart')).toBe('moment');
    expect(levelTier('special.keg')).toBe('big');
    expect(levelTier('bossFall')).toBe('big');
    for (const n of ['boonOffer', 'boonPick'] as const) expect(levelTier(n)).toBe('action');
    for (const n of ['act2', 'packCall'] as const) expect(levelTier(n)).toBe('moment');
    for (const n of ['grumblemawArrive', 'grumblemawFall'] as const) expect(levelTier(n)).toBe('big');
  });

  it('quiet repeat sounds and the exit warning thin over a longer window', () => {
    for (const n of ['hit', 'impact.musketeer', 'death.small'] as const) expect(RECIPES[n].thin).toBe(SMALL_THIN_MS);
    expect(RECIPES.exit.thin).toBe(EXIT_THIN_MS);
    expect(RECIPES.blockerHit.thin).toBe(BLOCKER_HIT_THIN_MS);
    expect(RECIPES.blockerHit.priority).toBeLessThanOrEqual(BUDGET_PRIORITY);
    expect(levelTier('blockerHit')).toBe('tick');
    expect(RECIPES.guardStrike.thin).toBe(GUARD_STRIKE_THIN_MS);
    expect(RECIPES.guardStrike.priority).toBeLessThanOrEqual(BUDGET_PRIORITY);
    expect(levelTier('guardStrike')).toBe('tick');
    expect(SOUND_NAMES.filter((n) => RECIPES[n].thin !== undefined).sort()).toEqual(['blockerHit', 'death.small', 'exit', 'guardStrike', 'hit', 'impact.musketeer']);
  });

  it('every low sound has a mid layer (200 to 900 Hz) for small speakers', () => {
    for (const n of LOW_SOUNDS) {
      const mid = RECIPES[n].layers.some((l) =>
        l.kind === 'tone' ? l.f0 >= 200 && l.f0 <= 900 && l.wave !== 'sine' : l.filter?.type === 'bandpass' && l.filter.f0 >= 200 && l.filter.f0 <= 900,
      );
      expect(mid, n).toBe(true);
    }
  });

  it('milestone 64: the click and the thud exist, are short, and cannot reach full scale', () => {
    expect(FEEL_SOUNDS).toEqual({ tap: 'press', build: 'place', refuse: 'deny' });
    for (const name of ['press', 'place'] as const) {
      const r = RECIPES[name];
      expect(r, name).toBeDefined();
      expect(recipeLength(r), `${name} length`).toBeLessThanOrEqual(FEEL_LIMITS[name].length);
      // Even if every layer peaked together the sound would stay under full scale; the measured peak is checked in e2e/feel.spec.ts.
      expect(r.gain * r.layers.reduce((sum, l) => sum + l.gain, 0), `${name} worst case`).toBeLessThan(1);
      expect(r.priority).toBe(RECIPES.tap.priority);
      expect(levelTier(name)).toBe('action');
      expect(r.thin).toBeUndefined();
    }
    // The click is as short as the tap it replaces; the thud is shorter than the chime it replaces.
    expect(recipeLength(RECIPES.press)).toBeLessThanOrEqual(0.04);
    expect(recipeLength(RECIPES.place)).toBeLessThan(recipeLength(RECIPES.build));
    expect(FEEL_LIMITS.press.peak).toBeLessThanOrEqual(0.45);
    expect(FEEL_LIMITS.place.peak).toBeLessThanOrEqual(0.6);
    // The thud rests on low frequencies, so it is held to the small-speaker rule.
    expect(LOW_SOUNDS).toContain('place');
  });

  it('milestone 64: the refusal knock is two short dry knocks, shorter than the two notes it stands in for', () => {
    const r = RECIPES.deny;
    expect(recipeLength(r)).toBeCloseTo(0.13, 6);
    expect(recipeLength(r)).toBeLessThanOrEqual(FEEL_LIMITS.deny.length);
    expect(recipeLength(r)).toBeLessThan(recipeLength(RECIPES.refuse) / 2);
    expect(r.priority).toBe(RECIPES.refuse.priority);
    expect(levelTier('deny')).toBe('action');
    expect(r.thin).toBeUndefined();
    // Two knocks 70 ms apart, the second lower; the first is over before the second starts.
    const tones = r.layers.filter((l) => l.kind === 'tone');
    expect(tones.map((l) => l.at ?? 0)).toEqual([0, 0.07]);
    expect(tones[1].f0).toBeLessThan(tones[0].f0);
    expect(tones[0].env.a + tones[0].env.d).toBeLessThanOrEqual(0.07);
    // No note is held long enough to be a tune.
    for (const l of r.layers) expect(l.env.h ?? 0).toBeLessThanOrEqual(0.02);
    // Each knock alone stays under full scale even if its layers peaked together.
    for (const at of [0, 0.07]) expect(r.gain * r.layers.filter((l) => (l.at ?? 0) === at).reduce((sum, l) => sum + l.gain, 0)).toBeLessThan(1);
    expect(LOW_SOUNDS).toContain('deny');
  });

  it('death pops fall in pitch with size', () => {
    expect(deathSound('goblin')).toBe('death.small');
    expect(deathSound('harpy')).toBe('death.small');
    expect(deathSound('wolf')).toBe('death.medium');
    expect(deathSound('shieldbearer')).toBe('death.medium');
    expect(deathSound('troll')).toBe('death.large');
    const f0 = (n: SoundName) => (RECIPES[n].layers[0].kind === 'tone' ? RECIPES[n].layers[0].f0 : 0);
    expect(f0('death.small')).toBeGreaterThan(f0('death.medium'));
    expect(f0('death.medium')).toBeGreaterThan(f0('death.large'));
    expect(f0('death.large')).toBeGreaterThan(f0('bossFall'));
  });
});
