import type Phaser from 'phaser';
import { buildableCells, CELL, cellFromKey, cellKey, GRID_COLS, quarteringStatus, TICKS_PER_SECOND, type Cell, type GameState, type Point, type Rect } from '../../sim';
import type { Layout } from '../layout';
import { SIEGE_TEXT } from '../names';
import { Button } from './button';
import { DEVICE_TEXT_GUTTER_CSS, DEVICE_TEXT_MIN_CSS } from './deviceText';
import { CLEAN, glyph, rounded, skinFor } from './newTheme';

/** A Classic tier chip's price at its usual size, upright (two lines) and across (one line). */
const CHIP_FONT_PX = { upright: 17, wide: 14 } as const;
/** The smallest a chip's price is drawn, in CSS px (the field checks' floor, e2e/actThree.ts). */
const CHIP_TEXT_FLOOR_CSS = 9;

interface WindowBadge {
  plate: Phaser.GameObjects.Graphics;
  mode?: 'lit' | 'spent' | 'empty';
}

/** Hit targets follow the illustrated actors through the live field projection. */
export class SiegeControls {
  private readonly windows: Button[];
  private readonly sites: Button[];
  private readonly paySign?: Phaser.GameObjects.Graphics;
  private readonly clean: boolean;
  /** On an upper tier of the citadel (step T2) the tax's buttons are chips on their wall spots. */
  private readonly tier: boolean;
  private readonly turned: boolean;
  private readonly badges: WindowBadge[] = [];
  private readonly surveyMarks: Phaser.GameObjects.Graphics[] = [];
  private readonly coinMarks: (Phaser.GameObjects.Graphics | undefined)[] = [];
  /** Where each stacked chip's coin stands, as a share of the chip's height. */
  private readonly coinAt: number[] = [];
  /** Game units per CSS px as the canvas is shown now (set in the constructor). */
  private readonly perCss: () => number;
  /** A Classic tier chip's label text and the size it was last fitted at (fitChipLabel). */
  private readonly chipFit: { text: string; size: number }[] = [];
  private readonly anchors: { button: Button; point: Point; leader?: { site: Point; line: Phaser.GameObjects.Graphics } }[] = [];
  private projection?: number;
  private emptyWindow?: { index: number; until: number };

