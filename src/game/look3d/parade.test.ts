import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ENEMY_STATS, type EnemyType } from '../../sim';
import { clipSeconds } from './glb';
import { modelsFor } from './needs';
import { paradeLevel } from './paradeScenario';
import { ENEMY_KINDS, FIGURE_SIZE } from './tables';

const FILES: Partial<Record<string, string>> = { goblin: 'goblin.glb' };
const kinds = Object.entries(ENEMY_KINDS) as [EnemyType, NonNullable<typeof ENEMY_KINDS[EnemyType]>][];

describe('the enemies the 3D look draws (milestone 63)', () => {
  it.each(kinds)('%s: its model has the clips it plays, at the Goblin\'s scale', (type, kind) => {
    const clips = clipSeconds(readFileSync(new URL(`../../../assets/art-3d/${FILES[kind.model] ?? `${kind.model}.glb`}`, import.meta.url)));
    for (const name of Object.values(kind.clips)) expect(clips.has(name), `${type} ${name}`).toBe(true);
    expect(kind.scale).toBeCloseTo(30 * FIGURE_SIZE);
    // The flinch is played in the time the clip was made for (within a tick or two).
    expect(Math.abs(kind.hitTicks - clips.get(kind.clips.hit)! * 60)).toBeLessThanOrEqual(2);
    // Only an enemy that flies in the sim is drawn in the air.
    expect(kind.altitude > 0).toBe(ENEMY_STATS[type].flying);
    expect(kind.top).toBeGreaterThan(kind.chest);
  });

  it('the every-enemy scenario sends each of them in every wave, and fetches each one\'s model', () => {
    const level = paradeLevel('meadow');
    for (const wave of level.waves) expect(wave.groups.map((group) => group.type).sort()).toEqual(kinds.map(([type]) => type).sort());
    for (const [, kind] of kinds) expect(modelsFor(level)).toContain(kind.model);
  });
});
