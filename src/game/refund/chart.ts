import { createRefund, type RefundState } from '../../sim/refund';
import { REFUND_TEXT as text, MARKET_TEXT as ui } from '../names';
import { drawMintThumbnail, mintGeometry } from './mint';

// Cache thumbnails only when the player opens the chart. The roads come from combat.
function thumbnail(id: number) {
  const s = createRefund(id);
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 160;
  canvas.setAttribute('aria-hidden', 'true');
  const c = canvas.getContext('2d')!;
  c.scale(canvas.width / s.map.width, canvas.height / s.map.height);
  drawMintThumbnail(c, s.map.path, id, mintGeometry(s));
  for (const p of s.board.stops.slice(1)) {
    c.beginPath();
    c.arc(p.x, p.y, 23, 0, 2 * Math.PI);
    c.fillStyle = '#126461';
    c.fill();
    c.strokeStyle = '#fff0af';
    c.lineWidth = 6;
    c.stroke();
    c.fillStyle = '#ffd578';
    c.beginPath();
    for (let j = 0; j < 10; j++) {
      const a = Math.PI * j / 5;
      const r = j % 2 ? 7 : 16;
      c.lineTo(p.x + Math.sin(a) * r, p.y - Math.cos(a) * r);
    }
    c.fill();
  }
  return canvas;
}

export function refundChart(onClose: (id?: number) => void) {
  const chart = document.querySelector<HTMLDialogElement>('#chart')!;
  const grid = document.getElementById('landings')!;
  const close = document.getElementById('close-chart')!;
  document.getElementById('chart-title')!.textContent = text.set;
  close.textContent = ui.close;
  close.onclick = () => chart.close();
  chart.onclose = () => onClose(chart.returnValue ? Number(chart.returnValue) : undefined);

  function populate() {
    for (const [i, chapter] of text.chapters.entries()) {
      const tile = document.createElement('button');
      const number = document.createElement('small');
      const title = document.createElement('span');
      number.textContent = text.number(i + 1);
      title.textContent = chapter.title;
      tile.append(thumbnail(i + 1), number, title);
      tile.onclick = () => chart.close(String(i + 1));
      grid.append(tile);
    }
  }
  return {
    get open() { return chart.open; },
    show(state: RefundState, wins: ReadonlySet<number>) {
      if (!grid.childElementCount) populate();
      document.getElementById('chart-caption')!.textContent = text.caption(wins.size);
      for (const [i, tile] of Array.from(grid.children).entries()) {
        tile.setAttribute('aria-current', String(i + 1 === state.refundId));
        tile.setAttribute('data-cleared', String(wins.has(i + 1)));
      }
      document.getElementById('chart-note')!.textContent =
        state.phase === 'wave' || (state.phase === 'setup' && state.wave) ? ui.leave : text.chartNote;
      chart.returnValue = '';
      chart.showModal();
      grid.children[state.refundId - 1].scrollIntoView({ block: 'nearest' });
    },
  };
}
