// Hard Winter's ice in the 3D look (docs/SCOPE-v5.md "Hard Winter", step 1,
// in grey): each ice box (MapDef.ice) as a flat pale sheet just above the
// ground, with a darker rim, and the open shortcut across the ice as a flat
// blue-grey strip with round joins. Plain colours, no kit art. Laid once:
// ice never changes in a game. The view's destroy() disposes it with the
// rest of the scene.
import * as THREE from 'three';
import type { MapDef } from '../../sim';
import { PATH_WIDTH } from '../draw/map';
import { ICE_COLORS, shortcutLines } from '../draw/ice';

/** Heights above the ground, in sim px: over the painted patch (0.4), the rim under the sheet, the road over both. */
export const ICE_HEIGHTS = { rim: 0.7, sheet: 0.9, road: 1.1 } as const;

function flat(geometry: THREE.BufferGeometry, color: number, x: number, z: number, y: number): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  mesh.renderOrder = 2;
  return mesh;
}

/** The map's ice and open shortcut as one group; empty on a map without ice. */
export function iceGroup(map: MapDef): THREE.Group {
  const root = new THREE.Group();
  root.name = 'ice';
  if (!map.ice?.length) return root;
  for (const box of map.ice) {
    const cx = box.x + box.width / 2, cz = box.y + box.height / 2;
    root.add(flat(new THREE.PlaneGeometry(box.width, box.height), ICE_COLORS.rim, cx, cz, ICE_HEIGHTS.rim));
    root.add(flat(new THREE.PlaneGeometry(box.width - 6, box.height - 6), ICE_COLORS.sheet, cx, cz, ICE_HEIGHTS.sheet));
  }
  const width = PATH_WIDTH - 2;
  for (const line of shortcutLines(map)) {
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i];
      const w = Math.abs(b.x - a.x) + (a.y === b.y ? 0 : width), h = Math.abs(b.y - a.y) + (a.x === b.x ? 0 : width);
      root.add(flat(new THREE.PlaneGeometry(w, h), ICE_COLORS.road, (a.x + b.x) / 2, (a.y + b.y) / 2, ICE_HEIGHTS.road));
    }
    for (const joint of line.slice(1, -1)) root.add(flat(new THREE.CircleGeometry(width / 2, 16), ICE_COLORS.road, joint.x, joint.y, ICE_HEIGHTS.road));
  }
  return root;
}
