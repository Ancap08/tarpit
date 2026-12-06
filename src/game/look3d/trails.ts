// Milestone 61a: where a thing at a distance along a road stands, without
// making an object each call. The sim's own trailPointAt and
// projectOntoTrail return a new point every time; the view asks for every
// enemy every frame. trails.test.ts holds these to the sim's answers.
import { roadPath, type MapDef } from '../../sim';

interface Segment {
  ax: number;
  ay: number;
  dx: number;
  dy: number;
  length: number;
  start: number;
  angle: number;
}

/** A point on a road and the road's direction there. */
export interface TrailSpot {
  x: number;
  y: number;
  angle: number;
}

export class Trails {
  private readonly roads = new Map<string | undefined, Segment[]>();

  constructor(private readonly map: MapDef) {}

  private road(id: string | undefined): Segment[] {
    let segments = this.roads.get(id);
    if (!segments) {
      segments = [];
      const path = roadPath(this.map, id).path;
      let start = 0;
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1], b = path[i];
        const dx = b.x - a.x, dy = b.y - a.y;
        const length = dx === 0 ? Math.abs(dy) : dy === 0 ? Math.abs(dx) : Math.hypot(dx, dy);
        if (length === 0) continue;
        segments.push({ ax: a.x, ay: a.y, dx, dy, length, start, angle: Math.atan2(dy, dx) });
        start += length;
      }
      this.roads.set(id, segments);
    }
    return segments;
  }

  /** The point `distance` px along road `id`, as the sim's trailPointAt has it, clamped to the road's ends. */
  at(id: string | undefined, distance: number, out: TrailSpot): TrailSpot {
    const segments = this.road(id);
    let segment = segments[segments.length - 1];
    for (let i = 0; i < segments.length; i++) {
      if (distance <= segments[i].start + segments[i].length) {
        segment = segments[i];
        break;
      }
    }
    const t = Math.max(0, Math.min(1, (distance - segment.start) / segment.length));
    out.x = segment.ax + segment.dx * t;
    out.y = segment.ay + segment.dy * t;
    out.angle = segment.angle;
    return out;
  }

  /** The point of road `id` nearest (x, y), as the sim's projectOntoTrail has it. */
  nearest(id: string | undefined, x: number, y: number, out: TrailSpot): TrailSpot {
    let gap = Infinity;
    for (const segment of this.road(id)) {
      const t = Math.max(0, Math.min(1, ((x - segment.ax) * segment.dx + (y - segment.ay) * segment.dy) / (segment.length * segment.length)));
      const px = segment.ax + segment.dx * t, py = segment.ay + segment.dy * t;
      const d = (x - px) ** 2 + (y - py) ** 2;
      if (d < gap) {
        gap = d;
        out.x = px;
        out.y = py;
        out.angle = segment.angle;
      }
    }
    return out;
  }
}

/**
 * Where an enemy is drawn `alpha` of a tick after the sim's last tick: between
 * its distance a tick ago and its distance now. It is drawn one tick behind
 * the sim, so one that slows, stops or is thrown back never runs past where
 * the sim has it and never jumps.
 */
export function between(before: number, now: number, alpha: number): number {
  return before + (now - before) * Math.max(0, Math.min(1, alpha));
}
