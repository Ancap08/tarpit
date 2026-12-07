import { ACT_THREE_LEVELS, LEVELS, levelMap, resolveMap, unlockedLevel, type CampaignProgress, type LevelDef, type MapDef } from '../../sim';
import { KEEP_FIRST_LEVEL, KEEP_LEVELS } from '../../sim/keepLevels';
import type { Rect } from '../input';

/** The board on a level's card. A Pass level shows the roads it opens; the others keep their whole board. */
export const cardBoard = (level: LevelDef): MapDef => level.map === 'pass' ? levelMap(level) : resolveMap(level.map);

export const ACT_ONE_LAST_LEVEL = 10;
export const ACT_TWO_LAST_LEVEL = LEVELS.length;
const gatedLevels: readonly LevelDef[] = [...LEVELS, ...ACT_THREE_LEVELS, ...KEEP_LEVELS];
/** The switch adds Act Three and the Old Keep after it. Without it the campaign is the first two acts. */
export const campaignLevels = (actThree: boolean): readonly LevelDef[] => actThree ? gatedLevels : LEVELS;
/** The level played after this one, in campaign order. The Keep's numbers do not follow on from Act Three's. */
export function nextLevelId(id: number, actThree: boolean): number | undefined {
  const levels = campaignLevels(actThree);
  const index = levels.findIndex(level => level.id === id);
  return index < 0 ? undefined : levels[index + 1]?.id;
}
export function campaignOpen(progress: CampaignProgress, id: number, actThree: boolean, owner = false): boolean {
  if (!actThree) return owner ? Number.isInteger(id) && id >= 1 && id <= ACT_TWO_LAST_LEVEL : unlockedLevel(progress, id, ACT_TWO_LAST_LEVEL);
  const index = gatedLevels.findIndex(level => level.id === id);
  return index >= 0 && (owner || gatedLevels.slice(0, index).every(level => progress[level.id] !== undefined));
}
export type CampaignAct = 1 | 2 | 3 | 4;
export const CAMPAIGN_ACTS: readonly CampaignAct[] = [1, 2, 3, 4];

export function levelAct(id: number): CampaignAct {
  return id <= ACT_ONE_LAST_LEVEL ? 1 : id <= ACT_TWO_LAST_LEVEL ? 2 : id < KEEP_FIRST_LEVEL ? 3 : 4;
}

/** The first and last levels of an act in the gated campaign. */
export function actLevels(act: CampaignAct): readonly LevelDef[] {
  return gatedLevels.filter(level => levelAct(level.id) === act);
}

function nextUnwon(progress: CampaignProgress, actThree: boolean) {
  return campaignLevels(actThree).find(level => campaignOpen(progress, level.id, actThree) && progress[level.id] === undefined);
}

/** After the last win, the completed road opens at its final act. */
export function openingAct(progress: CampaignProgress, actThree = false): CampaignAct {
  return levelAct((nextUnwon(progress, actThree) ?? campaignLevels(actThree).at(-1)!).id);
}

export interface CampaignStop {
  id: number;
  open: boolean;
  stars: number;
  feat: boolean;
  next: boolean;
  rect: Rect;
}

// Follow the trail across one row and back along the next. Offset the middle
// stops so each stretch bends even before the trail turns at the end.
export function campaignStops(portrait: boolean, progress: CampaignProgress, act: CampaignAct = openingAct(progress), actThree = false,
  ownerBests?: CampaignProgress): CampaignStop[] {
  const width = portrait ? 100 : 106;
  const height = portrait ? 86 : 72;
  const columns = portrait ? 2 : 5;
  const next = nextUnwon(progress, actThree);
  const crag = portrait
    ? [[113, 854], [324, 731], [167, 592], [330, 453], [240, 306]]
    : [[145, 371], [310, 322], [465, 275], [611, 214], [765, 158]];
  return campaignLevels(actThree).filter(level => levelAct(level.id) === act).map(({ id, feat }, index) => {
    const row = Math.floor(index / columns);
    const offset = index % columns;
    const column = row % 2 === 0 ? offset : columns - 1 - offset;
    const cx = act === 4 ? crag[index][0] : portrait ? 130 + column * 220 + (row % 2) * 18 : 150 + column * 165;
    const cy = act === 4 ? crag[index][1] : portrait ? 250 + row * 150 + column * 35 : 185 + row * 142 + (column % 2) * 27;
    return {
      id, open: !!ownerBests || campaignOpen(progress, id, actThree), stars: (ownerBests ?? progress)[id] ?? 0, feat: !!feat, next: id === next?.id,
      rect: { x: cx - width / 2, y: cy - height / 2, width, height },
    };
  });
}
