// Citadel step C3, the verifier's should-fix (docs/review/citadel-c3/
// verify-sonnet-c3-2026-12-09.md, finding 2): `&cam=` picks the upright
// camera on level 31 and changes nothing else. Sideways, on the desktop, on
// another board, with a bad value or none, the camera is the one the page
// would have without it. index.ts build() sees each layout through cameraOf.
import { describe, expect, it } from 'vitest';
import { cleanPortrait, CLEAN_LANDSCAPE, floatingLandscape, type Layout } from '../../layout';
import { BOARD_CAMERA, Layout3d, type CameraSpec } from '../camera';
import { BOARDS } from '../tables';
import { CITADEL_RELIEF } from './relief';
import { CITADEL_UPRIGHT, cameraOf } from './board';

const VIEWS: Record<'desktop' | 'sideways' | 'upright', Layout> = {
  desktop: CLEAN_LANDSCAPE,
  sideways: floatingLandscape({ width: 844, height: 390 }),
  upright: cleanPortrait({ width: 390, height: 844 }, false, true),
};
const ASKED = ['', '?cam=a', '?cam=b', '?cam=c', '?cam=d', '?cam=zzz', '?cam=', '?cam=C', '?cam=D', '?cam=e', '?level=31&cam=c&test=1', '?level=31&cam=d&test=1'];

/** The camera a layout gets, as index.ts gives it. */
const seen = (id: string, layout: Layout, search: string, camera: string | null = null): CameraSpec => cameraOf(id, layout.kind === 'landscape', camera, search);

/** Where the camera puts three board points on the canvas: the same camera puts them in the same place. */
function picture(layout: Layout, spec: CameraSpec): number[] {
  const l3 = new Layout3d(layout, undefined, spec, undefined, CITADEL_RELIEF);
  return [{ x: 180, y: 34 }, { x: 590, y: 222 }, { x: 960, y: 424 }].flatMap((p) => { const q = l3.toScreen(p); return [q.x, q.y]; });
}

describe('citadel C3: &cam= changes the upright camera on level 31 and nothing else', () => {
  it.each(['desktop', 'sideways'] as const)('%s: the citadel is seen through the landscape camera, whatever &cam= says', (view) => {
    const layout = VIEWS[view];
    expect(layout.kind).toBe('landscape');
    for (const search of ASKED) {
      expect(seen('citadel', layout, search), search).toEqual(BOARD_CAMERA);
      expect(picture(layout, seen('citadel', layout, search)), search).toEqual(picture(layout, BOARD_CAMERA));
    }
    // ?camera= (the landscape candidates) still works there, and &cam= does not change it.
    expect(seen('citadel', layout, '?cam=c', 'low')).toEqual(seen('citadel', layout, '', 'low'));
  });

  it('upright: a by default and for a bad value; b, c and d only when asked for', () => {
    const layout = VIEWS.upright;
    expect(layout.kind).toBe('portrait');
    for (const search of ['', '?cam=a', '?cam=zzz', '?cam=', '?cam=C', '?cam=D', '?cam=e']) expect(seen('citadel', layout, search), search).toBe(CITADEL_UPRIGHT.a);
    expect(seen('citadel', layout, '?cam=b')).toBe(CITADEL_UPRIGHT.b);
    expect(seen('citadel', layout, '?level=31&cam=c&test=1')).toBe(CITADEL_UPRIGHT.c);
    expect(seen('citadel', layout, '?cam=d')).toBe(CITADEL_UPRIGHT.d);
    expect(seen('citadel', layout, '?level=31&cam=d&test=1')).toBe(CITADEL_UPRIGHT.d);
    // The test can fail: c and d are different pictures from a and from each other.
    expect(picture(layout, CITADEL_UPRIGHT.c)).not.toEqual(picture(layout, CITADEL_UPRIGHT.a));
    expect(picture(layout, CITADEL_UPRIGHT.d)).not.toEqual(picture(layout, CITADEL_UPRIGHT.a));
    expect(picture(layout, CITADEL_UPRIGHT.d)).not.toEqual(picture(layout, CITADEL_UPRIGHT.c));
  });

  it.each(Object.keys(BOARDS))('%s: every view is the board\'s own camera, whatever &cam= says', (id) => {
    for (const [view, layout] of Object.entries(VIEWS)) {
      const board = BOARDS[id]!, own = layout.kind === 'landscape' ? board.cameras.landscape : board.cameras.portrait;
      for (const search of ASKED) expect(seen(id, layout, search), `${view} ${search}`).toBe(own);
    }
  });
});
