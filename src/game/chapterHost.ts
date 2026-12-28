import { chapterBoard, chapterStars } from '../sim/chapters';
import { sound } from './audio/engine';
import { campaignProgress } from './campaignProgress';
import type { ChapterSession } from './chapterSession';
import { CHAPTER_TEXT } from './names';
import { ownerMode } from './ownerMode';
import { chapterIntros } from './seenTips';
import { campaignOpen, nextLevelId, type CampaignAct } from './ui/campaignMap';

let speed: 1 | 2 = 1;

/**
 * One same-origin document per run keeps the board's CSS, RAF, audio and
 * input handlers together. Removing it tears them down. The parent owns
 * navigation and saves. No URL or posted message can report a pass.
 */
export function openChapter(id: number, returnToMap: (act: CampaignAct) => void, openCard: (id: number) => void): void {
  const board = chapterBoard(id);
  const allowed = () => campaignOpen(campaignProgress.table(), id, 'preview', ownerMode);
  if (!board || !allowed()) return;
  const { set, act } = board;
  const following = nextLevelId(id, 'preview');
  const frame = document.createElement('iframe');
  frame.id = 'chapter';
  frame.title = CHAPTER_TEXT.level(id);
  frame.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;z-index:10;background:#162e31';
  let won = false;
  const session: ChapterSession = {
    ...board, hasNext: following !== undefined, muted: sound.isMuted, speed,
    acknowledgeIntro: chapterIntros(ownerMode).has(set) ? undefined : () => {
      if (frame.isConnected) chapterIntros(ownerMode).mark(set);
    },
    setMuted: muted => sound.setMuted(muted),
    setSpeed: value => { speed = value; },
    win(lives, bonus, goal) {
      if (!frame.isConnected || !allowed()) return 0;
      const stars = chapterStars(set, lives, bonus, goal);
      campaignProgress.record(id, stars, ownerMode);
      won = true;
      return stars;
    },
    next() {
      if (!frame.isConnected || !won || following === undefined) return;
      if (!campaignOpen(campaignProgress.table(), following, 'preview', ownerMode)) return session.map();
      frame.remove();
      // After the board pages the road goes on with ordinary levels (the wood, from 66): their card, on the title.
      if (!chapterBoard(following)) return openCard(following);
      openChapter(following, returnToMap, openCard);
    },
    map() {
      if (!frame.isConnected) return;
      frame.remove();
      returnToMap(act);
    },
  };
  Object.assign(frame, { tarpitChapter: session });
  frame.src = import.meta.env.BASE_URL + set + '.html';
  document.getElementById('game')!.append(frame);
  frame.focus();
}
