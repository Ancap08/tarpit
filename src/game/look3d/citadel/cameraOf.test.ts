// Citadel step C3: the upright camera on level 31 is the one the owner chose
// (camera d, 2026-12-09), and it is level 31's alone. On the desktop and on
// every other board the camera is the board's own; level 31 on a phone on its
// side has its own (camera c, 2026-12-09), tested in sideways.test.ts. The old `&cam=`
// review switch is gone: cameraOf takes no query string, and
// e2e/look3d-citadel.spec.ts loads the game with `&cam=` values to show they
// change nothing. index.ts build() sees each layout through cameraOf.
import { describe, expect, it } from 'vitest';
import { cleanPortrait, CLEAN_LANDSCAPE, floatingLandscape, type Layout } from '../../layout';
import { BOARD_CAMERA, Layout3d, PORTRAIT_CAMERA, type CameraSpec } from '../camera';
import { BOARDS } from '../tables';
import { CITADEL_RELIEF } from './relief';
import { CITADEL_UPRIGHT, cameraOf } from './board';

const VIEWS: Record<'desktop' | 'sideways' | 'upright', Layout> = {
  desktop: CLEAN_LANDSCAPE,
  sideways: floatingLandscape({ width: 844, height: 390 }),
  upright: cleanPortrait({ width: 390, height: 844 }, false, true),
};

/** The camera a layout gets, as index.ts gives it. */
const seen = (id: string, layout: Layout, camera: string | null = null): CameraSpec => cameraOf(id, layout.kind === 'landscape', camera);

/** Where the camera puts three board points on the canvas: the same camera puts them in the same place. */
function picture(layout: Layout, spec: CameraSpec): number[] {
  const l3 = new Layout3d(layout, undefined, spec, undefined, CITADEL_RELIEF);
  return [{ x: 180, y: 34 }, { x: 590, y: 222 }, { x: 960, y: 424 }].flatMap((p) => { const q = l3.toScreen(p); return [q.x, q.y]; });
}

describe('citadel C3: the upright camera is level 31\'s alone', () => {
  it('upright: the citadel is seen through the chosen camera (49 degrees, 20 degree lens)', () => {
    const layout = VIEWS.upright;
    expect(layout.kind).toBe('portrait');
    expect(seen('citadel', layout)).toBe(CITADEL_UPRIGHT);
    expect(CITADEL_UPRIGHT).toEqual({ fov: 20, position: { x: 2277, y: 2075, z: 397 }, target: { x: 480, y: 0, z: 240 }, haze: PORTRAIT_CAMERA.haze });
    // The test can fail: it is not the standard portrait camera's picture.
    expect(picture(layout, CITADEL_UPRIGHT)).not.toEqual(picture(layout, PORTRAIT_CAMERA));
  });

  it('desktop: the citadel is seen through the landscape camera', () => {
    const layout = VIEWS.desktop;
    expect(layout.kind).toBe('landscape');
    expect(seen('citadel', layout)).toEqual(BOARD_CAMERA);
    expect(picture(layout, seen('citadel', layout))).toEqual(picture(layout, BOARD_CAMERA));
  });

  it.each(Object.keys(BOARDS))('%s: every view is the board\'s own camera', (id) => {
    for (const [view, layout] of Object.entries(VIEWS)) {
      // Level 31 on a phone sideways has its own camera (sideways.test.ts).
      if (id === 'citadel' && view === 'sideways') continue;
      const board = BOARDS[id]!, own = layout.kind === 'landscape' ? board.cameras.landscape : board.cameras.portrait;
      expect(seen(id, layout), view).toBe(own);
    }
  });
});
