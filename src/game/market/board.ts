import { cellCenter, towerStats, TICKS_PER_SECOND, type Point } from '../../sim';
import {
  berthPosition, berths, ferryPosition, LAND_SITES, shoreTowers, tide, type Berth, type MarketState,
} from '../../sim/floatingMarket';
import { MARKET_TEXT } from '../names';
import type { MarketCast } from './cast';
import { drawFerry, drawMarket, drawMarketMoment, drawRiver } from './scenery';

export function dockPoints(state: MarketState) {
  return berths(state).map(b => berthPosition(state, b));
}

export function pierName(id: number, berth: Berth) {
  return berth === 'far' && id >= 9 ? MARKET_TEXT.short : MARKET_TEXT[berth];
}
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

function range(ctx: CanvasRenderingContext2D, p: Point, r: number, color: string, future = false) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, 2 * Math.PI);
  ctx.strokeStyle = color;
  ctx.fillStyle = color + '17';
  if (future) ctx.setLineDash([8, 7]);
  ctx.lineWidth = 3;
  ctx.shadowColor = '#10251c';
  ctx.shadowBlur = 5;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function chevron(ctx: CanvasRenderingContext2D, p: Point, angle: number, river: boolean) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(-4, -7);
  ctx.lineTo(3, 0);
  ctx.lineTo(-4, 7);
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = river ? '#a4fff1' : '#794722bd';
  ctx.stroke();
  ctx.restore();
}

function pierLabel(ctx: CanvasRenderingContext2D, p: Point, text: string, portrait: boolean) {
  ctx.save();
  ctx.translate(p.x, p.y);
  if (portrait) ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#10383beb';
  ctx.beginPath();
  ctx.roundRect(-32, -15, 64, 30, 6);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '750 19px Inter, sans-serif';
  ctx.fillStyle = '#fff3cc';
  ctx.fillText(text, 0, 1);
  ctx.restore();
}

export class MarketBoard {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly terrain = document.createElement('canvas');
  private portrait = false;
  private readonly orientation = matchMedia('(orientation: portrait)');

  private state: MarketState;
  private docks: Point[] = [];
  private wonAt?: number;

  constructor(private canvas: HTMLCanvasElement, private cast: MarketCast, private spots: HTMLButtonElement[], state: MarketState) {
    this.ctx = canvas.getContext('2d')!;
    this.state = state;
    this.orientation.addEventListener('change', () => this.layout());
    this.layout();
  }

  setLevel(state: MarketState) {
    this.state = state;
    this.wonAt = undefined;
    this.layout();
  }

  // Cache in world space. A portrait view looks from the entrance up toward town.
  private layout() {
    const { map, marketId } = this.state;
    const { width, height } = map;
    this.docks = dockPoints(this.state);
    this.portrait = this.orientation.matches;
    this.canvas.width = (this.portrait ? height : width) * 2;
    this.canvas.height = (this.portrait ? width : height) * 2;
    this.terrain.width = width * 2;
    this.terrain.height = height * 2;
    const ground = this.terrain.getContext('2d')!;
    ground.scale(2, 2);
    drawMarket(ground, map, this.docks, this.portrait, marketId);
    for (const [i, a] of map.path.slice(0, -1).entries()) {
      const b = map.path[i + 1];
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      for (const f of [0.26, 0.74]) {
        chevron(ground, { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }, angle, false);
      }
    }
    for (const road of map.otherRoads ?? []) {
      if (road.id === 'stall') {
        const a = road.approach[0];
        const b = map.path[road.joinIndex];
        for (const f of [.25, .75]) chevron(ground, { x: a.x + (b.x - a.x) * f, y: a.y }, Math.PI, false);
        continue;
      }
      ground.save();
      ground.lineCap = 'round';
      ground.setLineDash([1, 13]);
      ground.lineWidth = 5;
      ground.shadowColor = '#212d49';
      ground.shadowBlur = 4;
      ground.strokeStyle = '#fffbd2';
      ground.beginPath();
      for (const point of [...road.approach, map.path[road.joinIndex]]) ground.lineTo(point.x, point.y);
      ground.stroke();
      ground.restore();
    }
    this.cast.drawEnds(ground, map, this.portrait);
    this.spots.forEach((button, i) => {
      const { x, y } = cellCenter(LAND_SITES[i]);
      button.style.left = (this.portrait ? y / height : x / width) * 100 + '%';
      button.style.top = (this.portrait ? 1 - x / width : y / height) * 100 + '%';
    });
    const ctx = this.ctx;
    ctx.scale(2, 2);
    if (this.portrait) {
      ctx.translate(0, width);
      ctx.rotate(-Math.PI / 2);
    }
  }

