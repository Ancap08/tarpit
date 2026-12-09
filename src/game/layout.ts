// Layouts (milestone 32b): where the map and the controls sit on the canvas.
//
// One Layout object owns every conversion between world points (the
// simulation's 960 x 480 map, src/sim) and screen points (canvas px). Draw,
// effect and input code never places or hit-tests a map thing without it:
//
// - World-space Graphics (the map, zones, towers, range circles, the ghost,
//   projectiles, impacts) draw in world coordinates and take the layout's
//   transform with placeWorld(), so a turned layout turns them whole.
// - Screen-space objects that must stay upright (sprites, text, hp bars,
//   particles, banners) are placed with toScreen().
// - Pointer input goes through cellAt(), toWorld() and onMap().
//
// Legacy landscape is the identity. Clean landscape translates the map
// below its header while keeping the same world dimensions.

import { CELL, GRID_COLS, GRID_ROWS, MAP_HEIGHT, MAP_WIDTH, type Cell, type Point, type Rect } from '../sim';

export type LayoutKind = 'landscape' | 'portrait';

/** Something with a transform, such as a Phaser Graphics object. */
export interface Placeable {
  setPosition(x: number, y: number): unknown;
  setRotation(radians: number): unknown;
}

export class Layout {
  /** Canvas size. */
  readonly width: number;
  readonly height: number;
  /** The map's box on the canvas. */
  readonly map: Rect;
  /** True when the map is turned a quarter turn clockwise (portrait). */
  readonly turned: boolean;
  /**
   * The world direction that points to the top of the screen (unit
   * vector): arcs, lifts and flyers rise this way.
   */
  readonly up: Point;

  /**
   * Milestone 63, the floating landscape-phone layout (3D look only): the
   * box the board camera's picture is framed in, when that is not the map
   * box. `map` is then the part of the canvas the board is played on, and
   * the scene is drawn behind the whole page.
   */
  readonly frame?: Rect;

  constructor(
    readonly kind: LayoutKind,
    size: { width: number; height: number },
    map: Rect,
    frame?: Rect,
  ) {
    this.frame = frame;
    this.width = size.width;
    this.height = size.height;
    this.map = map;
    this.turned = kind === 'portrait';
    this.up = this.turned ? { x: -1, y: 0 } : { x: 0, y: -1 };
  }

  /** World point to canvas point. */
  toScreen(p: Point): Point {
    if (!this.turned) return { x: p.x + this.map.x, y: p.y + this.map.y };
    return { x: this.map.x + MAP_HEIGHT - p.y, y: this.map.y + p.x };
  }

  /** Canvas point to world point. */
  toWorld(s: Point): Point {
    if (!this.turned) return { x: s.x - this.map.x, y: s.y - this.map.y };
    return { x: s.y - this.map.y, y: MAP_HEIGHT - (s.x - this.map.x) };
  }

  /** A world direction as a screen direction (for facing and knocks). */
  screenDir(dx: number, dy: number): Point {
    return this.turned ? { x: -dy, y: dx } : { x: dx, y: dy };
  }

  /** World point `p` moved by a screen-space offset (dx, dy): "3 px below on screen", "16 px up on screen". */
  offset(p: Point, dx: number, dy: number): Point {
    if (!this.turned) return { x: p.x + dx, y: p.y + dy };
    return { x: p.x + dy, y: p.y - dx };
  }

  /** An ellipse that is `w` wide and `h` tall on screen, as world-space width and height. */
  ellipse(w: number, h: number): { w: number; h: number } {
    return this.turned ? { w: h, h: w } : { w, h };
  }

  /** Give a world-space Graphics the layout's transform. */
  placeWorld<T extends Placeable>(g: T): T {
    if (this.turned) {
      g.setPosition(this.map.x + MAP_HEIGHT, this.map.y);
      g.setRotation(Math.PI / 2);
    } else if (this.map.x || this.map.y) g.setPosition(this.map.x, this.map.y);
    return g;
  }

  /**
   * The grid cell under canvas point (x, y), or null off the map. A point
   * on a shared edge belongs to the cell to its right or below on screen.
   */
  cellAt(x: number, y: number): Cell | null {
    const sx = x - this.map.x;
    const sy = y - this.map.y;
    if (!(sx >= 0 && sx < this.map.width && sy >= 0 && sy < this.map.height)) return null;
    const col = this.turned ? Math.floor(sy / CELL) : Math.floor(sx / CELL);
    const row = this.turned ? GRID_ROWS - 1 - Math.floor(sx / CELL) : Math.floor(sy / CELL);
    return col >= 0 && col < GRID_COLS && row >= 0 && row < GRID_ROWS ? { col, row } : null;
  }

