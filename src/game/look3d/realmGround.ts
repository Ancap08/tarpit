import type { MapDef } from '../../sim/types';
import { pathLength, trailPointAt } from '../../sim/map';
import { hue, skyRealm, terrain } from '../draw/realmPalette';
import type { GroundKind } from './ground';

export function realmGround(map: MapDef, original: GroundKind): GroundKind {
  if (!map.works) return original;
  const { kind } = map.works;
  const sky = skyRealm(kind);
  const [base, seam, edge, road, signal, trim] = terrain[kind].map(hue);
  const trail = original.trail;
  return {
    ...original,
    grass: { base, patches: [seam, base, seam, base, edge], blades: [base, seam, seam, edge, base] },
    flowers: [trim, signal, seam, trim],
    trail: { ...trail, bank: { ...trail.bank, colour: edge },
      earth: { ...trail.earth, colour: road }, crown: { ...trail.crown, colour: road } },
    water: original.water && { ...original.water,
      deep: sky ? '#417ab3' : edge, shallow: sky ? '#c1e1ff' : signal,
      glint: sky ? '#ffffff' : trim, bank: edge, bankStones: [edge, seam, trim], flow: sky ? 0.09 : 0.26 },
    under(ctx) {
      ctx.save();
      ctx.globalAlpha = 0.42;
      for (let i = 0; i < 134; i++) {
        const x = ((i * 557) % 1430) - 225, y = ((i * 281) % 860) - 190;
        if (sky) {
          if (x > 0 && x < 960 && y > -15 && y < 495) continue;
          ctx.fillStyle = '#e0f8ff';
          for (let n = 0; n < 4; n++) {
            ctx.beginPath();
            ctx.ellipse(x + n * 28, y + Math.sin(n * 3.8) * 12, 42, 27 + n * 3, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          ctx.strokeStyle = i % 4 ? seam : edge;
          ctx.lineWidth = i % 4 ? 3 : 6;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + 19, y - 23);
          ctx.lineTo(x + 55, y - 20);
          ctx.lineTo(x + 63, y - 37);
          ctx.stroke();
          if (i % 4 === 0) {
            ctx.strokeStyle = signal;
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    },
    over(ctx, board) {
      const length = pathLength(board);
      ctx.save();
      for (let d = 4; d < length; d += sky ? 36 : 16) {
        const p = trailPointAt(board, d);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        if (kind === 'cart') {
          ctx.fillStyle = '#633b34';
          ctx.fillRect(-2, -15, 4, 30);
          ctx.fillStyle = '#e9d4b7';
          ctx.fillRect(-9, -10, 18, 2);
          ctx.fillRect(-9, 8, 18, 2);
        } else {
          ctx.fillStyle = d % 3 ? edge : trim;
          ctx.fillRect(-3, -17, 6, 3);
          ctx.fillRect(-3, 14, 6, 3);
        }
        ctx.restore();
      }
      ctx.restore();
    },
  };
}
