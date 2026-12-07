import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { CELL, GRID_COLS, GRID_ROWS, MAP_IDS } from '../../sim';
import { CLEAN_LANDSCAPE, cleanBattlefield, cleanPortrait, floatingControls, floatingLandscape, LANDSCAPE, landscapePhone, PORTRAIT, TAXED_PORTRAIT, type Layout } from '../layout';
import { bleedScene, Layout3d } from './camera';
import { CAMERA_CANDIDATES, landscapeCamera } from './candidates';
import { drawingCamera } from './lens';
import { BOARDS } from './tables';

/** Every layout the look is drawn in: both orientations, both interfaces. */
const phone = cleanPortrait({ width: 390, height: 844 }, false);
const wide = cleanPortrait({ width: 820, height: 1180 }, false);
const layouts: [string, Layout, { x: number; y: number; width: number; height: number } | undefined][] = [
  ['landscape, old interface', LANDSCAPE, undefined],
  ['landscape, new interface', CLEAN_LANDSCAPE, cleanBattlefield(CLEAN_LANDSCAPE, false)],
  ['portrait, old interface', PORTRAIT, undefined],
  ['portrait with the tax line', TAXED_PORTRAIT, undefined],
  ['portrait, new interface, phone', phone, cleanBattlefield(phone, false)],
  ['portrait, new interface, tablet', wide, cleanBattlefield(wide, false)],
];
/** Each board's own cameras (milestone 62), in every layout. */
const cases: [string, Layout3d][] = MAP_IDS.flatMap((id) => layouts.flatMap(([name, base, scene]): [string, Layout3d][] => [
  [`${id}, ${name}`, new Layout3d(base, scene, BOARDS[id]!.cameras[base.kind])],
  // Milestone 63: each landscape angle under review.
  ...(base.kind === 'landscape' ? Object.keys(CAMERA_CANDIDATES).map((camera): [string, Layout3d] =>
    [`${id}, ${name}, camera ${camera}`, new Layout3d(base, scene, landscapeCamera(camera, BOARDS[id]!.cameras.landscape))]) : []),
]));

/** Where the camera that draws puts a board point, in canvas px. */
function drawn(layout: Layout3d, x: number, y: number, height: number): { x: number; y: number } {
  const v = new Vector3(x, height, y).project(drawingCamera(layout));
  const s = layout.scene;
  return { x: s.x + ((v.x + 1) / 2) * s.width, y: s.y + ((1 - v.y) / 2) * s.height };
}

// Milestone 63, the full-bleed study: a phone on its side (844 x 390), where the game's canvas leaves a band of the
// page each side, in the old interface and the new. The picture is widened to the page's edges; the board must not move.
const bled: [string, Layout3d][] = MAP_IDS.flatMap((id) => ([
  ['old interface', LANDSCAPE, undefined, { left: 99.2, width: 645.5 }],
  ['new interface', CLEAN_LANDSCAPE, cleanBattlefield(CLEAN_LANDSCAPE, false), { left: 145, width: 554 }],
] as const).map(([name, base, scene, box]): [string, Layout3d] => {
  const layout = new Layout3d(base, scene, BOARDS[id]!.cameras.landscape);
  return [`${id}, landscape, ${name}, full-bleed`, new Layout3d(base, bleedScene(layout, box, 844), BOARDS[id]!.cameras.landscape)];
}));
cases.push(...bled);
/** ?bleed=2: the whole 844 x 390 page behind the new interface. */
const whole: [string, Layout3d][] = MAP_IDS.map((id): [string, Layout3d] => {
  const layout = new Layout3d(CLEAN_LANDSCAPE, cleanBattlefield(CLEAN_LANDSCAPE, false), BOARDS[id]!.cameras.landscape);
  return [`${id}, landscape, new interface, the whole page`, new Layout3d(CLEAN_LANDSCAPE, bleedScene(layout, { left: 145, top: 0, width: 554, height: 390 }, { width: 844, height: 390 }), BOARDS[id]!.cameras.landscape)];
});
cases.push(...whole);
/**
 * Milestone 63, the floating layout: a phone on its side with no browser bars (the page inside its safe areas, 750 x 369
 * of an 844 x 390 screen), with Safari's bars (782 x 360), and Safari with its tab bar showing (750 x 279 of 844 x 300).
 * The scene is the whole page, in the layout's own px.
 */
