import { createMarket, type MarketState } from '../../sim/floatingMarket';
import { MARKET_TEXT as text } from '../names';
import { drawMarket } from './scenery';
import { dockPoints } from './board';

// Render from the actual roads. The chart never reads or writes campaign progress.
function miniature(id: number) {
  const state = createMarket(id);
  const canvas = document.createElement('canvas');
  canvas.width = 288;
  canvas.height = 144;
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d')!;
  ctx.scale(canvas.width / state.map.width, canvas.height / state.map.height);
  drawMarket(ctx, state.map, dockPoints(state), false, id);
  return canvas;
}

export function makeChart(change: (id: number) => void, dismiss: () => void) {
  const chart = document.querySelector<HTMLDialogElement>('#chart')!;
  const landings = document.getElementById('landings')!;
  const close = document.getElementById('close-chart')!;
  document.getElementById('chart-title')!.textContent = text.set;
  document.getElementById('chart-caption')!.textContent = text.levelsTitle;
  close.textContent = text.close;
  close.onclick = () => chart.close();
  chart.onclose = () => {
    if (chart.returnValue) change(Number(chart.returnValue));
    else dismiss();
  };
  function populate() {
    for (const [i, chapter] of text.chapters.entries()) {
      const tile = document.createElement('button');
      const number = document.createElement('small');
      const title = document.createElement('span');
      number.textContent = text.number(i + 1);
      title.textContent = chapter.title;
      tile.append(miniature(i + 1), number, title);
      tile.onclick = () => chart.close(String(i + 1));
      landings.append(tile);
    }
  }
  return {
    get open() { return chart.open; },
    show(state: MarketState) {
      if (!landings.childElementCount) populate();
      for (const [i, tile] of Array.from(landings.children).entries()) {
        tile.setAttribute('aria-current', String(i + 1 === state.marketId));
      }
      document.getElementById('chart-note')!.textContent =
        state.phase === 'wave' || (state.phase === 'setup' && state.wave) ? text.leave : text.enter;
      chart.returnValue = '';
      chart.showModal();
      landings.children[state.marketId - 1].scrollIntoView({ block: 'nearest' });
    },
  };
}
