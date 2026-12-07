import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import type { GameEvent } from '../../sim';
import { LANDSCAPE } from '../layout';
import { SpecialEffects } from './specials';

/** A scene that only records where each label is put. */
function fakeScene() {
  const placed: { x: number; y: number }[] = [];
  const text = () => {
    const at = { x: 0, y: 0 };
    const label = {
      width: 60, height: 22,
      setOrigin: () => label, setDepth: () => label, setAlpha: () => label, setVisible: () => label, destroy: () => {},
      setPosition: (x: number, y: number) => { at.x = x; at.y = y; placed.push(at); return label; },
    };
    return label;
  };
  return { scene: { add: { text } } as unknown as Phaser.Scene, placed };
}

const hit = (x: number, y: number, radius: number): Extract<GameEvent, { kind: 'special' }> =>
  ({ kind: 'special', type: 'keg', x, y, radius, hits: 12 }) as Extract<GameEvent, { kind: 'special' }>;

describe('a Special\'s result label (milestone 63)', () => {
  it('in the flat look it stands on the point hit', () => {
    const { scene, placed } = fakeScene();
    new SpecialEffects(scene, true, LANDSCAPE, false, undefined, false).add(hit(480, 300, 80));
    const p = LANDSCAPE.toScreen({ x: 480, y: 300 });
    expect(placed[0].x).toBeCloseTo(p.x, 6);
    expect(placed[0].y).toBeCloseTo(p.y - 6, 6);
  });

  it('in the 3D look it goes above the blast by half the circle\'s width on the screen: clear of the middle, still by the circle', () => {
    const { scene, placed } = fakeScene();
    new SpecialEffects(scene, true, LANDSCAPE, false, undefined, true).add(hit(480, 300, 80));
    const p = LANDSCAPE.toScreen({ x: 480, y: 300 }), r = Math.abs(LANDSCAPE.toScreen({ x: 560, y: 300 }).x - p.x);
    expect(placed[0].x).toBeCloseTo(p.x, 6);
    expect(p.y - placed[0].y).toBeCloseTo(6 + r / 2, 6);
    expect(p.y - placed[0].y).toBeLessThan(r);
  });

  it('near the top of the map it is kept inside it', () => {
    const { scene, placed } = fakeScene();
    new SpecialEffects(scene, true, LANDSCAPE, false, undefined, true).add(hit(480, 10, 80));
    expect(placed[0].y).toBeGreaterThanOrEqual(LANDSCAPE.map.y + 22 + 24);
  });
});
