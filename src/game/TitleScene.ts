import { drawPrintedCard } from './ui/printCard';
import { drawPaperClose, drawPaperMap, drawPaperOwner, drawPaperStory, drawPaperTips, drawPaperTitle } from './ui/paperPages';
import { PRINT, newInterface, skinFor, useInterface } from './ui/newTheme';
import type { ButtonOptions } from './ui/button';
// Title menu (milestone 25): the title and subtitle, a "Difficulty" row of
// three buttons (Normal preselected, the pick highlighted like the build
// bar's active tower), a "Map" row of three thumbnail buttons (milestone 27,
// Meadow preselected, highlighted the same way), then [Play], which starts
// GameScene on the selected level and map. Clicking or tapping a level or a
// map only selects it; only Play starts. Keyboard: Left/Right move the level
// selection, Up/Down the map selection (Up to the left, Down to the right,
// stopping at the ends), Enter or Space presses Play.
//
// The selections live on the scene object, which Phaser keeps for the whole
// page session, so returning from an end screen's [Menu] shows the level and
// map played last. A page reload goes back to Normal and Meadow.
//
// Layout (canvas 960 x 580, everything centred on x 480): title y 110,
// subtitle y 172, "Difficulty" caption y 224, level buttons y 244..286,
// "Map" caption y 312, map thumbnails y 326..398 (132 px wide, 16 px apart,
// like the level buttons; each a 96 x 48 picture of the map drawn from its
// data with the name under it), the high-score line (milestone 26) centred
// on y 422 (midway between the thumbnails and Play), [Play] y 446..488, prompt y 522.
//
// Portrait (milestone 32b; canvas 480 x 1194, centred on x 240): title y
// 200, subtitle y 270, "Difficulty" y 390, level buttons 144 x 70 (12 px
// apart) at y 410, "Map" y 530, map buttons 144 x 116 at y 550 (a 120 x 60
// thumbnail, 18 px name), the best line y 720, [Play] 260 x 80 at y 770,
// the prompt wrapped to two lines (330 px) round y 930. Every button is at least as
// large as the game's 70 px controls, and all text is 18 px or more. When
// the window changes shape, relayout() rebuilds the menu with its picks.
//
// Ready (milestone 26 follow-up): Phaser makes an interactive object
// hit-testable only at its scene's next update after setInteractive (the
// input plugin's pending-insertion list). On a first visit the title's
// create() runs when the enemy sheets finish loading, between frames, so for
// up to one frame the scene reports active while a click on Play hits
// nothing and is lost. Nothing is drawn yet in that window, so a player
// cannot aim at Play; only a test that clicks as soon as the scene is
// active can. `ready` turns true at the scene's first render, after that
// update; rects() lists the buttons only from then, and the hook
// titleReady() reports it, so specs wait for it before clicking.
//
// Mute (milestone 33): a mute button in the top right corner
// (titleMuteRect), and M toggles the sound here as in the game.
//
// High-score line (milestone 26): "Best on Riverbend, Normal: 12 waves" for
// the selected map and level (highScore.ts, names.ts bestScoreText),
// redrawn when either selection changes; no line when that pair has no
// score.

import Phaser from 'phaser';
import { DEFAULT_DIFFICULTY, DEFAULT_MAP, DIFFICULTIES, isCitadelBoard, MAP_IDS, MAPS, type Difficulty, type DrawnMapId, type MapId, type LevelDef } from '../sim';
import { loadEnemySheets } from './anim/enemySprites';
import { drawMapThumbnail } from './draw/map';
import { loadKeepThumbnails } from './draw/keepThumbnail';
import { loadSiegeActors, loadSiegeEnding } from './draw/siegeActors';
import { sound } from './audio/engine';
import type { Rect } from './input';
import { highScores } from './highScore';
import { harvestLink } from './harvestLink';
import { tipsFor, seenBroadsides, broadsideStore, resetStoryForSession, type Broadside } from './seenTips';
import { campaignProgress } from './campaignProgress';
import { CHAPTERS, chapterBoard } from '../sim/chapters';
import { prepareChapterArt } from './chapterOffline';
import { openChapter } from './chapterHost';
import { marshSelection } from './marshLink';
import { bridgeSelection } from './bridgeLink';
import { ACT_ONE_LAST_LEVEL, ACT_TWO_LAST_LEVEL, CAMPAIGN_ACTS, campaignActs, actLevels, campaignLevels, campaignOpen, campaignStops, cardLevels, levelAct, openingAct, ROAD_CHAPTERS, type CampaignAct, type CampaignStop } from './ui/campaignMap';
import { drawCampaignMap, drawLevelCard, drawLevelTips, drawOwnerClose, drawOwnerPage, drawStoryBroadside } from './ui/campaignScreens';
import { CAMPAIGN_TEXT, lockedLevelText, bestScoreText, DIFFICULTY_LABELS, MAP_NAMES, OWNER_TEXT, paintedLoadingText, STORY_TEXT, TITLE_TEXT } from './names';
import { COLORS, FONT, TEXT } from './palette';
import { currentLayout } from './layoutSwitch';
import { printedPortraitWidth } from './layout';
import { broadside, ink, ribbon, rule, town } from './ui/theme';
import { Button } from './ui/button';
import { menuKeys } from './ui/menuKeys';
import { PORTRAIT_TITLE, titleRects, type TitleGeometry } from './ui/geometry';
import { MuteButton } from './ui/muteButton';
import { LOOKS, LookStore, paintedDensity, type Look } from './skin/look';
import { loadClassicTowerIcons, loadPainted, releasePaintedTextures, type ClassicTowerIcons, type PaintedAssets } from './skin/loading';
import { duringKeepLoad } from './keep/status';
import { PUBLIC_ACT_FOUR, actThreeEnabled, campaignAccess, keepSelection, tierSelection } from './keep/switch';
import { winterLinkLevel } from './winterLink';
import { mudLevelLink } from './mudDev';
import { look3dChosen, look3dRequested, playsIn3d } from './look3d/switch';
import { prefetch3dAfterTitle } from '../sw/prefetch3d';
import { ownerMode } from './ownerMode';
import { isTestMode } from './testMode';

/** Menu buttons: 42 px tall like every touch target (44.8 px on an iPad in landscape). */
export const MENU_BUTTON_H = 42;
export const LEVEL_BUTTON_W = 132;
const LEVEL_GAP = 16;
export const LEVEL_ROW_Y = 244;
export const PLAY_BUTTON_W = 200;
export const PLAY_BUTTON_Y = 446;
/** The map row (milestone 27): thumbnail buttons as wide and as far apart as the level buttons. */
export const MAP_ROW_Y = 326;
export const MAP_BUTTON_H = 72;
/** The map picture inside a thumbnail button: 960 x 480 scaled by 0.1, 3 px from the top. */
const THUMB_W = 96;
const THUMB_H = 48;
const THUMB_TOP = 3;
/** The map name's centre, from the button's top. */
const THUMB_NAME_Y = 60;
/**
 * The high-score line's centre (milestone 26): y 422, midway between the
 * map row's bottom (398) and Play's top (446) (milestone 27 follow-up).
 */
