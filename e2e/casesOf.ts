import { test } from '@playwright/test';

/**
 * The list a test generator loops over, with a guard (citadel step T3 fix round): when the list is empty, a test
 * that fails is registered in its place, so a loop can never drop its tests without a trace.
 */
export function casesOf<T>(name: string, list: readonly T[]): readonly T[] {
  if (!list.length) test(`${name}: the generator has cases`, () => { throw new Error(`${name} produced no tests`); });
  return list;
}
