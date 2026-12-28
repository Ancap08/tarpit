import { ACT_THREE_LEVELS, LEVELS, OPTIONAL_STOPS, isOptionalStopId, levelMap, optionalStop, optionalStopOpen, resolveMap, type CampaignProgress, type LevelDef, type MapDef, type OptionalStop } from '../../sim';
import { KEEP_FIRST_LEVEL, KEEP_LEVELS } from '../../sim/keepLevels';
import { CHAPTERS, chapterBoard, chapterBoards, type Chapter } from '../../sim/chapters';
import { BRIDGE_LEVELS } from '../../sim/bridgeLevels';
import { POWDER_LEVELS, CART_LEVELS, FOUNDRY_LEVELS, KITE_LEVELS, BELL_LEVELS, PALACE_LEVELS } from '../../sim/realmLevels';
import { BEACON_LEVELS } from '../../sim/beaconLevels';
import { WRECK_LEVELS } from '../../sim/wreckLevels';
import { SALT_LEVELS } from '../../sim/saltLevels';
import { HARVEST_LEVELS } from '../../sim/harvestLevels';
import { MARSH_LEVELS } from '../../sim/marshLevels';
import { MUD_LEVELS } from '../../sim/mudLevels';
import { WINTER_LEVELS } from '../../sim/winterLevels';
import { WOOD_LEVELS } from '../../sim/woodLevels';
import { CAMPAIGN_TEXT, CHAPTER_TEXT } from '../names';
import type { Rect } from '../input';

/** The board on a level's card. A Pass level shows the roads it opens, a wooded board its trees; the others keep their whole board. */
export const cardBoard = (level: LevelDef): MapDef => level.map === 'pass' || level.board ? levelMap(level) : resolveMap(level.map);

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
/** Act 8, the wood (levels from 66): ordinary levels, after the board pages, on the private road only. */
export const WOOD_ACT = 8;
/** Act 9, Hard Winter (levels 76 to 85), after the wood. */
export const WINTER_ACT = 9;
/** Act 10, The Marsh Causeway (levels 86 to 95), after Hard Winter. */
export const MARSH_ACT = 10;
/** Act 11, Mud Season (levels 96 to 105), after the marsh. */
export const MUD_ACT = 11;
/** Act 12, The Toll-Bridge Town (levels 106 to 115), after Mud Season. */
export const BRIDGE_ACT = 12;
/** Act 13, Harvest Fires (levels 116 to 125), after the toll-bridge town. */
export const HARVEST_ACT = 13;
/**
 * The ordinary chapters after the board pages, on the private road only, in
 * level order (docs/SCOPE-v5.md, "Joining the chapters to the road"). Each is
 * its own act and map sheet; `set` names its words (CHAPTER_TEXT) and its
 * owner link, `?owner=1&chapter=<set>`.
 */
export const ROAD_CHAPTERS = [
  { act: WOOD_ACT, set: 'wood', levels: WOOD_LEVELS },
  { act: WINTER_ACT, set: 'winter', levels: WINTER_LEVELS },
  { act: MARSH_ACT, set: 'marsh', levels: MARSH_LEVELS },
  { act: MUD_ACT, set: 'mud', levels: MUD_LEVELS },
  { act: BRIDGE_ACT, set: 'bridge', levels: BRIDGE_LEVELS },
  { act: HARVEST_ACT, set: 'harvest', levels: HARVEST_LEVELS },
  { act: 14, set: 'salt', levels: SALT_LEVELS },
  { act: 15, set: 'wreck', levels: WRECK_LEVELS },
  { act: 16, set: 'beacon', levels: BEACON_LEVELS },
  { act: 17, set: 'powder', levels: POWDER_LEVELS },
  { act: 18, set: 'cart', levels: CART_LEVELS },
  { act: 19, set: 'foundry', levels: FOUNDRY_LEVELS },
  { act: 20, set: 'kite', levels: KITE_LEVELS },
  { act: 21, set: 'bell', levels: BELL_LEVELS },
  { act: 22, set: 'palace', levels: PALACE_LEVELS },
] as const;
export type RoadChapter = (typeof ROAD_CHAPTERS)[number];
export type CampaignAct = 1 | 2 | 3 | 4 | Chapter['act'] | RoadChapter['act'];
export const CAMPAIGN_ACTS = [1, 2, 3, 4] as const;
const roadChapterLevels: readonly LevelDef[] = ROAD_CHAPTERS.flatMap(chapter => chapter.levels);
const previewActs: readonly CampaignAct[] = [...CAMPAIGN_ACTS, ...CHAPTERS.map(chapter => chapter.act), ...ROAD_CHAPTERS.map(chapter => chapter.act)];
const previewRoad = [...gatedLevels, ...chapterBoards, ...roadChapterLevels];
/** The levels a card can open: the campaign's, and on the private road the ordinary chapters' too (the board pages have none). */
export const cardLevels = (access: CampaignAccess): readonly LevelDef[] =>
  access === 'preview' ? [...gatedLevels, ...roadChapterLevels] : campaignLevels(access);
export const campaignActs = (access: CampaignAccess) =>
  access === 'preview' ? previewActs : access ? CAMPAIGN_ACTS : CAMPAIGN_ACTS.slice(0, 3);
type RoadStop = Pick<LevelDef, 'id' | 'feat'>;
/** The main road only: an optional stop (IDs 1001 to 1999, step S) is never one of its stops. */
export const mainRoad = <T extends { id: number }>(levels: readonly T[]): T[] => levels.filter(level => !isOptionalStopId(level.id));
const roads = { preview: mainRoad(previewRoad), gated: mainRoad(gatedLevels), public: mainRoad(publicLevels) };
/** The road for `access`; `levels` stands in for its level list (tests pass one that holds an optional ID), filtered the same way. */
const road = (access: CampaignAccess, levels?: readonly RoadStop[]): readonly RoadStop[] =>
  levels ? mainRoad(levels) : access === 'preview' ? roads.preview : access ? roads.gated : roads.public;