export const BEST_LINE_Y = (MAP_ROW_Y + MAP_BUTTON_H + PLAY_BUTTON_Y) / 2;
export const BEST_LINE_SIZE = 18;

/**
 * Milestone 33: the title's mute button, 14 px in from the top right
 * corner: 42 x 42 in landscape (as the other menu buttons), 70 x 70 in
 * portrait (as the game's controls). The title text below it is centred
 * and ends well left of it.
 */
export function titleMuteRect(portrait: boolean, canvasWidth: number): Rect {
  const size = portrait ? 70 : MENU_BUTTON_H;
  return { x: canvasWidth - 14 - size, y: 14, width: size, height: size };
}

/** What the test hook ui() reports while the title menu shows. */
const LANDSCAPE_TITLE: TitleGeometry = {
  titleY: 110,
  subtitleY: 172,
  levelCaptionY: LEVEL_ROW_Y - 20,
  levelY: LEVEL_ROW_Y,
  levelW: LEVEL_BUTTON_W,
  levelH: MENU_BUTTON_H,
  gap: LEVEL_GAP,
  mapCaptionY: MAP_ROW_Y - 19,
  mapY: MAP_ROW_Y,
  mapH: MAP_BUTTON_H,
  thumbW: THUMB_W,
  thumbH: THUMB_H,
  thumbTop: THUMB_TOP,
  thumbNameY: THUMB_NAME_Y,
  mapNameSize: '15px',
  levelFont: '18px',
  bestY: BEST_LINE_Y,
  playW: PLAY_BUTTON_W,
  playH: MENU_BUTTON_H,
  playY: PLAY_BUTTON_Y,
  playFont: '22px',
  promptY: 522,
  promptWrap: 0,
};

/** The broadside shown the first time each later act's sheet is opened. */
const ACT_BROADSIDES: Partial<Record<CampaignAct, Broadside>> = { 1: undefined, 2: 'secondAct', 3: 'thirdAct', 4: 'fourthAct' };

export type TitleScreen = 'first' | 'freePlay' | 'levelMap' | 'levelCard' | 'levelTips' | 'owner' | 'ownerClose' | Broadside;
interface TitleVisit { screen?: TitleScreen; levelId?: number; replayLevel?: boolean; act?: CampaignAct; focusId?: number; ownerPreview?: boolean }

export interface TitleUiState {
  screen: TitleScreen;
  stops: CampaignStop[];
  lockedMessage: string | null;
  levelId: number | null;
  scene: 'title';
  difficulty: Difficulty;
  /** The selected map (milestone 27). */
  map: MapId;
  look: Look;
  /** Progress from 0 to 1 while fetching painted art. */
  loading: number | null;
  /** The menu has been drawn once, so its buttons take clicks (milestone 26 follow-up). */
  ready: boolean;
  /** The high-score line (milestone 26) and its box in canvas px, or null when the map and level have no score. */
  bestLine: { text: string; rect: Rect } | null;
}

/** Data GameScene is started with. */
export interface GameStartData {
  campaignKeep?: boolean;
  /**
   * Step T3 recheck: a level opened by its plain ?keep= link (no owner=1). The hidden levels' links are for testing,
   * so such a game saves nothing to the campaign (the Old Keep's private link saved nothing either).
   */
  privateLink?: boolean;
  level?: LevelDef;
  difficulty: Difficulty;
  /** The map (milestone 27); Meadow when left out. A campaign level may name the Mountain Pass or the citadel. */
  map?: DrawnMapId;
  painted?: PaintedAssets;
  classicTowerIcons?: ClassicTowerIcons;
  paintedFallback?: boolean;
  keep?: typeof import('./keep/oldKeep');
  keepAssets?: import('./keep/oldKeep').KeepAssets;
  showpiece?: typeof import('./showpiece/showpiece').Showpiece;
  /** Milestone 60: the 3D look's chunk and models (?look=3d's scenario; milestone 65, a game in the 3D look). */
  look3d?: import('./look3d/index').Look3d;
}

/** Milestone 65: the 3D look could not start this visit (no WebGL 2, or a file failed): games start in Painted. */
let no3d = false;

export class TitleScene extends Phaser.Scene {
  private page: TitleScreen = 'first';
  private card?: LevelDef;
  private tipsPlayRect?: { y: number; height: number };
  private replayTips = false;
  private replayLevel = false;
  private ownerPreview = false;
  private touchTips = false;
  private tipsAcceptAt = 0;
  tipsEnabled = true;
  private act: CampaignAct = 1;
  private focusId?: number;
  private scouting = false;
  private mapStops: CampaignStop[] = [];
  private lockedMessage: string | null = null;
  private lockLabel?: Phaser.GameObjects.Text;
  private campaignButtons = new Map<string, Button>();
  /** The selected level; kept across visits to the menu for the page session. */
  private selected: Difficulty = DEFAULT_DIFFICULTY;
  private levelButtons = new Map<Difficulty, Button>();
  /** The selected map (milestone 27); kept like the level. */
  private selectedMap: MapId = DEFAULT_MAP;
  private mapButtons = new Map<MapId, Button>();
  private readonly lookStore = new LookStore(() => window.localStorage, window.location.search);
  private lookButtons = new Map<Look, Button>();
  private prompt: Phaser.GameObjects.Text | null = null;
  private progress: number | null = null;
  private paintedLoad?: AbortController;
  private playButton: Button | null = null;
  /** Milestone 33: the mute button in the top right corner. */
  private muteButton: MuteButton | null = null;
  private bestLine: Phaser.GameObjects.Text | null = null;
  private starting = false;
  private readonly actFour = PUBLIC_ACT_FOUR;
  private readonly keepReview = actThreeEnabled(window.location.search, ownerMode);
  private readonly access = campaignAccess(this.actFour);
  private chapterId?: number;
  private enterKeep = keepSelection(window.location.search);
  /** Steps T1 and T2 of the citadel's tiers: ?keep=32 to ?keep=34 open the level on its own board. */
  private enterTier = tierSelection(window.location.search);
  /** Hard Winter, step 1: ?winter=76 to ?winter=85 open the level directly, on the development server only (winterLink.ts). */
  private enterWinter = winterLinkLevel(window.location.search);
  /** The Marsh Causeway in development only (marshLink.ts): ?marsh=86 to ?marsh=95 open the level directly. */
  private enterMarsh = marshSelection(window.location.search);
  /** Mud Season's development link (mudDev.ts): a level off the road, opened directly, saving nothing. */
  private enterMud = mudLevelLink(window.location.search);
  /** The toll-bridge town's development link: ?bridge=106 to ?bridge=115 (bridgeLink.ts). */
  private enterBridge = bridgeSelection(window.location.search);
  /** Milestone 60: ?look=3d opens the spike's scenario once; the title after it is the usual one. */
  private enterLook3d = look3dRequested(window.location.search);
  /** Harvest Fires, step 1: a development-only link straight into a level (harvestLink.ts). */
  private enterHarvest = harvestLink(window.location.search, import.meta.env.DEV);
  /** True from the first render after create(); see "Ready" above. */
  private ready = false;