  /** A cell's centre on the canvas. */
  cellCenter(cell: Cell): Point {
    return this.toScreen({ x: cell.col * CELL + CELL / 2, y: cell.row * CELL + CELL / 2 });
  }

  /** A cell's 32 px square on the canvas. */
  cellRect(cell: Cell): Rect {
    const c = this.cellCenter(cell);
    return { x: c.x - CELL / 2, y: c.y - CELL / 2, width: CELL, height: CELL };
  }

  /** True when canvas point (x, y) is on the map, edges included. */
  onMap(x: number, y: number): boolean {
    const m = this.map;
    return x >= m.x && x <= m.x + m.width && y >= m.y && y <= m.y + m.height;
  }

  /** True when (x, y) is on the map and above its bottom edge (where a special may be aimed or fired). */
  inMap(x: number, y: number): boolean {
    return this.onMap(x, y) && y < this.map.y + this.map.height;
  }
}

/** Today's layout: a 960 x 580 canvas, the map at the top, the HUD's two rows under it. */
export const LANDSCAPE = new Layout('landscape', { width: 960, height: 580 }, { x: 0, y: 0, width: MAP_WIDTH, height: MAP_HEIGHT });

/**
 * Portrait (milestone 32b): a 480 px wide canvas. From the top: the status
 * strip (PORTRAIT_STRIP_H), the map turned a quarter turn clockwise (480 x
 * 960: world x runs down the screen, world y right to left, so the spawn is
 * at the top and the cottage at the bottom), then the controls: a row of
 * the six tower buttons and a row with Special, Start Wave and speed, each
 * PORTRAIT_BUTTON_H tall with PORTRAIT_GAP around them.
 *
 * Sizes: on a 390 x 763 CSS px phone (iPhone standalone, inside the safe
 * areas) the 480 x 1194 canvas fits at 763 / 1194 = 0.639, so a 70 px
 * button is 44.7 CSS px and 18 px text is 11.5 CSS px; with Safari's bars
 * (390 x 664) the scale is 0.556: buttons 38.9 CSS px, 18 px text 10.0.
 */
export const PORTRAIT_WIDTH = 480;
export const PORTRAIT_STRIP_H = 76;
export const PORTRAIT_BUTTON_H = 70;
export const PORTRAIT_GAP = 6;
/** Top of the controls (the map's bottom edge). */
export const PORTRAIT_CONTROLS_Y = PORTRAIT_STRIP_H + MAP_WIDTH;
export const PORTRAIT_ROW1_Y = PORTRAIT_CONTROLS_Y + PORTRAIT_GAP;
export const PORTRAIT_ROW2_Y = PORTRAIT_ROW1_Y + PORTRAIT_BUTTON_H + PORTRAIT_GAP;
export const PORTRAIT_HEIGHT = PORTRAIT_ROW2_Y + PORTRAIT_BUTTON_H + PORTRAIT_GAP;

export const PORTRAIT = new Layout(
  'portrait',
  { width: PORTRAIT_WIDTH, height: PORTRAIT_HEIGHT },
  { x: 0, y: PORTRAIT_STRIP_H, width: MAP_HEIGHT, height: MAP_WIDTH },
);

// Taxed games reserve another line above the map. The two control rows gain
// 3 px each to keep their physical targets when FIT scales the taller board.
export const TAXED_CONTROL_H = 73;
export const TAXED_PORTRAIT = new Layout(
  'portrait',
  { width: PORTRAIT_WIDTH, height: PORTRAIT_HEIGHT + 32 + 2 * (TAXED_CONTROL_H - PORTRAIT_BUTTON_H) },
  { ...PORTRAIT.map, y: PORTRAIT_STRIP_H + 32 },
);

/** Portrait text is at least this size, so it reads at 11 CSS px or more on a 390 x 763 phone. */
export const PORTRAIT_MIN_FONT = 18;

/** The layout for a window: taller than it is wide is portrait, anything else landscape. */
export function layoutFor(width: number, height: number): Layout {
  return height > width ? PORTRAIT : LANDSCAPE;
}

/** A font size in px for `layout`: as given in landscape, at least PORTRAIT_MIN_FONT in portrait. */
export function fontPx(layout: Layout, px: number): string {
  return `${layout.kind === 'portrait' ? Math.max(px, PORTRAIT_MIN_FONT) : px}px`;
}

export const CLEAN_BUILD_H = 110;
export const CLEAN_ACTION_H = 91;
export const CLEAN_DOCK_GAP = 4;
export const CLEAN_HEADER_INSET = 4;
export const CLEAN_SIEGE_PHONE_HEADER = 202;

