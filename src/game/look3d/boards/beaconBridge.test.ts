import { expect, it } from 'vitest';
import { BEACON_LEVELS } from '../../../sim/beaconLevels';
import { levelMap, MAPS } from '../../../sim/map';
import { RIVERBEND } from './riverbend';

for (const layout of ['landscape', 'portrait'] as const) {
  it(`keeps the Riverbend bridge on the original river in ${layout}`, () => {
    const bridges = RIVERBEND.scenery(MAPS.riverbend, layout).filter(layer => layer.carriesRoad);
    expect(bridges.flatMap(layer => layer.spots)).toEqual([expect.objectContaining({ x: 480, y: 96 })]);
  });

  it.each(BEACON_LEVELS)(`leaves the dry roads on $id clear in ${layout}`, level => {
    const bridges = RIVERBEND.scenery(levelMap(level), layout).filter(layer => layer.carriesRoad);
    expect(bridges.flatMap(layer => layer.spots)).toEqual([]);
  });
}
