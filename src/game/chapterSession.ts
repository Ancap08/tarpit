import type { Chapter } from '../sim/chapters';
import { CHAPTER_TEXT } from './names';

export interface ChapterSession {
  acknowledgeIntro?: () => void;
  id: number;
  board: number;
  hasNext: boolean;
  muted: boolean;
  speed: 1 | 2;
  setMuted(muted: boolean): void;
  setSpeed(speed: 1 | 2): void;
  win(lives: number, bonus: number, goal?: number): number;
  next(): void;
  map(): void;
}

/** A top-level preview has no campaign session, even with a board hash. */
export function chapterSession(set: Chapter['set']): ChapterSession | undefined {
  const session = (window.frameElement as (Element & { tarpitChapter?: ChapterSession & { set: string } }) | null)
    ?.tarpitChapter;
  if (session?.set !== set) {
    location.replace(import.meta.env.BASE_URL);
    return undefined;
  }
  if (session.acknowledgeIntro) introduce(set, session.acknowledgeIntro);
  return session;
}

const marks = {
  market: '<path d="M5 30h38l-6 8H12zM24 6v24M20 10 9 26h11zm8 1 10 15H28zM7 43q4-3 8 0t8 0 8 0 8 0"/>',
  bonfire: '<circle cx="24" cy="23" r="4"/><path d="M24 14V4m6 13 8-8m-5 14h11M30 29l8 8M18 17l-8-8m5 14H4m14 6-8 8m14-5v12M7 15l2 1m30 14 2 1M16 5l1 2m14 0 1-2"/>',
  refund: '<path d="M3 12h5l5 19h27l4-14H10m5-1q-1-6 5-8l-2-4h11l-2 4q6 2 6 8M17 24h20"/><circle cx="18" cy="37" r="5"/><circle cx="35" cy="37" r="5"/>',
};

function introduce(set: Chapter['set'], acknowledge: () => void): void {
  const copy = CHAPTER_TEXT[set];
  const dialog = document.createElement('dialog');
  dialog.id = 'chapter-intro';
  dialog.setAttribute('aria-labelledby', 'chapter-name');
  dialog.setAttribute('aria-describedby', 'chapter-story chapter-tip');
  dialog.innerHTML = `
    <svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5"
      stroke-linejoin="round" stroke-linecap="round">${marks[set]}</svg>
    <small>${copy.tab}</small>
    <h2 id="chapter-name">${copy.name}</h2>
    <p id="chapter-story">${copy.story}</p>
    <p id="chapter-tip">${copy.tip}</p>
    <button id="chapter-continue" autofocus>${copy.enter}</button>`;
  // Leave Enter and Space to the button, away from the board's shortcuts.
  dialog.onkeydown = event => event.stopPropagation();
  dialog.oncancel = event => event.preventDefault();
  dialog.querySelector('button')!.onclick = () => {
    acknowledge();
    dialog.close();
    dialog.remove();
    document.getElementById('action')?.focus({ preventScroll: true });
  };
  document.body.append(dialog);
  dialog.showModal();
}
