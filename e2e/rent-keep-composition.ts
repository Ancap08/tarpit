import { expect, test } from '@playwright/test';
import type { GameScene } from '../src/game/GameScene';
import type { Cell, Point } from '../src/sim';
import projection from '../src/game/keep/rentKeepProjection.json' with { type: 'json' };
import { openRentOverdue } from './rent-overdue';

/** Read the shipped pixels, positions and paint order in the production game. */
function measureComposition({ check, shadowOrigin }: { check: string; shadowOrigin?: Point }) {
  const api = window.__tarpit!;
  const scene = api.game.scene.getScene('game') as GameScene;
  const layout = scene.boardLayout;
  const keep = scene['keep']!;
  const surround = keep['surround']!;
  const gate = keep.outerGate!;
  const { state } = scene;
  const { ground, castle, backdrop, rentStair, rentShadow } = surround as unknown as {
    ground: HTMLCanvasElement;
    castle: HTMLCanvasElement[];
    backdrop: HTMLElement;
    rentStair?: Point;
    rentShadow?: HTMLCanvasElement;
  };
  const rgba = (w: number, h: number) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas.getContext('2d', { willReadFrequently: true })!;
  };
  const mapPoint = ({ x, y }: Point) => ({ x: x - layout.map.x, y: y - layout.map.y });
  const cssPoint = ({ x, y }: Point) => {
    const world = layout.toWorld({ x: x + layout.map.x, y: y + layout.map.y });
    return api.worldToPage(world.x, world.y);
  };
  const mapW = layout.map.width, mapH = layout.map.height;
  const ink = rgba(mapW, mapH);
  const align = (ctx: CanvasRenderingContext2D, surface: HTMLCanvasElement) => {
    ctx.drawImage(surface, parseFloat(surface.style.left), parseFloat(surface.style.top));
  };
  for (const layer of castle) align(ink, layer);
  if (!castle[0].hidden && (castle[0].compareDocumentPosition(ground) & Node.DOCUMENT_POSITION_FOLLOWING)) {
    ink.globalCompositeOperation = 'destination-out';
    align(ink, ground);
  }
  const art = ink.getImageData(0, 0, mapW, mapH).data;
  const alphaAt = (pixels: Uint8ClampedArray, x: number, y: number) =>
    x < 0 || x >= mapW || y < 0 || y >= mapH ? 0 : pixels[(y * mapW + x) * 4 + 3];
  const castleAt = (x: number, y: number) => alphaAt(art, x, y) >= 128;
  const gateInk = rgba(mapW, mapH);
  const f = gate.frame;
  const gateMatrix = gate.getWorldTransformMatrix();
  const gateOrigin = mapPoint({ x: gateMatrix.tx, y: gateMatrix.ty });
  gateInk.drawImage(f.source.image as CanvasImageSource, f.cutX, f.cutY, f.cutWidth, f.cutHeight,
    gateOrigin.x + (f.x - gate.displayOriginX) * gate.scaleX,
    gateOrigin.y + (f.y - gate.displayOriginY) * gate.scaleY, f.cutWidth * gate.scaleX, f.cutHeight * gate.scaleY);
  const door = gateInk.getImageData(0, 0, mapW, mapH).data;
  const stoneAt = (pixels: Uint8ClampedArray, x: number, y: number) => {
    if (alphaAt(pixels, x, y) < 180) return false;
    const index = (y * mapW + x) * 4;
    return pixels[index] < pixels[index + 1] * 1.13 && Math.abs(pixels[index] - pixels[index + 2]) < 70;
  };
  const css = rgba(innerWidth, innerHeight);
  const drawPage = (surface: HTMLCanvasElement) => {
    if (!surface.hidden) {
      const rect = surface.getBoundingClientRect();
      css.drawImage(surface, rect.left, rect.top, rect.width, rect.height);
      return;
    }
    // Test mode preserves the sources used once to stamp the opaque field.
    // A hidden source uses the field's actual CSS projection, including zoom.
    const rect = ground.getBoundingClientRect();
    const sx = rect.width / ground.width, sy = rect.height / ground.height;
    const x = parseFloat(surface.style.left) - parseFloat(ground.style.left);
    const y = parseFloat(surface.style.top) - parseFloat(ground.style.top);
    css.drawImage(surface, rect.left + x * sx, rect.top + y * sy, surface.width * sx, surface.height * sy);
  };
  for (const layer of castle) drawPage(layer);
  if (!castle[0].hidden && (castle[0].compareDocumentPosition(ground) & Node.DOCUMENT_POSITION_FOLLOWING)) {
    css.globalCompositeOperation = 'destination-out';
    drawPage(ground);
  }
  const canvasRect = api.game.canvas.getBoundingClientRect();
  const backdropRect = backdrop.getBoundingClientRect();
  const left = layout.turned ? backdropRect.left : canvasRect.left;
  const right = layout.turned ? backdropRect.right : canvasRect.right;
  const hud = scene['hud'];
  const status = hud['m'].bands[0];
  const headerCanvasY = hud['clean'] ? status.y + status.height : layout.turned ? 38 : layout.map.y;
  const header = api.canvasToPage(0, headerCanvasY).y;
  const footer = api.canvasToPage(0, layout.map.y + layout.map.height).y;
  const hudRects = api.uiRects();
  const panels = [hudRects.gate, hudRects.repair].filter(Boolean).map(rect => {
    return [api.canvasToPage(rect.x, rect.y), api.canvasToPage(rect.x + rect.width, rect.y + rect.height)] as const;
  });
  const coveredByPanel = (x: number, y: number) => panels.some(([a, b]) => x >= a.x && y >= a.y && x < b.x && y < b.y);
  const pagePixels = css.getImageData(0, 0, innerWidth, innerHeight).data;
  const stairPage = rentStair && cssPoint(rentStair);
  let keepArea = 0, boardArea = 0, highest = Infinity, panelCover = 0;
  for (let y = Math.max(0, Math.floor(canvasRect.top)); y < Math.min(footer, innerHeight); y++) {
    for (let x = Math.max(0, Math.floor(left)); x < Math.min(right, innerWidth); x++) {
      const opaque = pagePixels[(y * innerWidth + x) * 4 + 3] >= 128;
      const panel = coveredByPanel(x, y);
      if (opaque && stairPage && Math.abs(x - stairPage.x) <= 60) {
        highest = Math.min(highest, y);
        if (panel) panelCover++;
      }
      if (y >= header && !panel) {
        boardArea++;
        if (opaque) keepArea++;
      }
    }
  }

  const isHigh = (cell: Cell) => state.map.highSites?.some(site => site.col === cell.col && site.row === cell.row);
  let groundCover = 0;
  for (const site of state.map.buildSites!.filter(cell => !isHigh(cell))) {
    const p = mapPoint(layout.cellCenter(site));
    for (let dx = -17; dx <= 17; dx++) for (let dy = -13; dy <= 13; dy++) {
      if ((dx / 17) ** 2 + (dy / 13) ** 2 <= 1 && alphaAt(art, p.x + dx, p.y + dy) > 0) groundCover++;
    }
  }

  const height = check === 'sockets' ? state.map.highSites!.map(site => {
    const p = mapPoint(layout.cellCenter(site));
    let pixels = 0, support = 0;
    for (let dx = -12; dx <= 12; dx += 2) for (let dy = 2; dy <= 10; dy += 2) {
      pixels++;
      if (stoneAt(art, p.x + dx, p.y + dy) || stoneAt(door, p.x + dx, p.y + dy)) support++;
    }
    state.gold = 1000;
    if (!scene.build(site, 'longbow').ok) throw new Error(`Could not build at wall-walk ${site.col},${site.row}`);
    api.step!(0);
    const centre = layout.cellCenter(site);
    const bases = scene['painted']!['rentTowerBases'];
    const standing = [...bases.values()].some(base => base.visible && base.x === centre.x && base.y === centre.y);
    return { site, support: support / pixels, standing };
  }) : [];

  const groundInk = rgba(mapW, mapH);
  align(groundInk, ground);
  const floor = groundInk.getImageData(0, 0, mapW, mapH).data;
  let testedStamp = 0, stamped = 0;
  if (castle[0].hidden) {
    for (let p = 0; p < mapW * mapH; p += 17) {
      const i = p * 4;
      if (art[i + 3] !== 255) continue;
      testedStamp++;
      if (Math.abs(art[i] - floor[i]) <= 1 && Math.abs(art[i + 1] - floor[i + 1]) <= 1 &&
        Math.abs(art[i + 2] - floor[i + 2]) <= 1) stamped++;
    }
  }
  const castlePainted = !castle[0].hidden || (testedStamp > 0 && stamped / testedStamp >= .99);
  const road = state.map.path.map(point => mapPoint(layout.toScreen(point)));
  let roadGap = Infinity, routeCover = 0;
  for (let i = 1; i < road.length; i++) {
    const a = road[i - 1], b = road[i], length = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y));
    for (let step = 0; step <= length; step++) {
      const x = Math.round(a.x + (b.x - a.x) * step / length);
      const y = Math.round(a.y + (b.y - a.y) * step / length);
      if (i < road.length - 1 && alphaAt(art, x, y) > 0) routeCover++;
      if (!stairPage || i < road.length - 2) continue;
      const k = (y * mapW + x) * 4;
      if (castleAt(x, y) || floor[k + 3] < 225 || floor[k] < 145 || floor[k] < floor[k + 1] + 5 || floor[k + 1] < floor[k + 2] + 8) continue;
      const p = cssPoint({ x, y });
      roadGap = Math.hypot(p.x - stairPage.x, p.y - stairPage.y);
    }
  }

  // Follow connected foreground pixels from the stair to the gate stone.
  // Traversing only the ink mask makes grass gaps break the chain.
  let joined = false;
  if (rentStair) {
    const visited = new Uint8Array(mapW * mapH);
    const queue: number[] = [];
    function enqueue(x: number, y: number) {
      if (!castleAt(x, y)) return;
      const index = y * mapW + x;
      if (visited[index]) return;
      visited[index] = 1;
      queue.push(index);
    }
    for (let dy = -12; dy <= 2; dy++) for (let dx = -8; dx <= 8; dx++) {
      enqueue(Math.round(rentStair.x + dx), Math.round(rentStair.y + dy));
    }
    for (let i = 0; i < queue.length && !joined; i++) {
      const x = queue[i] % mapW, y = Math.floor(queue[i] / mapW);
      for (const [px, py] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        if (stoneAt(door, px, py)) joined = true;
        enqueue(px, py);
      }
    }
  }

  const occupied = [];
  let enemyShadow: Point | undefined;
  if (check === 'battle' || check === 'shadow') {
    const behindActors = castle.every(layer => backdrop.contains(layer)) &&
      backdrop.parentElement === api.game.canvas.parentElement &&
      !!(backdrop.compareDocumentPosition(api.game.canvas) & Node.DOCUMENT_POSITION_FOLLOWING) &&
      Number(getComputedStyle(backdrop).zIndex) < (Number(getComputedStyle(api.game.canvas).zIndex) || 0);
    const poses = scene['enemySprites']['views'];
    // Peak gate overlap in the existing measureRentBattle full-health fixture.
    const peaks = layout.turned ? [2747, 3263, 3011] : [2746, 3263, 3103];
    const ticks = check === 'battle' ? peaks : [1450];
    const sill = state.gate!;
    for (let wave = 0; wave < ticks.length; wave++) {
      state.wave = wave;
      state.phase = 'setup';
      state.lives = 1000;
      sill.fallen = false;
      state.enemies.length = 0;
      state.towers.length = 0;
      api.step!(0);
      if (!api.startWave!().ok) throw new Error(`Could not start fixture wave ${wave + 1}`);
      for (let tick = 0; tick < ticks[wave]; tick++) {
        sill.hp = sill.maxHp;
        for (const enemy of state.enemies) if (enemy.blockedTicks) enemy.blockedTicks = 0;
        scene.advance(1, false);
      }
      if (check === 'battle') {
        // Place the towers at the selected tick to keep the peak crowd intact.
        state.gold = 1000;
        for (const site of [0, 3, 4, 6, 7, 9]) {
          const built = scene.build(state.map.buildSites![site], 'longbow');
          if (!built.ok) throw new Error(`Could not build fixture tower ${site} in wave ${wave + 1}: ${built.reason}`);
        }
      }
      api.step!(0);
      const visible = [...poses.values()].filter(view => view.sprite.visible);
      const towers = [...scene['painted']!['towers'].values()].filter(sprite => sprite.visible);
      occupied.push({ wave: wave + 1, enemies: visible.length, towers: towers.length, behindActors });
      const walker = visible.find(view => view.shadow?.visible && !view.flying);
      if (walker?.shadow && !enemyShadow) {
        const delta = cssPoint({ x: walker.shadow.x - walker.sprite.x, y: walker.shadow.y - walker.sprite.y });
        const zero = cssPoint({ x: 0, y: 0 });
        enemyShadow = { x: delta.x - zero.x, y: delta.y - zero.y };
      }
    }
  }

  let shadowAngle = Infinity;
  if (rentShadow && enemyShadow && shadowOrigin) {
    const { width, height } = rentShadow;
    const pixels = rentShadow.getContext('2d')!.getImageData(0, 0, width, height).data;
    let sum = 0, x = 0, y = 0;
    // The renderer records the mesh footprint projected flat onto the board.
    // Compare it to the centre of the actual receiver pixels in the game.
    for (let p = 0; p < width * height; p++) {
      const opacity = pixels[p * 4 + 3];
      sum += opacity;
      x += (p % width + .5) * opacity;
      y += (Math.floor(p / width) + .5) * opacity;
    }
    if (sum > 0) {
      const origin = cssPoint(shadowOrigin);
      const center = cssPoint({ x: x / sum + parseFloat(rentShadow.style.left), y: y / sum + parseFloat(rentShadow.style.top) });
      const dx = center.x - origin.x, dy = center.y - origin.y;
      const length = Math.hypot(dx, dy) * Math.hypot(enemyShadow.x, enemyShadow.y);
      if (length > 0) {
        const dot = (dx * enemyShadow.x + dy * enemyShadow.y) / length;
        shadowAngle = Math.acos(Math.max(-1, Math.min(1, dot))) * 180 / Math.PI;
      }
    }
  }

  return { area: castlePainted ? keepArea / boardArea : 0, spireClearance: highest - header, panelCover, groundCover, height,
    roadGap, routeCover, joined, occupied, shadowAngle };
}