  constructor() {
    super('title');
  }

  /** Enemy sprite sheets load once at boot, so GameScene (and its restarts) start with them. */
  preload(): void {
    loadEnemySheets(this);
    if (this.keepReview || this.card || this.page === 'siegeEnding' || newInterface() && this.enterKeep?.level) {
      const level = this.enterKeep?.level ?? this.card;
      loadSiegeActors(this, this.page === 'siegeEnding' || !!(level?.windows?.length || level?.wallSiteTax));
      if (this.page === 'levelCard' && this.card?.map === 'keep') loadKeepThumbnails(this);
      if (this.page === 'siegeEnding' && currentLayout().turned) loadSiegeEnding(this);
    }
  }

  /** Milestone 32b: rebuild the menu for the window's new layout, keeping the picks (layoutSwitch.ts). */
  relayout(): void {
    // The child document handles its own rotation, preserving a wave in flight.
    if (this.chapterId !== undefined) return;
    const focusId = this.mapStops.find(stop => this.campaignButtons.get(`title:stop:${stop.id}`)?.isPicked)?.id;
    this.restartVisit({ screen: this.page, levelId: this.card?.id, replayLevel: this.replayLevel, act: this.act, focusId, ownerPreview: this.ownerPreview });
  }

  refreshProgress(): void {
    if (this.page === 'levelMap') this.visit('levelMap', undefined, this.act);
    if (this.page === 'levelCard') this.relayout();
  }

  private restartPending = false;

  init(visit?: TitleVisit): void {
    if (!this.restartPending) this.lockedMessage = null;
    if (!visit?.screen && this.access === 'preview' && ownerMode && !this.enterTier && !this.enterKeep && !this.enterMarsh) {
      const set = new URLSearchParams(location.search).get('chapter');
      const chapter = CHAPTERS.find(entry => entry.set === set);
      // An ordinary chapter's sheet (the wood, Hard Winter and on): ?owner=1&chapter=wood, &chapter=winter and so on.
      const road = ROAD_CHAPTERS.find(entry => entry.set === set);
      if (chapter) visit = { screen: 'levelMap', act: chapter.act };
      else if (road) visit = { screen: 'levelMap', act: road.act };
    }
    this.page = visit?.screen ?? 'first';
    this.ownerPreview = ownerMode && !!visit?.ownerPreview;
    this.replayLevel = (this.page === 'ending' || this.page === 'siegeEnding') && !!visit?.replayLevel;
    this.focusId = visit?.focusId;
    if (this.card?.id !== visit?.levelId) this.scouting = false;
    this.chapterId = undefined;
    if (this.access === 'preview' && this.page === 'levelCard' && visit?.levelId && chapterBoard(visit.levelId) &&
      campaignOpen(campaignProgress.table(), visit.levelId, this.access, ownerMode)) {
      this.chapterId = visit.levelId;
    }
    this.card = cardLevels(this.access).find(level => level.id === visit?.levelId);
    if ((this.page === 'levelCard' || this.page === 'levelTips') && !this.card) this.page = 'levelMap';
    if (this.page === 'levelMap' || this.page === 'levelCard') {
      const progress = campaignProgress.table();
      const levelId = this.chapterId ?? this.card?.id;
      this.act = levelId ? levelAct(levelId) : visit?.act ?? openingAct(progress, this.access);
      if (this.act > 1) {
        const first = actLevels(this.act)[0].id;
        const broadside = ACT_BROADSIDES[this.act];
        if (!campaignOpen(progress, first, this.access, ownerMode)) {
          this.act = this.act === 2 ? 1 : openingAct(progress, this.access);
          this.page = 'levelMap';
          this.card = undefined;
        } else if (broadside && !broadsideStore(broadside).has(broadside)) this.page = broadside;
      }
    }
  }

  private restartVisit(visit: TitleVisit): void {
    // One queued restart serves a burst of requests; create() reads the newest layout.
    if ((this.starting && this.progress === null) || this.restartPending) return;
    this.restartPending = true;
    this.ready = false;
    this.scene.restart(visit);
  }

  private visit(screen: TitleScreen, levelId?: number, act?: CampaignAct, focusId?: number, ownerPreview = false): void {
    if (this.starting || this.restartPending) return;
    this.lockedMessage = null;
    this.restartVisit({ screen, levelId, act, focusId, ownerPreview });
  }

  private action = (key: string, rect: Rect, text: string, click: () => void, size = 22, options?: ButtonOptions): Button => {
    const button = new Button(this, rect, text, click, { fontSize: `${size}px`, ...options });
    this.campaignButtons.set(key, button);
    return button;
  };

  private bindMenuKeys(keys: string[], first = 0, atEdge?: (direction: -1 | 1) => void): void {
    const buttons = keys.map(key => this.campaignButtons.get(`title:${key}`)!);
    this.input.keyboard?.on('keydown', menuKeys(buttons, first, this.campaignButtons.get('title:back'), atEdge));
  }

