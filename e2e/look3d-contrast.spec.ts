import { expect, test } from '@playwright/test';
import { CONTRAST_FLOOR, PLAIN_FLOOR } from '../src/game/look3d/contrast';
import { ENEMY_KINDS } from '../src/game/look3d/tables';
import { PASS_GOAT_TRACK } from '../src/sim';
import { openLook3d, SPIKE_CELLS } from './look3d';

// Milestone 63, silhouette and contrast: every tower and enemy the look draws
// stands out from the grass and from the road, by day and at night. The
// figure is measured from drawn pixels (src/game/look3d/contrast.ts): the
// mean colour difference between a figure's pixels and the ground behind
// them, and the part of them that differs plainly.

const TOWERS = ['longbow', 'musketeer', 'cannon', 'mortar', 'tarpit', 'firepot'] as const;
// The ram (step T3) is drawn only on the citadel's tier five, in grey, not on the fields measured here.
const ENEMIES = (Object.keys(ENEMY_KINDS) as (keyof typeof ENEMY_KINDS)[]).filter(kind => kind !== 'ram');
// The Guards stand on the road, and the Barricade lies across it.
const ON_THE_ROAD = ['guard', 'barricade'] as const;

for (const sky of ['day', 'night'] as const) {
  // A measurement of the art (it changes when a model or the light does): the nightly workflow runs it (@nightly).
  test(`every tower and enemy stands out from grass and road, ${sky}`, { tag: '@nightly' }, async ({ page }) => {
    await openLook3d(page, `test=1&enemies=all${sky === 'night' ? '&sky=night' : ''}`);
    const table = await page.evaluate(({ towers, enemies, blockers, cell }) => {
      const api = window.__tarpit!;
      const path = api.state!().map.path;
      // The middle of the road's longest straight, and the middle of a build cell beside the road.
      let a = path[0], b = path[1];
      for (let i = 1; i < path.length; i++) {
        if (Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y) > Math.hypot(b.x - a.x, b.y - a.y)) [a, b] = [path[i - 1], path[i]];
      }
      const grounds = { grass: { x: cell.col * 32 + 16, y: cell.row * 32 + 16 }, road: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
      const rows: { name: string; ground: string; pixels: number; deltaE: number; plain: number; figureL: number; groundL: number }[] = [];
      for (const [ground, at] of Object.entries(grounds)) {
        for (const tower of towers) rows.push({ name: tower, ground, ...api.look3dContrast!({ tower }, at.x, at.y)! });
        for (const enemy of enemies) rows.push({ name: enemy, ground, ...api.look3dContrast!({ enemy }, at.x, at.y)! });
      }
      for (const blocker of blockers) rows.push({ name: blocker, ground: 'road', ...api.look3dContrast!({ blocker }, grounds.road.x, grounds.road.y)! });
      return rows;
    }, { towers: TOWERS, enemies: ENEMIES, blockers: ON_THE_ROAD, cell: SPIKE_CELLS[1] });
    for (const row of table) {
      console.log(`look3d contrast ${sky} ${row.ground} ${row.name}: deltaE ${row.deltaE.toFixed(1)}, plain ${(row.plain * 100).toFixed(0)}%, L* ${row.figureL.toFixed(0)} on ${row.groundL.toFixed(0)}, ${row.pixels} px`);
    }
    for (const row of table) {
      const what = `${row.name} on ${row.ground}, ${sky}`;
      expect(row.pixels, what).toBeGreaterThan(150);
      expect(row.deltaE, what).toBeGreaterThanOrEqual(CONTRAST_FLOOR);
      expect(row.plain, what).toBeGreaterThanOrEqual(PLAIN_FLOOR);
    }
  });
}

// Milestone 70: the Mountain Pass. Its towers stand on cold turf, on rock and on the raised crest's snowy granite; its
// enemies walk on turf, past rock, on the road and on the goat track. Each must stand out, by day and at night.
const goat = PASS_GOAT_TRACK.otherRoads![0].approach;
const PASS_GROUNDS = {
  // A build cell beside the road on the shelf, the scree between the coil and the tarn (crag), the crest's middle (high ground).
  turf: { x: 12 * 32 + 16, y: 4 * 32 + 16 },
  rock: { x: 12 * 32, y: 11 * 32 + 16 },
  crest: { x: 16 * 32 + 16, y: 1 * 32 + 16 },
  // The goat track's way in from the west edge, halfway along.
  goat: { x: (goat[0].x + goat[1].x) / 2, y: (goat[0].y + goat[1].y) / 2 },
};
const FOR_TOWERS = ['turf', 'rock', 'crest'] as const;
const FOR_ENEMIES = ['turf', 'rock', 'road', 'goat'] as const;

for (const sky of ['day', 'night'] as const) {
  test(`pass: every tower and enemy stands out from turf, rock, crest, road and goat track, ${sky}`, { tag: '@nightly' }, async ({ page }) => {
    await openLook3d(page, `test=1&enemies=all&board=pass${sky === 'night' ? '&sky=night' : ''}`);
    const table = await page.evaluate(({ towers, enemies, blockers, grounds, forTowers, forEnemies }) => {
      const api = window.__tarpit!;
      const path = api.state!().map.path;
      let a = path[0], b = path[1];
      for (let i = 1; i < path.length; i++) {
        if (Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y) > Math.hypot(b.x - a.x, b.y - a.y)) [a, b] = [path[i - 1], path[i]];
      }
      const at: Record<string, { x: number; y: number }> = { ...grounds, road: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
      const rows: { name: string; ground: string; pixels: number; deltaE: number; plain: number; figureL: number; groundL: number }[] = [];
      for (const ground of forTowers) for (const tower of towers) rows.push({ name: tower, ground, ...api.look3dContrast!({ tower }, at[ground].x, at[ground].y)! });
      for (const ground of forEnemies) for (const enemy of enemies) rows.push({ name: enemy, ground, ...api.look3dContrast!({ enemy }, at[ground].x, at[ground].y)! });
      for (const ground of ['road', 'goat']) for (const blocker of blockers) rows.push({ name: blocker, ground, ...api.look3dContrast!({ blocker }, at[ground].x, at[ground].y)! });
      return rows;
    }, { towers: TOWERS, enemies: ENEMIES, blockers: ON_THE_ROAD, grounds: PASS_GROUNDS, forTowers: FOR_TOWERS, forEnemies: FOR_ENEMIES });
    for (const row of table) {
      console.log(`look3d pass contrast ${sky} ${row.ground} ${row.name}: deltaE ${row.deltaE.toFixed(1)}, plain ${(row.plain * 100).toFixed(0)}%, L* ${row.figureL.toFixed(0)} on ${row.groundL.toFixed(0)}, ${row.pixels} px`);
    }
    for (const row of table) {
      const what = `${row.name} on ${row.ground}, ${sky}`;
      expect(row.pixels, what).toBeGreaterThan(150);
      expect(row.deltaE, what).toBeGreaterThanOrEqual(CONTRAST_FLOOR);
      expect(row.plain, what).toBeGreaterThanOrEqual(PLAIN_FLOOR);
    }
  });
}
