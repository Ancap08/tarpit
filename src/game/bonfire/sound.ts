import { noise, PRIORITY, RECIPES, tone, type Recipe } from '../audio/recipes';
import { fadeOut, masterChain, schedule, type Scheduled } from '../audio/synth';

// Each wheel has a higher drum. A miss leaves the bare drum exposed.
// The three hit notes make a major chord, answered by the torn paper crown.
export function wheelSound(index: number, hit: boolean, crown: boolean, rate: number, relay = index < 2): Recipe {
  const fundamental = [110, 130.81, 164.81][index];
  const layers = [
    tone('sine', fundamental * 2.3, fundamental * .62, { a: .003, d: .46 }, .67),
    tone('triangle', fundamental * 3, fundamental, { a: .002, d: .21 }, .34),
    noise({ type: 'bandpass', f0: 1250, f1: 340 }, { a: .001, d: .19 }, .43),
  ];
  if (hit) {
    layers.push(
      noise({ type: 'lowpass', f0: 7100, f1: 430 }, { a: .006, d: .78 }, .53, .032),
      tone('sine', fundamental * 4, undefined, { a: .012, d: 1.1 }, .32, { at: .045 }),
      tone('sine', fundamental * 8, undefined, { a: .003, d: .45 }, .13, { at: .048 }),
    );
    for (let i = 0; i < 9; i++) {
      layers.push(noise({ type: 'bandpass', f0: 2000 + (i * 1283) % 3100 },
        { a: .001, d: .073 }, .22, .08 + i * i * .008));
    }
  }
  if (relay) {
    layers.push(noise({ type: 'bandpass', f0: 1400, f1: 6300 },
      { a: .09 / rate, h: .22 / rate, d: .6 / rate }, .093, .09 / rate));
  }
  if (crown) {
    for (const [i, f] of [660, 880, 1108.73, 1318.5].entries()) {
      layers.push(tone('triangle', f, undefined, { a: .009, d: .84 }, .28, { at: .22 + i * .086 }));
    }
  }
  return { gain: .86, priority: PRIORITY.big, layers };
}

export class FairSound {
  private ctx?: AudioContext;
  private input?: GainNode;
  private playing: Scheduled[] = [];
  muted = false;

  // A silent browser still gets the complete visual rhythm.
  unlock() {
    if (this.muted || typeof AudioContext === 'undefined') return;
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext();
        this.input = masterChain(this.ctx).input;
      }
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
    } catch {
      this.muted = true;
    }
  }

  hush() {
    if (this.ctx) for (const sound of this.playing) fadeOut(this.ctx, sound);
    this.playing = [];
  }

  play(recipe: Recipe, level = 1) {
    if (this.muted || !this.ctx || !this.input) return;
    const now = this.ctx.currentTime;
    this.playing = this.playing.filter(s => s.end > now);
    this.playing.push(schedule(this.ctx, recipe, this.input, now, level));
  }

  shot(tar: boolean) { this.play(RECIPES[tar ? 'shot.tarpit' : 'shot.musketeer'], .46); }
  feathers() { this.play(RECIPES['impact.feathers'], .72); }
  choose() { this.play(RECIPES.press, .62); }
  loop() {
    this.play({ gain: .65, priority: PRIORITY.ui, layers: [
      tone('triangle', 670, 1050, { a: .005, d: .38 }, .39),
      noise({ type: 'bandpass', f0: 3800, f1: 1460 }, { a: .04, d: .45 }, .22),
    ] });
  }
  splash() {
    // A wooden knock and a falling water sound, followed by two bubbles.
    this.play({ gain: .86, priority: PRIORITY.big, layers: [
      tone('sine', 185, 62, { a: .004, d: .48 }, .62),
      noise({ type: 'lowpass', f0: 4200, f1: 490 }, { a: .018, h: .055, d: .85 }, .66),
      tone('sine', 300, 860, { a: .009, d: .24 }, .38, { at: .16 }),
      tone('sine', 430, 1350, { a: .007, d: .27 }, .33, { at: .29 }),
    ] });
  }
  exit() { this.play(RECIPES.exit, .62); }
  start() { this.play(RECIPES.waveStart, .76); }
}
