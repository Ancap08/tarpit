// The autumn boards of Harvest Fires (docs/SCOPE-v5.md, "Harvest Fires, levels
// 116 to 125"): new maps that keep an old board's id, road, cottage, water
// and build mask (so both looks draw its scenery) and add marked leaf piles
// beside the road (MapDef.leafPiles, harvest.ts). The old maps do not change.
// Each pile is on open ground; a level lays some or all of them
// (LevelDef.leafPiles). Every cell that is not road, landmark, water or a laid
// pile is open ground (the Pass keeps its crags).
import type { Cell } from './grid';
import { MAPS, PASS } from './map';
import type { MapDef } from './types';

export type AutumnBoardId = 'meadow' | 'switchback' | 'riverbend' | 'pass';

const pile = (col: number, row: number): Cell => ({ col, row });
const autumn = (map: MapDef, leafPiles: readonly Cell[]): MapDef => ({ ...map, leafPiles });

/** The four autumn boards, by the old board's id. Pile indices are what levels name. */
export const AUTUMN_BOARDS: Readonly<Record<AutumnBoardId, MapDef>> = {
  meadow: autumn(MAPS.meadow, [
    pile(3, 5), // the first lane's bend, west of the climb
    pile(8, 4), // inside the first loop, under the top lane
    pile(17, 10), // inside the low loop, over the low lane
    pile(25, 7), // under the last lane, before the cottage
    pile(16, 13), // under the low lane
    pile(8, 1), // over the top lane
    pile(2, 9), // under the first lane
  ]),
  switchback: autumn(MAPS.switchback, [
    pile(10, 4), // between the first and second lanes: burns both
    pile(14, 7), // between the second and third lanes: burns both
    pile(12, 10), // between the third and fourth lanes: burns both
    pile(19, 5), // east of the first U-turn
    pile(5, 1), // over the first lane
    pile(24, 13), // under the last lane
  ]),
  riverbend: autumn(MAPS.riverbend, [
    pile(4, 10), // over the first lane
    pile(15, 4), // under the arch's top, over the river
    pile(10, 7), // inside the arch, by the climb
    pile(19, 8), // inside the arch, by the drop
    pile(25, 10), // over the last lane
    pile(15, 1), // over the arch's top
    pile(4, 13), // under the first lane
  ]),
  pass: autumn(PASS, [
    pile(2, 7), // on the shelf, over the coil's top lane where it starts
    pile(6, 7), // on the shelf, over the coil's top lane where it ends
    pile(11, 7), // east of the climb out of the coil
    pile(16, 4), // under the crest road, over the tarn
    pile(21, 7), // west of the gorge road
    pile(26, 11), // under the last lane
  ]),
};
