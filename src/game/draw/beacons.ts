import type Phaser from 'phaser';
import { cellCenter, type GameState } from '../../sim';
import { burning, focus, lights } from '../../sim/beacons';

export const beaconKey = (s: GameState) =>
  [focus(s), ...lights.map((_, i) => burning(s, i))].join('/');

export function drawBeacons(g: Phaser.GameObjects.Graphics, state: GameState) {
  g.clear();
  const radius = state.level!.fog!;
  lights.forEach((cell, i) => {
    const { x, y } = cellCenter(cell);
    const lit = burning(state, i);
    const gold = focus(state) === i ? 0xffe575 : 0xff9a45;
    if (lit) {
      g.fillStyle(gold, 0.20).fillTriangle(x, y - 30, x - radius, 0, x + radius, 0);
      g.fillStyle(gold, 0.14).fillTriangle(x, y - 30, x - 15, 0, x + 15, 0);
    } else {
      g.fillStyle(0xa3d4ec, 0.35).fillRect(x - radius, 0, radius * 2, 236);
      for (let w = 0; w < 9; w++) {
        const dx = Math.sin(i + w * 3) * radius * 0.36;
        g.fillStyle(0xebfbff, 0.45).fillEllipse(x + dx, 15 + w * 25, radius * 1.3, 12);
      }
    }
    g.fillStyle(0x183346).fillEllipse(x, y, 60, 29);
    g.lineStyle(2, 0x84e6d3).strokeEllipse(x, y, 67, 35);
    g.fillStyle(0xfff0ce).fillRect(x - 9, y - 30, 18, 33);
    g.fillStyle(0xca4143).fillRect(x - 9, y - 19, 18, 9);
    g.fillStyle(0x142738).fillRect(x - 12, y - 42, 24, 16);
    g.fillTriangle(x - 15, y - 42, x + 15, y - 42, x, y - 54);
    if (lit) g.fillStyle(gold, 0.24).fillCircle(x, y - 34, 21);
    g.fillStyle(lit ? gold : 0x69819d).fillRect(x - 8, y - 39, 16, 10);
  });
}