  create(): void {
    if (this.access === 'preview' && campaignProgress.table()[30]) prepareChapterArt();
    const { width } = this.scale;
    const cx = width / 2;
    const geo = currentLayout().kind === 'portrait' ? PORTRAIT_TITLE : LANDSCAPE_TITLE;
    this.cameras.main.setBackgroundColor(COLORS.titleBg);
    this.restartPending = false;
    this.starting = this.progress !== null;
    if (this.enterWinter) {
      const level = this.enterWinter;
      this.enterWinter = undefined;
      if (newInterface()) this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => document.getElementById('loading')?.remove());
      this.startGame({ difficulty: DEFAULT_DIFFICULTY, map: level.map as DrawnMapId, level, privateLink: true });
      return;
    }
    if (this.enterMarsh) {
      const level = this.enterMarsh;
      this.enterMarsh = undefined;
      if (newInterface()) this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => document.getElementById('loading')?.remove());
      this.startGame({ difficulty: DEFAULT_DIFFICULTY, map: level.map, level, privateLink: true });
      return;
    }
    if (this.enterTier) {
      const level = this.enterTier;
      this.enterTier = undefined;
      // The title is skipped, so its first render does not take the new interface's loading card away.
      if (newInterface()) this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => document.getElementById('loading')?.remove());
      this.startGame({ difficulty: DEFAULT_DIFFICULTY, map: level.map, level, privateLink: !ownerMode });
      return;
    }
    if (this.enterMud) {
      const level = this.enterMud;
      this.enterMud = undefined;
      if (newInterface()) this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => document.getElementById('loading')?.remove());
      this.startGame({ difficulty: DEFAULT_DIFFICULTY, map: level.map === 'keep' ? undefined : level.map, level, privateLink: true });
      return;
    }
    if (this.enterBridge) {
      const level = this.enterBridge;
      this.enterBridge = undefined;
      if (newInterface()) this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => document.getElementById('loading')?.remove());
      this.startGame({ difficulty: DEFAULT_DIFFICULTY, map: level.map, level, privateLink: true });
      return;
    }
    if (this.enterHarvest) {
      const { level, view } = this.enterHarvest;
      this.enterHarvest = undefined;
      this.starting = true;
      if (newInterface()) this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => document.getElementById('loading')?.remove());
      const data: GameStartData = { difficulty: DEFAULT_DIFFICULTY, map: level.map, level, privateLink: true };
      if (view === '3d') void this.start3d(data);
      else if (newInterface()) void this.startClassic(data);
      else this.scene.start('game', data);
      return;
    }
    if (this.enterKeep) {
      const { level } = this.enterKeep;
      this.enterKeep = undefined;
      this.starting = true;
      void this.startKeep(level);
      return;
    }
    if (this.enterLook3d) {
      this.enterLook3d = false;
      this.starting = true;
      void this.startLook3d();
      return;
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this.restartPending) return;
      this.paintedLoad?.abort();
      this.paintedLoad = undefined;
      this.progress = null;
    });
    this.ready = false;
    this.events.once(Phaser.Scenes.Events.RENDER, () => {
      this.ready = true;
      if (newInterface()) document.getElementById('loading')?.remove();
      // Milestone 65, "Offline": a 3D player's worker fetches the 3D files in the background (once per page).
      prefetch3dAfterTitle(playsIn3d());
    });

    this.campaignButtons.clear();
    this.levelButtons.clear();
    this.mapButtons.clear();
    this.lookButtons.clear();
    this.playButton = null;
    this.prompt = null;
    this.bestLine = null;
    this.muteButton = null;
    this.lockLabel = undefined;
    this.mapStops = [];
    const portrait = currentLayout().kind === 'portrait';
    const toOwner = () => this.visit('owner');
    const printed = newInterface();
    if (printed) this.preparePaper(portrait);

    if (this.chapterId !== undefined) {
      // The iframe owns the screen and runs its own clock. Suspend the covered
      // title until the map or a level card needs it again.
      const loop = this.game.loop;
      openChapter(this.chapterId, act => {
        loop.wake();
        this.chapterId = undefined;
        this.visit('levelMap', undefined, act);
      }, id => {
        // Next from the last board page (65) opens the wood's first card (66).
        loop.wake();
        this.chapterId = undefined;
        this.visit('levelCard', id);
      });
      if (document.getElementById('chapter')) loop.sleep();
      return;
    }
    if (this.page === 'owner') {
      const keys = (printed ? drawPaperOwner : drawOwnerPage)(this, portrait, campaignLevels(this.actFour), this.action, which => {
        if (which === 'firstClose' || which === 'secondClose') {
          this.visit('ownerClose', which === 'firstClose' ? ACT_ONE_LAST_LEVEL : ACT_TWO_LAST_LEVEL, undefined, undefined, true);
        } else this.visit(which, undefined, undefined, undefined, true);
      }, id => {
        this.touchTips = this.input.activePointer.wasTouch;
        this.tipsAcceptAt = performance.now() + 400;
        this.visit('levelTips', id, undefined, undefined, true);
      }, resetStoryForSession, () => this.visit('first'));
      this.bindMenuKeys(keys);
      return;
    }
    if (this.page === 'ownerClose' && this.card) {
      (printed ? drawPaperClose : drawOwnerClose)(this, portrait, this.card.id, this.action, toOwner);
      this.bindMenuKeys(['back']);
      return;
    }

    if (this.page === 'opening' || this.page === 'secondAct' || this.page === 'thirdAct' || this.page === 'fourthAct' || this.page === 'ending' || this.page === 'siegeEnding') {
      const which = this.page;
      if (!this.ownerPreview) this.events.once(Phaser.Scenes.Events.RENDER, () => {
        const store = broadsideStore(which);
        if (which === 'siegeEnding' && !store.has(which)) sound.playSiege('siege.ending', this.actFour);
        store.mark(which);
      });
      const opensAct = CAMPAIGN_ACTS.find(act => ACT_BROADSIDES[act] === which);
      const proceed = () => {
        if (this.ownerPreview) return toOwner();
        if (which === 'siegeEnding') sound.endSessionMute();
        if (which === 'ending' && this.replayLevel) {
          const level = campaignLevels(false).at(-1)!;
          if (level.map !== 'keep') this.startGame({ difficulty: DEFAULT_DIFFICULTY, map: level.map, level });
        } else if (which === 'siegeEnding' && this.replayLevel) {
          // As the card starts it: since step T3 the finale is played on the citadel's tier five, not the Old Keep.
          const level = campaignLevels(true).at(-1)!;
          if (level.map === 'keep') this.playKeep(level);
          else this.startGame({ difficulty: DEFAULT_DIFFICULTY, map: level.map, level });
        } else if (opensAct && this.card) {
          this.visit('levelCard', this.card.id);
        } else this.visit('levelMap', undefined, opensAct, this.focusId);
      };
      const frozen = isTestMode() || this.ownerPreview;
      this.playButton = printed ? drawPaperStory(this, portrait, which, this.action, proceed, frozen)
        : drawStoryBroadside(this, portrait, which, this.action, proceed, this.actFour && which === 'siegeEnding', frozen);
      this.bindMenuKeys(['continue']);
      this.input.keyboard?.on('keydown-ESC', proceed);
      if (this.progress !== null) this.refreshLoading();
      return;
    }
    if (this.page === 'levelMap') {
      const progress = campaignProgress.table();
      this.mapStops = campaignStops(portrait, progress, this.act, this.access, ownerMode ? campaignProgress.table(true) : undefined);
      const acts = this.access === 'preview' && !campaignOpen(progress, 36, this.access, ownerMode)
        ? campaignActs(true) : campaignActs(this.access);
      const lastAct = acts.at(-1)!;
      const lastOf = (act: CampaignAct) => actLevels(act).at(-1)!.id;
      const actOpen = (act: CampaignAct) => act === 1 ||
        (act <= lastAct && campaignOpen(progress, actLevels(act)[0].id, this.access, ownerMode));
      const showLock = (id: number) => {
        this.lockedMessage = lockedLevelText(id);
        this.lockLabel?.setText(this.lockedMessage);
      };
      const switchAct = (act: CampaignAct) => {
        if (!actOpen(act)) showLock(lastOf((act - 1) as CampaignAct));
        else if (act !== this.act) this.visit('levelMap', undefined, act);
      };
      this.lockLabel = (printed ? drawPaperMap : drawCampaignMap)(this, portrait, this.mapStops, this.lockedMessage, this.act, this.action, stop => {
        if (stop.open) this.visit('levelCard', stop.id);
        else {
          const next = this.mapStops.find(candidate => candidate.next);
          if (next) showLock(next.id);
        }
      }, switchAct, () => this.visit('first'), acts.map(actOpen));
      const open = this.mapStops.filter(stop => stop.open);
      const ownerNext = ownerMode && this.act > 4 ? open.find(stop => !stop.stars) : undefined;
      const focus = open.find(stop => stop.id === this.focusId) ?? ownerNext ?? open.find(stop => stop.next) ?? open[open.length - 1];
      this.bindMenuKeys(open.map(stop => `stop:${stop.id}`), open.indexOf(focus), direction => {
        const act = this.act;
        if (direction < 0 && act > 1) {
          const previous = (act - 1) as CampaignAct;
          this.visit('levelMap', undefined, previous, lastOf(previous));
        }
        if (direction > 0 && act < lastAct && open.at(-1)?.id === lastOf(act)) {
          const following = (act + 1) as CampaignAct;
          if (actOpen(following)) this.visit('levelMap', undefined, following, actLevels(following)[0].id);
          else showLock(lastOf(act));
        }
      });
      return;
    }
    if ((this.page === 'levelCard' || this.page === 'levelTips') && this.card) {
      const level = this.card;
      const start = () => level.map === 'keep' ? this.playKeep(level)
        : this.startGame({ difficulty: DEFAULT_DIFFICULTY, map: level.map, level });
      const seenTips = tipsFor(level.id);
      const toCard = () => this.visit('levelCard', level.id);
      if (this.page === 'levelTips') {
        const review = this.replayTips || this.ownerPreview;
        const leave = this.ownerPreview ? toOwner : toCard;
        // Play activates on pointerup, so the opening press has already ended.
        // A press that begins during the guard must stay ignored on release.
        const delay = this.tipsAcceptAt - performance.now();
        if (delay > 0) {
          this.input.enabled = false;
          this.time.delayedCall(delay, () => { this.input.enabled = true; });
        }
        this.playButton = (printed ? drawPaperTips : drawLevelTips)(this, portrait, level, this.touchTips, this.action, () => {
          if (!this.input.enabled) return;
          if (review) return leave();
          seenTips.mark(level.id);
          start();
        }, review ? undefined : toCard, this.tipsPlayRect);
        this.bindMenuKeys(review ? ['gotIt'] : ['back', 'gotIt'], review ? 0 : 1);
        if (review) this.input.keyboard?.on('keydown-ESC', leave);
      } else {
        const seen = seenTips.has(level.id);
        const showTips = (replay: boolean) => {
          this.replayTips = replay;
          this.tipsPlayRect = !replay && printed ? this.playButton?.rect : undefined;
          this.touchTips = this.input.activePointer.wasTouch;
          this.tipsAcceptAt = performance.now() + 400;
          this.visit('levelTips', level.id);
        };
        const review = seen ? () => showTips(true) : undefined;
        this.playButton = (printed ? drawPrintedCard : drawLevelCard)(this, portrait, level, campaignProgress.table(ownerMode)[level.id] ?? 0, this.action,
          () => this.tipsEnabled && !seen ? showTips(false) : start(), () => this.visit('levelMap', undefined, this.act), review,
          this.scouting, () => {
            this.scouting = !this.scouting;
            this.relayout();
          });
        const actions = portrait ? ['play', 'back'] : ['back', 'play'];
        if (review) actions.splice(portrait ? 0 : 1, 0, 'tips');
        if (this.campaignButtons.has('title:cardPage')) actions.unshift('cardPage');
        this.bindMenuKeys(actions, actions.indexOf('play'));
      }
      this.refreshLoading();
      return;
    }
    if (printed) {
      this.createPaperMenu(portrait, toOwner);
      return;
    }
    const first = this.page === 'first';
    const titleY = first && !portrait ? 124 : geo.titleY;
    const paper = this.add.graphics();
    broadside(paper, width, this.scale.height);
    if (first) {
      rule(paper, cx, titleY - 49, portrait ? 354 : 480);
      rule(paper, cx, titleY + 48, portrait ? 354 : 480);
      ribbon(paper, cx, portrait ? 300 : 210, 308, 44);
      town(paper, cx, portrait ? 938 : 493);
    }
    this.add
      .text(cx, titleY, first ? TITLE_TEXT.title.toUpperCase() : TITLE_TEXT.title, { fontFamily: FONT, fontSize: '72px', fontStyle: 'bold', color: ink,
        metrics: { ascent: 59, descent: 16, fontSize: 75 } })
      .setOrigin(0.5);
    const subtitleStyle = { fontFamily: FONT, fontSize: '24px', color: ink };
    if (first) {
      this.add.text(cx, portrait ? 300 : 210, TITLE_TEXT.slogan, { ...subtitleStyle, fontSize: '28px', fontStyle: 'bold', color: TEXT.button }).setOrigin(0.5);
      this.add.text(cx, portrait ? 352 : 254, TITLE_TEXT.story, { ...subtitleStyle, fontSize: '20px' }).setOrigin(0.5);
    } else {
      this.add.text(cx, geo.subtitleY, TITLE_TEXT.subtitle, subtitleStyle).setOrigin(0.5);
    }

    // Milestone 33: the mute button, in the top right corner (TITLE_MUTE).
    const muteRect = titleMuteRect(portrait, width);
    this.muteButton = new MuteButton(this, muteRect);
    // Milestone 65: three looks; in portrait they narrow and keep clear of the mute button.
    const lookWidth = portrait ? 100 : LEVEL_BUTTON_W;
    // Milestone 72: upright, the word is not drawn (it sat against the left edge, nearly touching "Classic"); the buttons keep their size.
    const captionWidth = portrait ? 0 : 54;
    const lookHeight = portrait ? geo.levelH : MENU_BUTTON_H;
    const lookRow = captionWidth + lookWidth * LOOKS.length + (LOOKS.length - 1) * geo.gap;
    // Upright, the row is centred in the room left of the mute button; sideways it keeps its place under the page centre.
    const lookX = Math.max(6, Math.min(portrait ? (muteRect.x - geo.gap - lookRow) / 2 : cx - lookRow / 2, muteRect.x - geo.gap - lookRow));
    if (!portrait) {
      this.add
        .text(lookX, 14 + lookHeight / 2, TITLE_TEXT.look, { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: ink })
        .setOrigin(0, 0.5);
    }
    LOOKS.forEach((look, index) => {
      const rect = { x: lookX + captionWidth + index * (lookWidth + geo.gap), y: 14, width: lookWidth, height: lookHeight };
      const button = new Button(this, rect, TITLE_TEXT[look], () => this.selectLook(look), { fontSize: portrait ? '20px' : '18px' });
      this.lookButtons.set(look, button);
    });

    if (this.page === 'first') {
      const w = portrait ? 330 : 264;
      const h = portrait ? 106 : 84;
      this.action('title:campaign', { x: portrait ? cx - w / 2 : cx - w - 12, y: portrait ? 452 : 286,
        width: w, height: h }, CAMPAIGN_TEXT.campaign, () => this.visit(seenBroadsides.has('opening') ? 'levelMap' : 'opening'), 32);
      this.action('title:freePlay', { x: portrait ? cx - w / 2 : cx + 12, y: portrait ? 584 : 286,
        width: w, height: h }, CAMPAIGN_TEXT.freePlay, () => this.visit('freePlay'), 32);
      if (ownerMode) {
        this.action('title:owner', portrait ? { x: cx - 64, y: 728, width: 128, height: 80 }
          : { x: 14, y: 14, width: 98, height: 46 }, OWNER_TEXT.mark, toOwner, 21);
      }
      this.bindTitleKeys(true);
      this.refreshLook();
      return;
    }

    this.action('title:back', portrait ? { x: 130, y: 1020, width: 220, height: 74 }
      : { x: 28, y: 496, width: 120, height: MENU_BUTTON_H }, CAMPAIGN_TEXT.back, () => this.visit('first'));
    this.add
      .text(cx, geo.levelCaptionY, TITLE_TEXT.difficulty, { fontFamily: FONT, fontSize: portrait ? '20px' : '18px', fontStyle: 'bold', color: ink })
      .setOrigin(0.5);
    const rects = titleRects(geo, cx);
    DIFFICULTIES.forEach((level, i) => {
      const rect = rects.levels[i];
      this.levelButtons.set(level, new Button(this, rect, DIFFICULTY_LABELS[level], () => this.select(level), { fontSize: geo.levelFont }));
    });

    // The map row (milestone 27): a caption, then a thumbnail button per map.
    this.add
      .text(cx, geo.mapCaptionY, TITLE_TEXT.map, { fontFamily: FONT, fontSize: portrait ? '20px' : '18px', fontStyle: 'bold', color: ink })
      .setOrigin(0.5);
    MAP_IDS.forEach((map, i) => {
      const rect = rects.maps[i];
      this.mapButtons.set(map, new Button(this, rect, '', () => this.selectMap(map)));
      // Drawn after the button, so over its box; neither the picture nor the name takes input.
      const g = this.add.graphics();
      drawMapThumbnail(g, MAPS[map], rect.x + (rect.width - geo.thumbW) / 2, rect.y + geo.thumbTop, geo.thumbW, geo.thumbH);
      g.lineStyle(1, COLORS.buttonEdge, 0.6);
      g.strokeRect(rect.x + (rect.width - geo.thumbW) / 2, rect.y + geo.thumbTop, geo.thumbW, geo.thumbH);
      this.add
        .text(rect.x + rect.width / 2, rect.y + geo.thumbNameY, MAP_NAMES[map], { fontFamily: FONT, fontSize: geo.mapNameSize, fontStyle: 'bold', color: TEXT.button })
        .setOrigin(0.5);
    });

    this.bestLine = this.add
      .text(cx, geo.bestY, '', { fontFamily: FONT, fontSize: portrait ? '20px' : `${BEST_LINE_SIZE}px`, fontStyle: 'bold', color: ink })
      .setOrigin(0.5);

    this.playButton = new Button(
      this,
      rects.play,
      TITLE_TEXT.play,
      () => this.play(),
      { fontSize: geo.playFont },
    );

    this.prompt = this.add
      .text(cx, geo.promptY, TITLE_TEXT.prompt, { fontFamily: FONT, fontSize: portrait ? '20px' : '18px', fontStyle: 'bold', color: ink })
      .setOrigin(0.5);
    if (geo.promptWrap > 0) this.prompt.setAlign('center').setWordWrapWidth(geo.promptWrap, true);

    this.refreshPicks();
    this.refreshLook();
    this.refreshLoading();
    this.bindTitleKeys(false);
  }

  private bindTitleKeys(first: boolean): void {
    // Phaser re-runs its whole key queue on every DOM key event and clears it
    // only once per frame, so two presses inside one frame (a fast typist, or
    // Playwright) re-emit the first keydown. Handle each DOM event once.
    const seen = new WeakSet<KeyboardEvent>();
    const once = (f: () => void) => (e: KeyboardEvent) => {
      if (seen.has(e)) return;
      seen.add(e);
      f();
    };
    const kb = this.input.keyboard;
    kb?.on('keydown-L', once(() => this.selectLook(this.lookStore.get() === 'classic' ? 'painted' : 'classic')));
    if (first) {
      this.bindMenuKeys(ownerMode ? ['campaign', 'freePlay', 'owner'] : ['campaign', 'freePlay']);
      return;
    }
    kb?.on('keydown-ESC', once(() => this.visit('first')));
    kb?.on('keydown-LEFT', once(() => this.move(-1)));
    kb?.on('keydown-RIGHT', once(() => this.move(1)));
    kb?.on('keydown-UP', once(() => this.moveMap(-1)));
    kb?.on('keydown-DOWN', once(() => this.moveMap(1)));
    kb?.on('keydown-ENTER', once(() => this.play()));
    kb?.on('keydown-SPACE', once(() => this.play()));
  }

  private preparePaper(portrait: boolean): void {
    const normal = currentLayout();
    const width = portrait ? printedPortraitWidth(this.scale.parentSize) : this.scale.width;
    if (portrait) {
      if (this.scale.width !== width) this.scale.setGameSize(width, normal.height);
    }
    const { x, y } = this.scale.displayScale;
    const refit = () => {
      const display = this.scale.displayScale;
      const sheetUsesScale = this.page === 'levelCard' || this.page === 'levelMap';
      if (portrait && currentLayout().turned && printedPortraitWidth(this.scale.parentSize) !== width ||
        sheetUsesScale && (display.x !== x || display.y !== y)) this.relayout();
    };
    this.scale.on('resize', refit);
    this.events.once('shutdown', () => {
      this.scale.off('resize', refit);
      if (portrait && !this.restartPending && this.scale.width === width && this.scale.height === normal.height)
        this.scale.setGameSize(normal.width, normal.height);
    });
    useInterface(this, 'paper', () => this.time.now);
    this.cameras.main.setBackgroundColor(PRINT.ground);
  }

  private createPaperMenu(portrait: boolean, toOwner: () => void): void {
    const first = this.page === 'first';
    const menu = drawPaperTitle(this, portrait, first, this.action, {
      campaign: () => this.visit(seenBroadsides.has('opening') ? 'levelMap' : 'opening'),
      freePlay: () => this.visit('freePlay'),
      owner: ownerMode ? toOwner : undefined,
      back: () => this.visit('first'),
      play: () => this.play(),
      difficulty: choice => this.select(choice),
      map: choice => this.selectMap(choice),
      look: choice => this.selectLook(choice),
    });
    this.levelButtons = menu.levels;
    this.mapButtons = menu.maps;
    this.lookButtons = menu.looks;
    this.muteButton = menu.mute;
    this.bestLine = menu.best ?? null;
    this.playButton = menu.play ?? null;
    this.refreshPicks();
    this.refreshLook();
    this.refreshLoading();
    this.bindTitleKeys(first);
  }

  /** Select a level (highlighting its button); does not start the game. */
  select(level: Difficulty): void {
    if (this.starting) return;
    this.selected = level;
    this.refreshPicks();
  }

  /** Select a map (milestone 27; highlighting its thumbnail); does not start the game. */
  selectMap(map: MapId): void {
    if (this.starting) return;
    this.selectedMap = map;
    this.refreshPicks();
    this.refreshLook();
  }

  private refreshPicks(): void {
    for (const [l, b] of this.levelButtons) b.setPicked(l === this.selected);
    for (const [m, b] of this.mapButtons) b.setPicked(m === this.selectedMap);
    this.showBest();
  }

  private selectLook(look: Look): void {
    if (this.starting) return;
    this.lookStore.set(look);
    this.refreshLook();
    // Milestone 65: the canvas and the interface are chosen when the page loads. A choice that crosses between 3D and the
    // other two loads the page again, without ?look= so the stored choice decides.
    const url = new URL(location.href), fromAddress = url.searchParams.has('look');
    url.searchParams.delete('look');
    const next = look3dChosen(url.search, () => window.localStorage);
    const wants3d = look === '3d' && !url.searchParams.has('keep');
    if (wants3d !== playsIn3d() || fromAddress && (look === '3d' || look3dRequested(location.search))) {
      // Storage that cannot hold the choice (private mode, blocked): the address carries it for this visit.
      if (next !== wants3d) url.searchParams.set('look', look);
      this.starting = true;
      location.assign(url.toString());
    }
  }

  private refreshLook(): void {
    const look = this.lookStore.get();
    for (const [option, button] of this.lookButtons) button.setPicked(option === look);
  }

  private refreshLoading(): void {
    const progress = this.progress;
    const portrait = currentLayout().kind === 'portrait';
    const printed = skinFor(this) === 'paper';
    const playFont = printed ? portrait ? '25px' : '20px' : portrait ? PORTRAIT_TITLE.playFont : LANDSCAPE_TITLE.playFont;
    if (this.playButton) {
      this.playButton.labelObjects[0].setWordWrapWidth(progress === null ? 0 : this.playButton.rect.width - 12);
    }
    const compact = this.page === 'levelCard' && !!this.card?.feat;
    const loadingFont = portrait ? (printed || compact ? '22px' : '20px') : '16px';
    this.playButton?.setFontSize(progress === null ? playFont : loadingFont);
    const idleText = this.page === 'ending' ? STORY_TEXT.continue : this.page === 'levelTips' ? CAMPAIGN_TEXT.gotIt : TITLE_TEXT.play;
    this.playButton?.set(progress === null ? idleText : paintedLoadingText(progress, compact), progress === null);
  }

  /** The high-score line for the selected map and level, or no line when they have no score. */
  private showBest(): void {
    const best = highScores.best(this.selected, this.selectedMap);
    this.bestLine?.setText(best === undefined ? '' : bestScoreText(this.selectedMap, this.selected, best));
  }

  /** Move the map selection one map left (-1) or right (+1), stopping at the ends. */
  private moveMap(delta: number): void {
    const i = MAP_IDS.indexOf(this.selectedMap) + delta;
    if (i >= 0 && i < MAP_IDS.length) this.selectMap(MAP_IDS[i]);
  }

  /** Move the selection one level left (-1) or right (+1), stopping at the ends. */
  private move(delta: number): void {
    const i = DIFFICULTIES.indexOf(this.selected) + delta;
    if (i >= 0 && i < DIFFICULTIES.length) this.select(DIFFICULTIES[i]);
  }

  /** Start GameScene on `level` and `map` (the selected ones when left out). Ignored once starting. */
  play(level: Difficulty = this.selected, map: MapId = this.selectedMap): void {
    if (this.starting) return;
    this.selectedMap = map;
    this.selected = level;
    this.refreshPicks();
    this.refreshLook();
    this.startGame({ difficulty: level, map });
  }

  private playKeep(level: LevelDef): void {
    if (this.starting || this.restartPending) return;
    this.starting = true;
    void this.startKeep(level, true);
  }

  private async startKeep(level?: LevelDef, campaignKeep = false): Promise<void> {
    const density = paintedDensity(this.game.canvas.getBoundingClientRect().width / this.scale.gameSize.width, window.devicePixelRatio);
    const siege = this.keepReview || newInterface() ? level : undefined;
    const sharp = newInterface();
    if (siege || sharp) releasePaintedTextures(this.textures);
    const data = await duringKeepLoad(async (signal, update) => {
      let plates = 0, sprites = 0, script = 0;
      const progress = () => update((script + plates * 11 + sprites * 3) / 15);
      const module = import('./keep/oldKeep');
      const [loaded, painted] = await Promise.all([
        module.then(async keep => {
          signal.throwIfAborted();
          script = 1;
          progress();
          const keepAssets = await keep.loadKeep(this.game, currentLayout().turned, signal, fraction => {
            plates = fraction;
            progress();
          }, level, this.keepReview || !!siege, sharp);
          if (signal.aborted) {
            keepAssets.release();
            signal.throwIfAborted();
          }
          signal.addEventListener('abort', keepAssets.release, { once: true });
          return { keep, keepAssets };
        }),
        (async () => {
          const fixed = sharp && !level ? (await module).createKeep() : undefined;
          const painted = await loadPainted(this.textures, DEFAULT_MAP, density, fraction => {
            sprites = fraction;
            progress();
          }, signal, { keep: true, siege, ...(sharp ? { sharp: true, level, fixed } as const : {}) });
          if (!painted) throw new Error('Keep pieces unavailable');
          if (painted.sharp) signal.addEventListener('abort', painted.sharp.release, { once: true });
          else if (siege) signal.addEventListener('abort', () => releasePaintedTextures(this.textures), { once: true });
          sprites = 1;
          progress();
          return painted;
        })(),
      ]);
      return { ...loaded, painted, difficulty: DEFAULT_DIFFICULTY, level, campaignKeep } satisfies GameStartData;
    }, () => this.scene.restart({ screen: 'first' }));
    if (data) this.scene.start('game', data);
  }

  /** Milestone 60: fetch the 3D look's chunk and models, then start its scenario. Without WebGL 2 the title opens instead. */
  private async startLook3d(): Promise<void> {
    try {
      const module = await import('./look3d/index');
      if (!module.supported()) throw new Error('WebGL 2 is not available');
      // &sky=night shows the spike under the night light (milestone 61a, for review: no Meadow level is a night level yet).
      // &board=riverbend or switchback plays the same scenario on that board (milestone 62).
      // &camera=a, b or c shows a landscape angle under review (milestone 63).
      const query = new URLSearchParams(location.search);
      const look3d = await module.loadLook3d(query.get('sky') === 'night', query.get('board'), query.get('camera'));
      // The new interface's build bar uses the Classic tower icons.
      const classicTowerIcons = newInterface() ? await loadClassicTowerIcons(this.textures, new AbortController().signal) : undefined;
      // The title, which takes the new interface's loading card away, is skipped.
      if (newInterface()) document.getElementById('loading')?.remove();
      this.scene.start('game', { difficulty: DEFAULT_DIFFICULTY, level: look3d.level, look3d, classicTowerIcons } satisfies GameStartData);
    } catch (error) {
      console.warn('The 3D look could not start', error);
      this.scene.restart({ screen: 'first' });
    }
  }

  private startGame(data: GameStartData): void {
    if (this.starting || this.restartPending) return;
    this.starting = true;
    // Milestone 65: the 3D look, where it can be drawn; Painted where it cannot. The citadel (step C3) is drawn
    // in grey in 3D; where 3D cannot be drawn it plays in the Classic drawing, as for Painted players.
    const chosen = this.lookStore.get(), look = chosen === '3d' && no3d ? 'painted' : chosen;
    if (look === '3d') {
      void this.start3d(data);
      return;
    }
    // The Mountain Pass, the wood, the wooded old boards (levels 68, 70 and 72), the marsh, the toll-bridge town and the
    // citadel's tiers have no painted board: they play in Classic whatever look is chosen. Harvest Fires' autumn boards
    // (a board of their own without trees) keep the painted board, as on their branch.
    const paintedMap = look === 'painted' && data.map !== 'pass' && data.map !== 'wood' && data.map !== 'marsh' && data.map !== 'bridgetown' && !data.level?.board?.trees?.length
      && !isCitadelBoard(data.map) ? data.map ?? DEFAULT_MAP : undefined;
    if (!paintedMap) {
      // A siege on the citadel releases the painted fields, as the Old Keep's siege did (since step T3 the finale is
      // on tier five): the Painted and Showpiece art would otherwise stay decoded through the Classic fight.
      if (isCitadelBoard(data.map)) releasePaintedTextures(this.textures);
      if (newInterface()) void this.startClassic(data);
      else this.scene.start('game', data);
      return;
    }
    const sharp = newInterface();
    if (sharp) releasePaintedTextures(this.textures);
    const request = new AbortController();
    this.paintedLoad = request;
    this.progress = 0;
    this.refreshLoading();
    const canvasScale = this.game.canvas.getBoundingClientRect().width / this.scale.gameSize.width;
    const density = paintedDensity(canvasScale, window.devicePixelRatio);
    void loadPainted(this.textures, paintedMap, density, (progress) => {
      this.progress = progress;
      this.refreshLoading();
    }, request.signal, sharp ? { sharp: true, level: data.level } : undefined).then(async (painted) => {
      let showpiece: GameStartData['showpiece'];
      if (painted && this.lookStore.showpieceRequested && paintedMap === 'meadow' && (!data.level || data.level.id === 1)) {
        // Bound both the optional code fetch and art decode. A broken
        // experiment must still let the player into their Painted game.
        const timer = setTimeout(() => request.abort(), 8000);
        try {
          const signal = request.signal;
          showpiece = await Promise.race([
            import('./showpiece/showpiece').then(async module =>
              await module.loadPasture(this.textures, painted.density, signal) ? module.Showpiece : undefined),
            new Promise<undefined>(resolve => {
              if (signal.aborted) resolve(undefined);
              else signal.addEventListener('abort', () => resolve(undefined), { once: true });
            }),
          ]);
        } catch { /* The complete Painted scene is already ready. */ }
        finally { clearTimeout(timer); }
      }
      if (this.paintedLoad !== request) {
        painted?.sharp?.release();
        return;
      }
      this.paintedLoad = undefined;
      this.progress = null;
      this.scene.start('game', { ...data, painted, showpiece, paintedFallback: !painted });
    });
  }

  /**
   * Milestone 65: a campaign level or free play in the 3D look. Without WebGL 2, or when a 3D file fails to load (offline
   * before the files were ever fetched), the game starts in Painted instead, and so does every game after it this visit.
   */
  private async start3d(data: GameStartData): Promise<void> {
    const request = new AbortController();
    this.paintedLoad = request;
    this.progress = 0;
    this.refreshLoading();
    let started: GameStartData | undefined;
    try {
      const module = await import('./look3d/index');
      if (!module.supported()) throw new Error('WebGL 2 is not available');
      const look3d = await module.loadLook3dGame(data.level, data.map ?? DEFAULT_MAP);
      const classicTowerIcons = newInterface() ? await loadClassicTowerIcons(this.textures, request.signal) : undefined;
      started = { ...data, look3d, classicTowerIcons };
    } catch (error) {
      console.warn('The 3D look could not start; playing in Painted', error);
      no3d = true;
    }
    if (this.paintedLoad !== request) {
      started?.classicTowerIcons?.release();
      return;
    }
    this.paintedLoad = undefined;
    this.progress = null;
    if (started) {
      this.scene.start('game', started);
      return;
    }
    this.refreshLoading();
    this.starting = false;
    this.startGame(data);
  }

  private async startClassic(data: GameStartData): Promise<void> {
    const request = new AbortController();
    this.paintedLoad = request;
    this.progress = 0;
    this.refreshLoading();
    const classicTowerIcons = await loadClassicTowerIcons(this.textures, request.signal);
    if (this.paintedLoad !== request) {
      classicTowerIcons?.release();
      return;
    }
    this.paintedLoad = undefined;
    this.progress = null;
    this.scene.start('game', { ...data, classicTowerIcons });
  }

  uiState(): TitleUiState {
    const line = this.bestLine;
    const bestLine =
      line === null || line.text === ''
        ? null
        : { text: line.text, rect: { x: line.x - line.width / 2, y: line.y - line.height / 2, width: line.width, height: line.height } };
    return {
      screen: this.page, stops: this.mapStops, lockedMessage: this.lockedMessage, levelId: this.card?.id ?? null,
      scene: 'title', difficulty: this.selected, map: this.selectedMap, ready: this.isReady,
      look: this.lookStore.get(), loading: this.progress, bestLine,
    };
  }

  /** Whether the menu has been drawn and its buttons take clicks. */
  get isReady(): boolean {
    return this.ready && this.input.enabled;
  }

  /**
   * `title:easy`, `title:normal`, `title:hard`, `title:play` and (milestone
   * 27) `title:map:meadow`, `title:map:switchback`, `title:map:riverbend`,
   * once the menu is ready (none before).
   */
  rects(): Record<string, Rect> {
    const out: Record<string, Rect> = {};
    if (!this.isReady) return out;
    for (const [key, button] of this.campaignButtons) out[key] = button.rect;
    for (const [l, b] of this.levelButtons) out[`title:${l}`] = b.rect;
    for (const [m, b] of this.mapButtons) out[`title:map:${m}`] = b.rect;
    for (const [look, button] of this.lookButtons) out[`title:look:${look}`] = button.rect;
    if (this.playButton && (this.page === 'freePlay' || this.page === 'levelCard')) out['title:play'] = this.playButton.rect;
    if (this.muteButton) out['title:mute'] = this.muteButton.bounds;
    return out;
  }
}
