// Mud Season, step 1: the 3D look lays the mud on the road over each stretch,
// following the ground's height, and nothing on a board without mud.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { levelMap, MAPS, MUD_LEVELS } from '../../sim';
import { Mire } from './mire';

describe('the 3D mud', () => {
  it('lays a ribbon, two ruts and a pad per point for each stretch of level 96', () => {
    const mire = new Mire(levelMap(MUD_LEVELS[0]), () => 0);
    // Two stretches of two points each: (1 ribbon + 2 ruts + 2 pads) x 2.
    expect(mire.root.children).toHaveLength(10);
    const box = new THREE.Box3().setFromObject(mire.root);
    // Meadow's top lane (x 160..420 at y 96) and bottom lane (x 420..680 at y 384), 30 px wide, padded at the ends.
    expect([box.min.x, box.max.x, box.min.z, box.max.z]).toEqual([145, 695, 81, 399]);
    expect(box.min.y).toBeGreaterThan(0);
  });

  it('follows the ground: raised ground lifts the mud with it', () => {
    const flat = new THREE.Box3().setFromObject(new Mire(levelMap(MUD_LEVELS[0]), () => 0).root);
    const raised = new THREE.Box3().setFromObject(new Mire(levelMap(MUD_LEVELS[0]), () => 20).root);
    expect(raised.min.y - flat.min.y).toBeCloseTo(20, 5);
  });

  it('lays nothing without mud', () => {
    expect(new Mire(MAPS.meadow, () => 0).root.children).toHaveLength(0);
  });
});
