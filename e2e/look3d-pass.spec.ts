import { expect, test, type Page } from '@playwright/test';
import { deltaE, lab } from '../src/game/look3d/contrast';
import { ACT_THREE_LEVELS, CELL, PASS, PASS_GOAT_ROAD, PASS_GOAT_TRACK, roadPath, type Point } from '../src/sim';
import { ENEMY_KINDS } from '../src/game/look3d/tables';
import { openLook3d } from './look3d';

// Milestone 70: the Mountain Pass's second road in the 3D look. The campaign's
// level 29 (The Goat Track) sends its Wolves by the goat track. No hook starts
// a campaign level in the 3D look, so the test opens the every-enemy review
// scenario on the Pass (?enemies=all, which loads every enemy's model) and
// starts level 29 in the same view, from its first wave with goat-track
// Wolves. The Wolves must be drawn on the goat track, from the west edge to
// where it joins the road at (320, 96), and every enemy's health bar must
// hang over its figure on either road. That no scenery hides either road is
// src/game/look3d/boards/boards.test.ts; this file also proves the goat track
// is painted where the Wolves walk, from the drawn ground's own pixels.

const LEVEL_29 = ACT_THREE_LEVELS.find((level) => level.id === 29)!;
/** Level 29 from its second wave: 81 Shieldbearers on the road and 25 Wolves by the goat track. */
const GOAT_WAVES = { ...LEVEL_29, waves: LEVEL_29.waves.slice(1) };
const GOAT = [...roadPath(PASS_GOAT_TRACK, PASS_GOAT_ROAD).path];
const JOIN = PASS_GOAT_TRACK.otherRoads![0].joinIndex;
/** The goat track's own stretch, from the west edge to the join, in sim px along it. */
const APPROACH = [...PASS_GOAT_TRACK.otherRoads![0].approach, PASS.path[JOIN]];
const APPROACH_LENGTH = APPROACH.slice(1).reduce((sum, b, i) => sum + Math.hypot(b.x - APPROACH[i].x, b.y - APPROACH[i].y), 0);

type Sample = { id: number; type: string; road: string | null; distance: number; hurt: boolean; bar: Point | null; ground: Point; top: Point; main: Point };

/** How far point `p` is from the segment a-b. */
function offLine(p: Point, a: Point, b: Point): number {
  const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (length * length)));
  return Math.hypot(p.x - (a.x + (b.x - a.x) * t), p.y - (a.y + (b.y - a.y) * t));
}

/** Start level 29's goat-track waves in the 3D view already open, with one Longbow by each road. */
async function startGoatTrack(page: Page): Promise<void> {
  await page.evaluate((level) => new Promise<void>((resolve) => {
    const scene = window.__tarpit!.game.scene.getScene('game') as unknown as {
      look3d: unknown; classicTowerIcons: unknown; events: { once(name: string, f: () => void): void }; scene: { restart(data: unknown): void };
    };
    scene.events.once('create', () => resolve());
    scene.scene.restart({ difficulty: 'normal', level, look3d: scene.look3d, classicTowerIcons: scene.classicTowerIcons });
  }), GOAT_WAVES as unknown as Record<string, unknown>);
  await page.waitForFunction(() => (window.__tarpit?.look3d?.()?.frames ?? 0) > 0, undefined, { timeout: 60_000 });
  const opened = await page.evaluate(() => ({ map: window.__tarpit!.state!().map, level: window.__tarpit!.state!().level?.id }));
  expect(opened.level).toBe(29);
  expect(opened.map.otherRoads?.map((road) => road.id)).toEqual([PASS_GOAT_ROAD]);
  // One Longbow by the goat track's last stretch to the join, one beside the coil: so some on each road are hurt.
  for (const [col, row] of [[9, 1], [8, 7]]) {
    expect(await page.evaluate(([c, r]) => window.__tarpit!.buildAt!(c, r, 'longbow').ok, [col, row])).toBe(true);
  }
  await page.keyboard.press('Escape');
  await page.mouse.move(2, 2);
  expect(await page.evaluate(() => window.__tarpit!.startWave!().ok)).toBe(true);
}