  private planning() {
    const { ctx, state } = this;
    for (const shore of shoreTowers(state)) {
      range(ctx, cellCenter(shore.cell), towerStats(shore).range, '#ffdf87');
    }
    if (state.marketId !== 3) return;
    for (const site of LAND_SITES) {
      const { x, y } = cellCenter(site);
      ctx.save();
      ctx.translate(x, y);
      ctx.beginPath();
      ctx.roundRect(-21, -21, 42, 42, 8);
      ctx.fillStyle = '#12332cc9';
      ctx.strokeStyle = '#fff1c1';
      ctx.lineWidth = 3;
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff1c1';
      ctx.fillRect(-10, -2, 20, 4);
      ctx.fillRect(-2, -10, 4, 20);
      ctx.restore();
    }
  }

  draw(elapsedMs: number, partialTick: number) {
    const { ctx, portrait, state, docks } = this;
    const { map, marketId: id, ferry } = state;
    const { remainingTicks, totalTicks, used, decks, start, destination } = ferry;
    const time = reduced.matches ? 0 : elapsedMs / 1000;
    const won = state.phase === 'won';
    if (won) this.wonAt ??= time;
    ctx.drawImage(this.terrain, 0, 0, map.width, map.height);
    drawRiver(ctx, map, time, id, tide(state)?.fast ? 1 : 0, portrait);
    drawMarketMoment(ctx, map, docks, id, time, portrait, won, state.cleanLanding,
      this.wonAt === undefined ? undefined : time - this.wonAt);
    if (state.phase === 'setup') this.planning();
    const positions = decks.map((_, i) => ferryPosition(state, i));
    const from = berthPosition(state, start);
    const to = berthPosition(state, destination);
    const progress = remainingTicks ? 1 - remainingTicks / totalTicks : null;
    const showRoute = !used || remainingTicks > 0;
    for (const [i, tower] of decks.entries()) {
      // Planning shows both coverage areas. Follow the lead deck in combat.
      if (i > 0 && state.phase !== 'setup') continue;
      if (id === 10 && won) continue;
      const radius = towerStats(tower).range;
      if (!remainingTicks) range(ctx, positions[i], radius, i ? '#ffe083' : '#8bffeb');
      if (showRoute) range(ctx, berthPosition(state, destination, i), radius, i ? '#ffe083' : '#baf8ef', true);
    }
    if (showRoute && decks.length && !won) {
      const angle = Math.atan2(to.y - from.y, to.x - from.x);
      const length = Math.hypot(to.x - from.x, to.y - from.y);
      for (let d = 49 + (time * 24) % 23; d < length - 38; d += 23) {
        chevron(ctx, { x: from.x + Math.cos(angle) * d, y: from.y + Math.sin(angle) * d }, angle, true);
      }
    }
    const direction = Math.sign(to.x - from.x);
    if (!decks.length) drawFerry(ctx, from, null, direction, time);
    for (const [i, p] of positions.entries()) {
      drawFerry(ctx, p, progress, direction, time, i ? 'platform' : id === 10 ? 'bandstand' : 'barge');
    }
    for (const [i, b] of berths(state).entries()) {
      if (id === 10 && won) break;
      const p = docks[i];
      const offset = id === 10 && b === 'long' ? 112 : id === 8 || id === 10 ? -59 : 63;
      pierLabel(ctx, { x: p.x, y: p.y + offset }, pierName(id, b), portrait);
    }
    this.cast.drawActors(ctx, state, positions, portrait, (state.tick + partialTick) / TICKS_PER_SECOND);
  }
}
