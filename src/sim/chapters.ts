import type { Stars } from './campaignProgress';

// The first ID of each set is permanent. Adding another set to the road
// must never renumber a player's saved passes.
export const CHAPTERS = [
  { act: 5, set: 'market', first: 36, count: 10 },
] as const;

export type Chapter = typeof CHAPTERS[number];
export const chapterBoards = CHAPTERS.flatMap(({ act, set, first, count }) =>
  Array.from({ length: count }, (_, index) => ({ act, set, id: first + index, board: index + 1 })));
export const chapterBoard = (id: number) => chapterBoards.find(board => board.id === id);

/** Called only on victory. A missed bonus never prevents a pass. */
export function chapterStars(...args: [set: Chapter['set'], lives: number, bonus: number, goal?: number]): Stars {
  const [, lives] = args;
  return lives === 5 ? 3 : lives >= 3 ? 2 : 1;
}
