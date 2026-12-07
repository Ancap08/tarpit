// Milestone 61a: the camera that draws. It is built from the same numbers as
// BoardCamera (camera.ts), which places every tap, panel and health bar;
// lens.test.ts projects the board through both and fails if they part.
import { PerspectiveCamera } from 'three';
import type { Rect } from '../../sim';
import type { Layout3d } from './camera';

const NEAR = 60;
const FAR = 9000;

/**
 * The three.js camera for a layout. Its full picture is the layout's map
 * box; where the 3D canvas covers more of the page than that (`scene`), the
 * frustum is widened by a view offset, so the board stays where the map box
 * says it is. `shown` is that part when it is not the layout's own scene
 * box (the full-bleed study widens it, camera.ts).
 */
export function drawingCamera(layout: Layout3d, shown: Rect = layout.scene): PerspectiveCamera {
  const { spec, view } = layout.camera;
  const camera = new PerspectiveCamera(spec.fov, view.width / view.height, NEAR, FAR);
  camera.position.set(spec.position.x, spec.position.y, spec.position.z);
  camera.lookAt(spec.target.x, spec.target.y, spec.target.z);
  const scene = shown;
  if (scene.x !== view.x || scene.y !== view.y || scene.width !== view.width || scene.height !== view.height) {
    camera.setViewOffset(view.width, view.height, scene.x - view.x, scene.y - view.y, scene.width, scene.height);
  }
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  return camera;
}
