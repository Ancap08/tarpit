/* eslint-disable @typescript-eslint/no-explicit-any */
// Milestone 60: `three` ships no type declarations, and its declarations are
// a separate package (`@types/three`). Kyle approved one new dependency, so
// the spike declares only the classes it uses, loosely. If the 3D look is
// kept, replacing this file with the real declarations is a decision for
// Kyle (a second, development-only dependency).
declare module 'three' {
  class Loose {
    constructor(...args: any[]);
    [key: string]: any;
  }
  export class Object3D extends Loose {}
  export class Group extends Object3D {}
  export class Scene extends Object3D {}
  export class Mesh extends Object3D {}
  export class SkinnedMesh extends Mesh {}
  export class InstancedMesh extends Mesh {}
  export class PerspectiveCamera extends Object3D {}
  export class DirectionalLight extends Object3D {}
  export class HemisphereLight extends Object3D {}
  export class WebGLRenderer extends Loose {}
  export class Fog extends Loose {}
  export class Color extends Loose {}
  export class Vector3 extends Loose {}
  export class Matrix4 extends Loose {}
  export class Quaternion extends Loose {}
  export class Euler extends Loose {}
  export class BufferGeometry extends Loose {}
  export class PlaneGeometry extends BufferGeometry {}
  export class RingGeometry extends BufferGeometry {}
  export class CircleGeometry extends BufferGeometry {}
  export class Material extends Loose {}
  export class MeshStandardMaterial extends Material {}
  export class MeshLambertMaterial extends Material {}
  export class MeshBasicMaterial extends Material {}
  export class CanvasTexture extends Loose {}
  export class AnimationMixer extends Loose {}
  export class AnimationClip extends Loose {}
  export class AnimationAction extends Loose {}
  export const SRGBColorSpace: string;
  export const PCFShadowMap: number;
  export const RepeatWrapping: number;
  export const DoubleSide: number;
  export const LoopRepeat: number;
}

declare module 'three/examples/jsm/loaders/GLTFLoader.js' {
  import type { AnimationClip, Group } from 'three';
  export interface GLTF { scene: Group; animations: AnimationClip[] }
  export class GLTFLoader {
    loadAsync(url: string): Promise<GLTF>;
  }
}

declare module 'three/examples/jsm/utils/SkeletonUtils.js' {
  import type { Object3D } from 'three';
  export function clone<T extends Object3D>(source: T): T;
}
