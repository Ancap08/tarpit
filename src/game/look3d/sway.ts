// Milestone 63: wind. One uniform, moved on by the sim's ticks (view.ts), so
// a paused game stands still and a stepped test is the same every run. A
// material made to sway bends in the vertex shader: nothing is redrawn, no
// matrix is rewritten, and the sun's shadow of it stays where it was.
import type { Material } from 'three';

/** The wind's phase, shared by everything that sways. */
export const WIND = { value: 0 };
/** Phase gained each tick: a slow breath, about five seconds a cycle. */
export const WIND_PER_TICK = 0.021;

/**
 * Make a material sway: a point at the top of the model (`top`, in model
 * units) leans up to `lean` model units, less the nearer the ground, each
 * instance out of step with its neighbours by where it stands.
 */
export function sways(material: Material, top: number, lean: number): void {
  const reach = (lean / (top * top)).toFixed(6);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = WIND;
    shader.vertexShader = `uniform float uWind;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 swayAt = instanceMatrix[3].xyz;
      #else
        vec3 swayAt = modelMatrix[3].xyz;
      #endif
      float swayLift = max(position.y, 0.0);
      float swayPhase = uWind + swayAt.x * 0.013 + swayAt.z * 0.017;
      float swayBend = swayLift * swayLift * ${reach};
      transformed.x += (sin(swayPhase) + 0.35 * sin(swayPhase * 2.7 + 1.3)) * swayBend;
      transformed.z += cos(swayPhase * 0.8) * swayBend * 0.6;`);
  };
  material.customProgramCacheKey = () => `sway ${reach}`;
}