const PHONES = [
  { name: '844 x 390', parent: { width: 750, height: 369 }, box: { left: 47, top: 0, width: 750, height: 369 }, page: { width: 844, height: 390 } },
  { name: '782 x 360', parent: { width: 782, height: 360 }, box: { left: 0, top: 0, width: 782, height: 360 }, page: { width: 782, height: 360 } },
  { name: '844 x 300', parent: { width: 750, height: 279 }, box: { left: 47, top: 0, width: 750, height: 279 }, page: { width: 844, height: 300 } },
];
const floating: [string, Layout3d][] = MAP_IDS.flatMap((id) => PHONES.map(({ name, parent, box, page }): [string, Layout3d] => {
  const base = floatingLandscape(parent);
  const layout = new Layout3d(base, { x: 0, y: 0, width: base.width, height: base.height }, BOARDS[id]!.cameras.landscape);
  return [`${id}, floating, ${name}`, new Layout3d(base, bleedScene(layout, box, page), BOARDS[id]!.cameras.landscape)];
}));
cases.push(...floating);

describe('the floating layout for a phone on its side', () => {
  it('is for a short, wide page only', () => {
    expect(landscapePhone({ width: 782, height: 360 })).toBe(true);
    expect(landscapePhone({ width: 750, height: 369 })).toBe(true);
    expect(landscapePhone({ width: 750, height: 279 })).toBe(true);
    expect(landscapePhone({ width: 1024, height: 768 })).toBe(false);
    expect(landscapePhone({ width: 1280, height: 800 })).toBe(false);
    expect(landscapePhone({ width: 390, height: 844 })).toBe(false);
  });

  it.each(PHONES)('has its page\'s shape, so the canvas fills it: $name', ({ parent }) => {
    const base = floatingLandscape(parent);
    expect(Math.abs(base.width / base.height - parent.width / parent.height)).toBeLessThan(0.005);
    expect(base.frame).toBeDefined();
  });

  it('narrows the board on a page too short for it, so the far row stays on the canvas', () => {
    const base = floatingLandscape({ width: 750, height: 230 });
    expect(base.frame!.width).toBeLessThan(base.width);
    expect(base.frame!.x * 2 + base.frame!.width).toBeCloseTo(base.width);
    const layout = new Layout3d(base, { x: 0, y: 0, width: base.width, height: base.height }, BOARDS.meadow!.cameras.landscape);
    expect(layout.toScreen({ x: 0, y: 0 }).y).toBeGreaterThan(16);
    expect(layout.toScreen({ x: 0, y: 480 }).y).toBeLessThanOrEqual(floatingControls(base).cardsPlate.y);
  });

  it.each(floating)('gives the board the canvas\'s width, clear of the plates in the four corners: %s', (_name, layout) => {
    const nearLeft = layout.toScreen({ x: 0, y: 480 }), nearRight = layout.toScreen({ x: 960, y: 480 });
    const farLeft = layout.toScreen({ x: 0, y: 0 });
    // The near edge spans the canvas but for the room left at the top (the board is drawn at 0.95 of the
    // canvas's width, and camera B leaves about 1% each side of that).
    expect(nearLeft.x).toBeGreaterThanOrEqual(0);
    expect(nearRight.x).toBeLessThanOrEqual(layout.width);
    expect((nearRight.x - nearLeft.x) / layout.width).toBeGreaterThan(0.92);
    // Every cell is on the canvas, above the dock, and no cell's square is under a plate or a control.
    const float = floatingControls(layout);
    expect(farLeft.y).toBeGreaterThan(16);
    expect(nearLeft.y).toBeLessThanOrEqual(float.cardsPlate.y);
    const plates = [float.stats, float.topPlate, float.cardsPlate, float.controlsPlate, float.middle];
    for (let col = 0; col < GRID_COLS; col++) for (let row = 0; row < GRID_ROWS; row++) {
      const c = layout.cellCenter({ col, row });
      expect(layout.cellAt(c.x, c.y)).toEqual({ col, row });
      const cell = layout.cellRect({ col, row });
      for (const plate of plates) {
        expect(cell.x < plate.x + plate.width && plate.x < cell.x + cell.width && cell.y < plate.y + plate.height && plate.y < cell.y + cell.height,
          `cell ${col},${row} under a plate at ${plate.x},${plate.y}`).toBe(false);
      }
    }
    // The far row's edge of scenery is as wide as the corner plates need.
    expect(float.edgeRoom(float.stats.y + float.stats.height)).toBeGreaterThanOrEqual(float.stats.x + float.stats.width);
    expect(float.edgeRoom(float.topPlate.y + float.topPlate.height)).toBeGreaterThanOrEqual(layout.width - float.topPlate.x);
    // The scene is behind the whole page.
    expect(layout.scene.x).toBeLessThanOrEqual(0);
    expect(layout.scene.y).toBeLessThanOrEqual(0);
    expect(layout.scene.x + layout.scene.width).toBeGreaterThanOrEqual(layout.width);
    expect(layout.scene.y + layout.scene.height).toBeGreaterThanOrEqual(layout.height);
  });
});

