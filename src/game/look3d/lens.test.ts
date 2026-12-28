import { describe, expect, it } from 'vitest';
import { PlaneGeometry, Texture, Vector3, type MeshLambertMaterial } from 'three';
import { CELL, GRID_COLS, GRID_ROWS, isBuildableTerrain, MAP_IDS, PASS, resolveMap, PASS_HIGH_GROUND, type Cell, type FieldMapId, type MapDef } from '../../sim';
import { CLEAN_LANDSCAPE, cleanBattlefield, cleanPortrait, floatingControls, floatingLandscape, LANDSCAPE, landscapePhone, PORTRAIT, TAXED_PORTRAIT, type Layout } from '../layout';
import { bleedScene, Layout3d } from './camera';
import { CAMERA_CANDIDATES, landscapeCamera } from './candidates';
import { drawingCamera } from './lens';
import { BOARDS } from './tables';
import { RaisedGround, raisedGround } from './rise';
import { FOOT, LIP, SLAB_ROCK, slabMesh } from './slabs';
import { PATCH } from './ground';
import { buildCells, slabHides } from './boards/sight';

/**
 * Every board the look draws: the maps a player can pick and (milestone 70) the campaign's Mountain Pass, whose
 * high cells are raised ground.
 */
const BOARD_IDS: readonly FieldMapId[] = [...MAP_IDS, 'pass', 'wood'];
const mapOf = (id: FieldMapId): MapDef => (id === 'pass' ? PASS : resolveMap(id));
const raisedOf = (id: FieldMapId): RaisedGround | undefined => raisedGround(BOARDS[id], mapOf(id));
/** True for a cell the camera cannot see the centre of, because raised ground stands in front of it. */
function behindSlab(layout: Layout3d, cell: Cell): boolean {
  const raised = layout.raised;
  if (!raised || raised.raised(cell)) return false;
  return slabHides(raised, layout.camera.spec.position, { x: cell.col * CELL + CELL / 2, y: cell.row * CELL + CELL / 2 });
}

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
const cases: [string, Layout3d][] = BOARD_IDS.flatMap((id) => layouts.flatMap(([name, base, scene]): [string, Layout3d][] => [
  [`${id}, ${name}`, new Layout3d(base, scene, BOARDS[id]!.cameras[base.kind], raisedOf(id))],
  // Milestone 63: each landscape angle under review.
  ...(base.kind === 'landscape' ? Object.keys(CAMERA_CANDIDATES).map((camera): [string, Layout3d] =>
    [`${id}, ${name}, camera ${camera}`, new Layout3d(base, scene, landscapeCamera(camera, BOARDS[id]!.cameras.landscape), raisedOf(id))]) : []),
]));

/** Where the camera that draws puts a board point, in canvas px. */
function drawn(layout: Layout3d, x: number, y: number, height: number): { x: number; y: number } {
  const v = new Vector3(x, height, y).project(drawingCamera(layout));
  const s = layout.scene;
  return { x: s.x + ((v.x + 1) / 2) * s.width, y: s.y + ((1 - v.y) / 2) * s.height };
}

