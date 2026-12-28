import { createBonfire, wheels, type BonfireState } from '../../sim/bonfire';
import { BONFIRE_TEXT as text, MARKET_TEXT as ui } from '../names';
import { drawFair } from './fair';

// Cache thumbnails only when the player opens the chart. The roads come from combat.
function thumbnail(id: number) {
  const s = createBonfire(id);
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 160;
  canvas.setAttribute('aria-hidden', 'true');
  const c = canvas.getContext('2d')!;
  c.scale(canvas.width / s.map.width, canvas.height / s.map.height);
  drawFair(c, s.map.path, false, id, s.map);
  const points = wheels(s);
  c.beginPath();
  for (const p of points) c.lineTo(p.x, p.y);
  c.strokeStyle = '#301732';
  c.lineWidth = 14;
  c.stroke();
  c.strokeStyle = '#ffbe53';
  c.lineWidth = 7;
  c.stroke();
  for (const [i, p] of points.entries()) {
    c.beginPath();
    c.arc(p.x, p.y, 25, 0, 2 * Math.PI);
    c.fillStyle = ['#ff5649', '#ffcc50', '#be91ff'][i];
    c.fill();
    c.strokeStyle = '#35122a';
    c.lineWidth = 8;
    c.stroke();
    c.beginPath();
    c.arc(p.x, p.y, 10, 0, 2 * Math.PI);
    c.fillStyle = '#fff7c2';
    c.fill();
  }
  return canvas;
}

export function fairChart(onClose: (id?: number) => void) {
  const chart = document.querySelector<HTMLDialogElement>('#chart')!;
  const grid = document.getElementById('landings')!;
  const close = document.getElementById('close-chart')!;
  document.getElementById('chart-title')!.textContent = text.set;
  document.getElementById('chart-caption')!.textContent = text.caption;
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
    show(state: BonfireState, wins: ReadonlySet<number>) {
      if (!grid.childElementCount) populate();
      for (const [i, tile] of Array.from(grid.children).entries()) {
        tile.setAttribute('aria-current', String(i + 1 === state.bonfireId));
        tile.setAttribute('data-cleared', String(wins.has(i + 1)));
      }
      document.getElementById('chart-note')!.textContent =
        state.phase === 'wave' || (state.phase === 'setup' && state.wave) ? text.leave : text.chartNote;
      chart.returnValue = '';
      chart.showModal();
      grid.children[state.bonfireId - 1].scrollIntoView({ block: 'nearest' });
    },
  };
}