describe('the full-bleed study', () => {
  it.each(bled)('widens the picture to the page and keeps its height: %s', (_name, layout) => {
    expect(layout.scene.x).toBeLessThan(-100);
    expect(layout.scene.x + layout.scene.width).toBeGreaterThan(layout.width + 100);
    // 844 CSS px of page, in the layout's own px.
    expect(layout.scene.width / layout.width).toBeGreaterThan(1.3);
  });

  it.each(whole)('fills the page top to bottom too: %s', (_name, layout) => {
    expect(layout.scene).toMatchObject({ y: 0, height: layout.height });
    expect(layout.scene.width / layout.width).toBeCloseTo(844 / 554, 5);
  });

  it('leaves alone a scene that does not span the canvas, and a canvas that already fills the page', () => {
    const inset = new Layout3d(LANDSCAPE, { x: 10, y: 0, width: 900, height: 480 });
    expect(bleedScene(inset, { left: 99, width: 645 }, 844)).toBe(inset.scene);
    const full = new Layout3d(LANDSCAPE);
    expect(bleedScene(full, { left: 0, width: 844 }, 844)).toEqual(full.scene);
  });
});

describe('the camera that draws and the camera that places taps', () => {
  it.each(cases)('agree on every cell: %s', (_name, layout) => {
    let worst = 0;
    for (let col = 0; col < GRID_COLS; col++) {
      for (let row = 0; row < GRID_ROWS; row++) {
        const p = { x: col * CELL + CELL / 2, y: row * CELL + CELL / 2 };
        for (const height of [0, 56]) {
          const a = drawn(layout, p.x, p.y, height), b = layout.camera.project(p, height);
          worst = Math.max(worst, Math.hypot(a.x - b.x, a.y - b.y));
        }
      }
    }
    expect(worst).toBeLessThan(0.01);
  });

  it.each(cases)('a tap on a drawn cell centre reaches that cell: %s', (_name, layout) => {
    for (let col = 0; col < GRID_COLS; col++) {
      for (let row = 0; row < GRID_ROWS; row++) {
        const s = drawn(layout, col * CELL + CELL / 2, row * CELL + CELL / 2, 0);
        expect(layout.cellAt(s.x, s.y)).toEqual({ col, row });
      }
    }
  });

  it('fails when the two cameras differ (a wrong field of view moves the corners)', () => {
    const layout = new Layout3d(LANDSCAPE);
    const other = new Layout3d(LANDSCAPE, LANDSCAPE.map, { ...layout.camera.spec, fov: layout.camera.spec.fov + 1 });
    const a = drawn(other, 16, 16, 0), b = layout.camera.project({ x: 16, y: 16 });
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(1);
  });

  it.each(cases)('the whole board is inside the map box: %s', (_name, layout: Layout) => {
    for (const p of [{ x: 0, y: 0 }, { x: 960, y: 0 }, { x: 0, y: 480 }, { x: 960, y: 480 }]) {
      const s = layout.toScreen(p);
      expect(layout.onMap(s.x, s.y)).toBe(true);
    }
  });
});