export function levelAct(id: number): CampaignAct {
  // An ordinary chapter holds every id from its first level up to the next chapter's.
  const road = ROAD_CHAPTERS.filter(chapter => id >= chapter.levels[0].id).at(-1);
  if (road) return road.act;
  return chapterBoard(id)?.act ?? (id <= ACT_ONE_LAST_LEVEL ? 1 : id <= ACT_TWO_LAST_LEVEL ? 2 : id < KEEP_FIRST_LEVEL ? 3 : 4);
}

/** The levels on a map sheet: never an optional stop. `levels` stands in for the private road's list (tests). */
export function actLevels<T extends { id: number } = (typeof previewRoad)[number]>(act: CampaignAct, levels: readonly T[] = previewRoad as unknown as readonly T[]): T[] {
  return mainRoad(levels).filter(level => levelAct(level.id) === act);
}

/** The main-road stop after `id`: never an optional stop, and none after one (its player goes back to the map). */
export function nextLevelId(id: number, access: CampaignAccess, list?: readonly RoadStop[]): number | undefined {
  const levels = road(access, list);
  const index = levels.findIndex(level => level.id === id);
  return index < 0 ? undefined : levels[index + 1]?.id;
}

/**
 * Whether stop `id` can be played. A main-road stop needs a pass of every
 * earlier main-road stop. An optional stop that this build knows (`stops`)
 * needs only a pass of the main level that opens it, on this road; its own
 * result opens nothing. An optional ID this build does not know stays shut.
 */
export function campaignOpen(progress: CampaignProgress, id: number, access: CampaignAccess, owner = false,
  stops: readonly OptionalStop[] = OPTIONAL_STOPS, list?: readonly RoadStop[]): boolean {
  if (isOptionalStopId(id)) {
    const stop = optionalStop(id, stops);
    return !!stop && road(access, list).some(level => level.id === stop.openedBy) && optionalStopOpen(progress, stop, owner);
  }
  const levels = road(access, list);
  const index = levels.findIndex(level => level.id === id);
  return index >= 0 && (owner || levels.slice(0, index).every(level => progress[level.id] !== undefined));
}

/** The first unpassed main-road stop; optional stops never count. */
function nextUnwon(progress: CampaignProgress, access: CampaignAccess, list?: readonly RoadStop[]) {
  return road(access, list).find(level => progress[level.id] === undefined);
}

export function openingAct(progress: CampaignProgress, access: CampaignAccess = false, list?: readonly RoadStop[]): CampaignAct {
  return levelAct((nextUnwon(progress, access, list) ?? road(access, list).at(-1)!).id);
}

export function actText(act: CampaignAct) {
  const chapter = CHAPTERS.find(entry => entry.act === act);
  // The chapters' words reach only the development server and the private build (the release's JavaScript leaves them out).
  const preview = true;
  const road = ROAD_CHAPTERS.find(entry => entry.act === act);
  if (preview && road) return CHAPTER_TEXT[road.set];
  return chapter && preview ? CHAPTER_TEXT[chapter.set] : {
    name: [CAMPAIGN_TEXT.actOne, CAMPAIGN_TEXT.actTwo, CAMPAIGN_TEXT.actThree, CAMPAIGN_TEXT.actFour][act - 1],
    tab: CAMPAIGN_TEXT.actTabs[act - 1],
    goal: act > 1 ? CAMPAIGN_TEXT.featStar : '',
  };
}

/**
 * Slide the strip on phones to keep four full-size targets, with neighbours on both sides. Landscape shows up to
 * eight acts (the release and the wood show all theirs); past eight (the private road's joined chapters) it slides
 * the same way, so its tabs keep the wood's size and tap targets.
 */
export function mapTabs(actsOpen: readonly boolean[], act: CampaignAct, portrait: boolean) {
  const shown = portrait ? 4 : 8;
  const first = Math.max(0, Math.min(act - 2, actsOpen.length - shown));
  return actsOpen.slice(first, first + shown).map((open, i) => {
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
  ownerBests?: CampaignProgress, list?: readonly RoadStop[]): CampaignStop[] {
  const width = portrait ? 100 : 106;
  const height = portrait ? 86 : 72;
  const columns = portrait ? 2 : 5;
  const next = nextUnwon(progress, access, list);
  const crag = portrait
    ? [[113, 854], [324, 731], [167, 592], [330, 453], [240, 306]]
    : [[145, 371], [310, 322], [465, 275], [611, 214], [765, 158]];
  return road(access, list).filter(level => levelAct(level.id) === act).map(({ id, feat }, index) => {
    const row = Math.floor(index / columns);
    const offset = index % columns;
    const column = row % 2 === 0 ? offset : columns - 1 - offset;
    const cx = act === 4 ? crag[index][0] : portrait ? 130 + column * 220 + (row % 2) * 18 : 150 + column * 165;
    const cy = act === 4 ? crag[index][1] : portrait ? 250 + row * 150 + column * 35 : 185 + row * 142 + (column % 2) * 27;
    return {
      id, open: !!ownerBests || campaignOpen(progress, id, access, false, OPTIONAL_STOPS, list), stars: (ownerBests ?? progress)[id] ?? 0, feat: !!feat, next: id === next?.id,
      rect: { x: cx - width / 2, y: cy - height / 2, width, height },
    };
  });
}
