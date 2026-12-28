import type Phaser from 'phaser';
import { positionAlongPath, type GameState } from '../../sim';
import { SURGE_TICKS, tideGate } from '../../sim/tide';

export const DRY = 0x14657c, FLOOD = 0x0bc7c8, FOAM = 0xebffff, BRASS = 0xffba48;
export function tideMark(state: GameState) {
  const gate = tideGate(state);
  return gate ? gate.index + '/' + Math.ceil(gate.remaining / 15) : '';
}

export function tideStrip(state: GameState) {
  const gate = tideGate(state)!;
  const points = [];
  for (let d = gate.from; d <= gate.to; d += 8) {
    const p = positionAlongPath(state.map, d);
    const a = positionAlongPath(state.map, d - 6), b = positionAlongPath(state.map, d + 6);
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    points.push({ ...p, nx: -Math.sin(angle), ny: Math.cos(angle) });
  }
  return { points, fraction: gate.remaining / SURGE_TICKS };
}

export function drawSaltTide(g: Phaser.GameObjects.Graphics, state: GameState) {
  g.clear();
  const { points, fraction } = tideStrip(state);
  g.lineStyle(32, fraction ? FLOOD : DRY, fraction ? 0.84 : 0.28);
  g.strokePoints(points, false);
  for (const side of [-1, 1]) {
    const edge = points.map(({ x, y, nx, ny }) => ({ x: x + 15 * nx * side, y: y + 15 * ny * side }));
    g.lineStyle(3, fraction ? FOAM : DRY, 1);
    g.strokePoints(edge, false);
    for (const p of [edge[0], edge[edge.length - 1]]) {
      g.fillStyle(0x112b42).fillCircle(p.x, p.y, 7);
      g.fillStyle(fraction ? FOAM : BRASS).fillCircle(p.x, p.y, 4);
    }
  }
  // A receding string of foam doubles as a five-second clock.
  points.forEach(({ x, y, nx, ny }, i) => {
    if (i % 2 || !i || i > fraction * (points.length - 1)) return;
    g.lineStyle(3, FOAM, 0.94).lineBetween(x - nx * 7, y - ny * 7, x + nx * 7, y + ny * 7);
  });
}
