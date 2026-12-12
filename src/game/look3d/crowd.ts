// Step F1 of the citadel's finishing batch: a crowd held at the gate, drawn so
// it shows its size. The rules hold every walker that reaches a standing gate
// at the gate's own point on its road (src/sim/movement.ts), so in the 3D look
// a crowd of twenty stood on one spot and read as one or two figures. This is
// drawing only: the rules, and where they say each walker is, do not change.
//
// Each walker that comes within CROWD.reach of the standing gate takes the
// next free place in a queue behind it, in the order they came: three across,
// a row every CROWD.step px back down its own road. It is drawn walking up to
// its place and standing there while the rules have it go on to the gate; the
// figure is drawn `lag` px short of where the rules have it. When the gate
// falls, a walker is feathered back or one in front is killed, the lag closes
// at a walking pace, so no figure jumps. No three.js here (crowd.test.ts).

export const CROWD = {
  /** How far before the gate a walker joins the queue, px along its road. */
  reach: 160,
  /** Walkers in a row, and the space between them across the road, px. */
  across: 3,
  side: 12,
  /** The space between rows, px along the road. */
  step: 15,
  /** The rows the queue runs to; a larger crowd stands in the last row. */
  rows: 14,
  /** How fast a gap in front closes, px a tick (a walker's pace is 0.5 to 1.5). */
  close: 1.2,
  /** How fast a walker turns from its lane to its place across the road, a share a tick. */
  turn: 0.06,
} as const;

/** A walker as the queue sees it: where the rules have it, and the gate's distance on its road (undefined: no gate on it). */
export interface Walker { id: number; distance: number; gateAt: number | undefined; flying: boolean }

/** A place in the queue: how far behind the gate, and how far across the road from its middle. */
export function placeOf(slot: number): { back: number; side: number } {
  const row = Math.min(CROWD.rows - 1, Math.floor(slot / CROWD.across)), col = slot % CROWD.across;
  // The first of each row in the middle, then either side.
  const across = col === 0 ? 0 : col % 2 ? -Math.ceil(col / 2) : Math.ceil(col / 2);
  return { back: row * CROWD.step, side: across * CROWD.side };
}

/** The queue at a standing gate: who stands where. */
export class Crowd {
  private readonly order = new Map<number, number>();
  private next = 0;

  /**
   * The place of each walker in the queue this frame (by id). `standing`: the gate stands. A walker joins when it is
   * within reach of the gate on its road and leaves when it is not (gone, feathered back, or the gate fell).
   */
  places(walkers: readonly Walker[], standing: boolean): Map<number, number> {
    const near = new Set<number>();
    if (standing) {
      for (const w of walkers) {
        if (w.flying || w.gateAt === undefined) continue;
        const ahead = w.gateAt - w.distance;
        if (ahead > CROWD.reach || ahead < -1) continue;
        near.add(w.id);
        if (!this.order.has(w.id)) this.order.set(w.id, this.next++);
      }
    }
    for (const id of [...this.order.keys()]) if (!near.has(id)) this.order.delete(id);
    const ids = [...this.order.entries()].sort((a, b) => a[1] - b[1]).map(([id]) => id);
    return new Map(ids.map((id, slot) => [id, slot]));
  }
}

/** One walker's drawing state: how far short of the rules' place it is drawn, and how far it has turned to its place across. */
export interface Queued { lag: number; k: number; side: number }

/**
 * Move a walker's drawing state on by `dt` ticks: `distance` is where the rules have it, `slot` its place (undefined:
 * not queued). Its lag follows at once when it grows (it stands while the rules have it walk on) and closes at
 * CROWD.close px a tick when it shrinks.
 */
export function follow(q: Queued, distance: number, gateAt: number | undefined, slot: number | undefined, dt: number): Queued {
  let lag = 0, k = 0;
  if (slot !== undefined && gateAt !== undefined) {
    const place = placeOf(slot), stand = gateAt - place.back;
    lag = Math.max(0, distance - stand);
    // Turning to its place across the road over its last 24 px to it.
    k = Math.max(0, Math.min(1, 1 - (stand - distance) / 24));
    q.side = place.side;
  }
  q.lag = lag >= q.lag ? lag : Math.max(lag, q.lag - CROWD.close * dt);
  q.k = k >= q.k ? Math.min(k, q.k + CROWD.turn * dt) : Math.max(k, q.k - CROWD.turn * dt);
  return q;
}