// Milestone 63, the full-bleed study: a phone on its side (844 x 390), where the game's canvas leaves a band of the
// page each side, in the old interface and the new. The picture is widened to the page's edges; the board must not move.
const bled: [string, Layout3d][] = BOARD_IDS.flatMap((id) => ([
  ['old interface', LANDSCAPE, undefined, { left: 99.2, width: 645.5 }],
  ['new interface', CLEAN_LANDSCAPE, cleanBattlefield(CLEAN_LANDSCAPE, false), { left: 145, width: 554 }],
] as const).map(([name, base, scene, box]): [string, Layout3d] => {
  const layout = new Layout3d(base, scene, BOARDS[id]!.cameras.landscape, raisedOf(id));
  return [`${id}, landscape, ${name}, full-bleed`, new Layout3d(base, bleedScene(layout, box, 844), BOARDS[id]!.cameras.landscape, raisedOf(id))];
}));
cases.push(...bled);
/** ?bleed=2: the whole 844 x 390 page behind the new interface. */
const whole: [string, Layout3d][] = BOARD_IDS.map((id): [string, Layout3d] => {
  const layout = new Layout3d(CLEAN_LANDSCAPE, cleanBattlefield(CLEAN_LANDSCAPE, false), BOARDS[id]!.cameras.landscape, raisedOf(id));
  return [`${id}, landscape, new interface, the whole page`, new Layout3d(CLEAN_LANDSCAPE, bleedScene(layout, { left: 145, top: 0, width: 554, height: 390 }, { width: 844, height: 390 }), BOARDS[id]!.cameras.landscape, raisedOf(id))];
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
const floating: [string, Layout3d][] = BOARD_IDS.flatMap((id) => PHONES.map(({ name, parent, box, page }): [string, Layout3d] => {
  const base = floatingLandscape(parent);
  const layout = new Layout3d(base, { x: 0, y: 0, width: base.width, height: base.height }, BOARDS[id]!.cameras.landscape, raisedOf(id));
  return [`${id}, floating, ${name}`, new Layout3d(base, bleedScene(layout, box, page), BOARDS[id]!.cameras.landscape, raisedOf(id))];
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
      // A cell behind raised ground (the Pass's crag behind its crest) is the slab's to tap.
      if (!behindSlab(layout, { col, row })) expect(layout.cellAt(c.x, c.y)).toEqual({ col, row });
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
        const p = { x: col * CELL + CELL / 2, y: row * CELL + CELL / 2 };
        // On raised ground the cell is drawn on its slab's top; a cell behind a slab is not drawn where a tap can reach it.
        if (behindSlab(layout, { col, row })) continue;
        const s = drawn(layout, p.x, p.y, layout.heightAt(p));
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

// Milestone 70: the Mountain Pass's high cells are raised ground (rise.ts). Every layout above, on the Pass.
const passCases = cases.filter(([name]) => name.startsWith('pass,'));
const passBuild = buildCells(PASS);
const centre = (cell: Cell) => ({ x: cell.col * CELL + CELL / 2, y: cell.row * CELL + CELL / 2 });

describe('raised ground', () => {
  it('is the Pass\'s eleven high cells, a run stepped down at each end, and no other board\'s', () => {
    for (const id of MAP_IDS) expect(raisedOf(id), id).toBeUndefined();
    const raised = raisedOf('pass')!;
    expect(raised.height).toBeGreaterThan(0);
    // The crest climbs in two steps at each end (BoardKind.rise.ends) to its height in the middle.
    const [low, mid] = BOARDS.pass!.rise!.ends!;
    expect(raised.slabs.map((s) => [s.from, s.to, s.height])).toEqual([[11, 11, low], [12, 12, mid], [13, 19, raised.height], [20, 20, mid], [21, 21, low]]);
    expect(raised.slabs[2]).toEqual({ row: 1, from: 13, to: 19, left: 416, right: 640, top: 32, bottom: 64, height: raised.height });
    expect(Math.min(...raised.slabs.map((s) => s.left))).toBe(352);
    expect(Math.max(...raised.slabs.map((s) => s.right))).toBe(704);
    expect(raised.heightAt(352, 32)).toBe(low);
    expect(raised.heightAt(500, 48)).toBe(raised.height);
    for (const cell of PASS_HIGH_GROUND) expect(raised.raised(cell)).toBe(true);
    expect(raised.raised({ col: 10, row: 1 })).toBe(false);
    expect(raised.raised({ col: 11, row: 2 })).toBe(false);
    // Edges as cells have them: left and top in, right and bottom out.
    expect(raised.heightAt(703.9, 63.9)).toBe(low);
    expect(raised.heightAt(704, 48)).toBe(0);
    expect(raised.heightAt(500, 64)).toBe(0);
  });

  it('makes runs of side-by-side cells, a slab for each run', () => {
    const raised = new RaisedGround(10, [{ col: 3, row: 2 }, { col: 1, row: 2 }, { col: 2, row: 2 }, { col: 5, row: 2 }, { col: 2, row: 4 }, { col: 2, row: 2 }]);
    expect(raised.slabs.map((s) => [s.row, s.from, s.to])).toEqual([[2, 1, 3], [2, 5, 5], [4, 2, 2]]);
  });

  it('a ray meets a slab through its top or its side, and the high cell above that side is the one hit', () => {
    const raised = new RaisedGround(20, [{ col: 1, row: 1 }, { col: 2, row: 1 }]);
    // Straight down onto the top of cell 2,1.
    expect(raised.hit({ x: 80, y: 100, z: 48 }, { x: 0, y: -1, z: 0 })).toMatchObject({ t: 80, height: 20, cell: { col: 2, row: 1 } });
    // Level, from the south, into the south side below the top: cell 1,1.
    expect(raised.hit({ x: 40, y: 10, z: 200 }, { x: 0, y: 0, z: -1 })).toMatchObject({ t: 136, height: 10, cell: { col: 1, row: 1 } });
    // Level, from the east, into the east side: the last cell of the run.
    expect(raised.hit({ x: 300, y: 5, z: 50 }, { x: -1, y: 0, z: 0 })).toMatchObject({ t: 204, cell: { col: 2, row: 1 } });
    // Over the top, and beside it: no hit.
    expect(raised.hit({ x: 40, y: 30, z: 200 }, { x: 0, y: 0, z: -1 })).toBeNull();
    expect(raised.hit({ x: 120, y: 100, z: 48 }, { x: 0, y: -1, z: 0 })).toBeNull();
  });

  it('the Pass is one board of every layout tested above', () => {
    // Six layouts plus each angle under review in each of the two landscape ones, two full-bleed, the whole page and three phones.
    expect(passCases).toHaveLength(6 + 2 * Object.keys(CAMERA_CANDIDATES).length + 2 + 1 + 3);
    for (const [, layout] of passCases) expect(layout.raised).toBeDefined();
  });

  it.each(passCases)('a tap where a build cell is drawn reaches it, the eleven high cells too: %s', (_name, layout) => {
    expect(passBuild.length).toBeGreaterThan(100);
    for (const cell of PASS_HIGH_GROUND) expect(isBuildableTerrain(cell, PASS)).toBe(true);
    for (const cell of passBuild) {
      // cellToPage (testMode.ts) is cellCenter through the page's scale.
      const c = layout.cellCenter(cell);
      expect(layout.cellAt(c.x, c.y), `cell ${cell.col},${cell.row}`).toEqual(cell);
      // The camera that draws puts the cell's centre there too.
      const d = drawn(layout, centre(cell).x, centre(cell).y, layout.heightAt(centre(cell)));
      expect(Math.hypot(d.x - c.x, d.y - c.y)).toBeLessThan(0.01);
    }
  });

  it.each(passCases)('nothing buildable is behind the slab\'s middle, and what is, is crag: %s', (_name, layout) => {
    for (let col = 0; col < GRID_COLS; col++) for (let row = 0; row < GRID_ROWS; row++) {
      if (behindSlab(layout, { col, row })) expect(isBuildableTerrain({ col, row }, PASS), `cell ${col},${row}`).toBe(false);
    }
  });

  it.each(passCases)('a high cell is drawn above where it would be on the ground, and its own size there: %s', (_name, layout) => {
    for (const cell of PASS_HIGH_GROUND) {
      const h = layout.raised!.cellHeight(cell), p = centre(cell), top = layout.toScreen(p), ground = layout.camera.project(p);
      expect(top).toEqual(layout.camera.project(p, h));
      expect(top.y).toBeLessThan(ground.y - h * layout.camera.scaleAt(p) * 0.3);
      const rect = layout.cellRect(cell);
      expect(rect.x + rect.width / 2).toBeCloseTo(top.x, 6);
      expect(rect.y + rect.height / 2).toBeCloseTo(top.y, 6);
      expect(rect.width).toBeCloseTo(CELL * layout.camera.scaleAt(p, h), 6);
      // And a tap on the top comes back to the point on the top.
      const back = layout.toWorld(top);
      expect(Math.hypot(back.x - p.x, back.y - p.y)).toBeLessThan(1e-6);
      // A ground cell is drawn where it was.
      expect(layout.toScreen(centre({ col: cell.col, row: 3 }))).toEqual(layout.camera.project(centre({ col: cell.col, row: 3 })));
    }
  });

  it.each(passCases)('a tap on the slab\'s face is the high cell above it; just under its foot, the ground cell there: %s', (_name, layout) => {
    const raised = layout.raised!, eye = layout.camera.spec.position;
    // The crest's outline (its slabs together): the steps at its ends are slabs of their own, each cell's face its own height.
    const slab = { bottom: raised.slabs[0].bottom, right: Math.max(...raised.slabs.map((s) => s.right)) };
    // The faces the camera sees: the south face in both, and the east face too from the portrait camera, east of the board.
    // `beyond` is a ground point 1 px out from the foot of the face, and `below` the cell it is in.
    const faces: { at: (cell: Cell) => { x: number; y: number }; beyond: (cell: Cell) => { x: number; y: number }; below: (cell: Cell) => Cell; cells: readonly Cell[] }[] = [
      { at: (cell) => ({ x: centre(cell).x, y: slab.bottom }), beyond: (cell) => ({ x: centre(cell).x, y: slab.bottom + 1 }), below: (cell) => ({ col: cell.col, row: 2 }), cells: PASS_HIGH_GROUND },
    ];
    if (eye.x > slab.right) {
      faces.push({ at: (cell) => ({ x: slab.right, y: centre(cell).y }), beyond: (cell) => ({ x: slab.right + 1, y: centre(cell).y }), below: () => ({ col: 22, row: 1 }), cells: [PASS_HIGH_GROUND[10]] });
    }
    expect(faces).toHaveLength(layout.kind === 'portrait' ? 2 : 1);
    for (const { at, beyond, below, cells } of faces) {
      for (const cell of cells) {
        const h = raised.cellHeight(cell);
        for (const up of [0.15, 0.5, 0.85]) {
          const s = layout.camera.project(at(cell), h * up);
          const hit = layout.slabAt(s);
          expect(hit, `cell ${cell.col},${cell.row}`).not.toBeNull();
          // It struck the side, below the top.
          expect(hit!.height).toBeLessThan(h - 0.01);
          expect(layout.cellAt(s.x, s.y)).toEqual(cell);
          const back = layout.toWorld(s);
          expect(raised.heightAt(back.x, back.y)).toBe(h);
        }
        // Just past its foot the ground is the ground's.
        const s = layout.camera.project(beyond(cell), 0);
        expect(layout.slabAt(s)).toBeNull();
        expect(layout.cellAt(s.x, s.y)).toEqual(below(cell));
      }
    }
  });

  it('is drawn as one static mesh: the painted patch on the tops, plain rock on the sides, each face turned out', () => {
    const raised = new RaisedGround(22, [...PASS_HIGH_GROUND, { col: 2, row: 9 }]);
    const painted = new Texture();
    const mesh = slabMesh(raised, painted);
    expect(mesh.castShadow && mesh.receiveShadow).toBe(true);
    const [top, rock] = mesh.material as MeshLambertMaterial[];
    expect(top.map).toBe(painted);
    expect(`#${rock.color.getHexString()}`).toBe(SLAB_ROCK);
    const g = mesh.geometry, position = g.getAttribute('position'), normal = g.getAttribute('normal'), uv = g.getAttribute('uv'), index = g.getIndex()!;
    // Two slabs: a top (two triangles) and four sides (two each) for each.
    expect(g.groups.map((group) => [group.count / 3, group.materialIndex])).toEqual([[4, 0], [16, 1]]);
    const v = (i: number) => new Vector3().fromBufferAttribute(position, i);
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      const facing = v(b).sub(v(a)).cross(v(c).sub(v(a))).normalize();
      expect(facing.dot(new Vector3().fromBufferAttribute(normal, a))).toBeCloseTo(1, 6);
    }
    // A top's corners sample the patch where the ground plane lays it: u across from its west edge, v up from its near edge.
    for (let i = 0; i < 8; i++) {
      const p = v(i);
      expect(p.y).toBe(22);
      expect(uv.getX(i)).toBeCloseTo((p.x - PATCH.x) / PATCH.width, 6);
      expect(uv.getY(i)).toBeCloseTo(1 - (p.z - PATCH.y) / PATCH.height, 6);
    }
    // The same as the painted patch itself, laid as view.ts lays it (turned flat, centred on PATCH): its corners' UVs follow the same rule.
    const ground = new PlaneGeometry(PATCH.width, PATCH.height).rotateX(-Math.PI / 2).translate(PATCH.x + PATCH.width / 2, 0, PATCH.y + PATCH.height / 2);
    const gp = ground.getAttribute('position'), guv = ground.getAttribute('uv');
    for (let i = 0; i < gp.count; i++) {
      expect(guv.getX(i)).toBeCloseTo((gp.getX(i) - PATCH.x) / PATCH.width, 6);
      expect(guv.getY(i)).toBeCloseTo(1 - (gp.getZ(i) - PATCH.y) / PATCH.height, 6);
    }
    expect(slabMesh(raised, painted, '#405060').material).toHaveLength(2);
    expect(`#${((slabMesh(raised, painted, '#405060').material as MeshLambertMaterial[])[1]).color.getHexString()}`).toBe('#405060');
  });

  it('as crag (the Pass): its tops are exactly the slabs\' cells at their heights, its rock stays within its cells but a scree foot south', () => {
    const raised = raisedGround(BOARDS.pass, PASS)!, painted = new Texture();
    const mesh = slabMesh(raised, painted, '#80858a', true);
    const [top, rock] = mesh.material as MeshLambertMaterial[];
    expect(top.map).toBe(painted);
    expect(rock.vertexColors).toBe(true);
    const g = mesh.geometry, position = g.getAttribute('position'), normal = g.getAttribute('normal');
    const [tops, sides] = g.groups;
    expect(tops.count).toBe(raised.slabs.length * 6);
    const v = (i: number) => new Vector3().fromBufferAttribute(position, i);
    // The tops: one level quad over each slab's own cells.
    for (const [k, s] of raised.slabs.entries()) {
      const corners = Array.from({ length: 6 }, (_, i) => v(k * 6 + i));
      for (const p of corners) expect(p.y).toBe(s.height);
      expect(Math.min(...corners.map((p) => p.x))).toBe(s.left);
      expect(Math.max(...corners.map((p) => p.x))).toBe(s.right);
      expect(Math.min(...corners.map((p) => p.z))).toBe(s.top);
      expect(Math.max(...corners.map((p) => p.z))).toBe(s.bottom);
    }
    const left = Math.min(...raised.slabs.map((s) => s.left)), right = Math.max(...raised.slabs.map((s) => s.right));
    const { top: north, bottom: south } = raised.slabs[0];
    for (let i = sides.start; i < sides.start + sides.count; i++) {
      // At a step, the higher slab's end face stands over the lower one's top.
      const p = v(i), here = raised.slabs.filter((slab) => p.x >= slab.left - 1 && p.x <= slab.right + 1);
      const s = here.reduce((a, b) => (b.height > a.height ? b : a));
      // Never over its own slab's top but for the broken lip on its south edge (at most LIP px), never past the crest's ends or
      // its north edge; the scree foot at most FOOT px south, short of the road.
      expect(p.y).toBeLessThanOrEqual(s.height + (p.z >= south - 5 - 1e-6 ? LIP : 0) + 1e-6);
      expect(p.x).toBeGreaterThanOrEqual(left - 1e-6);
      expect(p.x).toBeLessThanOrEqual(right + 1e-6);
      expect(p.z).toBeGreaterThanOrEqual(north - 1e-6);
      expect(p.z).toBeLessThanOrEqual(south + FOOT);
    }
    // Each triangle's front faces the way its normal points.
    for (let i = 0; i < position.count; i += 3) {
      const facing = v(i + 1).sub(v(i)).cross(v(i + 2).sub(v(i))).normalize();
      expect(facing.dot(new Vector3().fromBufferAttribute(normal, i))).toBeCloseTo(1, 4);
    }
  });
});