/** The full-width terrain between the header and the dock, including the side scenery. */
export function cleanBattlefield(layout: Layout, siege: boolean) {
  const y = (siege && layout.turned ? CLEAN_SIEGE_PHONE_HEADER : layout.map.y) - CLEAN_HEADER_INSET;
  return { x: 0, y, width: layout.width, height: layout.map.y + layout.map.height - y };
}

/** Keep the board's projection and reserve a separate line when taxes are active. */
export function cleanPortrait(parent: { width: number; height: number }, taxed: boolean, siege = false): Layout {
  // The upper portion of the Keep view is scenery. The status can use
  // that space while the gate, approaches and build sites stay below it.
  const top = siege ? 130 : taxed ? 170 : 140;
  const height = top + MAP_WIDTH + CLEAN_BUILD_H + CLEAN_ACTION_H + 3 * CLEAN_DOCK_GAP;
  const width = Math.max(560, Math.ceil(height * parent.width / Math.max(1, parent.height)));
  return new Layout('portrait', { width, height }, { ...PORTRAIT.map, x: (width - MAP_HEIGHT) / 2, y: top });
}

/** Paper uses the full width of the visible portrait page at its existing type scale. */
export function printedPortraitWidth(parent: { width: number; height: number }): number {
  return Math.max(520, Math.ceil(PORTRAIT_HEIGHT * parent.width / Math.max(1, parent.height)));
}

/** A separate landscape header keeps controls clear of the painted board and every build cell. */
export const CLEAN_LANDSCAPE = new Layout(
  'landscape', { width: 960, height: 676 }, { ...LANDSCAPE.map, y: 96 },
);

export const CLEAN_SIEGE_LANDSCAPE = new Layout(
  'landscape', { width: 960, height: 696 }, { ...LANDSCAPE.map, y: 116 },
);

/**
 * Milestone 63, a phone on its side in the 3D look with the new interface
 * (behind ?layout=a until Kyle decides): the scene fills the page, the
 * board takes nearly the canvas's whole width and the controls float over the
 * scenery as plates in the four corners. The canvas has the shape of its
 * parent (the page inside the phone's safe areas), so FIT leaves no bars
 * and every corner control is inside the safe areas.
 *
 * FLOAT_CSS_PER_PX is how large the interface is drawn: 0.56 CSS px for
 * each canvas px, a little over what the letterboxed layout gives on the
 * same phone (0.53 to 0.55). FLOAT_TARGET is the smallest side of anything
 * tapped: 80 canvas px is 44.8 CSS px.
 *
 * Top left: gold, lives and the wave on a small plate. Top right: mute
 * and pause. Bottom left: the tower cards. Bottom right: Special, Start
 * Wave (the largest) and the speed button. Between the two bottom plates:
 * the "Next" line. The board's far edge is 0.66 of its near edge, so the
 * top corners are over scenery, and the dock sits below its near edge.
 */
export const FLOAT_CSS_PER_PX = 0.56;
export const FLOAT_TARGET = 80;
/** The top of the part of the canvas panels and banners are laid out in, where the far row leaves that much room. */
export const FLOAT_HEAD_H = 64;
export const FLOAT_DOCK_H = FLOAT_TARGET;
/** From the dock's controls to the canvas's bottom edge; its plates reach 4 px further out. */
export const FLOAT_DOCK_PAD = 8;
/** The far row's place in the camera's frame, from its top (camera B, camera.ts), and the least room above it. */
const FLOAT_FAR_ROW = 213 / 480;
const FLOAT_NEAR_ROW = 468 / 480;
const FLOAT_FAR_WIDTH = 0.66;
const FLOAT_FAR_ROOM = 24;
/**
 * Room at the top (Kyle, on his iPhone: the far rows sat too close to the top plates): the board is drawn
 * a little narrower than the canvas and its frame is slid down by the strip of ground under the near row.
 */
const FLOAT_BOARD = 0.95;
const FLOAT_SLIDE = 0.016;
const FLOAT_CARD_W = 86;
const FLOAT_START_W = 180;
const FLOAT_SPECIAL_W = 112;
const FLOAT_SPEED_W = 84;
const FLOAT_GAP = 4;

/** True for a page a phone on its side gives: short, and much wider than it is tall. */
export function landscapePhone(parent: { width: number; height: number }): boolean {
  return parent.height > 0 && parent.height <= 480 && parent.width >= 1.5 * parent.height;
}

/**
 * Milestone 76: true for a page an upright phone gives: narrow, and much
 * taller than it is wide (a tablet held upright is not one).
 */
export function uprightPhone(parent: { width: number; height: number }): boolean {
  return parent.width > 0 && parent.width <= 480 && parent.height >= 1.5 * parent.width;
}