/** Tick `n` without drawing, draw once, and read each enemy: its road, its bar's anchor, and where it stands by its road and by the main road. */
function sample(page: Page, n: number): Promise<{ samples: Sample[]; viewEnemies: number; walked: string[] }> {
  return page.evaluate(({ n, goat, main }) => {
    const api = window.__tarpit!;
    type P = { x: number; y: number };
    const scene = api.game.scene.getScene('game') as unknown as { advance(n: number, redraw: boolean): void; boardLayout: { toScreen(p: P): P; camera: { project(p: P, height?: number): P } } };
    scene.advance(n, false);
    api.step!(0);
    const along = (path: { x: number; y: number }[], distance: number) => {
      let left = distance;
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1], b = path[i], length = Math.hypot(b.x - a.x, b.y - a.y);
        if (left <= length) return { x: a.x + ((b.x - a.x) * left) / length, y: a.y + ((b.y - a.y) * left) / length };
        left -= length;
      }
      return path[path.length - 1];
    };
    const view = api.look3d!()!;
    const enemies = api.state!().enemies;
    // Hurt: below the most any of its kind has now (every one of a kind starts a wave at the same health).
    const full = new Map<string, number>();
    for (const enemy of enemies) full.set(enemy.type, Math.max(full.get(enemy.type) ?? 0, enemy.hp));
    return {
      viewEnemies: view.enemies,
      walked: view.cast.walked,
      samples: enemies.map((enemy) => {
        const road = (enemy as { road?: string }).road ?? null;
        const at = along(road === 'goat' ? goat : main, enemy.distance);
        return {
          id: enemy.id, type: enemy.type, road, distance: enemy.distance, hurt: enemy.hp < full.get(enemy.type)!, bar: api.look3dBar!(enemy.id),
          ground: scene.boardLayout.toScreen(at), top: scene.boardLayout.camera.project(at, 60), main: scene.boardLayout.toScreen(along(main, enemy.distance)),
        };
      }),
    };
  }, { n, goat: GOAT, main: PASS.path as Point[] });
}

