import { ACT_THREE_LEVELS, LEVELS, levelMap, resolveMap, type CampaignProgress, type LevelDef, type MapDef } from '../../sim';
import { KEEP_FIRST_LEVEL, KEEP_LEVELS } from '../../sim/keepLevels';
import { CHAPTERS, chapterBoard, chapterBoards, type Chapter } from '../../sim/chapters';
import { CAMPAIGN_TEXT, CHAPTER_TEXT } from '../names';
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
// The local road includes stops which use their own simulations, never a
// placeholder LevelDef. The title cards and owner's tips use campaignLevels.
export type CampaignAccess = boolean | 'preview';
export type CampaignAct = 1 | 2 | 3 | 4 | Chapter['act'];
export const CAMPAIGN_ACTS = [1, 2, 3, 4] as const;
const previewActs = [...CAMPAIGN_ACTS, ...CHAPTERS.map(chapter => chapter.act)];
const previewRoad = [...gatedLevels, ...chapterBoards];
export const campaignActs = (access: CampaignAccess) =>
  access === 'preview' ? previewActs : access ? CAMPAIGN_ACTS : CAMPAIGN_ACTS.slice(0, 3);
const road = (access: CampaignAccess): readonly Pick<LevelDef, 'id' | 'feat'>[] =>
  access === 'preview' ? previewRoad : campaignLevels(access);

export function levelAct(id: number): CampaignAct {
  return chapterBoard(id)?.act ?? (id <= ACT_ONE_LAST_LEVEL ? 1 : id <= ACT_TWO_LAST_LEVEL ? 2 : id < KEEP_FIRST_LEVEL ? 3 : 4);
}

export function actLevels(act: CampaignAct) {
  return previewRoad.filter(level => levelAct(level.id) === act);
}

export function nextLevelId(id: number, access: CampaignAccess): number | undefined {
  const levels = road(access);
  const index = levels.findIndex(level => level.id === id);
  return index < 0 ? undefined : levels[index + 1]?.id;
}

export function campaignOpen(progress: CampaignProgress, id: number, access: CampaignAccess, owner = false): boolean {
  const levels = road(access);
  const index = levels.findIndex(level => level.id === id);
  return index >= 0 && (owner || levels.slice(0, index).every(level => progress[level.id] !== undefined));
}

function nextUnwon(progress: CampaignProgress, access: CampaignAccess) {
  return road(access).find(level => progress[level.id] === undefined);
}

export function openingAct(progress: CampaignProgress, access: CampaignAccess = false): CampaignAct {
  return levelAct((nextUnwon(progress, access) ?? road(access).at(-1)!).id);
}

export function actText(act: CampaignAct) {
  const chapter = CHAPTERS.find(entry => entry.act === act);
  return chapter ? CHAPTER_TEXT[chapter.set] : {
    name: [CAMPAIGN_TEXT.actOne, CAMPAIGN_TEXT.actTwo, CAMPAIGN_TEXT.actThree, CAMPAIGN_TEXT.actFour][act - 1],
    tab: CAMPAIGN_TEXT.actTabs[act - 1],
    goal: act > 1 ? CAMPAIGN_TEXT.featStar : '',
  };
}

/** Slide the strip on phones to keep four full-size targets, with neighbours on both sides. */
export function mapTabs(actsOpen: readonly boolean[], act: CampaignAct, portrait: boolean) {
  const first = portrait ? Math.max(0, Math.min(act - 2, actsOpen.length - 4)) : 0;
  return actsOpen.slice(first, portrait ? first + 4 : undefined).map((open, i) => {
    const target = (first + i + 1) as CampaignAct;
    return { target, open, label: actText(target).tab };
  });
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
export function campaignStops(portrait: boolean, progress: CampaignProgress, act: CampaignAct = openingAct(progress), access: CampaignAccess = false,
  ownerBests?: CampaignProgress): CampaignStop[] {
  const width = portrait ? 100 : 106;
  const height = portrait ? 86 : 72;
  const columns = portrait ? 2 : 5;
  const next = nextUnwon(progress, access);
  const crag = portrait
    ? [[113, 854], [324, 731], [167, 592], [330, 453], [240, 306]]
    : [[145, 371], [310, 322], [465, 275], [611, 214], [765, 158]];
  return road(access).filter(level => levelAct(level.id) === act).map(({ id, feat }, index) => {
    const row = Math.floor(index / columns);
    const offset = index % columns;
    const column = row % 2 === 0 ? offset : columns - 1 - offset;
    const cx = act === 4 ? crag[index][0] : portrait ? 130 + column * 220 + (row % 2) * 18 : 150 + column * 165;
    const cy = act === 4 ? crag[index][1] : portrait ? 250 + row * 150 + column * 35 : 185 + row * 142 + (column % 2) * 27;
    return {
      id, open: !!ownerBests || campaignOpen(progress, id, access), stars: (ownerBests ?? progress)[id] ?? 0, feat: !!feat, next: id === next?.id,
      rect: { x: cx - width / 2, y: cy - height / 2, width, height },
    };
  });
}
