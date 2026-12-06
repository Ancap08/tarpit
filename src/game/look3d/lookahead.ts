// Milestone 60: what the towers will do a few ticks from now.
//
// The sim is hitscan: a shot and its hit are the same tick. For an arrow to
// fly an arc and land on the tick the sim says it lands, the archer must draw
// and loose before that tick. The sim is deterministic, so a copy of the
// state run `ahead` ticks into the future says exactly which tower shoots
// which enemy where, as long as the player does nothing in between. When the
// player acts, or the copy is found to disagree with what happened, the copy
// is thrown away and made again.
//
// The copy is a structured clone: nothing here writes to the real state, and
// the sim's event record is the same with or without it (lookahead.test.ts,
// e2e/look3d-parity.spec.ts).
import { cellKey, tick, type GameEvent, type GameState, type Shot } from '../../sim';

/** A shot the sim will fire on `tick` if the player does nothing first. */
export interface ComingShot extends Shot {
  tick: number;
}

/** Events that come from the player (or a test hook), after which the future is recomputed. */
const ACTIONS: ReadonlySet<GameEvent['kind']> = new Set([
  'build', 'upgrade', 'sell', 'move', 'undoUpgrade', 'targeting', 'waveStart', 'earlyCall', 'special', 'cheat',
  'boonPicked', 'endlessStart', 'squadPlaced',
]);

/** One number for a shot on a tick. Cell keys and enemy ids are small whole numbers, so this stays exact. */
const key = (atTick: number, shot: Shot): number => (atTick * 4096 + cellKey(shot.cell)) * 65536 + (shot.targetId & 0xffff);

/** One number for everything fired on a tick, in order. */
function signature(atTick: number, shots: readonly Shot[]): number {
  let sum = shots.length;
  for (const shot of shots) sum = (Math.imul(sum, 31) + (key(atTick, shot) % 2147483647)) | 0;
  return sum;
}

export class Lookahead {
  private ghost: GameState | null = null;
  /** Shots already handed out, so a rebuilt future does not announce them twice. */
  private readonly announced = new Map<number, number>();
  /** What the ghost said each coming tick would fire, to check against what did. */
  private readonly expected = new Map<number, number>();
  /** Handed back by afterTick and emptied on the next call. */
  private readonly fresh: ComingShot[] = [];

  /** `ahead`: how many ticks to see ahead; see(n) changes it. */
  constructor(private ahead: number) {}

  /**
   * See `ahead` ticks ahead from now on: as far as the slowest shot of the
   * towers on the board needs, and no further (a Mortar's shell flies longer
   * than an arrow, and a board without a Mortar does not pay for it). A
   * change remakes the future on the next tick.
   */
  see(ahead: number): void {
    if (ahead === this.ahead) return;
    this.ahead = ahead;
    this.ghost = null;
  }

  get reach(): number {
    return this.ahead;
  }

  /** The player may have acted: forget the future. */
  onEvents(events: readonly GameEvent[]): void {
    if (events.some((event) => ACTIONS.has(event.kind))) this.ghost = null;
  }

  /**
   * Call after every real tick. Returns the shots newly known to be coming
   * (each once), up to `ahead` ticks from `state.tick`. The array is reused:
   * read it before the next call.
   */
  afterTick(state: GameState): ComingShot[] {
    for (const old of this.expected.keys()) if (old < state.tick) this.expected.delete(old);
    for (const [k, at] of this.announced) if (at < state.tick) this.announced.delete(k);
    this.fresh.length = 0;
    if (state.phase !== 'wave' || this.ahead <= 0) {
      this.ghost = null;
      return this.fresh;
    }
    const said = this.expected.get(state.tick);
    if (said !== undefined && said !== signature(state.tick, state.shots)) this.ghost = null;
    const fresh = this.fresh;
    fresh.length = 0;
    const step = (ghost: GameState) => {
      tick(ghost);
      this.expected.set(ghost.tick, signature(ghost.tick, ghost.shots));
      for (const shot of ghost.shots) {
        const k = key(ghost.tick, shot);
        if (this.announced.has(k)) continue;
        this.announced.set(k, ghost.tick);
        fresh.push({ ...shot, tick: ghost.tick });
      }
    };
    if (this.ghost && this.ghost.tick === state.tick + this.ahead - 1) step(this.ghost);
    else {
      this.ghost = structuredClone(state);
      this.expected.clear();
      for (let i = 0; i < this.ahead; i++) step(this.ghost);
    }
    return fresh;
  }
}
