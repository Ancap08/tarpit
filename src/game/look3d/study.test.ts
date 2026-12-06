import { describe, expect, it } from 'vitest';
import { modelsFor } from './needs';
import { SPIKE_LEVEL } from './scenario';
import { applyStudy, NO_STUDY, parseStudy } from './study';
import { ENEMY_KINDS, TOWER_KINDS, type EnemyKind, type TowerKind } from './tables';

const tables = () => ({
  towers: structuredClone(TOWER_KINDS) as Record<string, TowerKind>,
  enemies: structuredClone(ENEMY_KINDS) as Record<string, EnemyKind>,
});

describe('the figure study switches', () => {
  it('reads figure and scale from the query', () => {
    expect(parseStudy('?look=3d&figure=realistic&scale=1.4')).toEqual({ figure: 'realistic', scale: 1.4 });
    expect(parseStudy('?look=3d&scale=1.6')).toEqual({ figure: 'stylised', scale: 1.6 });
  });

  it.each(['?look=3d', '?figure=photo&scale=3', '?figure=&scale=abc', '?scale=1.5', '?scale=0'])('%s is the look as it was', (search) => {
    expect(parseStudy(search)).toEqual(NO_STUDY);
  });

  it('changes nothing by default', () => {
    const { towers, enemies } = tables();
    applyStudy(NO_STUDY, towers, enemies);
    expect(enemies).toEqual(ENEMY_KINDS);
    for (const [type, kind] of Object.entries(towers)) expect(kind).toEqual({ ...TOWER_KINDS[type as 'longbow'], standScale: kind.scale });
  });

  it.each([1.2, 1.4, 1.6])('at %s every figure is that much larger, on a stand that is not', (scale) => {
    const { towers, enemies } = tables();
    applyStudy({ figure: 'stylised', scale }, towers, enemies);
    for (const [type, kind] of Object.entries(towers)) {
      const was = TOWER_KINDS[type as 'longbow']!;
      expect(kind.scale).toBeCloseTo(was.scale * scale);
      expect(kind.standScale).toBe(was.scale);
      // The feet stay on the stand's top.
      expect(kind.lift * kind.scale).toBeCloseTo(was.lift * was.scale);
    }
    for (const [type, kind] of Object.entries(enemies)) expect(kind.scale).toBeCloseTo(ENEMY_KINDS[type as 'goblin']!.scale * scale);
  });

  it('realistic swaps the archer for its realistic model and nothing else', () => {
    const { towers, enemies } = tables();
    applyStudy({ figure: 'realistic', scale: 1 }, towers, enemies);
    expect(towers.longbow.model).toBe('archerRealistic');
    expect({ ...towers.longbow, model: 'archer' }).toEqual({ ...TOWER_KINDS.longbow, standScale: TOWER_KINDS.longbow!.scale });
    expect(enemies).toEqual(ENEMY_KINDS);
  });

  it('a visit fetches the archer its tables draw, not both', () => {
    const { towers, enemies } = tables();
    expect(modelsFor(SPIKE_LEVEL)).toEqual(['archer', 'goblin', 'meadowKit', 'towerPots']);
    applyStudy({ figure: 'realistic', scale: 1.4 }, towers, enemies);
    expect(towers.longbow.model).toBe('archerRealistic');
  });
});
