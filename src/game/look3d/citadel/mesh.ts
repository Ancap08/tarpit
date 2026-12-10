// Citadel steps C3 and C5: what the game lays on the citadel's art itself.
// The ten build cells outlined at their own heights, and the road over the
// bridge deck (the rest of the road is painted on the ground, paint.ts),
// both on the heights of relief.ts, which the art's tops match.
import * as THREE from 'three';
import { CELL } from '../../../sim';
import { CITADEL_CELLS, FOOT, HEAD, PLATEAU } from './relief';

/** The road's bands across its width, as painted on the ground (paint.ts): bank, earth, crown, earth, bank. */
function roadBands(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 40;
  canvas.height = 4;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#8C897E';
  ctx.fillRect(0, 0, 40, 4);
  ctx.fillStyle = '#C8C2B2';
  ctx.fillRect(3, 0, 34, 4);
  ctx.fillStyle = 'rgba(230, 226, 210, 0.6)';
  ctx.fillRect(10, 0, 20, 4);
  ctx.fillStyle = 'rgba(110, 106, 96, 0.45)';
  ctx.fillRect(11.7, 0, 1.6, 4);
  ctx.fillRect(26.7, 0, 1.6, 4);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** The road over the bridge deck, from the bridgehead to the gatehouse's front, 40 px wide, a hair over the deck. */
export function bridgeRoad(): THREE.Mesh {
  const dx = FOOT.x - HEAD.x, dy = FOOT.y - HEAD.y, l = Math.hypot(dx, dy), nx = (-dy / l) * 20, ny = (dx / l) * 20, h = PLATEAU + 0.6;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    HEAD.x + nx, h, HEAD.y + ny, FOOT.x + nx, h, FOOT.y + ny, FOOT.x - nx, h, FOOT.y - ny, HEAD.x - nx, h, HEAD.y - ny,
  ], 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 1, 1, 0], 2));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({
    map: roadBands(), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide,
  }));
  mesh.receiveShadow = true;
  mesh.name = 'citadel-bridge-road';
  return mesh;
}

/** Each build cell outlined at its own height. */
export function cellOutlines(): THREE.Mesh {
  const pos: number[] = [];
  const quad = (x0: number, y0: number, x1: number, y1: number, h: number) => pos.push(x0, h, y0, x1, h, y0, x1, h, y1, x0, h, y0, x1, h, y1, x0, h, y1);
  for (const { cell, height } of CITADEL_CELLS) {
    const x = cell.col * CELL, y = cell.row * CELL, h = height + 0.8, w = 2;
    quad(x + 1, y + 1, x + CELL - 1, y + 1 + w, h);
    quad(x + 1, y + CELL - 1 - w, x + CELL - 1, y + CELL - 1, h);
    quad(x + 1, y + 1, x + 1 + w, y + CELL - 1, h);
    quad(x + CELL - 1 - w, y + 1, x + CELL - 1, y + CELL - 1, h);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
  mesh.renderOrder = 2;
  mesh.name = 'citadel-cells';
  return mesh;
}
