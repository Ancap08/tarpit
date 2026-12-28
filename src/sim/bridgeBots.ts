// What the bots learn for the toll-bridge town (docs/SCOPE-v5.md, "The
// Toll-Bridge Town"): Good and Person already weigh each road by the next
// wave's preview (bots.ts goodPurchase). Beginner fills trail cells in road
// order, which on the bridgetown board would leave the South bridge bare; here
// it reads the preview too and builds by the road that needs towers most.
// Only the bridgetown board is affected, so no earlier level changes.
import { cellCenter, cellKey, nearestPathPoint, type Cell } from './grid';
import { trailCellOrder } from './headless';
import type { GameState, MapDef } from './types';
import { nextWavePreview } from './waves';

const nearest = new WeakMap<MapDef, ReadonlyMap<number, string | undefined>>();

/** Each trail cell's nearest road (the main road's id on a tie with it). */
function nearestRoads(map: MapDef): ReadonlyMap<number, string | undefined> {
  const known = nearest.get(map);
  if (known) return known;
  const roads = new Map<number, string | undefined>();
  for (const cell of trailCellOrder(map)) roads.set(cellKey(cell), nearestPathPoint(cellCenter(cell), map).road ?? map.mainRoad);
  nearest.set(map, roads);
  return roads;
}

/**
 * Beginner's cell order on the bridgetown board: first the trail cells nearest
 * the road with the most enemies in the next wave for each tower already
 * beside it, then all the others, each part in the usual trail order.
 * Elsewhere the usual trail order.
 */
export function beginnerCellOrder(state: GameState): readonly Cell[] {
  const order = trailCellOrder(state.map);
  if (state.map.id !== 'bridgetown') return order;
  const traffic = new Map<string | undefined, number>();
  for (const group of nextWavePreview(state)) {
    const road = group.road ?? state.map.mainRoad;
    traffic.set(road, (traffic.get(road) ?? 0) + group.count);
  }
  const roads = nearestRoads(state.map);
  // Enemies per tower already by each road: the road with most enemies to each of its towers is served first.
  const towers = new Map<string | undefined, number>();
  for (const tower of state.towers) {
    const road = roads.get(cellKey(tower.cell));
    towers.set(road, (towers.get(road) ?? 0) + 1);
  }
  const need = (road: string | undefined) => (traffic.get(road) ?? 0) / (1 + (towers.get(road) ?? 0));
  let busiest: string | undefined = state.map.mainRoad;
  for (const road of traffic.keys()) if (need(road) > need(busiest)) busiest = road;
  const first = order.filter(cell => roads.get(cellKey(cell)) === busiest);
  return [...first, ...order.filter(cell => roads.get(cellKey(cell)) !== busiest)];
}
