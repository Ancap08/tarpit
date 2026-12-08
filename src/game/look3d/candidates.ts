// Milestone 63: the landscape camera angles of the camera study
// (docs/review/m63-camera), reached only by ?look=3d&camera=was|a|b|c
// (review; stored nowhere). Kyle picked b, which is now BOARD_CAMERA; the
// others stay for comparison until the switch is taken out. Each frames the
// board the same way: the near edge spans the view with 10 px to spare each
// side and 12 px below.
import { MAP_WIDTH } from '../../sim';
import type { CameraSpec, Vec3 } from './camera';

/** A candidate's place and lens; its haze is the board's own, moved to its distance. */
export interface Candidate {
  /** What it is, for the review page. */
  note: string;
  fov: number;
  position: Vec3;
  target: Vec3;
}

const X = MAP_WIDTH / 2;

export const CAMERA_CANDIDATES: Record<string, Candidate> = {
  was: { note: 'the camera before milestone 63', fov: 28, position: { x: X, y: 860, z: 1010 }, target: { x: X, y: 0, z: 151 } },
  a: { note: 'a little lower and closer', fov: 32, position: { x: X, y: 728, z: 985 }, target: { x: X, y: 0, z: 118 } },
  b: { note: 'lower and closer still (the default since the pick)', fov: 36, position: { x: X, y: 623, z: 964 }, target: { x: X, y: 0, z: 74 } },
  c: { note: 'higher, same lens', fov: 28, position: { x: X, y: 939, z: 853 }, target: { x: X, y: 0, z: 196 } },
};

/** From the camera to the middle of the board's far edge. */
const toFarEdge = (position: Vec3): number => Math.hypot(position.y, position.z);

/** Degrees above the horizon. */
export const pitchOf = (spec: Pick<CameraSpec, 'position' | 'target'>): number =>
  (Math.atan2(spec.position.y - spec.target.y, Math.hypot(spec.position.z - spec.target.z, spec.position.x - spec.target.x)) * 180) / Math.PI;

/** From the camera to the point it looks at. */
export const reachOf = (spec: Pick<CameraSpec, 'position' | 'target'>): number =>
  Math.hypot(spec.position.x - spec.target.x, spec.position.y - spec.target.y, spec.position.z - spec.target.z);

/**
 * The landscape camera asked for by ?camera=: a candidate in place of the
 * board's own (`base`), or `base` for no name or an unknown one. The haze
 * keeps its place against the board's far edge.
 */
export function landscapeCamera(asked: string | null, base: CameraSpec): CameraSpec {
  const candidate = asked ? CAMERA_CANDIDATES[asked] : undefined;
  if (!candidate) return base;
  const k = toFarEdge(candidate.position) / toFarEdge(base.position);
  return { fov: candidate.fov, position: candidate.position, target: candidate.target, haze: { near: Math.round(base.haze.near * k), far: Math.round(base.haze.far * k) } };
}
