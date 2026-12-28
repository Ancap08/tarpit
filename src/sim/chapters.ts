import type { Stars } from './campaignProgress';

// The first ID of each set is permanent. Adding another set to the road
// must never renumber a player's saved passes.
export const CHAPTERS = [
  { act: 5, set: 'market', first: 36, count: 10 },
  { act: 6, set: 'bonfire', first: 46, count: 10 },
  { act: 7, set: 'refund', first: 56, count: 10 },
] as const;

export type Chapter = typeof CHAPTERS[number];
export const chapterBoards = CHAPTERS.flatMap(({ act, set, first, count }) =>
  Array.from({ length: count }, (_, index) => ({ act, set, id: first + index, board: index + 1 })));
export const chapterBoard = (id: number) => chapterBoards.find(board => board.id === id);

/** Called only on victory. A missed bonus never prevents a pass. */
export function chapterStars(set: Chapter['set'], lives: number, bonus: number, goal?: number): Stars {
  if (set === 'market') return lives === 5 ? 3 : lives >= 3 ? 2 : 1;
  if (set === 'bonfire') return bonus === goal ? 3 : bonus > 0 ? 2 : 1;
  // Both objectives matter on the one-sack road, too.
  return bonus === goal && lives === 3 ? 3 : bonus === goal || lives === 3 ? 2 : 1;
}
