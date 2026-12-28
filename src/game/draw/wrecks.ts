import type Phaser from 'phaser';
import { cellCenter, type GameState } from '../../sim';
import { cellKey } from '../../sim/grid';
import { gunClock } from '../../sim/wrecks';

export const SAILS = [0xf04439, 0x19d8eb];
export const wreckActive = (state: GameState, index: number) => !!state.salvage && gunClock(state) > 0 &&
  cellKey(state.salvage.gun.cell) === cellKey(state.level!.wrecks![index]);
export const wreckReady = (state: GameState) => state.phase === 'setup' || state.salvage?.wave !== state.wave;
export const wreckKey = (state: GameState) => [state.wave, wreckReady(state), Math.ceil(gunClock(state) / 60),
  state.salvage?.gun.cell.col].join('/');

export function drawWrecks(g: Phaser.GameObjects.Graphics, state: GameState) {
  g.clear();
  state.level?.wrecks?.forEach((cell, i) => {
    const { x, y } = cellCenter(cell), active = wreckActive(state, i);
    const color = active || wreckReady(state) ? SAILS[i] : 0x857969;
    g.fillStyle(0x193349).fillEllipse(x, y + 3, 37, 20);
    g.fillStyle(0x8c492c).fillRoundedRect(x - 16, y - 6, 32, 13, 6);
    g.lineStyle(3, 0x412839).lineBetween(x - 5, y, x - 5, y - 33);
    g.fillStyle(color).fillTriangle(x - 3, y - 32, x + 12, y - 12, x - 3, y - 12);
    g.lineStyle(2, 0xffefbf).lineBetween(x - 3, y - 11, x + 12, y - 11);
    if (active) {
      g.lineStyle(8, 0x1d2839).lineBetween(x, y, x + 14, y - 5);
      g.fillStyle(0xffce59).fillCircle(x + 14, y - 5, 4);
      for (let n = 0; n < Math.ceil(gunClock(state) / 60); n++) g.fillRect(x - 17 + n * 4, y + 11, 3, 4);
    }
  });
}