  constructor(scene: Phaser.Scene, layout: Layout, state: GameState, shake: (index: number) => void, pay: () => void, private readonly framed = false) {
    const clean = this.clean = skinFor(scene) === 'battle';
    const target = Math.ceil(44 * Math.max(scene.scale.displayScale.x, scene.scale.displayScale.y));
    const labelSize = layout.turned ? 24 : 15;
    // Centred on its point, and kept whole on the canvas (a pillow window near the board's edge: level 32, citadel step T1).
    const center = (p: Point, width: number, height: number): Rect => ({
      x: Math.max(0, Math.min(layout.width - width, p.x - width / 2)),
      y: Math.max(0, Math.min(layout.height - height, p.y - height / 2)), width, height,
    });
    const make = (rect: Rect, action: () => void, tailLabel = false) => {
      const bare = framed;
      const button = new Button(scene, rect, '', action, { fontSize: '22px', bare,
        ...(bare ? { sound: null } : {}), ...(tailLabel ? { labelY: rect.height * .83 } : {}) });
      button.labelObjects[0].setStyle({ metrics: { ascent: 22, descent: 5, fontSize: 27 } });
      return button;
    };
    this.windows = (state.windows ?? []).map((window, index) => {
      const point = layout.toScreen(window.position);
      if (clean) {
        const plate = scene.add.graphics().setVisible(false);
        this.badges.push({ plate });
        const width = layout.turned ? 154 : 108;
        const height = Math.max(target, layout.turned ? 96 : 65);
        const button = new Button(scene, center(point, width, height), '', () => shake(index), {
          bare: true, sound: null, fontSize: `${labelSize}px`, labelY: height - (layout.turned ? 23 : 17),
          icon: 'window', iconY: height - (layout.turned ? 23 : 17), semibold: true,
        });
        this.anchors.push({ button, point: { x: point.x, y: point.y + (layout.turned ? 21 : 16) } });
        return button;
      }
      const height = framed && !layout.turned ? Math.max(52, 44 * scene.scale.displayScale.y) : 80;
      const button = make(center(point, framed ? 108 : 116, height), () => shake(index), framed);
      this.anchors.push({ button, point });
      return button;
    });
    const tax = state.wallSiteTax;
    this.tier = !!state.map.ground;
    this.turned = layout.turned;
    if (!clean && framed && !this.tier && tax?.kind === 'quartering') {
      this.paySign = scene.add.graphics().setVisible(false);
      this.paySign.fillStyle(0x362822).fillRect(-3, 10, 6, 21);
      this.paySign.fillStyle(0x553824).fillRoundedRect(-40, -14, 80, 28, 3);
      this.paySign.lineStyle(2, 0xdbaf70).strokeRoundedRect(-40, -14, 80, 28, 3);
      this.paySign.fillStyle(0xd8ad75).fillCircle(-34, 0, 1.5).fillCircle(34, 0, 1.5);
    }
    const sites = tax?.kind === 'royalSurvey' ? tax.sites : tax ? [tax.site] : [];
    // Step T3 recheck: a tier's chip is drawn a cell across its wall spot. It takes taps across the wall, to a 44 px
    // target, over the rows on either side where no tower may stand (the wall's faces, the road under it), never
    // over a cell that takes a tower, and never past the canvas.
    const open = this.tier ? buildableCells(state.map) : [];
    // 44 CSS px as the canvas is shown now (the scale manager's displayScale can lag the page's own fit).
    const shownWidth = () => scene.game.canvas.getBoundingClientRect().width;
    // The larger of the two: the page's fit may not have been applied yet when the scene is made. Game units, not the
    // canvas's own pixels: the 3D look draws a smaller canvas than the game (540 px for 772 units at 390 x 664).
    const perCss = this.perCss = () => Math.max(scene.scale.displayScale.x, scene.scale.displayScale.y, shownWidth() > 0 ? scene.scale.width / shownWidth() : 0);
    /**
     * On one screen axis, the span from the box `r` out over the cells beyond it on either side, nearest first, while no
     * tower may stand there: across the wall the rows over and under it (checked three cells wide), along it the
     * wall's own cells. Kept on the canvas.
     */
    const freeSpan = (r: Rect, site: Cell, axis: 'x' | 'y'): [number, number] => {
      const size = axis === 'x' ? r.width : r.height, centre = r[axis] + size / 2;
      let lo = r[axis], hi = r[axis] + size;
      // Upright, the board's rows run across the screen's x.
      const rows = (axis === 'x') === layout.turned;
      for (const side of [-1, 1]) {
        for (let k = 1; k <= 4; k++) {
          const cell = rows ? { col: site.col, row: site.row + side * k } : { col: site.col + side * k, row: site.row };
          const blocked = rows ? [-1, 0, 1].some((dc) => open[cellKey({ col: site.col + dc, row: cell.row })]) : open[cellKey(cell)];
          if (blocked) break;
          const c = layout.cellRect(cell);
          const a = c[axis], b = a + (axis === 'x' ? c.width : c.height);
          if (a + b < 2 * centre) lo = Math.min(lo, a);
          else hi = Math.max(hi, b);
        }
      }
      return [Math.max(0, lo), Math.min(axis === 'x' ? layout.width : layout.height, hi)];
    };
    const reachOverWall = (button: Button, site: Cell) => {
      const r = button.rect;
      const reachTarget = Math.max(target, Math.ceil(44 * perCss()));
      const pad = { top: 0, bottom: 0, left: 0, right: 0 };
      for (const axis of ['x', 'y'] as const) {
        const size = axis === 'x' ? r.width : r.height, need = reachTarget - size;
        if (need <= 0) continue;
        const [lo, hi] = freeSpan(r, site, axis);
        const room = [r[axis] - lo, hi - (r[axis] + size)].map((v) => Math.max(0, v));
        // Even where both sides allow it; the rest on the side that has room.
        let before = Math.min(room[0], need / 2);
        const after = Math.min(room[1], need - before);
        before = Math.min(room[0], need - after);
        if (axis === 'x') [pad.left, pad.right] = [Math.ceil(before), Math.ceil(after)];
        else [pad.top, pad.bottom] = [Math.ceil(before), Math.ceil(after)];
      }
      // Where the board is drawn in perspective (the 3D look) a free row's box can reach over an open cell beyond it:
      // the tap area is cut back until it touches no other open cell's box.
      const near = open.flatMap((ok, key): (Rect & { strict?: boolean })[] => {
        // The taxed spot is an open cell itself: the chip stands on it.
        if (!ok || key === cellKey(site)) return [];
        const cell = cellFromKey(key);
        if (Math.abs(cell.col - site.col) > 5 || Math.abs(cell.row - site.row) > 5) return [];
        // The cell's corners as drawn: in perspective a cell is not the square cellRect gives around its centre.
        const corners = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([dx, dy]) => layout.toScreen({ x: (cell.col + dx) * CELL, y: (cell.row + dy) * CELL }));
        const xs = corners.map((p) => p.x), ys = corners.map((p) => p.y);
        const box = { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
        return [box];
      });
      // Step T4 fix round: the gate's passage through the wall (28 units each side of the gate) takes no tax taps
      // either: a tap there aims a Special at the road. Not even a tenth of it.
      const gate = state.gate;
      if (gate && Math.abs(gate.y - (site.row + 0.5) * CELL) < 2 * CELL && Math.abs(gate.x - (site.col + 0.5) * CELL) < 5 * CELL) {
        const corners = [[-28, 0], [28, 0], [-28, CELL], [28, CELL]].map(([dx, dy]) => layout.toScreen({ x: gate.x + dx, y: site.row * CELL + dy }));
        const xs = corners.map((p) => p.x), ys = corners.map((p) => p.y);
        near.push({ x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys), strict: true });
      }
      // Each side's strip beyond the drawn chip (the chip's own box is not the tap area's doing); the strips over and
      // under it take the corners. A cell counts as reached when the strip goes more than a tenth of the cell into it,
      // the footprint rule the cover checks use (e2e/citadelTwo.ts): a box edge's rounding is not a cell.
      const over = (a0: number, a1: number, b0: number, b1: number, cell: number) => Math.min(a1, b1) - Math.max(a0, b0) > cell;
      const hits = (x0: number, x1: number, y0: number, y1: number, strict = false) =>
        near.filter((c) => over(c.x, c.x + c.width, x0, x1, strict || c.strict ? 0 : c.width / 10) && over(c.y, c.y + c.height, y0, y1, strict || c.strict ? 0 : c.height / 10));
      const [x0, x1, y0, y1] = [r.x, r.x + r.width, r.y, r.y + r.height];
      for (const c of hits(x0 - pad.left, x1 + pad.right, y0 - pad.top, y0)) pad.top = Math.max(0, Math.min(pad.top, Math.floor(y0 - (c.y + c.height))));
      for (const c of hits(x0 - pad.left, x1 + pad.right, y1, y1 + pad.bottom)) pad.bottom = Math.max(0, Math.min(pad.bottom, Math.floor(c.y - y1)));
      for (const c of hits(x0 - pad.left, x0, y0 - pad.top, y1 + pad.bottom)) pad.left = Math.max(0, Math.min(pad.left, Math.floor(x0 - (c.x + c.width))));
      for (const c of hits(x1, x1 + pad.right, y0 - pad.top, y1 + pad.bottom)) pad.right = Math.max(0, Math.min(pad.right, Math.floor(c.x - x1)));
      // Step T4 fix round: a side cut short leaves the rest of the 44 px to the other side, as far as it is clear of
      // every cell's drawn box and the passage, and on the canvas. In perspective the room is the drawn cells', not the grid's
      // (freeSpan's), so this is where the 3D look gets its height.
      const grow = (side: keyof typeof pad, short: () => number) => {
        while (short() > 0) {
          const p = { ...pad, [side]: pad[side] + 1 };
          const [a0, a1, b0, b1] = [x0 - p.left, x1 + p.right, y0 - p.top, y1 + p.bottom];
          if (a0 < 0 || b0 < 0 || a1 > layout.width || b1 > layout.height) return;
          // Growing, the tap area stays off every cell's drawn box (the cut above allows a tenth of one).
          const strip = side === 'top' ? hits(a0, a1, b0, y0, true) : side === 'bottom' ? hits(a0, a1, y1, b1, true)
            : side === 'left' ? hits(a0, x0, b0, b1, true) : hits(x1, a1, b0, b1, true);
          if (strip.length) return;
          pad[side]++;
        }
      };
      const shortY = () => reachTarget - (r.height + pad.top + pad.bottom);
      const shortX = () => reachTarget - (r.width + pad.left + pad.right);
      grow('bottom', shortY); grow('top', shortY);
      grow('right', shortX); grow('left', shortX);
      button.setReach(pad);
    };
    this.sites = sites.map((site, siteIndex) => {
      const cell = layout.cellCenter(site);
      const siegePortrait = layout.turned && state.level?.keepRoads === 'both';
      const offset = clean
        ? tax?.kind === 'quartering'
          ? layout.turned ? { x: 188, y: -16 } : { x: 72, y: -100 }
          : { x: layout.turned && site.col === 13 ? 25 : 0, y: 0 }
        : framed ? (tax?.kind === 'quartering' ? layout.turned ? { x: 43, y: 39 } : { x: 73, y: 50 } : { x: 0, y: 0 })
        : !siegePortrait ? { x: 0, y: 0 } : tax?.kind === 'quartering' ? { x: 190, y: 42 }
          : site.row === 13 ? { x: 0, y: 60 } : { x: 106, y: 0 };
      // Step T2: on an upper tier the taxed site is a wall spot, with open ground in the rows under the wall and on
      // the yard shelf over it, so its button is a chip on the spot, as tall as a cell and along the wall over its
      // neighbours (wall, where no tower stands).
      const foot = layout.cellRect(site);
      // Upright the wall runs down the screen.
      const [along, across] = layout.turned ? [foot.height, foot.width] : [foot.width, foot.height];
      const long = Math.round(along * 2.6), short = Math.round(across * 1.1);
      const chip = this.tier ? layout.turned ? { width: short, height: long } : { width: long, height: short } : undefined;
      // In the 3D look (landscape) the yard shelf's nearest row shows just over the wall-walk and the wall's face
      // under it, so the chip hangs a little down the face.
      const drop = chip && 'camera' in layout && !layout.turned ? Math.round(short * 0.35) : 0;
      // Step T4: a chip runs 1.3 cells each way along the wall; beside the gate (level 34's Quartering on 19, 6) it moves
      // along the wall away from the gate's passage, so that it covers neither the gate nor the road through it.
      // It then sits between the passage (24 px each side of the gate, 4 px clear) and the next open wall spot that
      // way, measured on the page at both of the wall row's edges (in perspective a cell's corners slant along the
      // wall), 4 px clear of each and centred in the room; the chip is no longer than the room.
      let point = chip ? { x: foot.x + foot.width / 2, y: foot.y + foot.height / 2 + drop } : { x: cell.x + offset.x, y: cell.y + offset.y };
      const gate = state.gate, centreX = (site.col + 0.5) * CELL, rowY = (site.row + 0.5) * CELL;
      if (chip && gate && Math.abs(gate.y - rowY) < 2 * CELL && Math.abs(centreX - gate.x) < 1.3 * CELL + 28) {
        const away = Math.sign(centreX - gate.x) || -1;
        let col = site.col + away;
        while (col >= 0 && col < GRID_COLS && !open[cellKey({ col, row: site.row })]) col += away;
        const nearX = gate.x + away * 28, farX = away < 0 ? (col + 1) * CELL : col * CELL;
        const alongOf = (x: number) => [site.row * CELL, (site.row + 1) * CELL].map((y) => {
          const q = layout.toScreen({ x, y });
          return layout.turned ? q.y : q.x;
        });
        const near = alongOf(nearX), far = alongOf(farX);
        const up = Math.min(...far) < Math.min(...near);
        const [lo, hi] = up ? [Math.max(...far) + 4, Math.min(...near) - 4] : [Math.max(...near) + 4, Math.min(...far) - 4];
        const room = Math.max(0, Math.floor(hi - lo)), mid = (lo + hi) / 2;
        const line = layout.toScreen({ x: (nearX + farX) / 2, y: rowY });
        if (layout.turned) {
          chip.height = Math.min(chip.height, room);
          point = { x: line.x, y: mid };
        } else {
          chip.width = Math.min(chip.width, room);
          point = { x: mid, y: line.y + drop };
        }
      }
      const rect = chip ? center(point, chip.width, chip.height) : center(point, framed ? tax?.kind === 'quartering' ? 100 : 112 : 136,
        framed && !layout.turned ? Math.max(54, 44 * scene.scale.displayScale.y) : 80);
      if (clean) {
        const width = chip?.width ?? (layout.turned ? tax?.kind === 'quartering' ? 142 : 112 : 102);
        const height = chip?.height ?? Math.max(target, layout.turned ? 96 : 54);
        if (tax?.kind === 'royalSurvey') {
          const mark = scene.add.graphics().setVisible(false);
          rounded(mark, { x: -18, y: -16, width: 36, height: 32 }, CLEAN.panel, CLEAN.rose, 10);
          glyph(mark, 'lock', 0, 0, 22, CLEAN.rose);
          if (chip) mark.setScale(Math.min(1, chip.height / 32));
          this.surveyMarks.push(mark);
        }
        // Upright a tier's chip is a cell wide and runs down the wall: its coin is drawn over its price, which keeps the
        // whole width (beside the coin "80" did not fit and the chip showed the coin alone: T2 verification).
        const stacked = !!chip && layout.turned && tax?.kind === 'quartering';
        const button = new Button(scene, center(point, width, height), '', pay, {
          bare: tax?.kind === 'royalSurvey', icon: tax?.kind === 'royalSurvey' || stacked ? undefined : 'coin',
          // Inter keeps its asked size (deviceText.ts), so the narrow chip asks for the device's smallest text.
          fontSize: stacked ? '1px' : `${labelSize}px`, semibold: true, sound: null, ...(stacked ? { labelY: height * .7 } : {}),
        });
        let anchor = point;
        if (stacked && tax?.kind === 'quartering') {
          // Step T3 recheck: upright on the smaller phones a cell is about 15 CSS px, too narrow for the price at the
          // device's smallest text with 4 px around it. The chip then widens across the wall, over the wall's faces
          // where no tower stands (never over an open cell), as far as its price needs.
          const css = perCss();
          // Digits at 11 px are about 0.66 em wide; 0.8 leaves room for a wider face (the font-metric checks).
          const needed = Math.ceil(String(tax.price).length * 0.8 * 11 * css + 2 * 4.5 * css);
          if (needed > width) {
            const r = button.rect, [lo, hi] = freeSpan(r, site, 'x');
            const wide = Math.min(needed, hi - lo);
            const left = Math.max(lo, Math.min(hi - wide, r.x + r.width / 2 - wide / 2));
            button.setSize(wide, r.height);
            button.moveTo(left, r.y);
            anchor = { x: left + wide / 2, y: point.y };
          }
        }
        if (stacked) {
          // Step T4 fix round: the price sits as low as its line at the device's smallest text allows (in the 3D look
          // upright at 390 x 664 the chip is 54 units for 27 CSS px, and at 0.7 of it the price had no room under its
          // line), and the coin fits in what is left over it.
          const label = button.labelObjects[0], css = perCss(), h = button.rect.height;
          const half = 0.65 * DEVICE_TEXT_MIN_CSS * css, gutter = DEVICE_TEXT_GUTTER_CSS * css;
          const labelY = Math.min(h * .7, h - gutter - half);
          button.setLabelCenter(labelY);
          const top = labelY - half;
          const size = Math.min(22, button.rect.width * .7, top - gutter);
          const coin = scene.add.graphics().setVisible(false).setDepth(label.depth);
          glyph(coin, 'coin', 0, 0, size, Number.parseInt(String(label.style.color).slice(1, 7), 16));
          this.coinMarks[siteIndex] = coin;
          this.coinAt[siteIndex] = Math.min(.3, (gutter + top) / 2 / h);
        }
        if (chip) reachOverWall(button, site);
        this.anchors.push({ button, point: anchor });
        return button;
      }
      const x = Math.max(0, Math.min(rect.x, scene.scale.width - rect.width));
      const button = make({ ...rect, x }, pay);
      if (chip && tax?.kind === 'quartering') {
        // Citadel T4 CI fix: upright the Classic chip is a cell wide (35 units at 390 x 664) and "Pay / 80" at 17 px
        // was 32 units, 1.5 units from the chip's edge: Linux's wider glyphs put it over the edge. The chip widens
        // across the wall, over the wall's faces where no tower stands (as the new interface's chip does), until the
        // price has its gutter each side; fitChipLabel then shrinks whatever still does not fit.
        button.setFontSize(`${CHIP_FONT_PX[this.turned ? 'upright' : 'wide']}px`);
        button.set(this.turned ? SIEGE_TEXT.pay(tax.price).replace(' ', '\n') : SIEGE_TEXT.pay(tax.price), true);
        const needed = Math.ceil(button.labelObjects[0].width + 2 * DEVICE_TEXT_GUTTER_CSS * perCss());
        const r = button.rect;
        if (needed > r.width) {
          const [lo, hi] = freeSpan(r, site, 'x');
          const wide = Math.min(needed, hi - lo);
          const left = Math.max(lo, Math.min(hi - wide, r.x + r.width / 2 - wide / 2));
          button.setSize(wide, r.height);
          button.moveTo(left, r.y);
        }
      }
      if (chip) reachOverWall(button, site);
      // On a tier the old interface's Survey chip carries the new interface's lock (step T2).
      if (chip && tax?.kind === 'royalSurvey') {
        const mark = scene.add.graphics().setVisible(false).setDepth(2);
        rounded(mark, { x: -18, y: -16, width: 36, height: 32 }, CLEAN.panel, CLEAN.rose, 10);
        glyph(mark, 'lock', 0, 0, 22, CLEAN.rose);
        mark.setScale(Math.min(1, chip.height / 32, chip.width / 36));
        this.surveyMarks.push(mark);
      }
      const leader = !framed && siegePortrait ? { site: cell, line: scene.add.graphics() } : undefined;
      this.anchors.push({ button, point, leader });
      return button;
    });
  }

  showEmptyWindow(index: number, tick: number): void {
    this.emptyWindow = { index, until: tick + 1.5 * TICKS_PER_SECOND };
  }

  update(state: GameState, covered: boolean, scale = 1, project = (p: Point) => p): void {
    if (scale !== this.projection) {
      this.projection = scale;
      for (const { button, point, leader } of this.anchors) {
        const p = project(point);
        const { x, height } = button.rect;
        if (this.clean) {
          const width = button.rect.width;
          const left = Math.max(12, Math.min(button.labelObjects[0].scene.scale.width - width - 12, p.x - width / 2));
          button.moveTo(left, Math.round(p.y - height / 2));
        } else if (this.framed) button.moveTo(x, p.y - height / 2);
        if (leader) {
          const site = project(leader.site);
          leader.line.clear().lineStyle(1.4, 0xc3aa77, .84);
          if (point.x === site.x) leader.line.lineBetween(site.x, site.y + 9 * scale, site.x, button.rect.y);
          else if (p.y > site.y) leader.line.strokePoints([
            { x: site.x, y: site.y + 9 * scale }, { x: site.x, y: p.y }, { x: button.rect.x, y: p.y },
          ]);
          else leader.line.lineBetween(site.x + 12, site.y, button.rect.x, site.y);
        }
      }
    }
    const shown = !covered && (state.phase === 'setup' || state.phase === 'wave');
    for (const [index, button] of this.windows.entries()) {
      const used = state.windows![index].used;
      const empty = state.phase === 'wave' && this.emptyWindow?.index === index && state.tick < this.emptyWindow.until;
      button.setShown(shown);
      if (this.clean) {
        const mode = used ? 'spent' : empty ? 'empty' : 'lit';
        const badge = this.badges[index];
        const { x, y, width, height } = button.rect;
        const label = button.labelObjects[0];
        const row = height - (label.scene.scale.height > label.scene.scale.width ? 46 : 34);
        badge.plate.setVisible(shown).setPosition(x, y + row);
        if (mode !== badge.mode) {
          badge.mode = mode;
          rounded(badge.plate.clear(), { x: 0, y: 0, width, height: height - row }, CLEAN.panel,
            used ? CLEAN.edge : empty ? CLEAN.rose : CLEAN.mint, 15);
        }
        button.setIcon(empty ? undefined : used ? 'close' : 'window');
        button.set(used ? SIEGE_TEXT.spentWindow : empty ? SIEGE_TEXT.emptyWindow : SIEGE_TEXT.window, !used);
        continue;
      }
      button.setFontSize(this.framed || empty && !used ? '17px' : '22px');
      button.set(used ? this.framed ? '' : SIEGE_TEXT.spentWindow
        : empty ? SIEGE_TEXT.emptyWindow : this.framed ? '' : SIEGE_TEXT.window, !used);
      if (!this.framed) button.setPicked(!used);
    }
    const tax = state.wallSiteTax;
    // A tier's chip upright is a cell wide: its price on two lines (step T2).
    const pay = tax?.kind === 'quartering' ? SIEGE_TEXT.pay(tax.price) : '';
    // The new interface's tier chip carries the coin, so its price stands beside it alone: "Pay 80" did not fit
    // beside the coin on a phone and the button showed the coin with no price (T2 verification).
    const text = tax?.kind === 'quartering'
      ? this.tier ? this.clean ? String(tax.price) : this.turned ? pay.replace(' ', '\n') : pay
        : this.framed ? pay : `${SIEGE_TEXT.quartering}\n${pay}`
      : this.framed || this.tier ? '' : SIEGE_TEXT.survey;
    for (const [index, site] of this.sites.entries()) {
      site.setShown(shown && !!tax);
      site.set(text, quarteringStatus(state).ok);
      if (this.tier && !this.clean) this.fitChipLabel(index, site, text);
      else if (this.framed && !this.clean) site.setFontSize('18px');
      const coin = this.coinMarks[index];
      if (coin) {
        const { x, y, width, height } = site.rect;
        coin.setVisible(site.isShown).setPosition(x + width / 2, y + height * (this.coinAt[index] ?? .3));
        coin.setAlpha(quarteringStatus(state).ok ? 1 : .45);
      }
      const mark = this.surveyMarks[index];
      if (mark) {
        const { x, y, width, height } = site.rect;
        mark.setVisible(shown).setPosition(x + width / 2, y + height / 2 + (this.tier ? 0 : 15));
      }
    }
    if (this.paySign && this.sites[0] && shown && tax?.kind === 'quartering') {
      const { x, y, width, height } = this.sites[0].rect;
      this.paySign.setPosition(x + width / 2, y + height / 2).setVisible(true);
    } else this.paySign?.setVisible(false);
    for (const { leader } of this.anchors) leader?.line.setVisible(shown && !!tax);
  }

  /**
   * Citadel T4 CI fix: a Classic tier chip's label at its usual size (17 px upright, 14 px across), smaller where that
   * does not fit inside the chip with the device gutter round it, never under 9 CSS px. Fitted again when the text changes.
   */
  private fitChipLabel(index: number, button: Button, text: string): void {
    const preferred = CHIP_FONT_PX[this.turned ? 'upright' : 'wide'];
    if (this.chipFit[index]?.text === text) return;
    const label = button.labelObjects[0], css = this.perCss();
    const floor = Math.ceil(100 * CHIP_TEXT_FLOOR_CSS * css) / 100, gutter = DEVICE_TEXT_GUTTER_CSS * css;
    const { width, height } = button.rect;
    let size: number = preferred;
    for (; ; size = Math.max(floor, size - 0.5)) {
      button.setFontSize(`${size}px`);
      if (!text || size <= floor || (label.width + 2 * gutter <= width && label.height <= height)) break;
    }
    this.chipFit[index] = { text, size };
  }

  rects(): Record<string, Rect> {
    return Object.fromEntries([
      ...this.windows.map((button, index) => [`window:${index}`, button] as const),
      ...this.sites.map((button, index) => [index ? `wallSite:${index}` : 'wallSite', button] as const),
    // Shown buttons, also those whose label does not fit and that show their icon alone (step T1). A tier chip's
    // rect is where it takes taps, over the wall beside its drawn box.
    ].filter(([, button]) => button.isShown).map(([key, button]) => [key, button.reach]));
  }
}
