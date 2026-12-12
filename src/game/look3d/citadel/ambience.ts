// Citadel step C6: level 31's moving water, glow and spray (docs/SCOPE-v5.md,
// "The citadel, tier one"). Six meshes, one draw each, nothing in the
// shadow pass, no lights:
// - the stream on the ravine's floor, flowing south-west under the bridge:
//   Riverbend's own water (water.ts), laid along the ravine;
// - the waterfall of picture rounds three and four, which round five left for
//   this step: the castle's outflow from a culvert in the wall's foot, down
//   the cliff into the stream, its picture running down it;
// - foam where the water meets rock: a band along each bank, a ring round
//   each of the bridge's two piers with its wake, and a ring where the fall
//   lands, its picture drifting with the water;
// - spray off the fall's foot: soft cards turned to the camera that rise,
//   swell and go, as the town's smoke does (smoke.ts);
// - a flame in every brazier and cresset of the art, drawn unlit (it glows,
//   and the full setting's bloom takes its brightest part);
// - warm patches: a soft glow added to the stone round each flame, on the
//   wall walk and on the wall's face below it. The scope's "no real point
//   lights: glowing flames and warm patches".
// Everything is timed in sim ticks, as the rest of the view is: a paused game's
// water, foam, spray and flames hold still, and a test that steps the game by
// hand draws the same picture every time.
//
// What the light setting and the automatic step down shed (the scope: "the
// light setting drops spray, then foam motion, then flicker"): see shedOf().
import * as THREE from 'three';
import { CELL } from '../../../sim';
import type { Model } from '../assets';
import type { Quality } from '../gauge';
import type { WaterKind, WaterShape } from '../ground';
import { mulberry } from '../ground';
import { Water } from '../water';
import { DEEP, FOOT, HEAD, RAVINE } from './relief';

/** What the light setting and the automatic step down shed, in this order. */
export const SHEDS = ['spray', 'foam', 'flicker'] as const;
export type Shed = (typeof SHEDS)[number];

/**
 * What is shed on `quality` after `extra` automatic steps past the light setting: the full setting sheds
 * nothing; the light setting sheds the spray; a device still too slow on it sheds the foam's motion, then the
 * flames' flicker (view.ts). At most all three.
 */
export function shedOf(quality: Quality, extra: number): Shed[] {
  const n = quality === 'full' ? 0 : 1 + Math.max(0, extra);
  return SHEDS.slice(0, Math.min(SHEDS.length, n));
}

/**
 * The stream's colours and pace: a cold mountain stream in a shaded ravine, a little faster than Riverbend's
 * 0.16 px a tick. Greyer than Riverbend's sunlit river, toward the ravine's stone, so it does not outshine the
 * art round it (the owner's review of step C6).
 */
export const STREAM: WaterKind = {
  deep: '#3a5f67',
  shallow: '#7f9a9c',
  glint: '#dfeae9',
  bank: '#4a4f55',
  bankStones: ['#5c626b', '#525861'],
  flow: 0.24,
};

const R2 = Math.SQRT1_2;
/** Downstream (south-west, along the ravine) and across it (toward the terraces), in sim px. */
const DOWN = { x: -R2, y: R2 };
const ACROSS = { x: R2, y: R2 };
/** The stream's banks, as values of x + y (the ravine lies from 612 to 800), and its centre where the bridge crosses. */
export const BANKS = [630, 786] as const;
const MID_S = (BANKS[0] + BANKS[1]) / 2;
const CENTRE = { x: (MID_S + 360) / 2, y: (MID_S - 360) / 2 };
/** How far up and down the ravine the stream runs from the bridge, px (well past the board's corners). */
const RUN = 1200;
/** The water's surface over the ravine's floor. */
export const SURFACE = DEEP + 1.2;

/** The bridge's piers (scripts/art/citadel/relief31.py PIERS): at x + y = 737 and 675, on the bridge's line. */
export const PIERS: readonly { x: number; y: number }[] = [RAVINE[1] - 63, RAVINE[0] + 63].map((s) => {
  const t = (HEAD.x + HEAD.y - s) / (HEAD.x + HEAD.y - FOOT.x - FOOT.y);
  return { x: HEAD.x + (FOOT.x - HEAD.x) * t, y: HEAD.y + (FOOT.y - HEAD.y) * t };
});
/** Along the bridge, and the pier's half length across it to its cutwaters' tips (round three's bridge: 0.85 + 0.45 cells). */
const SPAN = (() => {
  const dx = FOOT.x - HEAD.x, dy = FOOT.y - HEAD.y, d = Math.hypot(dx, dy);
  return { x: dx / d, y: dy / d };
})();
const PIER_HALF = 1.3 * CELL;
const PIER_THICK = 14;

