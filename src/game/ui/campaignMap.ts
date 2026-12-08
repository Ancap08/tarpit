import { ACT_THREE_LEVELS, LEVELS, levelMap, resolveMap, type CampaignProgress, type LevelDef, type MapDef } from '../../sim';
import { KEEP_FIRST_LEVEL, KEEP_LEVELS } from '../../sim/keepLevels';
import type { Rect } from '../input';

/** The board on a level's card. A Pass level shows the roads it opens; the others keep their whole board. */
export const cardBoard = (level: LevelDef): MapDef => level.map === 'pass' ? levelMap(level) : resolveMap(level.map);

export const ACT_ONE_LAST_LEVEL = 10;
export const ACT_TWO_LAST_LEVEL = LEVELS.length;
/** Milestone 73: Act Three is open to everyone. */
const publicLevels: readonly LevelDef[] = [...LEVELS, ...ACT_THREE_LEVELS];
const gatedLevels: readonly LevelDef[] = [...publicLevels, ...KEEP_LEVELS];
/** The first three acts are the campaign. `?act3=1` or owner mode (`actFour` here) adds the Old Keep after them. */
export const campaignLevels = (actFour: boolean): readonly LevelDef[] => actFour ? gatedLevels : publicLevels;
/** The level played after this one, in campaign order. The Keep's numbers do not follow on from Act Three's. */
export function nextLevelId(id: number, actFour: boolean): number | undefined {
  const levels = campaignLevels(actFour);
  const index = levels.findIndex(level => level.id === id);
  return index < 0 ? undefined : levels[index + 1]?.id;
}
export function campaignOpen(progress: CampaignProgress, id: number, actFour: boolean, owner = false): boolean {
  const levels = campaignLevels(actFour);
  const index = levels.findIndex(level => level.id === id);
  return index >= 0 && (owner || levels.slice(0, index).every(level => progress[level.id] !== undefined));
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

function nextUnwon(progress: CampaignProgress, actFour: boolean) {
  return campaignLevels(actFour).find(level => campaignOpen(progress, level.id, actFour) && progress[level.id] === undefined);
}

/** After the last win, the completed road opens at its final act. */
export function openingAct(progress: CampaignProgress, actFour = false): CampaignAct {
  return levelAct((nextUnwon(progress, actFour) ?? campaignLevels(actFour).at(-1)!).id);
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
export function campaignStops(portrait: boolean, progress: CampaignProgress, act: CampaignAct = openingAct(progress), actFour = false,
  ownerBests?: CampaignProgress): CampaignStop[] {
  const width = portrait ? 100 : 106;
  const height = portrait ? 86 : 72;
  const columns = portrait ? 2 : 5;
  const next = nextUnwon(progress, actFour);
  const crag = portrait
    ? [[113, 854], [324, 731], [167, 592], [330, 453], [240, 306]]
    : [[145, 371], [310, 322], [465, 275], [611, 214], [765, 158]];
  return campaignLevels(actFour).filter(level => levelAct(level.id) === act).map(({ id, feat }, index) => {
    const row = Math.floor(index / columns);
    const offset = index % columns;
    const column = row % 2 === 0 ? offset : columns - 1 - offset;
    const cx = act === 4 ? crag[index][0] : portrait ? 130 + column * 220 + (row % 2) * 18 : 150 + column * 165;
    const cy = act === 4 ? crag[index][1] : portrait ? 250 + row * 150 + column * 35 : 185 + row * 142 + (column % 2) * 27;
    return {
      id, open: !!ownerBests || campaignOpen(progress, id, actFour), stars: (ownerBests ?? progress)[id] ?? 0, feat: !!feat, next: id === next?.id,
      rect: { x: cx - width / 2, y: cy - height / 2, width, height },
    };
  });
}