/** The longest run of one flat colour in the 12 page px above each bar anchor (the existing health-bar check, look3d-part-a.spec.ts). */
async function barRuns(page: Page, anchors: Point[]): Promise<number[]> {
  const png = (await page.screenshot()).toString('base64');
  const dpr = await page.evaluate(() => window.devicePixelRatio);
  return page.evaluate(async ({ png, anchors, dpr }) => {
    const image = new Image();
    image.src = `data:image/png;base64,${png}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(image, 0, 0);
    return anchors.map((anchor) => {
      const at = window.__tarpit!.canvasToPage(anchor.x, anchor.y);
      let best = 0;
      for (let y = Math.round(at.y) - 12; y <= Math.round(at.y); y++) {
        const row = ctx.getImageData(Math.round((at.x - 18) * dpr), Math.round(y * dpr), Math.round(36 * dpr), 1).data;
        let run = 1;
        for (let x = 1; x < row.length / 4; x++) {
          const same = row[x * 4] === row[x * 4 - 4] && row[x * 4 + 1] === row[x * 4 - 3] && row[x * 4 + 2] === row[x * 4 - 2];
          run = same ? run + 1 : 1;
          best = Math.max(best, run / dpr);
        }
      }
      return best;
    });
  }, { png, anchors, dpr });
}

async function goatTrackWolves(page: Page): Promise<void> {
  test.setTimeout(300_000);
  await openLook3d(page, 'test=1&enemies=all&board=pass');
  await startGoatTrack(page);
  const seen = new Set<number>();
  let nearest = Infinity, furthest = 0, checked = 0, onBoth = false, walkedWolf = false;
  for (let round = 0; round < 60 && (furthest < APPROACH_LENGTH - 24 || !onBoth); round++) {
    const { samples, viewEnemies, walked } = await sample(page, 20);
    expect(viewEnemies, 'the view draws every enemy').toBe(samples.length);
    for (const s of samples) {
      expect(s.bar, `enemy ${s.id} has a bar`).not.toBeNull();
      // Over the figure: within its lane (how far its kind spreads across the road, and a little) of the upright line the camera
      // sees from its own road's centre up to 60 sim px above it (it leans toward the picture's edges), and above the ground it
      // stands on, by less than a figure's height (a Wolf stands lower than a Goblin).
      const what = `${s.type} ${s.id} on ${s.road ?? 'the road'} at ${JSON.stringify(s)}`;
      const lane = ENEMY_KINDS[s.type as keyof typeof ENEMY_KINDS]!.spread + 8;
      expect(offLine(s.bar!, s.ground, s.top), what).toBeLessThan(lane);
      expect(s.ground.y - s.bar!.y, what).toBeGreaterThan(8);
      expect(s.ground.y - s.bar!.y, what).toBeLessThan(60);
      checked++;
      if (s.road !== PASS_GOAT_ROAD) continue;
      // Only the Wolves come by the goat track, and they are drawn there, not on the coil at the same distance.
      expect(s.type).toBe('wolf');
      seen.add(s.id);
      nearest = Math.min(nearest, s.distance);
      furthest = Math.max(furthest, s.distance);
      if (s.distance < APPROACH_LENGTH) {
        if (s.distance > 48) expect(Math.hypot(s.bar!.x - s.main.x, s.bar!.y - s.main.y), `wolf ${s.id} is not drawn on the coil`).toBeGreaterThan(48);
      }
    }
    walkedWolf ||= walked.includes('wolf');
    // The health bar is painted there, for hurt enemies on each road (the existing check: a level run of one colour above the anchor).
    const hurt = samples.filter((s) => s.hurt);
    if (!onBoth && hurt.some((s) => s.road === PASS_GOAT_ROAD) && hurt.some((s) => s.road !== PASS_GOAT_ROAD)) {
      onBoth = true;
      for (const run of await barRuns(page, hurt.map((s) => s.bar!))) expect(run).toBeGreaterThanOrEqual(12);
    }
  }
  console.log(`look3d pass goat track: ${seen.size} wolves seen on it, from ${nearest.toFixed(0)} px to ${furthest.toFixed(0)} px along it (the join at ${APPROACH_LENGTH} px), ${checked} bars checked`);
  expect(seen.size).toBeGreaterThan(2);
  // The view drew Wolves walking (its own record of the kinds it drew).
  expect(walkedWolf).toBe(true);
  // From the west edge to the join (and on, by the main road's suffix).
  expect(nearest).toBeLessThan(24);
  expect(furthest).toBeGreaterThan(APPROACH_LENGTH - 24);
  expect(onBoth, 'hurt enemies on both roads were seen together').toBe(true);
}

test('level 29: the Wolves sent by the goat track are drawn on it, west edge to the join, with their bars over them (landscape)', async ({ page }) => {
  await goatTrackWolves(page);
});

test.describe('on a phone in portrait', () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  test('level 29: the Wolves sent by the goat track are drawn on it, west edge to the join, with their bars over them (portrait)', async ({ page }) => {
    await goatTrackWolves(page);
  });
});

test('the goat track is painted where its Wolves walk: pale track along its centre line, not turf', async ({ page }) => {
  await openLook3d(page, 'test=1&board=pass');
  // The painted ground patch (ground.ts boardPatch: 2 texels a sim px over PATCH) as the view laid it.
  const read = await page.evaluate(({ goat, main, cells }) => {
    const scene = window.__tarpit!.game.scene.getScene('game') as unknown as { view3d: { scene: { traverse(f: (node: unknown) => void): void } } };
    let canvas: HTMLCanvasElement | null = null;
    scene.view3d.scene.traverse((node) => {
      const image = (node as { material?: { map?: { image?: unknown } } }).material?.map?.image;
      if (image instanceof HTMLCanvasElement && image.width === 2560 && image.height === 1472) canvas = image;
    });
    if (!canvas) return null;
    const ctx = (canvas as HTMLCanvasElement).getContext('2d')!;
    // Each channel's median over the 11 x 11 texels (5.5 sim px, inside the track's 17 px pale core) at a sim point: the grit
    // painted on the track is the track's own texture, not what the track is.
    const at = (p: { x: number; y: number }): [number, number, number] => {
      const data = ctx.getImageData(Math.round((p.x + 160) * 2) - 5, Math.round((p.y + 128) * 2) - 5, 11, 11).data;
      return [0, 1, 2].map((c) => Array.from({ length: 121 }, (_, i) => data[i * 4 + c]).sort((a, b) => a - b)[60]) as [number, number, number];
    };
    const line = (path: { x: number; y: number }[]) => {
      const out: { p: { x: number; y: number }; rgb: [number, number, number] }[] = [];
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1], b = path[i], length = Math.hypot(b.x - a.x, b.y - a.y);
        for (let d = 0; d < length; d += 8) {
          const p = { x: a.x + ((b.x - a.x) * d) / length, y: a.y + ((b.y - a.y) * d) / length };
          out.push({ p, rgb: at(p) });
        }
      }
      return out;
    };
    return { goat: line(goat), main: line(main), turf: cells.map(at) };
  }, {
    goat: APPROACH,
    main: PASS.path as Point[],
    // Build cells at least two cells from either road: the board's turf.
    cells: (PASS.buildSites ?? []).map((c) => ({ x: c.col * CELL + CELL / 2, y: c.row * CELL + CELL / 2 }))
      .filter((p) => [APPROACH, PASS.path].every((path) => path.slice(1).every((b, i) => {
        const a = path[i], length = Math.hypot(b.x - a.x, b.y - a.y);
        const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (length * length)));
        return Math.hypot(p.x - (a.x + (b.x - a.x) * t), p.y - (a.y + (b.y - a.y) * t)) >= 2 * CELL;
      }))),
  });
  expect(read, 'the painted ground patch is found').not.toBeNull();
  const { goat, main, turf } = read!;
  expect(turf.length).toBeGreaterThan(20);
  // The turf's colour: each channel's median over those cells.
  const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
  const grass: [number, number, number] = [0, 1, 2].map((c) => median(turf.map((rgb) => rgb[c]))) as [number, number, number];
  const report = (name: string, samples: { rgb: [number, number, number] }[]) => {
    const differences = samples.map((s) => deltaE(s.rgb, grass)), lightness = samples.map((s) => lab(...s.rgb)[0]);
    console.log(`look3d pass painted ${name}: ${samples.length} samples, deltaE from turf min ${Math.min(...differences).toFixed(1)}, median ${median(differences).toFixed(1)}; L* min ${Math.min(...lightness).toFixed(0)} on turf ${lab(...grass)[0].toFixed(0)}`);
    return { differences, lightness };
  };
  const goatSeen = report('goat track', goat);
  report('road', main);
  // Along the goat track's centre line, from past the west edge to the join, every sample is paler than the turf, and all but
  // a few (a cluster of the dark grit painted on the track) plainly differ from it, as the road's do.
  const turfL = lab(...grass)[0], where = (s: { p: Point }) => `${Math.round(s.p.x)},${Math.round(s.p.y)}`;
  expect(goat.filter((_, i) => goatSeen.lightness[i] < turfL + 10).map(where)).toEqual([]);
  const plain = goatSeen.differences.filter((d) => d >= 20).length / goat.length;
  expect(plain, goat.filter((_, i) => goatSeen.differences[i] < 20).map(where).join(' ')).toBeGreaterThanOrEqual(0.95);
});
