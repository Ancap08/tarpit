// What CHEAT_TAPS quick presses on the Gold readout do (milestones 30 and
// 71). Kept apart from GameScene so the rule can be tested without Phaser.
//
// In a campaign level the presses find the coin purse once and then do
// nothing: the milestone 30 gold cheat does not answer there (Kyle,
// 2026-12-07, DECISIONS.md), so a child pressing ten times cannot lose the
// level's stars. Free play and the Keep exhibition (no `state.level`) keep
// the cheat. Test mode keeps the old cheat in campaign levels unless the
// page asks for the helps with &helps=1, so the gold cheat specs need no
// change.

import type { GameState } from '../sim';

export type GoldTapsAnswer = 'purse' | 'cheat' | null;

/** The hidden helps answer gestures: in a campaign level, and in test mode only with &helps=1. */
export function helpsAnswerGestures(state: Pick<GameState, 'level'>, testMode: boolean, search: string): boolean {
  return !!state.level && (!testMode || new URLSearchParams(search).get('helps') === '1');
}

/** What a completed run of CHEAT_TAPS presses on Gold does: find the purse, the gold cheat, or nothing. */
export function goldTapsAnswer(state: Pick<GameState, 'purseTick'>, helpsGestures: boolean): GoldTapsAnswer {
  if (!helpsGestures) return 'cheat';
  return state.purseTick === undefined ? 'purse' : null;
}
