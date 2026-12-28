import { noise, PRIORITY, tone, type Layer, type Recipe } from '../audio/recipes';

// The last bell rings down. The coins answer by climbing the same scale.
// A theft sends the coins tumbling back down, ending in a wooden clunk.
const notes = {
  bell: [659],
  send: [659, 830, 988, 1318, 1661],
  theft: [988, 740, 554, 277],
  safe: [988, 1318],
  village: [494, 659, 830, 988, 830, 1318],
  lost: [392, 330, 247, 196],
};

export function mintCue(cue: keyof typeof notes): Recipe {
  const bell = cue === 'bell';
  const fail = cue === 'theft' || cue === 'lost';
  const step = cue === 'village' || cue === 'lost' ? .145 : .077;
  const layers: Layer[] = notes[cue].flatMap((f, i) => [
    tone('sine', f, fail ? f * .71 : undefined, { a: .003, d: bell ? .84 : .46 }, .36, { at: i * step }),
    tone('triangle', f * 2.02, undefined, { a: .002, d: .26 }, .13, { at: i * step }),
  ]);
  if (fail) {
    layers.push(
      noise({ type: 'lowpass', f0: 2700, f1: 300 }, { a: .004, d: .23 }, .34, .25),
      tone('triangle', 265, 92, { a: .003, d: .24 }, .4, { at: .25 }),
    );
  }
  return { priority: PRIORITY.big, gain: bell ? .52 : .76, layers };
}

// A heavy stamp, then a bright pair of notes over the receipt.
export const stamp: Recipe = {
  priority: PRIORITY.big, gain: .77, layers: [
    noise({ type: 'lowpass', f0: 2600, f1: 200 }, { a: .002, d: .21 }, .53),
    tone('triangle', 328, 78, { a: .002, d: .29 }, .41),
    tone('sine', 784, undefined, { a: .012, d: .45 }, .32, { at: .12 }),
    tone('sine', 1175, undefined, { a: .008, d: .82 }, .28, { at: .23 }),
  ],
};