/** A board point at `across` px from the stream's centre line (toward the terraces) and `down` px downstream of the bridge. */
const streamPoint = (across: number, down: number) => ({ x: CENTRE.x + ACROSS.x * across + DOWN.x * down, y: CENTRE.y + ACROSS.y * across + DOWN.y * down });
/** The other way round: a board point's place across and along the stream. */
const streamPlace = (x: number, y: number) => ({ across: (x - CENTRE.x) * ACROSS.x + (y - CENTRE.y) * ACROSS.y, down: (x - CENTRE.x) * DOWN.x + (y - CENTRE.y) * DOWN.y });

/**
 * The waterfall (round three's and four's, which round five left out for this step): the castle's outflow
 * leaves a culvert in the wall's foot between the west drum and the west bastion (round four's FALL, (330, 282)
 * there; here 15 px along toward the bastion, clear of the brazier above) and falls down the cliff into the
 * stream. `lip` is where it leaves the wall's face, at `top` px high; it lands `out` px out from the face.
 */
export const FALL = { lip: { x: 355, y: 277 }, top: 40, out: 28, width: [22, 44] as const, rows: 9, cols: 5 };
/** Out from the wall's face (toward the enemy) and along it. */
const FACE = { x: R2, y: R2 };
const ALONG = { x: R2, y: -R2 };
/** Where the fall meets the stream. */
export const FALL_FOOT = { x: FALL.lip.x + FACE.x * FALL.out, y: FALL.lip.y + FACE.y * FALL.out };
/** Sim px of fall covered by one copy of its picture, and how fast it falls, px a tick (about a fall's height a second). */
export const FALL_REACH = 96;
export const FALL_SPEED = 2.4;

/**
 * The fall's picture: pale streaks over the stream's blue-green, tiling down v. Kept under the road's cream and
 * the snow (the owner's review of step C6: it was a white bar that pulled the eye from the road).
 */