/**
 * Milestone 76, a review switch until Kyle decides: `&upright=timber` draws
 * the upright phone's controls in the sideways controls' timber, brass and
 * parchment (timber.ts).
 */
export function uprightTimberRequested(search: string): boolean {
  return new URLSearchParams(search).get('upright') === 'timber';
}

/** The floating layout for a parent of this size. */
export function floatingLandscape(parent: { width: number; height: number }): Layout {
  const width = Math.max(MAP_WIDTH, Math.round(parent.width / FLOAT_CSS_PER_PX));
  const height = Math.round(width * parent.height / Math.max(1, parent.width));
  const bottom = height - FLOAT_DOCK_PAD - FLOAT_DOCK_H - FLOAT_GAP;
  // The camera frames the board in a 2:1 box, its foot on the dock's plates. The box is as wide
  // as the canvas unless the page is so short that the far row would then leave the top.
  const across = Math.min(Math.floor(width * FLOAT_BOARD), Math.floor(2 * (bottom - FLOAT_FAR_ROOM) / (1 - FLOAT_FAR_ROW - FLOAT_SLIDE)));
  const frame = { x: (width - across) / 2, y: bottom + Math.floor(FLOAT_SLIDE * across / 2) - across / 2, width: across, height: across / 2 };
  // The map box is where taps are taken for the board and where panels are laid out: from the far row on a short page.
  const top = Math.max(0, Math.min(FLOAT_HEAD_H, Math.floor(frame.y + FLOAT_FAR_ROW * frame.height) - 4));
  return new Layout('landscape', { width, height }, { x: 0, y: top, width, height: bottom - top }, frame);
}

/** Where the floating layout's controls and plates go, for a canvas of this size. */
export function floatingControls(layout: { width: number; height: number; frame?: Rect }) {
  const { width, height } = layout;
  const frame = layout.frame ?? { x: 0, y: 0, width, height: width / 2 };
  const farRow = frame.y + FLOAT_FAR_ROW * frame.height;
  const nearRow = frame.y + FLOAT_NEAR_ROW * frame.height;
  const top = height - FLOAT_DOCK_PAD - FLOAT_DOCK_H;
  const row = (x: number, w: number): Rect => ({ x, y: top, width: w, height: FLOAT_DOCK_H });
  const plate = (x: number, w: number): Rect => ({ x: x - FLOAT_GAP, y: top - FLOAT_GAP, width: w + 2 * FLOAT_GAP, height: FLOAT_DOCK_H + 2 * FLOAT_GAP });
  const cardsX = FLOAT_DOCK_PAD + 2;
  const cardsW = 6 * FLOAT_CARD_W + 5 * FLOAT_GAP;
  const controlsW = FLOAT_SPECIAL_W + FLOAT_START_W + FLOAT_SPEED_W + 2 * FLOAT_GAP;
  const controlsX = width - cardsX - controlsW;
  const stats: Rect = { x: 6, y: 4, width: 218, height: 78 };
  const mute: Rect = { x: width - 6 - 2 * FLOAT_TARGET, y: 4, width: FLOAT_TARGET, height: FLOAT_TARGET };
  const pause: Rect = { ...mute, x: mute.x + FLOAT_TARGET };
  return {
    cards: Array.from({ length: 6 }, (_, i) => row(cardsX + i * (FLOAT_CARD_W + FLOAT_GAP), FLOAT_CARD_W)),
    cardsPlate: plate(cardsX, cardsW),
    special: row(controlsX, FLOAT_SPECIAL_W),
    start: row(controlsX + FLOAT_SPECIAL_W + FLOAT_GAP, FLOAT_START_W),
    speed: row(controlsX + controlsW - FLOAT_SPEED_W, FLOAT_SPEED_W),
    controlsPlate: plate(controlsX, controlsW),
    /** The clear middle of the bottom edge, between the two plates. */
    middle: row(cardsX + cardsW + 2 * FLOAT_GAP + 4, controlsX - cardsX - cardsW - 4 * FLOAT_GAP - 8),
    stats,
    mute,
    pause,
    topPlate: { x: mute.x - 2, y: 2, width: 2 * FLOAT_TARGET + 4, height: FLOAT_TARGET + 4 } as Rect,
    /** The cheat mark, beside the mute button. */
    cheat: { x: mute.x - 150, y: 4, width: 142, height: 32 } as Rect,
    /** The top of the board's far row on the canvas. */
    farRow,
    /** How far in from either side edge the scenery reaches at canvas height `y`, clear of the board: everything above the far row. */
    edgeRoom: (y: number): number => y <= farRow ? width
      : frame.x + (1 - FLOAT_FAR_WIDTH) / 2 * frame.width * Math.max(0, (nearRow - y) / (nearRow - farRow)),
  };
}
