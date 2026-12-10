import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ENEMY_STATS, type EnemyType } from '../../sim';
import { clipSeconds } from './glb';
import { modelsFor } from './needs';
import { paradeLevel } from './paradeScenario';
import { ramModel } from './ram';
import { ENEMY_KINDS, FIGURE_SIZE } from './tables';

const FILES: Partial<Record<string, string>> = { goblin: 'goblin.glb' };
// The ram (step T3) is built in code, not read from a file (ram.ts), and only a siege level sends it: not the parade.
const kinds = (Object.entries(ENEMY_KINDS) as [EnemyType, NonNullable<typeof ENEMY_KINDS[EnemyType]>][]).filter(([type]) => type !== 'ram');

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

  it('ram: built in code at the Goblin\'s scale, with no clips, rolling on the ground', () => {
    const kind = ENEMY_KINDS.ram!;
    expect(kind.model).toBe('ram');
    expect(kind.scale).toBeCloseTo(30 * FIGURE_SIZE);
    expect([kind.altitude, kind.spread, ENEMY_STATS.ram.flying]).toEqual([0, 0, false]);
    expect(kind.top).toBeGreaterThan(kind.chest);
    const model = ramModel();
    expect(model.clips.size).toBe(0);
    const names = new Set<string>();
    model.scene.traverse((node) => void names.add(node.name));
    expect([...names].sort()).toEqual(['bed', 'head', 'log', 'post', 'ram', 'roof', 'wheel']);
  });

  it('the every-enemy scenario sends each of them, a boss only in its own late wave, and fetches each one\'s model', () => {
    const level = paradeLevel('meadow');
    const sent = level.waves.map((wave) => wave.groups.map((group) => group.type));
    const small: EnemyType[] = kinds.map(([type]) => type).filter((type) => type !== 'boss' && type !== 'grumblemaw').sort();
    expect(sent.map((types) => types.filter((type) => small.includes(type)).sort())).toEqual([small, small, small, small]);
    expect(sent.map((types) => types.includes('boss'))).toEqual([false, false, true, false]);
    expect(sent.map((types) => types.includes('grumblemaw'))).toEqual([false, false, false, true]);
    for (const [, kind] of kinds) expect(modelsFor(level)).toContain(kind.model);
  });
});