export function fallPicture(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#7fa8ab';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const rand = mulberry(31);
  ctx.lineCap = 'round';
  for (let i = 0; i < 70; i++) {
    const x = rand() * canvas.width, y = rand() * canvas.height, length = 18 + rand() * 50;
    ctx.strokeStyle = i % 3 ? '#c4d8d8' : '#4d7c84';
    ctx.globalAlpha = 0.3 + rand() * 0.45;
    ctx.lineWidth = 1 + rand() * 2.5;
    for (const dy of [-canvas.height, 0, canvas.height]) {
      ctx.beginPath();
      ctx.moveTo(x, y + dy);
      ctx.lineTo(x + (rand() - 0.5) * 2, y + dy + length);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  return canvas;
}

/**
 * The fall's curtain: rows from the lip to the stream, bulging out and widening as it drops; glassy and darker
 * at the lip, white below (vertex colours over the picture). v runs down the fall, so the picture, drifted by v,
 * falls. And the culvert it leaves: a dark arch on the wall's face.
 */
function fallGeometry(): THREE.BufferGeometry {
  const positions: number[] = [], uvs: number[] = [], colours: number[] = [], index: number[] = [];
  const { rows, cols } = FALL;
  let run = 0, last: { o: number; h: number } | null = null;
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const h = FALL.top + (SURFACE - FALL.top) * t, o = 2 + (FALL.out - 2) * Math.pow(t, 0.55);
    if (last) run += Math.hypot(o - last.o, h - last.h);
    last = { o, h };
    const w = FALL.width[0] + (FALL.width[1] - FALL.width[0]) * t;
    // Darker and glassy at the lip, paler where it breaks up below; shaded toward its edges, so it reads round.
    const tone = t < 0.18 ? [0.6, 0.72, 0.76] : t < 0.3 ? [0.76, 0.84, 0.86] : [0.9, 0.94, 0.95];
    for (let j = 0; j <= cols; j++) {
      const a = (j / cols) * 2 - 1, bulge = 0.22 * w * (1 - a * a) * (0.4 + 0.6 * t);
      positions.push(FALL.lip.x + ALONG.x * a * w / 2 + FACE.x * (o + bulge), h, FALL.lip.y + ALONG.y * a * w / 2 + FACE.y * (o + bulge));
      uvs.push(j / cols, run / FALL_REACH);
      const shade = 0.72 + 0.28 * (1 - a * a);
      colours.push(...tone.map((c) => c * shade));
      if (i && j) {
        const c = i * (cols + 1) + j, b = c - cols - 1;
        index.push(b - 1, c - 1, b, b, c - 1, c);
      }
    }
  }
  // The culvert: an arch of dark on the wall's face, round the fall's top, its picture's corner (u, v) = (0, 0) unused.
  const first = positions.length / 3, arch = 13, rise = 16, at = (u: number, v: number) => {
    positions.push(FALL.lip.x + ALONG.x * u, FALL.top - 3 + v, FALL.lip.y + ALONG.y * u);
    uvs.push(0.5, 0);
    colours.push(0.02, 0.025, 0.03);
  };
  at(0, 0);
  for (let k = 0; k <= 8; k++) {
    const angle = Math.PI - (k / 8) * Math.PI;
    at(Math.cos(angle) * arch, Math.max(0, Math.sin(angle) * rise));
  }
  for (let k = 1; k <= 8; k++) index.push(first, first + k, first + k + 1);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return geometry;
}

/** Foam's picture: broken white flecks, thick at u = 0 (the rock), thinning to nothing at u = 1; tiles along v. */
export function foamPicture(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry(66);
  for (let i = 0; i < 520; i++) {
    const u = Math.pow(rand(), 1.8), y = rand() * canvas.height;
    const r = 1.2 + rand() * 3.4 * (1 - u * 0.6);
    ctx.fillStyle = `rgba(250,253,255,${(0.95 - u * 0.9) * (0.45 + rand() * 0.55)})`;
    for (const dy of [-canvas.height, 0, canvas.height]) {
      ctx.beginPath();
      ctx.ellipse(u * canvas.width, y + dy, r, r * (1.6 + rand()), 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // A soft white line right at the rock.
  const edge = ctx.createLinearGradient(0, 0, canvas.width * 0.35, 0);
  edge.addColorStop(0, 'rgba(250,253,255,0.85)');
  edge.addColorStop(1, 'rgba(250,253,255,0)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Foam's reach out from the rock or the pier, px. */
const FOAM_BANK = 14;
const FOAM_PIER = 9;
/** Sim px of stream covered by one copy of the foam picture. */
export const FOAM_REACH = 150;

/**
 * The foam's mesh: a band out from each bank, and a ring round each pier with its wake trailing downstream.
 * Texture u is out from the rock (0) into the water (1); v is the place along the stream, so the picture,
 * drifted by v, runs downstream everywhere.
 */
function foamGeometry(): THREE.BufferGeometry {
  const positions: number[] = [], uvs: number[] = [], index: number[] = [];
  const strip = (inner: { x: number; y: number }[], outer: { x: number; y: number }[], lift: number) => {
    const first = positions.length / 3;
    inner.forEach((p, i) => {
      for (const [q, u] of [[p, 0], [outer[i], 1]] as const) {
        positions.push(q.x, SURFACE + lift, q.y);
        uvs.push(u, streamPlace(q.x, q.y).down / FOAM_REACH);
      }
      if (i) {
        const a = first + (i - 1) * 2;
        index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    });
  };
  // Each bank: from the rock's foot a little under the water's edge, out into the stream.
  const steps = 48;
  for (const [s, side] of [[BANKS[0], 1], [BANKS[1], -1]] as const) {
    const across = (s - MID_S) * R2, inner = [], outer = [];
    for (let k = 0; k <= steps; k++) {
      const down = -RUN + (2 * RUN * k) / steps;
      // The bank is not a ruled line: the foam's reach swells and thins along it.
      const reach = FOAM_BANK * (0.75 + 0.35 * Math.sin(down * 0.031) + 0.2 * Math.sin(down * 0.083 + 1.3));
      inner.push(streamPoint(across - side * 4, down));
      outer.push(streamPoint(across + side * reach, down));
    }
    strip(inner, outer, 0.3);
  }
  // Each pier: round its outline (a diamond: the two cutwater tips and the pier's two faces), then two arms
  // trailing downstream from its downstream corners, wider as they go.
  for (const pier of PIERS) {
    const perp = { x: -SPAN.y, y: SPAN.x };
    // The cutwater upstream of the bridge, the one downstream (perp points one way or the other).
    const upSign = perp.x * DOWN.x + perp.y * DOWN.y > 0 ? -1 : 1;
    const up = { x: perp.x * upSign, y: perp.y * upSign };
    const at = (u: number, f: number) => ({ x: pier.x + SPAN.x * u + up.x * f, y: pier.y + SPAN.y * u + up.y * f });
    const ring = [at(0, PIER_HALF), at(PIER_THICK / 2, PIER_HALF - 12), at(PIER_THICK / 2, -PIER_HALF + 12), at(0, -PIER_HALF),
      at(-PIER_THICK / 2, -PIER_HALF + 12), at(-PIER_THICK / 2, PIER_HALF - 12), at(0, PIER_HALF)];
    const outward = (i: number, reach: number) => {
      const p = ring[i], c = pier, d = Math.hypot(p.x - c.x, p.y - c.y);
      return { x: p.x + ((p.x - c.x) / d) * reach, y: p.y + ((p.y - c.y) / d) * reach };
    };
    // Piled up against the upstream tip, thin along the faces.
    const reachAt = [1.6, 1, 0.8, 1.2, 0.8, 1, 1.6].map((k) => k * FOAM_PIER);
    strip(ring.map((_, i) => outward(i, -2)), ring.map((_, i) => outward(i, reachAt[i])), 0.35);
    // The wake: from either side of the downstream tip, spreading as it goes.
    for (const side of [-1, 1]) {
      const inner = [], outer = [];
      for (let k = 0; k <= 8; k++) {
        const go = (k / 8) * 70, spread = 4 + go * 0.32;
        const base = at(side * (PIER_THICK / 2), -PIER_HALF + 6 - go);
        inner.push({ x: base.x + SPAN.x * side * (spread - 4) * 0.4, y: base.y + SPAN.y * side * (spread - 4) * 0.4 });
        outer.push({ x: base.x + SPAN.x * side * spread, y: base.y + SPAN.y * side * spread });
      }
      strip(inner, outer, 0.32);
    }
  }
  // Where the fall lands: a ring of foam round its foot.
  const pool = [];
  for (let k = 0; k <= 16; k++) {
    const a = (k / 16) * Math.PI * 2, r = 1 + 0.18 * Math.sin(a * 3 + 1);
    pool.push({ x: FALL_FOOT.x + Math.cos(a) * 6 * r, y: FALL_FOOT.y + Math.sin(a) * 6 * r }, { x: FALL_FOOT.x + Math.cos(a) * 30 * r, y: FALL_FOOT.y + Math.sin(a) * 30 * r });
  }
  strip(pool.filter((_, i) => i % 2 === 0), pool.filter((_, i) => i % 2 === 1), 0.4);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return geometry;
}

/** A soft round card (spray) or a warm patch's falloff, white at its middle to nothing at its edge. */
export function softDisc(stops: readonly [number, number][]): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const pen = canvas.getContext('2d')!;
  const fade = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [at, alpha] of stops) fade.addColorStop(at, `rgba(255,255,255,${alpha})`);
  pen.fillStyle = fade;
  pen.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

/**
 * A soft disc's card: a twelve-sided fan just round the picture's circle out to `reach` of its radius (1: all
 * of it), in place of a square, so the GPU does not shade the square's empty corners (a fifth of it), nor the
 * faint rim past `reach`. `size` across the full picture; u, v as a square card of that size would have them.
 */
export function discCard(size: number, reach = 1): THREE.BufferGeometry {
  const sides = 12, out = (reach * 0.5) / Math.cos(Math.PI / sides);
  const positions = [0, 0, 0], uvs = [0.5, 0.5], index: number[] = [];
  for (let k = 0; k < sides; k++) {
    const a = (k / sides) * Math.PI * 2, x = Math.cos(a) * out, y = Math.sin(a) * out;
    positions.push(x * size, y * size, 0);
    uvs.push(0.5 + x, 0.5 + y);
    index.push(0, 1 + k, 1 + ((k + 1) % sides));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: sides + 1 }, () => [0, 0, 1]).flat(), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return geometry;
}

/** Spray: cards to a source, and ticks for one to rise and go. */
export const PUFFS = 9;
export const PUFF_LIFE = 150;

/** The coal disc's colour in the art (scripts/art/citadel/citadel_scene.py brazier(): #2B2522), as the file stores it. */
const COAL = [6, 5, 4];

/** The middles of the coal discs in a kit piece (its braziers and cressets), in the piece's own units. */
export function coalsOf(geometry: THREE.BufferGeometry): THREE.Vector3[] {
  const colour = geometry.getAttribute('color'), position = geometry.getAttribute('position');
  if (!colour) return [];
  const found: THREE.Vector3[] = [], counts: number[] = [];
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    if (COAL.some((c, k) => Math.round(colour.getComponent(i, k) * 255) !== c)) continue;
    p.fromBufferAttribute(position, i);
    // A disc's corners are within its width (0.58 cells) of each other; discs stand 2.6 cells apart or more.
    const near = found.findIndex((q, k) => q.clone().divideScalar(counts[k]).distanceTo(p) < 0.8);
    if (near < 0) {
      found.push(p.clone());
      counts.push(1);
    } else {
      found[near].add(p);
      counts[near]++;
    }
  }
  return found.map((q, k) => q.divideScalar(counts[k]));
}

/**
 * A flame: where it burns (sim px, its foot); the height of the stone its brazier stands on (null: a cresset,
 * hung on a gatehouse's drum); and the way the face it lights looks, if it lights one (a wall's or a drum's).
 */
export interface Flame { x: number; y: number; h: number; base: number | null; face: { x: number; y: number } | null }

/**
 * Every flame of the art: one in each brazier the layout places, and one in each cresset of each gatehouse.
 * The braziers stand on wall walks (and one by the camp); those on a wall light its outer face, toward the
 * enemy (south-east), which the cameras see.
 */
export function flamesOf(kit: Model, layout: Model): Flame[] {
  const out: Flame[] = [];
  const t = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), m = new THREE.Matrix4(), p = new THREE.Vector3();
  for (const piece of ['Brazier', 'Gatehouse']) {
    const spots = layout.placed.get(piece), source = kit.pieces.get(piece);
    if (!spots || !source) continue;
    const coals = coalsOf(source.geometry as THREE.BufferGeometry);
    for (let i = 0; i < spots.translation.count; i++) {
      t.fromBufferAttribute(spots.translation, i);
      q.set(spots.rotation.getX(i), spots.rotation.getY(i), spots.rotation.getZ(i), spots.rotation.getW(i));
      s.fromBufferAttribute(spots.scale, i);
      m.compose(t, q, s);
      for (const coal of coals) {
        p.copy(coal).applyMatrix4(m).multiplyScalar(CELL);
        // A brazier on a wall walk (all but the camp's, on the ground) lights the wall's outer face, toward the
        // enemy (south-east); a cresset lights its drum's face, which looks the same way.
        const brazier = piece === 'Brazier', onWall = brazier && t.y * CELL > 40;
        out.push({ x: p.x, y: p.z, h: p.y, base: brazier ? t.y * CELL : null, face: onWall || !brazier ? { x: R2, y: R2 } : null });
      }
    }
  }
  return out;
}

/** A flame's size, px: across its foot and tall. */
export const FLAME = { radius: 4.6, height: 14 };

/** A flame's shape: a six-sided teardrop, pale gold at its foot to orange at its tip, unit height. */
export function flameGeometry(): THREE.BufferGeometry {
  const positions: number[] = [], colours: number[] = [], index: number[] = [];
  const ring = (y: number, r: number, c: readonly number[]) => {
    const first = positions.length / 3;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      positions.push(Math.cos(a) * r, y, Math.sin(a) * r);
      colours.push(...c);
    }
    return first;
  };
  const base = ring(0, 0.75, [1.15, 1.0, 0.55]), waist = ring(0.3, 1, [1.1, 0.72, 0.22]);
  const tip = positions.length / 3;
  positions.push(0, 1, 0);
  colours.push(0.95, 0.32, 0.06);
  const bottom = tip + 1;
  positions.push(0, -0.05, 0);
  colours.push(1.15, 1.02, 0.6);
  for (let k = 0; k < 6; k++) {
    const n = (k + 1) % 6;
    index.push(base + k, waist + k, waist + n, base + k, waist + n, base + n);
    index.push(waist + k, tip, waist + n);
    index.push(base + n, bottom, base + k);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.setIndex(index);
  return geometry;
}

/** The flicker as a shader sees it: the time in ticks, and how much the flames move (0: still). */
export interface Flicker { uTicks: { value: number }; uFlicker: { value: number } }

/**
 * Teach a material to flicker each copy by its own phase (the aPhase attribute): a flame stretches and leans,
 * a patch brightens and dims with its flame. With uFlicker at 0 both hold still.
 */
export function flickers(material: THREE.Material, uniforms: Flicker, flame: boolean, key: string): void {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float aPhase;
        uniform float uTicks;
        uniform float uFlicker;
        varying float vFlicker;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float flick = uFlicker * (0.55 * sin(uTicks * 0.31 + aPhase * 6.28) + 0.3 * sin(uTicks * 0.83 + aPhase * 17.0) + 0.15 * sin(uTicks * 1.9 + aPhase * 3.1));
        vFlicker = flick;
        ${flame ? `transformed.y *= 1.0 + 0.22 * flick;
        transformed.xz *= 1.0 - 0.08 * flick;
        transformed.x += uFlicker * 0.12 * transformed.y * sin(uTicks * 0.47 + aPhase * 9.0);` : ''}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vFlicker;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= 1.0 + ${flame ? '0.1' : '0.28'} * vFlicker;`);
  };
  material.customProgramCacheKey = () => key;
}

/** Warm patches: the patch's colour at its middle (added to what is under it), and its size against its flame's. */
export const GLOW = { colour: new THREE.Color(1, 0.5, 0.16).multiplyScalar(0.55), walk: 30, face: 26, cresset: 22 };

/** The effects as groups, one mesh each: what `?fxoff=` names (a test switch, see CitadelAmbience) and coverage() counts. */
export const GROUPS = ['stream', 'fall', 'foam', 'spray', 'flames', 'patches'] as const;
export type Group = (typeof GROUPS)[number];

/** The groups a page's `?fxoff=` names (comma separated; `all` for every one). Names not on the list are ignored. */
export function groupsOff(search: string): Set<Group> {
  const asked = (new URLSearchParams(search).get('fxoff') ?? '').split(',');
  return new Set(GROUPS.filter((g) => asked.includes(g) || asked.includes('all')));
}

/** What a group cost to draw in one frame: fragments shaded (overlaps counted each time), pixels touched, the deepest stack. */
export interface Coverage { fragments: number; pixels: number; deepest: number; blended: boolean }

export interface AmbienceState {
  /** How far the stream has drifted downstream, sim px. */
  water: number;
  /** How far the fall's picture has run down it, sim px. */
  fall: number;
  /** The foam picture's drift, sim px (it holds still with its motion shed). */
  foam: number;
  /** Spray cards drawn, flames, and warm patches. */
  spray: number;
  flames: number;
  patches: number;
  /** The flames move (they hold still with the flicker shed or under reduced motion). */
  flicker: boolean;
  /** What the setting and the automatic steps have shed, in order. */
  shed: Shed[];
  /** Groups left out for this visit (`?fxoff=`, test support). */
  off: Group[];
}

/**
 * What each group costs the GPU in a frame, as a phone pays it: every fragment it shades that passes the depth
 * test against the rest of the picture, overlaps counted each time (see-through layers stacked on one pixel
 * are paid once each). Drawn off screen, each group with a counting material, at the canvas's own size.
 * Test support: a frame on this Mac tells nothing about a phone's fill rate; this count does. `group` gives each
 * group's mesh (level 31's, CitadelAmbience; a tier's, tierAmbience.ts).
 */
export function groupCoverage(group: (g: Group) => THREE.Mesh, renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): Record<Group, Coverage> & { screen: number; rest: Coverage } {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.FloatType, depthBuffer: true });
  const shown = GROUPS.map((g) => group(g).visible);
  const keep = { target: renderer.getRenderTarget(), autoClear: renderer.autoClear, background: scene.background,
    clear: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha() };
  const out = { screen: size.x * size.y } as Record<Group, Coverage> & { screen: number; rest: Coverage };
  try {
    // The rest of the picture first, for its depth.
    for (const g of GROUPS) group(g).visible = false;
    scene.background = null;
    renderer.setRenderTarget(target);
    renderer.autoClear = true;
    renderer.render(scene, camera);
    renderer.autoClear = false;
    const read = new Float32Array(size.x * size.y * 4);
    const tally = (blended: boolean): Coverage => {
      renderer.readRenderTargetPixels(target, 0, 0, size.x, size.y, read);
      let fragments = 0, pixels = 0, deepest = 0;
      for (let i = 0; i < read.length; i += 4) {
        const n = read[i];
        if (n > 0.5) { fragments += n; pixels++; deepest = Math.max(deepest, n); }
      }
      return { fragments: Math.round(fragments), pixels, deepest: Math.round(deepest), blended };
    };
    // For scale: everything else in the picture over that same depth (each opaque pixel about once, plus what
    // the board's other see-through things stack on it).
    const rest = new THREE.MeshBasicMaterial({ color: 0xffffff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    renderer.setClearColor(0x000000, 0);
    renderer.clearColor();
    scene.overrideMaterial = rest;
    renderer.render(scene, camera);
    scene.overrideMaterial = null;
    rest.dispose();
    out.rest = tally(true);
    GROUPS.forEach((g, k) => {
      const mesh = group(g), material = mesh.material as THREE.Material;
      const count = new THREE.MeshBasicMaterial({
        color: 0xffffff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: material.depthTest,
        side: material.side, polygonOffset: material.polygonOffset, polygonOffsetFactor: material.polygonOffsetFactor,
        polygonOffsetUnits: material.polygonOffsetUnits, toneMapped: false,
      });
      renderer.setClearColor(0x000000, 0);
      renderer.clearColor();
      mesh.material = count;
      mesh.visible = shown[k];
      // The mesh alone, over the depth already drawn (its parents' transforms still apply).
      if (mesh.visible) renderer.render(mesh, camera);
      mesh.material = material;
      mesh.visible = false;
      count.dispose();
      out[g] = tally(material.transparent);
    });
  } finally {
    scene.overrideMaterial = null;
    GROUPS.forEach((g, k) => { group(g).visible = shown[k]; });
    renderer.setRenderTarget(keep.target);
    renderer.autoClear = keep.autoClear;
    renderer.setClearColor(keep.clear, keep.alpha);
    scene.background = keep.background;
    target.dispose();
  }
  return out;
}

export class CitadelAmbience {
  readonly root = new THREE.Group();
  readonly water: Water;
  private readonly foam: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly foamMap: THREE.CanvasTexture;
  private readonly spray: THREE.InstancedMesh;
  private readonly fall: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly fallMap: THREE.CanvasTexture;
  private fallDrift = 0;
  private readonly flames: THREE.InstancedMesh;
  private readonly patches: THREE.InstancedMesh;
  private readonly flicker: Flicker = { uTicks: { value: 0 }, uFlicker: { value: 1 } };
  /** Where spray rises: the fall's foot. */
  private readonly sources: { x: number; y: number; size: number; rise: number }[] = [];
  private shed: Shed[] = [];
  private foamDrift = 0;
  private readonly matrix = new THREE.Matrix4();
  private readonly at = new THREE.Vector3();
  private readonly size = new THREE.Vector3();
  private readonly tone = new THREE.Color();

  /**
   * `facing` is the camera's turn (the spray's cards face it). `moving`: the device does not ask for less
   * motion and the world's motion step is on (world.ts): without it the flames hold still and there is no
   * spray, as the trees do not sway; the water and its foam drift as Riverbend's water does either way.
   */
  /**
   * `off`: groups left out of the picture for this visit (`?fxoff=`, test support for reading each group's cost
   * on a phone with ?perf=1; no menu offers it).
   */
  constructor(kit: Model, layout: Model, private readonly facing: THREE.Quaternion, private readonly moving: boolean,
    private readonly off: ReadonlySet<Group> = new Set()) {
    this.root.name = 'citadel-ambience';
    // The stream: Riverbend's water (water.ts), its shape laid out across and down the ravine, turned to lie along it.
    const half = ((BANKS[1] - BANKS[0]) * R2) / 2;
    const shape: WaterShape = { left: -half, right: half, top: -RUN, bottom: RUN, roundTop: false, roundBottom: false, radius: 0 };
    this.water = new Water([shape], STREAM);
    this.water.mesh.name = 'citadel-stream';
    this.water.mesh.rotation.y = -Math.PI / 4;
    this.water.mesh.position.set(CENTRE.x, SURFACE - 0.8, CENTRE.y);
    this.water.mesh.renderOrder = 1;

    this.foamMap = new THREE.CanvasTexture(foamPicture());
    this.foamMap.colorSpace = THREE.SRGBColorSpace;
    this.foamMap.wrapT = THREE.RepeatWrapping;
    this.foam = new THREE.Mesh(foamGeometry(), new THREE.MeshBasicMaterial({ map: this.foamMap, transparent: true, depthWrite: false, color: 0xb4c6c7 }));
    this.foam.name = 'citadel-foam';
    this.foam.renderOrder = 1.2;

    // The fall, unlit (it stays lighter than the ravine's shade, as falling water does), its picture running down it.
    this.fallMap = new THREE.CanvasTexture(fallPicture());
    this.fallMap.colorSpace = THREE.SRGBColorSpace;
    this.fallMap.wrapT = THREE.RepeatWrapping;
    this.fall = new THREE.Mesh(fallGeometry(), new THREE.MeshBasicMaterial({ map: this.fallMap, vertexColors: true, side: THREE.DoubleSide }));
    this.fall.name = 'citadel-fall';

    // Spray off the fall's foot, rising up its face. (Not off the piers: the near cliff hides their feet from
    // every camera, so spray there would cost a draw and show nothing.)
    this.sources.push({ x: FALL_FOOT.x - FACE.x * 6, y: FALL_FOOT.y - FACE.y * 6, size: 2.2, rise: 64 });
    const sprayMap = softDisc([[0, 0.55], [0.5, 0.25], [1, 0]]);
    // Its cards stop where the picture is all but gone (under 1 % of the colour added): the same look, fewer pixels.
    this.spray = new THREE.InstancedMesh(discCard(2, 0.88),
      new THREE.MeshBasicMaterial({ map: sprayMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0x7d9396 }),
      this.sources.length * PUFFS);
    this.spray.name = 'citadel-spray';
    this.spray.renderOrder = 2;
    this.spray.frustumCulled = false;
    this.spray.visible = moving;

    // Flames, one in each brazier and cresset; the patches they throw.
    const lit = flamesOf(kit, layout);
    const phases = new Float32Array(lit.map((_, i) => ((i * 0.618034) % 1)));
    const flameMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });
    flickers(flameMaterial, this.flicker, true, 'citadel-flame');
    this.flames = new THREE.InstancedMesh(flameGeometry(), flameMaterial, lit.length);
    this.flames.name = 'citadel-flames';
    const up = new THREE.Quaternion();
    lit.forEach((f, i) => this.flames.setMatrixAt(i, this.matrix.compose(this.at.set(f.x, f.h - 1, f.y), up, this.size.set(FLAME.radius, FLAME.height, FLAME.radius))));
    this.flames.geometry.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
    this.flames.computeBoundingSphere();

    // Each flame: a patch on the stone it stands on, and, on a wall, one on the wall's face below it.
    const patches: { m: THREE.Matrix4; phase: number }[] = [];
    const flat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
    lit.forEach((f, i) => {
      if (f.base !== null) patches.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(f.x, f.base + 0.6, f.y), flat, new THREE.Vector3(GLOW.walk, GLOW.walk, 1)), phase: phases[i] });
      if (!f.face) return;
      // Upright, looking out: on a wall, a little in front of its outer face (the brazier stands on the wall's
      // middle line, 0.4 cells in from the face) and under the walk; a cresset's, just in front of the bowl.
      const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(f.face.x, f.face.y));
      const out = f.base === null ? 2 : 0.48 * CELL, size = f.base === null ? GLOW.cresset : GLOW.face;
      const drop = f.base === null ? 4 : 15;
      patches.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(f.x + f.face.x * out, f.h - drop, f.y + f.face.y * out), turn,
        new THREE.Vector3(size, size * 1.2, 1)), phase: phases[i] });
    });
    const glowMaterial = new THREE.MeshBasicMaterial({
      map: softDisc([[0, 1], [0.35, 0.55], [1, 0]]), color: GLOW.colour, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    flickers(glowMaterial, this.flicker, false, 'citadel-glow');
    this.patches = new THREE.InstancedMesh(discCard(1), glowMaterial, patches.length);
    this.patches.name = 'citadel-glow';
    patches.forEach((p, i) => this.patches.setMatrixAt(i, p.m));
    this.patches.geometry.setAttribute('aPhase', new THREE.InstancedBufferAttribute(new Float32Array(patches.map((p) => p.phase)), 1));
    this.patches.computeBoundingSphere();
    // Over the art (order 0) and the painted ground, under the marks (3).
    this.patches.renderOrder = 2;

    for (const mesh of [this.water.mesh, this.foam, this.fall, this.spray, this.flames, this.patches]) {
      mesh.castShadow = false;
      this.root.add(mesh);
    }
    this.water.mesh.receiveShadow = true;
    for (const g of off) this.group(g).visible = false;
    this.pose(0);
  }

  private group(g: Group): THREE.Mesh {
    return { stream: this.water.mesh, fall: this.fall, foam: this.foam, spray: this.spray, flames: this.flames, patches: this.patches }[g];
  }

  /** The groups left out (`?fxoff=`). */
  get groupsOff(): Group[] {
    return GROUPS.filter((g) => this.off.has(g));
  }

  /**
   * What each group costs the GPU in a frame, as a phone pays it: every fragment it shades that passes the depth
   * test against the rest of the picture, overlaps counted each time (see-through layers stacked on one pixel
   * are paid once each). Drawn off screen, each group with a counting material, at the canvas's own size.
   * Test support: a frame on this Mac tells nothing about a phone's fill rate; this count does.
   */
  coverage(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): Record<Group, Coverage> & { screen: number; rest: Coverage } {
    return groupCoverage((g) => this.group(g), renderer, scene, camera);
  }

  /** What the setting sheds (shedOf()). */
  setShed(shed: readonly Shed[]): void {
    this.shed = [...shed];
    this.spray.visible = this.moving && !this.shed.includes('spray') && !this.off.has('spray');
    this.flicker.uFlicker.value = this.moving && !this.shed.includes('flicker') ? 1 : 0;
  }

  /** Everything at sim time `ticks`. */
  pose(ticks: number): void {
    this.water.flow(ticks);
    if (!this.shed.includes('foam')) this.foamDrift = ticks * STREAM.flow;
    this.foamMap.offset.y = -((this.foamDrift / FOAM_REACH) % 1);
    this.fallDrift = ticks * FALL_SPEED;
    this.fallMap.offset.y = -((this.fallDrift / FALL_REACH) % 1);
    this.flicker.uTicks.value = ticks % 100_000;
    if (!this.spray.visible) return;
    let i = 0;
    for (const [c, cut] of this.sources.entries()) {
      for (let p = 0; p < PUFFS; p++) {
        const age = (((ticks / PUFF_LIFE + p / PUFFS + c * 0.41) % 1) + 1) % 1;
        const swell = Math.sin(Math.PI * age) * (4 + age * 7) * cut.size;
        const wobble = Math.sin(p * 2.3 + c) * 5 * cut.size;
        // Up off the water and a little downstream, spreading.
        this.at.set(cut.x + DOWN.x * age * 10 + SPAN.x * wobble, SURFACE + 2 + cut.rise * age * (1.1 - age * 0.5), cut.y + DOWN.y * age * 10 + SPAN.y * wobble);
        this.spray.setMatrixAt(i, this.matrix.compose(this.at, this.facing, this.size.setScalar(Math.max(swell, 0.001))));
        this.spray.setColorAt(i, this.tone.setScalar(Math.sin(Math.PI * age) * 0.9));
        i++;
      }
    }
    this.spray.instanceMatrix.needsUpdate = true;
    if (this.spray.instanceColor) this.spray.instanceColor.needsUpdate = true;
  }

  state(): AmbienceState {
    return {
      water: this.water.drift,
      fall: this.fallDrift,
      foam: this.foamDrift,
      spray: this.spray.visible ? this.spray.count : 0,
      flames: this.flames.count,
      patches: this.patches.count,
      flicker: this.flicker.uFlicker.value > 0,
      shed: [...this.shed],
      off: this.groupsOff,
    };
  }

  /** The meshes that stand above the ground (for the sight tests: nothing new may hide a cell top or the road). */
  get standing(): THREE.Mesh[] {
    // The spray's cards move: its bounds are found afresh.
    this.spray.computeBoundingSphere();
    return this.spray.visible ? [this.flames, this.fall, this.spray] : [this.flames, this.fall];
  }
}
