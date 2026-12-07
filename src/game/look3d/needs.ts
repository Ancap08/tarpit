// Which cast models a visit fetches: the towers the level
// offers with their shots, the enemies its waves send, the Guards and the
// Barricade when it allows them, and the upgrade marks
// when it allows an upgrade, and the town's pieces always. The board's scenery kit is fetched beside them
// (assets.ts); nothing else is downloaded.
import type { LevelDef } from '../../sim';
import { BARRIER_KIND, ENEMY_KINDS, GUARD_KIND, MACHINE_KINDS, SHOT_KINDS, TOWER_KINDS, TOWN_KIND, UPGRADE_MARKS, type ModelName } from './tables';

export function modelsFor(level: Pick<LevelDef, 'allowedTowers' | 'maxTowerLevel' | 'waves'> & Partial<Pick<LevelDef, 'allowedSpecials'>>): ModelName[] {
  // Every board ends at the town: its flag, its people and its sacks.
  const names = new Set<ModelName>([TOWN_KIND.model]);
  for (const type of level.allowedTowers) {
    const figure = TOWER_KINDS[type], machine = MACHINE_KINDS[type];
    if (figure) names.add(figure.model);
    if (machine) names.add(machine.model).add(SHOT_KINDS[machine.shot].model);
    if (machine?.crew) names.add(machine.crew.model);
  }
  for (const wave of level.waves) {
    for (const group of wave.groups) {
      const kind = ENEMY_KINDS[group.type];
      if (kind) names.add(kind.model);
    }
  }
  if (level.allowedSpecials?.includes('guards')) names.add(GUARD_KIND.model);
  if (level.allowedSpecials?.includes('barricade')) names.add(BARRIER_KIND.model);
  if (level.maxTowerLevel >= 2 && level.allowedTowers.length) names.add(UPGRADE_MARKS.model);
  return [...names].sort();
}