export function rentKeepComposition(width: number, height: number) {
  for (const ui of ['new', 'old']) {
    test.describe(`C2 keep at ${width}×${height}, ${ui} interface`, () => {
      test.use({ viewport: { width, height }, deviceScaleFactor: width === 390 ? 2 : 1 });
      // Level 31 moved to the citadel (citadel step C1): its painted Rent Overdue keep
      // can no longer be opened. The art and these checks stay until it is placed again.
      test.skip(true, 'Level 31 is played on the citadel; the painted Rent Overdue keep is not reachable.');
      test.beforeEach(async ({ page }) => openRentOverdue(page, ui));

      test('the keep fills the head of the board and clears the phone status', async ({ page }) => {
        const m = await page.evaluate(measureComposition, { check: 'setup' });
        console.log(JSON.stringify({ area: m.area, spireClearance: m.spireClearance, panelCover: m.panelCover }));
        expect.soft(m.area, 'The visible keep covers at least 12% of the board').toBeGreaterThanOrEqual(.12);
        expect.soft(m.area, 'The visible keep covers at most 35% of the board').toBeLessThanOrEqual(.35);
        if (width === 390) {
          expect.soft(Number.isFinite(m.spireClearance) && m.spireClearance >= 0, 'The whole keep spire is below the phone status block').toBe(true);
          expect(m.panelCover, 'Gate status and Repair leave the keep spires clear').toBe(0);
        }
      });

      test('the on-board keep leaves ground sockets, towers and enemies clear through wave 3', async ({ page }) => {
        const m = await page.evaluate(measureComposition, { check: 'battle' });
        console.log(JSON.stringify({ area: m.area, groundCover: m.groundCover, waves: m.occupied }));
        expect(m.area >= .12 && m.groundCover === 0 && m.occupied.every(w => w.behindActors && w.towers === 6 && w.enemies > 0),
          'The on-board keep covers no ground socket, built tower or enemy at the packed moments of waves 1–3').toBe(true);
      });

      test('the wall-walk sockets and their built towers stand on stone', async ({ page }) => {
        const { height } = await page.evaluate(measureComposition, { check: 'sockets' });
        expect(height).toHaveLength(4);
        console.log(JSON.stringify(height));
        expect(height.every(site => site.support >= .6 && site.standing), 'Every gold socket and its built tower stand on castle masonry').toBe(true);
      });

      test('the visible road comes to the stair', async ({ page }) => {
        const { roadGap, routeCover } = await page.evaluate(measureComposition, { check: 'setup' });
        console.log({ roadGap, routeCover });
        expect.soft(roadGap, 'The last visible paving is within 20 CSS px of the stair foot').toBeLessThanOrEqual(20);
        expect(routeCover, 'Keep masonry leaves the road centerline clear up to the final stair segment').toBe(0);
      });

      test('the castle and gate touch across continuous wall masonry', async ({ page }) => {
        const { joined } = await page.evaluate(measureComposition, { check: 'setup' });
        expect(joined, 'Continuous castle masonry reaches the gate with no intervening ground').toBe(true);
      });

      test('keep and enemy shadows fall in the same direction', async ({ page }) => {
        const { shadowOrigin } = width === 390 ? projection.portrait : projection.wide;
        const { shadowAngle } = await page.evaluate(measureComposition, { check: 'shadow', shadowOrigin });
        console.log({ shadowAngle });
        expect(shadowAngle, 'The keep shadow is within 20 degrees of the enemy shadow direction').toBeLessThanOrEqual(20);
      });
    });
  }
}
