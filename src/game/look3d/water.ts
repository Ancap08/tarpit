// Milestone 62: a board's water. One flat mesh per water shape, a little
// above the ground, with a colour picture that drifts downstream and a ripple
// (normal) picture that drifts faster and a little across, so the sun's glint
// moves over it. One draw call and one lit material: the same on both
// settings. It is timed in sim ticks like everything else in the view: a
// paused game's water holds still.
import * as THREE from 'three';
import type { WaterKind, WaterShape } from './ground';
import { mulberry } from './ground';

/** Height above the ground plane: over the painted patch, under every mark. */
const LEVEL = 0.8;
/** Sim px of river covered by one copy of the colour picture, and of the ripples. */
const REACH = 192;
const RIPPLE = 116;
const ARC = 10;

/** The shape's edge, clockwise from its top left, in sim px. */
export function waterEdge(shape: WaterShape): { x: number; y: number }[] {
  const { left: l, right: r, top: t, bottom: b, radius } = shape;
  const points: { x: number; y: number }[] = [];
  const corner = (cx: number, cy: number, from: number, round: boolean, x: number, y: number) => {
    if (!round) return void points.push({ x, y });
    for (let i = 0; i <= ARC; i++) {
      const a = from + (i / ARC) * (Math.PI / 2);
      points.push({ x: cx + Math.cos(a) * radius, y: cy + Math.sin(a) * radius });
    }
  };
  corner(l + radius, t + radius, Math.PI, shape.roundTop, l, t);
  corner(r - radius, t + radius, -Math.PI / 2, shape.roundTop, r, t);
  corner(r - radius, b - radius, 0, shape.roundBottom, r, b);
  corner(l + radius, b - radius, Math.PI / 2, shape.roundBottom, l, b);
  return points;
}

/** Across the picture: bank to bank. Along it: one REACH of river, tiling. */
function colourPicture(water: WaterKind): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const across = ctx.createLinearGradient(0, 0, canvas.width, 0);
  across.addColorStop(0, water.shallow);
  across.addColorStop(0.22, water.deep);
  across.addColorStop(0.78, water.deep);
  across.addColorStop(1, water.shallow);
  ctx.fillStyle = across;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const rand = mulberry(62);
  if (water.still) {
    // A lake does not run: broad soft shades of deeper and paler water, no streaks (milestone 70, the Pass's tarn).
    for (let i = 0; i < 26; i++) {
      const x = rand() * canvas.width, y = rand() * canvas.height, r = 40 + rand() * 60;
      for (const dy of [-canvas.height, 0, canvas.height]) {
        const shade = ctx.createRadialGradient(x, y + dy, 0, x, y + dy, r);
        const tone = i % 3 ? water.deep : water.shallow;
        shade.addColorStop(0, tone);
        shade.addColorStop(1, tone + '00');
        ctx.globalAlpha = 0.08 + rand() * 0.08;
        ctx.fillStyle = shade;
        ctx.fillRect(x - r, y + dy - r, r * 2, r * 2);
      }
    }
    ctx.globalAlpha = 1;
    return canvas;
  }
  // Long soft streaks of lighter and darker water, drawn at their wrapped copies so the picture has no seam.
  ctx.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    const x = 6 + rand() * (canvas.width - 12), y = rand() * canvas.height, length = 14 + rand() * 46, lean = (rand() - 0.5) * 5;
    ctx.strokeStyle = i % 3 ? water.glint : water.deep;
    ctx.globalAlpha = 0.07 + rand() * 0.13;
    ctx.lineWidth = 0.8 + rand() * 1.8;
    for (const dy of [-canvas.height, 0, canvas.height]) {
      ctx.beginPath();
      ctx.moveTo(x, y + dy);
      ctx.quadraticCurveTo(x + lean, y + dy + length / 2, x + lean * 0.4, y + dy + length);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  return canvas;
}

/** Ripples as a tiling normal picture: a sum of whole-number waves, so its edges meet. */
function ripplePicture(size = 128): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(size, size);
  const waves = [[1, 2, 0.0, 1], [2, -1, 1.7, 0.8], [3, 4, 0.6, 0.5], [-4, 3, 2.9, 0.45], [6, 1, 4.1, 0.3], [2, 7, 5.3, 0.28], [-7, -5, 0.9, 0.2]];
  const tau = Math.PI * 2, steep = 0.16;
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const u = i / size, v = j / size;
      let dx = 0, dy = 0;
      for (const [fx, fy, phase, height] of waves) {
        const slope = Math.cos(tau * (fx * u + fy * v) + phase) * height;
        dx += slope * fx;
        dy += slope * fy;
      }
      const nx = -dx * steep, ny = -dy * steep, n = Math.hypot(nx, ny, 1), at = (j * size + i) * 4;
      image.data[at] = Math.round((nx / n * 0.5 + 0.5) * 255);
      image.data[at + 1] = Math.round((ny / n * 0.5 + 0.5) * 255);
      image.data[at + 2] = Math.round((1 / n * 0.5 + 0.5) * 255);
      image.data[at + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export class Water {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhongMaterial>;
  private readonly colour: THREE.CanvasTexture;
  private readonly ripples: THREE.CanvasTexture;
  /** How far the surface has drifted, in sim px: read by the tests. */
  drift = 0;

  constructor(shapes: readonly WaterShape[], private readonly kind: WaterKind) {
    const positions: number[] = [], uvs: number[] = [], normals: number[] = [], index: number[] = [];
    for (const shape of shapes) {
      const edge = waterEdge(shape), first = positions.length / 3;
      for (const p of edge) {
        positions.push(p.x, LEVEL, p.y);
        normals.push(0, 1, 0);
        uvs.push((p.x - shape.left) / (shape.right - shape.left), p.y / REACH);
      }
      // The edge is convex: a fan from its first point.
      for (let i = 1; i < edge.length - 1; i++) index.push(first, first + i + 1, first + i);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(index);

    this.colour = new THREE.CanvasTexture(colourPicture(kind));
    this.colour.colorSpace = THREE.SRGBColorSpace;
    this.colour.wrapT = THREE.RepeatWrapping;
    this.colour.anisotropy = 4;
    this.ripples = new THREE.CanvasTexture(ripplePicture());
    this.ripples.wrapS = this.ripples.wrapT = THREE.RepeatWrapping;
    const width = shapes.length ? shapes[0].right - shapes[0].left : RIPPLE;
    this.ripples.repeat.set(width / RIPPLE, REACH / RIPPLE);
    const material = new THREE.MeshPhongMaterial({
      map: this.colour,
      // A lake (kind.still) lies flat: no ripples, so its glint is one broad calm sheen.
      normalMap: kind.still ? null : this.ripples,
      normalScale: new THREE.Vector2(0.5, 0.5),
      specular: new THREE.Color(kind.glint).multiplyScalar(0.1),
      shininess: 14,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.receiveShadow = true;
  }

  /** The surface `ticks` after the game began. */
  flow(ticks: number): void {
    this.drift = ticks * this.kind.flow;
    // A picture moves the way its offset falls: downstream is toward larger y.
    this.colour.offset.y = -((this.drift / REACH) % 1);
    this.ripples.offset.set((this.drift * 0.21 / RIPPLE) % 1, -((this.drift * 1.6 / RIPPLE) % 1));
  }
}
