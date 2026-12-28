// The Marsh Causeway's display words (docs/SCOPE-v5.md, step 1). Kept out of
// names.ts while the chapter is built beside the others; the words review in a
// later step moves them there. Level names, twists and tips (drafts) moved to
// names.ts when the chapter joined the private road as act 10.
import { nextWaveHighTide, type GameState } from '../sim';

export const MARSH_TEXT = {
  /** Before a high-tide wave, ahead of the wave preview. */
  highTide: 'High tide!',
} as const;

/** The wave preview with the tide's warning in front of it when the next wave is a high tide. */
export function tidePreview(state: Pick<GameState, 'level' | 'wave'>, preview: string): string {
  return nextWaveHighTide(state) ? `${MARSH_TEXT.highTide} ${preview}` : preview;
}
