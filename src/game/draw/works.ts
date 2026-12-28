import type Phaser from 'phaser';
import { cellCenter } from '../../sim/grid';
import { positionAlongPath } from '../../sim/map';
import { available, engine, hot, king, mechanisms, worksCells } from '../../sim/works';
import type { GameState } from '../../sim/types';
import { terrain } from './realmPalette';

const lamps = [0xff6955, 0xffd44c, 0x56ecff];
export const worksKey = (s: GameState) => [s.phase, s.wave, Math.floor(s.tick / 3), engine(s)?.fired].join('/');

export function drawWorks(g: Phaser.GameObjects.Graphics, s: GameState) {
  g.clear();
  const { kind, marks, rank } = s.map.works!;
  const [, , edge, road, fire, gold] = terrain[kind], sockets = mechanisms(kind, rank);
  const action = engine(s);
  for (const [i, cell] of worksCells.entries()) {
    const { x, y } = cellCenter(cell);
    const ink = available(s, i) ? lamps[i] : road;
    const live = hot(s, i, kind === 'kite' ? 300 : kind === 'foundry' ? 360 : 48);
    const aim = positionAlongPath(s.map, marks[i]);
    g.fillStyle(edge).fillCircle(x, y, 42);
    g.lineStyle(4, ink).strokeCircle(x, y, 38);
    if (!sockets.includes(i) && !(kind === 'powder' && rank >= 5)) {
      for (let d = -18; d <= 18; d += 9) g.fillStyle(road).fillRect(x + d - 2, y - 22, 4, 44);
      continue;
    }
    if (kind !== 'kite') {
      g.lineStyle(1.5, lamps[i], 0.8).lineBetween(x, y, aim.x, aim.y);
      g.lineStyle(3, lamps[i]).strokeCircle(aim.x, aim.y, 21);
      if (live) g.lineStyle(5, gold, 0.65).strokeCircle(aim.x, aim.y, 46);
    }
    if (kind === 'powder') {
      for (const dx of [-14, 0, 14]) g.fillStyle(fire).fillRoundedRect(x + dx - 6, y - 17, 12, 36, 4);
      g.fillStyle(gold).fillRect(x - 20, y - 4, 40, 6).fillCircle(x + 5, y - 24, 5);
    } else if (kind === 'cart') {
      g.lineStyle(4, gold).strokeCircle(x, y, 22);
      for (let n = 0; n < 6; n++) {
        const theta = n * Math.PI / 3 + (action?.cart ? s.tick / 10 : 0);
        g.lineBetween(x, y, x + Math.cos(theta) * 22, y + Math.sin(theta) * 22);
      }
    } else if (kind === 'foundry') {
      g.fillStyle(road).fillRect(x - 23, y - 16, 46, 37);
      g.fillStyle(live ? 0x6eefff : fire).fillCircle(x, y + 5, 13);
      for (const dx of [-14, 14]) g.fillStyle(gold).fillRect(x + dx - 5, y - 27, 10, 13);
    } else if (kind === 'kite') {
      g.fillStyle(live ? gold : fire).fillTriangle(x, y - 25, x - 21, y - 6, x + 21, y - 6);
      g.fillStyle(ink).fillTriangle(x, y + 24, x - 21, y - 6, x + 21, y - 6);
      g.lineStyle(3, 0xfff4c2).lineBetween(x, y - 25, x, y + 24);
    } else if (kind === 'bell') {
      g.fillStyle(gold).fillCircle(x, y - 7, 15).fillTriangle(x, y - 24, x - 24, y + 13, x + 24, y + 13);
      g.fillStyle(ink).fillCircle(x, y + 18, 5);
    } else {
      g.fillStyle(ink).fillRect(x - 4, y - 19, 8, 42).fillTriangle(x, y - 18, x + 25, y - 7, x, y + 1);
      for (const e of s.enemies.filter(king)) {
        const p = positionAlongPath(s.map, e.distance);
        if (!((action?.used ?? 0) & (1 << i))) g.lineStyle(2, lamps[i]).lineBetween(x, y, p.x, p.y);
        g.fillStyle(gold).fillRect(p.x - 23, p.y - 29, 46, 22);
        for (const dx of [-17, 0, 17]) g.fillStyle(fire).fillTriangle(p.x + dx - 8, p.y - 29, p.x + dx + 8, p.y - 29, p.x + dx, p.y - 47);
      }
    }
  }
  if (action?.cart) {
    const p = positionAlongPath(s.map, action.cart.position);
    g.fillStyle(edge).fillRect(p.x - 21, p.y - 14, 42, 27);
    for (const dx of [-12, 0, 12]) g.fillStyle(gold).fillCircle(p.x + dx, p.y - 8, 7);
    for (const dx of [-12, 12]) g.fillStyle(road).fillCircle(p.x + dx, p.y + 10, 6);
  }
}
