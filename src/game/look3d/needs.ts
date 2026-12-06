// Which cast models a visit fetches: the towers the level
// offers with their shots, the enemies its waves send, and the upgrade marks
// when it allows an upgrade. The board's scenery kit is fetched beside them
// (assets.ts); nothing else is downloaded.
import type { LevelDef } from '../../sim';
import { ENEMY_KINDS, MACHINE_KINDS, SHOT_KINDS, TOWER_KINDS, UPGRADE_MARKS, type ModelName } from './tables';

export function modelsFor(level: Pick<LevelDef, 'allowedTowers' | 'maxTowerLevel' | 'waves'>): ModelName[] {
  const names = new Set<ModelName>();
  for (const type of level.allowedTowers) {
    const figure = TOWER_KINDS[type], machine = MACHINE_KINDS[type];
    if (figure) names.add(figure.model);
    if (machine) names.add(machine.model).add(SHOT_KINDS[machine.shot].model);
  }
  for (const wave of level.waves) {
    for (const group of wave.groups) {
      const kind = ENEMY_KINDS[group.type];
      if (kind) names.add(kind.model);
    }
  }
  if (level.maxTowerLevel >= 2 && level.allowedTowers.length) names.add(UPGRADE_MARKS.model);
  return [...names].sort();
}
