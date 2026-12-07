// Milestone 63: bloom and a colour grade over the finished picture, on the
// full setting only (?grade=0 turns them off for comparison). A device
// measured too slow loses them before anything else (world.ts). Made from three's own post-processing files: the scene is
// drawn to a target, its brightest parts are bloomed, and one small shader
// grades the result (a little more contrast and colour, warm lights, cool
// shadows, darker corners).
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

/** How strong each part is. The bloom takes only what is nearly white: fire, muzzle flashes, sunlit water and pale stone. */
export const GRADE = { bloom: 0.32, bloomRadius: 0.55, bloomThreshold: 0.82, contrast: 1.08, saturation: 1.14, vignette: 0.22 };

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uContrast: { value: GRADE.contrast },
    uSaturation: { value: GRADE.saturation },
    uVignette: { value: GRADE.vignette },
  },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uContrast; uniform float uSaturation; uniform float uVignette; varying vec2 vUv;
    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 c = texel.rgb;
      float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(luma), c, uSaturation);
      // Warm where it is light, cool where it is dark.
      c *= mix(vec3(0.96, 0.99, 1.06), vec3(1.05, 1.01, 0.94), smoothstep(0.05, 0.6, luma));
      c = (c - 0.18) * uContrast + 0.18;
      vec2 d = vUv - 0.5;
      c *= 1.0 - uVignette * smoothstep(0.25, 0.75, dot(d, d) * 2.0);
      gl_FragColor = vec4(max(c, 0.0), texel.a);
    }`,
};

/** The graded picture: render() in place of the renderer's own. */
export class Grade {
  private readonly composer: EffectComposer;

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    // Four samples, as the renderer's own antialiasing gives the ungraded picture.
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(renderer, target);
    this.composer.addPass(new RenderPass(scene, camera));
    this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), GRADE.bloom, GRADE.bloomRadius, GRADE.bloomThreshold));
    this.composer.addPass(new ShaderPass(GradeShader));
    this.composer.addPass(new OutputPass());
  }

  /** Follow the renderer's size and pixel density. */
  fit(width: number, height: number, ratio: number): void {
    this.composer.setPixelRatio(ratio);
    this.composer.setSize(width, height);
  }

  render(): void {
    this.composer.render();
  }

  dispose(): void {
    this.composer.dispose();
  }
}
