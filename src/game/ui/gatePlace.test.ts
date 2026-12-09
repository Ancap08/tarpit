// The citadel's gate plate and Repair button cover no build cell, neither end
// of the road and no floating plate, in every layout level 31 is played in
// (the C1 verification found Repair over (14, 12) sideways and over the road's
// end upright). The 3D layouts are checked in look3d/citadel/relief.test.ts.
import { describe, expect, it } from 'vitest';
import { CITADEL } from '../../sim';
import { cleanPortrait, CLEAN_LANDSCAPE, LANDSCAPE, PORTRAIT, type Layout } from '../layout';
import { gateClashes, gateSizes, placeGate, type GateAvoid } from './gatePlace';

const AVOID: GateAvoid = { ends: [CITADEL.path[0], CITADEL.path.at(-1)!], cells: CITADEL.buildSites! };
describe('the citadel gate plate', () => {
  const layouts: [string, Layout, boolean][] = [
    ['Classic landscape', LANDSCAPE, false],
    ['Classic upright', PORTRAIT, false],
    ['new interface landscape', CLEAN_LANDSCAPE, true],
    ...([[390, 844], [360, 640], [430, 932]] as const).map(([w, h]): [string, Layout, boolean] => [`new interface upright ${w} x ${h}`, cleanPortrait({ width: w, height: h }, false), true]),
  ];
  for (const [name, layout, clean] of layouts) {
    it(`covers no cell or road end: ${name}`, () => {
      expect(gateClashes(layout, gateSizes(layout, clean, true), AVOID)).toEqual([]);
    });
  }

  it('keeps the Old Keep where it was', () => {
    const sizes = gateSizes(CLEAN_LANDSCAPE, true, true);
    expect(placeGate(CLEAN_LANDSCAPE, sizes).plate).toMatchObject({ x: sizes.left, y: sizes.top });
  });
});
