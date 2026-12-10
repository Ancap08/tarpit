// Citadel step C6: level 31's water, glow and spray (ambience.ts). What the
// light setting and the automatic step down shed, in the scope's order; where
// the stream, the piers and the fall stand against the relief; and how the
// flames are found in the art (one in each coal disc). The meshes themselves
// are drawn and checked in the browser (e2e/look3d-citadel-art.spec.ts).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CELL, CITADEL, CITADEL_PATH } from '../../../sim';
import { BANKS, coalsOf, FALL, FALL_FOOT, GROUPS, groupsOff, PIERS, SHEDS, shedOf, SURFACE } from './ambience';
import { DEEP, heightAt, RAVINE } from './relief';

describe('what the light setting and the automatic step down shed', () => {
  it('sheds spray, then the foam\'s motion, then the flicker, in that order (the scope)', () => {
    expect(SHEDS).toEqual(['spray', 'foam', 'flicker']);
    expect(shedOf('full', 0)).toEqual([]);
    expect(shedOf('light', 0)).toEqual(['spray']);
    expect(shedOf('light', 1)).toEqual(['spray', 'foam']);
    expect(shedOf('light', 2)).toEqual(['spray', 'foam', 'flicker']);
    expect(shedOf('light', 9)).toEqual(['spray', 'foam', 'flicker']);
  });

  it('sheds nothing on the full setting, however many steps are asked', () => {
    expect(shedOf('full', 3)).toEqual([]);
  });
});

describe('the ?fxoff= test switch', () => {
  it('names groups by the page\'s query; nothing by default; unknown names are ignored', () => {
    expect([...groupsOff('?test=1')]).toEqual([]);
    expect([...groupsOff('?perf=1&fxoff=patches,spray,smoke')]).toEqual(['spray', 'patches']);
    expect([...groupsOff('?fxoff=all')]).toEqual([...GROUPS]);
  });
});

describe('where the water stands', () => {
  it('the stream lies on the ravine\'s floor, inside it', () => {
    expect(BANKS[0]).toBeGreaterThan(RAVINE[0]);
    expect(BANKS[1]).toBeLessThan(RAVINE[1]);
    expect(SURFACE).toBeGreaterThan(DEEP);
    expect(SURFACE).toBeLessThan(DEEP + 2);
  });

  it('the piers stand where the art has them (relief31.py): at x + y = 737 and 675, in the stream', () => {
    expect(PIERS.map((p) => Math.round(p.x + p.y))).toEqual([737, 675]);
    for (const p of PIERS) {
      expect(p.x + p.y).toBeGreaterThan(BANKS[0]);
      expect(p.x + p.y).toBeLessThan(BANKS[1]);
    }
  });

  it('the fall leaves the wall\'s foot over the plateau\'s cliff and lands in the stream', () => {
    // Its lip is at the ravine's edge, just below the plateau; its foot over the ravine's floor, between the banks.
    expect(FALL.lip.x + FALL.lip.y).toBeGreaterThanOrEqual(RAVINE[0]);
    expect(FALL.lip.x + FALL.lip.y).toBeLessThan(RAVINE[0] + 30);
    expect(FALL.top).toBeLessThan(48);
    expect(heightAt(FALL_FOOT.x, FALL_FOOT.y)).toBe(DEEP);
    expect(FALL_FOOT.x + FALL_FOOT.y).toBeGreaterThan(BANKS[0]);
    expect(FALL_FOOT.x + FALL_FOOT.y).toBeLessThan(BANKS[1]);
  });

  it('the fall is two cells or more from every build cell and from the road', () => {
    for (const cell of CITADEL.buildSites!) {
      const cx = (cell.col + 0.5) * CELL, cy = (cell.row + 0.5) * CELL;
      for (const p of [FALL.lip, FALL_FOOT]) expect(Math.hypot(p.x - cx, p.y - cy), `cell ${cell.col},${cell.row}`).toBeGreaterThan(2 * CELL);
    }
    let nearest = Infinity;
    for (let i = 1; i < CITADEL_PATH.length; i++) {
      const a = CITADEL_PATH[i - 1], b = CITADEL_PATH[i];
      for (let k = 0; k <= 40; k++) {
        const x = a.x + ((b.x - a.x) * k) / 40, y = a.y + ((b.y - a.y) * k) / 40;
        for (const p of [FALL.lip, FALL_FOOT]) nearest = Math.min(nearest, Math.hypot(p.x - x, p.y - y));
      }
    }
    expect(nearest).toBeGreaterThan(2 * CELL);
  });
});

describe('the flames are found in the art', () => {
  /** A flat eight-sided disc at (x, y, z), radius r, its corners in the order the kit's Brazier stores them (opposite sides early). */
  function disc(x: number, y: number, z: number, r: number): number[] {
    const out = [];
    for (const k of [6, 1, 7, 3, 5, 2, 0, 4]) out.push(x + Math.cos((k / 8) * Math.PI * 2) * r, y, z + Math.sin((k / 8) * Math.PI * 2) * r);
    return out;
  }
  function piece(positions: number[], colours: number[][]): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colours.flatMap((c) => c.map((v) => v / 255)), 3));
    return g;
  }
  const COAL = [6, 5, 4], IRON = [40, 40, 44];

  it('one flame to a brazier\'s coal disc (the first build found two: the disc is wider than the gap it allowed)', () => {
    const coals = coalsOf(piece(disc(0, 0.37, 0, 0.29), Array(8).fill(COAL)));
    expect(coals).toHaveLength(1);
    expect(coals[0].x).toBeCloseTo(0);
    expect(coals[0].y).toBeCloseTo(0.37);
  });

  it('two flames to a gatehouse\'s two cressets, and none for other colours', () => {
    const positions = [...disc(-1.31, 1.69, -1.39, 0.29), ...disc(1.31, 1.69, -1.39, 0.29), ...disc(0, 0.2, 0, 0.3)];
    const coals = coalsOf(piece(positions, [...Array(16).fill(COAL), ...Array(8).fill(IRON)]));
    expect(coals.map((c) => Math.round(c.x * 100) / 100).sort((a, b) => a - b)).toEqual([-1.31, 1.31]);
  });
});
