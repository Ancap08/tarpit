// Display names (milestone 22, DECISIONS.md "display names"): every name the
// player reads, keyed by the internal id. Internal ids never change; a rename
// is an edit here (plus regenerated screenshot baselines). Tests that check a
// display string build it from these tables, so a rename changes no test.

import { LEVELS, allTowers } from '../sim/levels.ts';
import { ACT_THREE_LEVELS } from '../sim/actThreeLevels.ts';
import { BOONS } from '../sim/boons.ts';
import { BARREL_RECHARGE_TICKS } from '../sim/specials.ts';
import { PURSE_GOLD } from '../sim/helps.ts';
import { TICKS_PER_SECOND } from '../sim/time.ts';
import { THREE_STAR_LIVES } from '../sim/levelTypes.ts';
import type { BoonId, Difficulty, EnemyType, LevelDef, LevelFeat, LevelMapId, LevelTaxes, MapId, SpecialType, TargetingMode, TaxKind, TowerLevel, TowerType, UpgradePath } from '../sim';

/** The wave 10 boss (docs/SCOPE-v4.md, milestone 23): the HUD boss bar and the wave 10 preview. */
export const BOSS_NAME = 'Assessor Grumblefoot';
export const GRUMBLEMAW_NAME = 'King Grumblemaw';

/** Full names for cards, tips and boss introductions. */
export const ENEMY_NAMES: Readonly<Record<EnemyType, string>> = {
  goblin: 'Goblin Collector',
  wolf: 'Revenue Hound',
  troll: 'Toll Troll',
  harpy: 'Royal Harpy',
  shieldbearer: 'Redcoat Shieldbearer',
  boss: BOSS_NAME,
  grumblemaw: GRUMBLEMAW_NAME,
  ram: 'The Final Notice',
};

/** Compact names for the HUD's counted list and its uncounted boss suffix. */
export const ENEMY_SHORT_NAMES: Readonly<Record<EnemyType, string>> = {
  goblin: 'Collector',
  wolf: 'Hound',
  troll: 'Toll Troll',
  harpy: 'Harpy',
  shieldbearer: 'Redcoat',
  boss: 'Grumblefoot',
  grumblemaw: 'Grumblemaw',
  ram: 'Ram',
};

export const GUARD_NAMES = ['Axeman', 'Swordsman', 'Archer', 'Captain'] as const;

/** Tower names, as on the build bar ("Musketeer  50"). */
export const TOWER_NAMES: Readonly<Record<TowerType, string>> = {
  musketeer: 'Musketeer',
  cannon: 'Cannon',
  tarpit: 'Tar Pit',
  longbow: 'Longbow',
  mortar: 'Mortar',
  firepot: 'Fire Pot',
};

/** Short tower names for the labels under towers on the map ("Musket", "Tar+"). */
export const TOWER_SHORT_LABELS: Readonly<Record<TowerType, string>> = {
  musketeer: 'Musket',
  cannon: 'Cannon',
  tarpit: 'Tar',
  longbow: 'Longbow',
  mortar: 'Mortar',
  firepot: 'Fire',
};

/** Targeting mode names, as on the tower panel's cycle button ("Target: First"). */
export const TARGETING_LABELS: Readonly<Record<TargetingMode, string>> = {
  first: 'First',
  last: 'Last',
  strongest: 'Strongest',
};

/** The tower panel's targeting button text for `mode` ("Target: First"). */
export function targetingButtonText(mode: TargetingMode): string {
  return `Target: ${TARGETING_LABELS[mode]}`;
}

/** Difficulty level names (milestone 25): the title menu's buttons and the HUD tag. */
export const DIFFICULTY_LABELS: Readonly<Record<Difficulty, string>> = {
  easy: 'Easy',
  normal: 'Normal',
  hard: 'Hard',
};

/** Map names (milestone 27): the title menu's thumbnails and the best-score line. */
export const OLD_KEEP_NAME = 'Old Keep';
export const KEEP_TEXT = {
  loading: 'Loading the Old Keep…',
  failed: 'The Old Keep could not load.',
  back: 'Back to title',
} as const;

/**
 * True on the development server and the private playtest build (`chapters`
 * mode), which carry the private road's chapters from level 76. The release
 * build folds it to false and drops what it guards, chapter names and all, as
 * it reaches nothing above 35. Where Node loads this file without Vite
 * (vite.config.ts, Playwright specs) there is no import.meta.env, and it is true.
 */
const PRIVATE_ROAD = true;

export const MAP_NAMES: Readonly<Record<LevelMapId, string>> = {
  keep: OLD_KEEP_NAME,
  citadel: 'Citadel',
  citadel2: 'Citadel II',
  citadel3: 'Citadel III',
  citadel4: 'Citadel IV',
  citadel5: 'Citadel V',
  pass: 'Mountain Pass',
  wood: 'The Wood',
  marsh: 'The Marsh',
  // The toll-bridge town's board name holds the chapter's name: on the private road only (PRIVATE_ROAD).
  bridgetown: PRIVATE_ROAD ? 'Toll-Bridge Town' : '',
  meadow: 'Meadow',
  switchback: 'Switchback',
  riverbend: 'Riverbend',
};

/** The title menu's words (TitleScene.ts, milestone 25). */
export const TITLE_TEXT = {
  title: 'Tarpit',
  loading: 'Loading',
  slogan: 'Taxation is theft',
  story: 'The King wants your gold. Keep it.',
  subtitle: 'a tower defense game',
  difficulty: 'Difficulty',
  /** The map row's caption (milestone 27). */
  map: 'Map',
  look: 'Look',
  classic: 'Classic',
  painted: 'Painted',
  /** Milestone 65: the third look, and the default. */
  '3d': '3D',
  play: 'Play',
  prompt: 'Pick a difficulty and a map, then press Play',
} as const;

export function paintedLoadingText(progress: number, compact = false): string {
  const amount = `${Math.floor(progress * 100)}%`;
  return compact ? `Loading\n${amount}` : `Loading painted art ${amount}`;
}

export const PAINTED_FALLBACK = 'Painted art could not load. Playing Classic.';
export const paintedSheetMissing = (name: string): string => `Painted sheet is missing: ${name}`;

export const PAUSE_TEXT = {
  button: 'Pause', title: 'Paused', resume: 'Resume', restart: 'Restart', confirm: 'Confirm restart',
} as const;

/** The end screens' words (endText.ts and the end screen's buttons). */
export const END_TEXT = {
  playAgain: 'Play again',
  menu: 'Menu',
  wonTitle: 'Victory!',
  wonLives: 'The village stands. Lives left:',
  wonGold: 'Gold left:',
  lostTitle: 'The village fell',
  lostWave: 'Reached wave',
  /** The win screen's primary button (milestone 26): play on into endless waves. */
  keepGoing: 'Keep going',
} as const;

/** The HUD's wave counter: "Wave 3/20", or "Wave 21" in an endless game (milestone 26). */
export const HUD_STAT_LABELS = ['Gold', 'Lives', 'Wave'] as const;

export function waveNumberText(wave: number, endless: boolean, lastWave: number): string {
  return endless ? String(wave) : `${wave}/${lastWave}`;
}

export function waveCounterText(wave: number, endless: boolean, lastWave: number): string {
  return `${HUD_STAT_LABELS[2]} ${waveNumberText(wave, endless, lastWave)}`;
}

/** The lose screen's line: "Reached wave 7 of 20", or "Reached wave 24" in an endless game (milestone 26). */
export function reachedWaveText(wave: number, endless: boolean, lastWave: number): string {
  return endless ? `${END_TEXT.lostWave} ${wave}` : `${END_TEXT.lostWave} ${wave} of ${lastWave}`;
}

/**
 * The title menu's high-score line (milestone 26; milestone 27 names the
 * map too): "Best on Riverbend, Normal: 12 waves".
 */
export function bestScoreText(map: MapId, difficulty: Difficulty, waves: number): string {
  return `Best on ${MAP_NAMES[map]}, ${DIFFICULTY_LABELS[difficulty]}: ${waves} ${waves === 1 ? 'wave' : 'waves'}`;
}

/**
 * The tower panel's button words (milestone 25a moved them here). In setup an
 * unlocked tower's Sell reads `remove` (full refund) and an upgrade bought
 * this setup phase turns the Upgrade slot into `undoUpgrade`.
 */
/**
 * The wood's tree rule (docs/SCOPE-v5.md, step W1) in play: the total price
 * shown over a tree before building on it, the Build confirmation there, and
 * the refusal for too little gold. Draft words for Kyle's review.
 */
export const WOOD_TEXT = {
  price: (total: number) => `${total} gold with the tree`,
  build: (total: number) => `Build · ${total}`,
  short: (total: number) => `Needs ${total} gold`,
} as const;

export const PANEL_TEXT = {
  upgrade: 'Upgrade',
  undoUpgrade: 'Undo upgrade',
  sell: 'Sell',
  remove: 'Remove',
  notEnoughGold: 'Not enough gold',
  build: 'Build',
  chooseUpgrade: 'Choose an upgrade',
  ready: 'Ready',
  towerMeta: (level: number, kills: string) => `Level ${level} · ${kills}`,
  damage: (amount: number) => `−${Math.max(1, Math.round(amount))}`,
} as const;

export const PATH_NAMES: Readonly<Record<TowerType, Record<UpgradePath, string>>> = {
  musketeer: { A: 'Sharpshooter', B: 'Volley' },
  cannon: { A: 'Heavy Shot', B: 'Quick Loader' },
  tarpit: { A: 'Deep Tar', B: 'Feathers' },
  longbow: { A: 'War Bow', B: 'Quick Draw' },
  mortar: { A: 'Siege Shell', B: 'Wide Burst' },
  firepot: { A: 'Inferno', B: 'Lasting Flames' },
};

export function towerPanelTitle(type: TowerType, level: TowerLevel, path?: UpgradePath): string {
  return `${path ? PATH_NAMES[type][path] : TOWER_NAMES[type]} · Level ${level}`;
}

const PATH_DESCRIPTIONS: Readonly<Record<TowerType, Record<UpgradePath, string>>> = {
  musketeer: { A: 'Farther, harder shots', B: 'Fires much faster' },
  cannon: { A: 'A much bigger blast', B: 'Fires twice as fast' },
  tarpit: { A: 'Slows enemies to a crawl', B: 'Tarred enemies run back.' },
  longbow: { A: 'Hits almost twice as hard', B: 'Fires almost twice as fast' },
  mortar: { A: 'Hits much harder', B: 'Blast reaches twice as far' },
  firepot: { A: 'Hotter, shorter burns', B: 'Burns twice as long' },
};

/** The upgrade's change from level two. Rewards are applied separately by the sim. */
export function pathDescription(type: TowerType, path: UpgradePath): string {
  return PATH_DESCRIPTIONS[type][path];
}

export const TAX_NAMES: Readonly<Record<TaxKind, string>> = {
  windowTax: 'Window Tax', frozenPurse: 'Frozen Purse', forcedMarch: 'Forced March',
  curfew: 'Curfew', noLoitering: 'No Loitering', rationing: 'Rationing',
};

export function taxStatusText(taxes: LevelTaxes | undefined, standing?: number): string {
  if (!taxes) return '';
  return (Object.keys(TAX_NAMES) as TaxKind[]).filter(key => taxes[key] !== undefined).map(key => {
    return key === 'rationing' && taxes.rationing !== undefined && standing !== undefined && standing >= taxes.rationing
      ? 'Rationing (full)' : TAX_NAMES[key];
  }).join(' · ');
}

export function towerCountText(standing: number, cap: number): string {
  return `${standing}/${cap} towers`;
}

export function autoWaveText(seconds: number): string {
  return `Start in ${seconds}s`;
}

/** The Start Wave button's label (milestone 25c moved it here from hud.ts). */
export const START_WAVE_TEXT = 'Start Wave';

/**
 * Milestone 25c: the Start Wave button's words while the next wave can be
 * called early ("Call next  +14"), and the tower panel's kill count line
 * ("Kills 43").
 */
export const CALL_EARLY_TEXT = 'Call next';
export const KILLS_TEXT = 'Kills';

/** The Start Wave button's label while a call is possible: "Call next  +14". */
export function callEarlyLabel(bonus: number, stacked = false): string {
  return `${CALL_EARLY_TEXT}${stacked ? '\n' : '  '}+${bonus}`;
}

/** The tower panel's kill count line: "Kills 43". */
export function killsLabel(kills: number, atCampaignCap = false, capSeparator = ' · '): string {
  return `${KILLS_TEXT} ${kills}${atCampaignCap ? capSeparator + 'Max for this level' : ''}`;
}

/** Special attack names (milestone 25b): the HUD popup's buttons. */
export const SPECIAL_NAMES: Readonly<Record<SpecialType, string>> = {
  keg: 'Powder Keg',
  tarBarrel: 'Tar Barrel',
  fireArrows: 'Fire Arrows',
  barricade: 'Barricade',
  guards: 'Guards',
};

const featherBarrelWait = rechargeText(BARREL_RECHARGE_TICKS, TICKS_PER_SECOND, true);
export const TAR_BARREL_DESCRIPTION = `Feathers a crowd. Next special in ${featherBarrelWait}.`;

/** The HUD's special button label (milestone 25b). */
export const SPECIAL_BUTTON_TEXT = 'Special';

/** The word the 3D look's archers call over the town as the Fire Arrows volley looses (milestone 63). */
export const FIRE_ARROWS_LOOSE_TEXT = 'LOOSE!';

/** The verb in the aim banner per special (milestone 30). */
const SPECIAL_VERBS: Readonly<Record<SpecialType, string>> = { keg: 'throw', tarBarrel: 'drop', fireArrows: 'shoot', barricade: 'place', guards: 'send' };

export const BARRICADE_UNLOCKED = 'Barricade unlocked';
export function heldCountText(count: number): string {
  return `x${count}`;
}
export const GUARDS_UNLOCKED = 'Guards unlocked';
export const GUARDS_UNLOCK_HINT = `Use ${SPECIAL_BUTTON_TEXT} to send four guards.`;
export const BARRICADE_UNLOCK_HINT = `Use ${SPECIAL_BUTTON_TEXT} to block the trail.`;
export const BARRICADE_AIM_REASONS = {
  'off-trail': 'Aim closer to the trail.',
  'out-of-bounds': 'Aim inside the map.',
  'near-spawn': 'Too close to the cave.',
  'near-exit': 'Too close to the exit.',
} as const;

/**
 * The aim banner over the map while a special is aimed (milestone 30):
 * the main line ("Tap the trail to drop the Tar Barrel"), then a smaller
 * hint saying how to cancel (and, on touch, how to hold and aim).
 */
export function aimBannerText(type: SpecialType, touch: boolean, compact = false): { main: string; hint: string } {
  if (compact) return {
    main: `${touch ? 'Tap' : 'Click'} the trail to ${SPECIAL_VERBS[type]} ${SPECIAL_NAMES[type]}`,
    hint: touch ? `Hold, aim, lift. ${SPECIAL_BUTTON_TEXT} cancels.` : `Esc or ${SPECIAL_BUTTON_TEXT} again cancels.`,
  };
  return {
    main: `${touch ? 'Tap' : 'Click'} the trail to ${SPECIAL_VERBS[type]} ${type === 'guards' ? 'guards' : `the ${SPECIAL_NAMES[type]}`}`,
    hint: touch ? `Or hold to aim and lift to let go. ${SPECIAL_BUTTON_TEXT} again cancels.` : `Esc or ${SPECIAL_BUTTON_TEXT} again cancels.`,
  };
}

/**
 * The aim banner's geometry (milestone 30, shared from milestone 34 so the
 * map decoration keeps clear of it): its top (px below the map's top
 * edge), height, the two lines' font sizes and the side padding added to
 * the wider line.
 */
export const AIM_BANNER = { top: 8, height: 46, mainPx: 18, hintPx: 13, padX: 32 } as const;

/** Courier New (FONT, monospace) advances 0.6 of the font size per character. */
export const MONO_ADVANCE = 0.6;

/** The aim banner's widest possible width in px: its longest main or hint line over every special, click and touch. */
export function aimBannerMaxWidth(): number {
  let widest = 0;
  for (const type of Object.keys(SPECIAL_NAMES) as SpecialType[]) {
    for (const touch of [false, true]) {
      const t = aimBannerText(type, touch);
      widest = Math.max(widest, t.main.length * AIM_BANNER.mainPx * MONO_ADVANCE, t.hint.length * AIM_BANNER.hintPx * MONO_ADVANCE);
    }
  }
  return Math.ceil(widest + AIM_BANNER.padX);
}

/** The label at a special's spot for about 1.5 s after it lands (milestone 30): "3 hit" or "Missed". */
export function specialResultText(hits: number): string {
  return hits > 0 ? `${hits} hit` : 'Missed';
}

/** The Special button's label while it recharges (milestone 30): whole seconds left, rounded up ("Wait 12s"). */
export function rechargeText(ticksLeft: number, ticksPerSecond: number, compact = false): string {
  return `${compact ? '' : 'Wait '}${Math.ceil(ticksLeft / ticksPerSecond)}s`;
}

/** The speed button's label while it is held for 3x (milestone 30); 1x and 2x read "1x" and "2x". */
export function speedLabel(speed: 1 | 2 | 3): string {
  return `${speed}x`;
}

/** The small mark under the Gold readout once the gold cheat was used (milestone 30). */
export const CHEAT_MARK = 'cheat used';

/** Milestone 71: the short banner each hidden help shows when it works (heading and line under it). */
export const HELP_TEXT = {
  purse: { text: 'A purse in the grass.', sub: `${PURSE_GOLD} gold.` },
  quickHands: { text: 'Quick hands.', sub: 'The Special is ready.' },
} as const;

/**
 * Milestone 31 (effects): the wave banners ("Wave 3", "Wave 3 cleared" with
 * "+20 gold" under it), the boss banner's second line, and the gold that
 * floats up from a kill ("+2").
 */
export function waveStartBanner(wave: number): string {
  return `Wave ${wave}`;
}
export function waveClearBanner(wave: number): string {
  return `Wave ${wave} cleared`;
}
export function bonusGoldText(bonus: number): string {
  return `+${bonus} gold`;
}
export const BOSS_BANNER_SUB = 'is coming';
export function goldGainText(amount: number): string {
  return `+${amount}`;
}

/** Milestone 33: the mute button's state words and the key hint (window.__tarpit.audio() label and hint; README). */
export const MUTE_TEXT = {
  on: 'Sound on',
  off: 'Sound off',
  hint: 'M turns the sound on or off',
} as const;

/** The intermission reward, its held icons and the campaign's new moments. */
export const BOON_NAMES: Readonly<Record<BoonId, string>> = {
  longBarrels: 'Long Barrels',
  keenArrows: 'Keen Arrows',
  warChest: 'War Chest',
  stickyTar: 'Sticky Tar',
  hotCoals: 'Hot Coals',
  quickHands: 'Quick Hands',
  stoneWalls: 'Stone Walls',
  veteranCrews: 'Veteran Crews',
  biggerBlasts: 'Bigger Blasts',
};

export const REWARD_KEYS: readonly string[] = ['1', '2', '3'];
export const BOON_PENDING_TEXT = 'Pick a reward';
export const BOON_WAVE_TEXT = 'Reward wave';
export const REWARD_PICKED_TEXT = 'Reward picked';
export const LAST_WAVE_TEXT = 'Last wave';
export const BOSS_WAVE_NEXT_TEXT = 'Boss next';
export const ACT_TWO_TEXT = 'Act II';
export const PACK_CALL_TEXT = 'Revenue Hounds at the cave!';
export const GRUMBLEMAW_SUB = 'is here';

export function rewardTitle(wave: number): string {
  return `Wave ${wave} reward`;
}

export function heldBoonsText(boons: readonly BoonId[]): string {
  return boons.length === 0 ? '' : `Rewards: ${boons.map((id) => BOON_NAMES[id]).join(' · ')}`;
}

export function boonDescription(id: BoonId): string {
  const value = BOONS[id].value;
  const gain = Math.round((value - 1) * 100);
  switch (id) {
    case 'longBarrels': return `Cannons and Mortars reach ${gain}% farther`;
    case 'keenArrows': return `Longbows hit ${gain}% harder`;
    case 'warChest': return `${value} gold right now`;
    case 'stickyTar': return `Tar slows enemies ${value === 2 ? 'twice as long' : `${gain}% longer`}`;
    case 'hotCoals': return `Fire burns ${gain}% hotter`;
    case 'quickHands': return `Specials come back ${-gain}% sooner`;
    case 'stoneWalls': return `${value} more lives`;
    case 'veteranCrews': return `Every tower fires ${gain}% faster`;
    case 'biggerBlasts': return `Explosions are ${gain}% bigger`;
  }
}

export function blockedWaveLabel(pending: boolean, reason: string): string {
  return pending ? `${START_WAVE_TEXT}\n${BOON_PENDING_TEXT}` : `${CALL_EARLY_TEXT}\n${reason}`;
}

export const CAMPAIGN_END = {
  palace: 'The palace came down in the village square. By morning it was a school. The King paid his first toll.',
  cheated: 'Gold cheat: next level open, no stars',
  cheatedLast: 'Gold cheat used: no stars saved',
  next: 'Next level',
  map: 'Level map',
  retry: 'Try again',
  complete: 'Campaign complete!',
} as const;

export function livesLeftText(lives: number): string {
  return `Lives left: ${lives}`;
}

export function starGoalText(lives: number, stars: 2 | 3): string {
  return `Finish with ${lives} lives for ${stars === 2 ? 'two' : 'three'} stars`;
}

const secondAct = LEVELS.filter(level => level.taxes);
const smallNumbers = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const numberWord = (n: number) => smallNumbers[n] ?? String(n);
const capitalized = (word: string) => word[0].toUpperCase() + word.slice(1);
const percent = (rate: number) => `${Number((rate * 100).toFixed(8))}%`;
const spokenShare = (rate: number) => rate === 0.2 ? 'one fifth' : rate === 0.1 ? 'a tenth' : percent(rate);

function taxValue(level: LevelDef, key: TaxKind): number {
  const value = level.taxes?.[key];
  if (value === undefined) throw new Error(`Level ${level.id} has no ${key} for its notice`);
  return value;
}

const taxedLevels: readonly LevelDef[] = [...LEVELS, ...ACT_THREE_LEVELS];

function levelTaxWord(id: number, key: TaxKind): string {
  return numberWord(taxValue(taxedLevels.find(level => level.id === id)!, key));
}

/** Commissioned wording with the amounts read from the same record as combat. */
export function secondActNotice(level: LevelDef): string {
  const tax = (key: TaxKind) => taxValue(level, key);
  const kinds = (Object.keys(TAX_NAMES) as TaxKind[]).filter(key => level.taxes?.[key] !== undefined);
  switch (kinds.join('+')) {
    case 'windowTax': return `A tax on windows. Each tower you build adds ${percent(tax('windowTax'))} to the price of the next.`;
    case 'forcedMarch': return `Quick march! My collectors now travel ${spokenShare(tax('forcedMarch'))} faster.`;
    case 'noLoitering': return `No loitering. The next wave comes ${numberWord(tax('noLoitering'))} seconds after the last, ready or not.`;
    case 'curfew': return `By royal measure, every tower now shoots ${percent(tax('curfew'))} less far.`;
    case 'frozenPurse': return `Your purse is frozen. Nothing for a fallen collector; ${tax('frozenPurse')} gold for each wave cleared.`;
    case 'rationing': return `${capitalized(numberWord(tax('rationing')))} tower permits, no more. Take one down to put another up.`;
    case 'curfew+noLoitering': return `Curfew, and no loitering. Towers reach ${spokenShare(tax('curfew'))} less far; waves come ${numberWord(tax('noLoitering'))} seconds apart.`;
    case 'forcedMarch+rationing': return `${capitalized(numberWord(tax('rationing')))} permits, and my collectors march ${percent(tax('forcedMarch'))} faster.`;
    case 'windowTax+curfew': return `Windows again, and a curfew. Each tower adds ${percent(tax('windowTax'))} to the next; all shoot ${spokenShare(tax('curfew'))} less far.`;
    case 'windowTax+rationing': return `${capitalized(numberWord(tax('rationing')))} tower permits, each in triplicate. Every tower you build adds ${percent(tax('windowTax'))} to the price of the next.`;
    case 'frozenPurse+curfew': return `Purse frozen: ${tax('frozenPurse')} gold a wave, nothing for kills. Towers reach ${spokenShare(tax('curfew'))} less far.${level.endingBoss && ENEMY_NAMES[level.endingBoss] === GRUMBLEMAW_NAME ? ' I am coming myself.' : ''}`;
    // Tax combinations without a commissioned notice use one sentence per rule.
    default: return kinds.map(key => key === 'rationing'
      ? `I issue ${numberWord(tax(key))} tower permits.`
      : `${capitalized(taxRules[key](tax(key)))}.`).join(' ');
  }
}

export { secondActNotice as royalTaxNotice };

const taxRules: Record<TaxKind, (value: number) => string> = {
  windowTax: v => `each tower adds ${percent(v)} to the next`,
  frozenPurse: v => `${v} gold per wave, none for kills`,
  forcedMarch: v => `collectors move ${percent(v)} faster`,
  curfew: v => `towers reach ${percent(v)} less far`,
  noLoitering: v => `${v} seconds between waves`,
  rationing: v => `${v} towers at most`,
};

export function levelTaxRows(taxes: LevelTaxes) {
  return (Object.keys(TAX_NAMES) as TaxKind[]).flatMap(kind => {
    const value = taxes[kind];
    return value === undefined ? [] : [{ kind, title: TAX_NAMES[kind], description: taxRules[kind](value) }];
  });
}

export function levelTaxLines(taxes: LevelTaxes): string[] {
  return levelTaxRows(taxes).map(({ title, description }) => `${title}: ${description}`);
}

/**
 * The private road's ordinary chapters from level 76 (docs/SCOPE-v5.md,
 * "Joining the chapters to the road"): each level's name, twist and tips,
 * moved here from the chapter's own file. Draft words for Kyle's review.
 * LEVEL_NAMES and the tips add them under PRIVATE_ROAD (see it above).
 */
const ROAD_WORDS: Readonly<Record<number, { readonly name: string; readonly twist: string; readonly tips: readonly string[] }>> = {
  // Hard Winter, levels 76 to 85 (act 9).
  76: {
    name: 'First Frost',
    twist: 'The pond is frozen. You can build on the ice.',
    tips: ['Ice is open ground. A tower on it costs its usual price.', 'The pond sits inside the first bend. Towers there reach two lanes.'],
  },
  77: {
    name: 'Thin Ice',
    twist: 'A frozen pond beside the switchbacks.',
    tips: ['Build between the lanes first. One tower covers two of them.', 'The pond is out of the way until a road crosses it.'],
  },
  78: {
    name: 'The Frozen Bend',
    twist: 'The river is ice. Build under the arch.',
    tips: ['The river under the arch is open ground now.', 'A tower on the ice reaches both sides of the arch.'],
  },
  79: {
    name: 'Over the Ice',
    twist: 'In the last wave, enemies cross the pond.',
    tips: ['The blue road across the ice opens in the last wave.', 'It is shorter than the main road. Keep a tower near where they meet.'],
  },
  80: {
    name: 'The Frozen Tarn',
    twist: 'The tarn is frozen, and some enemies come up it.',
    tips: ['Enemies on the ice road skip the coil.', 'Guard the gorge, where the ice road meets the main road.'],
  },
  81: {
    name: 'Black Ice',
    twist: 'Three waves send enemies across the pond.',
    tips: ['The ice road runs straight to the last lane.', 'Towers on the pond beside the ice road hit both roads.'],
  },
  82: {
    name: 'The Frozen Ford',
    twist: 'Enemies cross the frozen river to the foot of the arch.',
    tips: ['The ice road joins at the foot of the arch.', 'Build there and on the river to cover both roads.'],
  },
  83: {
    name: 'Snow on the Pass',
    twist: 'Less gold, and the ice road in four waves.',
    tips: ['Gold is short. Upgrade before you build more.', 'Keep one tower near the gorge for the ice road.'],
  },
  84: {
    name: 'The Long Night',
    twist: 'The pond road opens in four waves.',
    tips: ['Hounds come by the ice. They are fast.', 'Tar on the ice road slows them before they join the main road.'],
  },
  85: {
    name: 'Hard Winter',
    twist: 'Five waves cross the river, and the boss comes last.',
    tips: ['Cover the ice road early. It opens in wave three.', 'Keep gold for the boss in the last wave.'],
  },
  // The Marsh Causeway, levels 86 to 95 (act 10).
  86: { name: 'The Causeway', twist: 'One high tide. Pale banks flood; islands stay dry.',
    tips: ['The wave preview says "High tide" before a flood.', 'Towers on pale banks rest while the tide is in.'] },
  87: { name: 'Reed Beds', twist: 'Two high tides.',
    tips: ['Put a few towers on the islands before the first flood.'] },
  88: { name: 'Eel Pools', twist: 'The south island has sunk.',
    tips: ['Banks are cheap ground between floods; islands carry you through them.'] },
  89: { name: 'Fog on the Fen', twist: 'Three high tides, the last on the last wave.',
    tips: ['Save the island spots for towers that must keep firing.'] },
  90: { name: 'Half Moon', twist: 'Every other wave is a high tide.',
    tips: ['Long-range towers on an island cover more of the road.'] },
  91: { name: 'Two Isles', twist: 'Only two islands are left; the banks are wider.',
    tips: ['The loop island reaches three lanes.'] },
  92: { name: 'Spring Tide', twist: 'The first wave comes in on a high tide.',
    tips: ['Your first towers should stand on an island.'] },
  93: { name: 'Drowned Lane', twist: 'Four high tides over eight waves.',
    tips: ['Upgrade island towers before you build more on the banks.'] },
  94: { name: 'Last Island', twist: 'One island, and the water all around.',
    tips: ['Every island spot counts. Fill the banks for the dry waves.'] },
  95: { name: 'The Tide Lord', twist: 'The boss comes on the last high tide.',
    tips: ['Keep the island strong for the last two waves.'] },
  // Mud Season, levels 96 to 105 (act 11). Its bare enemy names became the current ones (names.test.ts).
  96: { name: 'First Thaw', twist: 'Two long stretches of mud', tips: ['Walkers wade slowly through the mud: towers beside it get more shots.', 'Royal Harpies fly over the mud at full speed.'] },
  97: { name: 'Ruts', twist: 'The middle lanes are mud', tips: ['A tower between the two muddy lanes covers both.'] },
  98: { name: 'The Swollen Ford', twist: 'Mud either side of the river', tips: ['Tar and mud together slow a walker to a crawl.'] },
  99: { name: 'Meltwater Pass', twist: 'The crest is mud', tips: ['The crest is long and muddy: guard it well.'] },
  100: { name: 'Drying Out', twist: 'Half the mud is gone', tips: ['Shorter mud: fewer slow walkers to shoot.'] },
  101: { name: 'Puddles', twist: 'Short mud, more wings', tips: ['Royal Harpies ignore the mud. Keep some bows.'] },
  102: { name: 'The Last Ford', twist: 'Flocks over the river', tips: ['Longbows and muskets reach the flyers.'] },
  103: { name: 'High Melt', twist: 'Only the crest is wet', tips: ['One short stretch of mud: build where it lies.'] },
  104: { name: 'Spring Flight', twist: 'One puddle, many Royal Harpies', tips: ['The mud slows walkers only. The sky is the danger.'] },
  105: { name: 'The Mud King', twist: 'Assessor Grumblefoot comes last', tips: ['Assessor Grumblefoot wades the mud too. Save a special for him.'] },
  // The Toll-Bridge Town, levels 106 to 115 (act 12).
  106: {
    name: 'Two Bridges',
    twist: 'Nearly all of them take the North bridge. Nearly.',
    tips: ['The preview says which bridge each group takes.', 'A tower by one bridge does not reach the other.'],
  },
  107: {
    name: 'The Other Bridge',
    twist: 'This time most of them try the South bridge.',
    tips: ['Read the preview before you build.', 'Towers you placed for the North still help in the square.'],
  },
  108: {
    name: 'Half and Half',
    twist: 'Every wave splits evenly between the bridges.',
    tips: ['Build on both banks of the split, not one.', 'The town square sees both roads at the end.'],
  },
  109: {
    name: 'Market Day',
    twist: 'An even split, and more of everything.',
    tips: ['Two cheap towers, one per bridge, beat one big one.'],
  },
  110: {
    name: 'Houses on the Bank',
    twist: 'The town has built beside the bridges. Each wave changes bridge halfway.',
    tips: ['The houses take ground near the bridges. Build a little farther back.', 'Watch the preview: the second half comes by the other bridge.'],
  },
  111: {
    name: 'The Ford',
    twist: 'On some waves they wade the ford between the bridges.',
    tips: ['The ford is the shortest way. It opens only on the waves the preview marks.', 'A tower between the bridges can reach the ford.'],
  },
  112: {
    name: 'Low Water',
    twist: 'Houses by the bridges, and the ford open.',
    tips: ['Three roads, one purse. Spend where the preview points.'],
  },
  113: {
    name: 'Changing Sides',
    twist: 'Every wave starts on one bridge and ends on the other.',
    tips: ['Build for the second half too, not only the first.'],
  },
  114: {
    name: 'All Three Ways',
    twist: 'Both bridges and the ford, often at once.',
    tips: ['The town square is the last place all three roads meet.'],
  },
  115: {
    name: 'The Toll Is Due',
    twist: `A ${ENEMY_NAMES.boss} on each bridge at the end.`,
    tips: [`Each ${ENEMY_NAMES.boss} needs its own bridge held.`, 'Save for the last wave: one leak costs five lives.'],
  },
  // Harvest Fires, levels 116 to 125 (act 13).
  116: { name: 'Raking Day', twist: 'Six piles by the Meadow road. Light one when a crowd walks past it.',
    // The chapter's one new thing comes first on 116 (its draft words' rule).
    tips: ['Tap a leaf pile in a wave to light it. The road beside it burns for a few seconds: walkers on it catch fire, flyers do not. Each pile burns once.',
      'A pile does nothing until you tap it in a wave.', 'Wait for a crowd: each pile burns only once.'] },
  117: { name: 'Between the Rows', twist: 'On the Switchback a pile between two lanes burns both.',
    tips: ['A pile between two lanes catches walkers going both ways.'] },
  118: { name: 'Riverside Bonfire', twist: 'Five piles round the river, and a great pack of Revenue Hounds in the fifth wave.',
    tips: ['A pack runs close together: one pile catches many of them.'] },
  119: { name: 'Stubble on the Pass', twist: 'Five piles on the Mountain Pass, and a long climb.',
    tips: ['Tar and fire together: a tarred walker burns twice as fast.'] },
  120: { name: 'Fewer Leaves', twist: 'Only four piles on the Meadow now, and the waves are larger.',
    tips: ['Save a pile for the last wave.'] },
  121: { name: 'Smoke on the Lanes', twist: 'Four piles on the Switchback. The Revenue Hounds come fast.',
    tips: ['Hounds cross a stretch quickly: light it just before the pack arrives.'] },
  122: { name: 'Last of the Barley', twist: 'Three piles round the river, and Toll Trolls in numbers.',
    tips: ['A Toll Troll walks slowly: it burns for the whole stretch.'] },
  123: { name: 'Dry Gorge', twist: 'Three piles on the Pass and eight hard waves.',
    tips: ['Build first. The piles only help a defence that already holds.'] },
  124: { name: 'Two Embers', twist: 'Two piles on the Meadow. Make each one count.',
    tips: ['Two piles, eight waves: pick your two crowds.'] },
  156: { name: 'Matchstick Gate', twist: 'One charge under the seam.',
    tips: ['Tap the ring during a wave to fire the mine. Wait until the road circle is crowded.'] },
  157: { name: 'Red Fuse', twist: 'Two charges guard opposite bends.',
    tips: ['Each detonator fires once per wave. Keep blue for the last rush.'] },
  158: { name: 'Pay Dirt', twist: 'The Redcoats have a head start.',
    tips: ['Wait for the Revenue Hounds to catch them. One shot can break both lines.'] },
  159: { name: 'Blue Quartz', twist: 'Wings cross the shaft.',
    tips: ['The shock wave reaches Royal Harpies. Watch their shadows over the ring.'] },
  160: { name: 'The First Cave-In', twist: 'An echo runs down the gallery.',
    tips: ['Each charge now fires the middle seam a moment later. Catch the Assessor at red.'] },
  161: { name: 'Gravel Lung', twist: 'Dust rises in two long columns.',
    tips: ['Blow the first mine late so the echo catches the leaders.'] },
  162: { name: 'The Hearing', twist: 'The clerk brought witnesses.',
    tips: ['Hold blue until the Toll Trolls meet their escort.'] },
  163: { name: 'Taxman’s Lantern', twist: 'A lantern behind the shields.',
    tips: ['Strike the Assessor in the red circle before his guard catches up.'] },
  164: { name: 'Miner’s Holiday', twist: 'Three shifts on the same road.',
    tips: ['Keep a blast for the crowd in the middle.'] },
  165: { name: 'The Hollow Vault', twist: 'The King enters the powder room.',
    tips: ['Two charges mean two echoes. Space them out as the royal train passes.'] },
  166: { name: 'Brake Dust', twist: 'One cart on the high rail.',
    tips: ['Tap a winch once per wave. The cart races back toward the entrance and hits walkers in its path.'] },
  167: { name: 'Ore and Order', twist: 'A second brake below the first.',
    tips: ['Choose blue for a longer run. Wait for the rear guard to reach the track.'] },
  168: { name: 'Dead Weight', twist: 'The heavy shift takes its time.',
    tips: ['Let several Toll Trolls through before releasing the cart.'] },
  169: { name: 'The Incline', twist: 'No rails in the sky.',
    tips: ['Build Longbows above the grade. The cart cannot reach Royal Harpies.'] },
  170: { name: 'The Night Shift', twist: 'The pay wagon follows the crew.',
    tips: ['Drop the counterweight once the Assessor is on the rail.'] },
  171: { name: 'Switchman’s Bluff', twist: 'A blind corner hides the second train.',
    tips: ['Wait through the first bend. A full wagon can clear the next one.'] },
  172: { name: 'The Black Whistle', twist: 'A whistle answers from the back.',
    tips: ['Stall the lead Redcoats so their escort catches up.'] },
  173: { name: 'Runaway', twist: 'The track gets steeper.',
    tips: ['Release from blue as the first riders reach the middle of the track.'] },
  174: { name: 'Double Entry', twist: 'Two Assessors share a payroll.',
    tips: ['Roll the cart downhill with both on the rail.'] },
  175: { name: 'The Last Lift', twist: 'The King descends the shaft.',
    tips: ['Use the cart to clear his escort. Cover the final switch with heavy guns.'] },
  176: { name: 'First Pour', twist: 'Two presses plate the collectors.',
    tips: ['Tap a furnace to cool its matching press for six seconds. Each hot press adds armor against tower shots.'] },
  177: { name: 'Red Water', twist: 'The valve takes time to refill.',
    tips: ['Choose red before the column enters. Cold steel stays dull.'] },
  178: { name: 'Hammerfall', twist: 'A fast column races the valve.',
    tips: ['Cool red early, then switch before the leaders reach blue.'] },
  179: { name: 'Copper Moon', twist: 'The sky turns copper.',
    tips: ['Royal Harpies can pick up armor too. Quench the second press as they pass.'] },
  180: { name: 'The Royal Stamp', twist: 'The Assessor wants another coat.',
    tips: ['Follow him through both presses and deny him both layers.'] },
  181: { name: 'Steam Debt', twist: 'No rest for the furnace.',
    tips: ['Cool the press beside your best guns. Watch for white steam.'] },
  182: { name: 'Hot Money', twist: 'An escort for every ingot.',
    tips: ['Wait out the small groups. Cool the line for the heaviest convoy.'] },
  183: { name: 'Shift Change', twist: 'The late crew arrives under wings.',
    tips: ['Keep the far press cold while the Royal Harpies pass.'] },
  184: { name: 'Two Crowns', twist: 'Two purses on the line.',
    tips: ['Spend a valve cycle on each Assessor. Look for plate marks over their helmets.'] },
  185: { name: 'The Empty Throne', twist: 'An empty throne rolls out first.',
    tips: ['The King follows the decoy. Save the last quench for him.'] },
  186: { name: 'A String of Trouble', twist: 'The road ends in the clouds.',
    tips: ['Tap the winch to ground Royal Harpies for five seconds. Cannons and Tar Pits can reach them then.'] },
  187: { name: 'Windward', twist: 'A second flight rides the tailwind.',
    tips: ['Wait for the flock to fly over your strongest ground towers.'] },
  188: { name: 'Paper Wings', twist: 'The convoy carries its own escort.',
    tips: ['Reel the Royal Harpies into a crowd. Cannon splash hits both.'] },
  189: { name: 'Twin Spools', twist: 'Two winches on one line.',
    tips: ['Each spool works once per wave. Pull them five seconds apart for a longer catch.'] },
  190: { name: 'High Water Mark', twist: 'A collector in every updraft.',
    tips: ['Keep a winch ready when the Assessor brings down the sails.'] },
  191: { name: 'Skyhook', twist: 'The second flock comes late.',
    tips: ['Use red on the scouts. Keep blue for the wings behind the Redcoats.'] },
  192: { name: 'The Wind Ledger', twist: 'The bill arrives from above.',
    tips: ['Tar the road before you pull. Grounded fliers can be slowed.'] },
  193: { name: 'Crosswind', twist: 'Two wings meet at the bend.',
    tips: ['Drop both over the middle battery. Keep bows near the exit.'] },
  194: { name: 'Threadbare', twist: 'The line is fraying.',
    tips: ['Space the pulls. The second winch restarts the five seconds.'] },
  195: { name: 'The Sky Barge', twist: 'The King has taxed the wind.',
    tips: ['Drop the escort into the royal column. Leave Mortars room to fire.'] },
  196: { name: 'First Peal', twist: 'One flock answers each bell.',
    tips: ['Tap a bell when the column reaches its matching road ring. The flock knocks nearby enemies back.'] },
  197: { name: 'Lost Choir', twist: 'The valley answers twice.',
    tips: ['Ring each bell once per wave. Let the first flock scatter the pack before calling the next.'] },
  198: { name: 'Reveille', twist: 'The morning shift comes early.',
    tips: ['Drive Revenue Hounds back into the slower Redcoats.'] },
  199: { name: 'The Echo Stair', twist: 'Sound travels around the bend.',
    tips: ['Turn a group back through a Tar Pit or a waiting Cannon.'] },
  200: { name: 'Bronze Wing', twist: 'The Assessor holds his ground.',
    tips: ['Heavy enemies move a shorter distance. Ring the bell under your best guns.'] },
  201: { name: 'The Sixth Hour', twist: 'The last flight leaves at dusk.',
    tips: ['The flock hits air and ground. Wait until both reach the same ring.'] },
  202: { name: 'The Great Silence', twist: 'A silent bell waits on the ridge.',
    tips: ['Keep the blue bell for a late rescue. Watch the far bend.'] },
  203: { name: 'The Tolling Road', twist: 'They march to the beat.',
    tips: ['Use both bells to hold the column inside your longest crossfire.'] },
  204: { name: 'Double Funeral', twist: 'Two purses. Two processions.',
    tips: ['Turn the escort back just before each Assessor reaches the ridge.'] },
  205: { name: 'The King’s Ransom', twist: 'The last sound before the storm.',
    tips: ['Send the King back into the bend. Peel away his escort.'] },
  206: { name: 'The First Footfall', twist: 'The castle is moving.',
    tips: ['When the palace nears a matching ring, tap its glowing mast. Each cut hurts the palace and weakens its shield.'] },
  207: { name: 'Red Mooring', twist: 'Three cables hold up the throne.',
    tips: ['Cut red early so every tower hits harder.'] },
  208: { name: 'The Golden Chain', twist: 'The escort hides the palace.',
    tips: ['The amber mast lights up as the castle passes the middle ring.'] },
  209: { name: 'A Royal Drag', twist: 'The palace is towing an army.',
    tips: ['Tar the escort and cut blue before the last bend.'] },
  210: { name: 'The Lower Keep', twist: 'An empty keep leads the throne.',
    tips: ['Masts reset each wave. Cut all three again when the King arrives.'] },
  211: { name: 'A Pair of Castles', twist: 'Two palaces share the rigging.',
    tips: ['Each cut lowers both shields. Save the last cut for the trailing castle.'] },
  212: { name: 'Storm Front', twist: 'The King rides ahead of a gale.',
    tips: ['Put Longbows behind the bend. Watch the cables while the flock passes.'] },
  213: { name: 'The People’s Roof', twist: 'The rooftops fight back.',
    tips: ['A cut also wounds any other palace inside the same ring.'] },
  214: { name: 'The Long Descent', twist: 'The road tilts toward town.',
    tips: ['Save a Special for the escort at the last cable.'] },
  215: { name: 'The Last Tax', twist: 'The throne reaches the edge of the sky.',
    tips: ['Three castles share one shield. Cut every cable and send the King home on foot.'] },
  146: { name: 'First Light', twist: 'Fog hides the landing party.',
    tips: ['Tap a lighthouse during a wave to clear its fog. Shift every two seconds. The last light lingers for four.'] },
  147: { name: 'The Blind Pilot', twist: 'Wings vanish in the mist.',
    tips: ['Set Longbows between the coves. Light up the next flock before it reaches them.'] },
  148: { name: 'Three Sisters', twist: 'Three lights, one keeper.',
    tips: ['Turn from west to east before the middle light fades. All three can shine at once.'] },
  149: { name: 'Ghost Fleet', twist: 'A second flock follows the first.',
    tips: ['Save a Special for the late arrivals. You can still aim into fog.'] },
  150: { name: 'The Iron Lantern', twist: 'The flagship sails under cover.',
    tips: ['Walk the beam ahead of the flagship. Hit the ranks behind it with splash.'] },
  151: { name: 'Long Night', twist: 'A horn sounds on the far shore.',
    tips: ['The two long fingers of land stay clear. Set a crossfire over the bends.'] },
  152: { name: 'Knuckle Reef', twist: 'A wall of shields leads the charge.',
    tips: ['Light the western bank early. Keep a Cannon ready for the second line.'] },
  153: { name: 'Double Eclipse', twist: 'Two flagships at opposite ends.',
    tips: ['Keep both outer lamps hot by alternating them. The old flame lasts four seconds.'] },
  154: { name: 'The Warden’s Bell', twist: 'The real assault comes after the flagship.',
    tips: ['Save a Special for the Revenue Hound rush. Light the bank in front of your strongest towers.'] },
  155: { name: 'The Last Beacon', twist: 'A king between two flagships.',
    tips: ['The bells are counting down. Sweep the lights across all three coves and bring the King ashore.'] },
  136: { name: 'Salvage Rights', twist: 'Two wrecks, one working cannon.',
    tips: ['Aim your first Special near a sail. Its deck gun fires for nine seconds. Choose again next wave.'] },
  137: { name: 'Two Bells', twist: 'The second pack waits offshore.',
    tips: ['Take the blue gun for the late landing.'] },
  138: { name: 'Crossfire Cove', twist: 'Two decks cover the hairpin.',
    tips: ['A deck gun cannot hit a flying enemy.'] },
  139: { name: 'Whitecaps', twist: 'Royal Harpies scout ahead.',
    tips: ['Leave the sky to your Longbows. Salvage a gun when the column lands.'] },
  140: { name: 'The Prize Ship', twist: 'A flagship escorts the convoy.',
    tips: ['Wait until the escort is near the red sail.'] },
  141: { name: 'The Shallows', twist: 'The eastern hull guards the bend.',
    tips: ['The gold stripe counts down your last nine seconds of fire.'] },
  142: { name: 'False Colours', twist: 'Two rushes, twenty seconds apart.',
    tips: ['Your first Special chooses the gun for the whole wave.'] },
  143: { name: 'The Smuggler', twist: 'A flagship hides among the giants.',
    tips: ['The red gun covers the upper switchback.'] },
  144: { name: 'Double Customs', twist: 'Two flagships sail apart.',
    tips: ['Save a second Special for the last ship.'] },
  145: { name: 'A Crown of Barnacles', twist: 'The King has come for the wreckage.',
    tips: ['Choose your gun for the escort, then stop the King at the bend.'] },
  126: { name: 'The Drowned Toll', twist: 'Fire a Special to flood the blue crossing.',
    tips: ['The tide slows walkers for five seconds. Build along the blue rails.'] },
  127: { name: 'Customs House', twist: 'Spend a charge near the dock.',
    tips: ['Catch Revenue Hounds as they overtake the shields.'] },
  128: { name: 'Twin Locks', twist: 'The active lock swaps every wave.',
    tips: ['Watch the amber lanterns during setup.'] },
  129: { name: 'Gull Court', twist: 'Royal Harpies fly above the flood.',
    tips: ['Cover both sides with Longbows.'] },
  130: { name: 'The Harbourmaster', twist: 'The collector arrives at low tide.',
    tips: ['Wait for the shields behind him to enter the lock.'] },
  131: { name: 'Three Bells', twist: 'Near, middle, far. Repeat.',
    tips: ['Cover the bends that reach two lanes.'] },
  132: { name: 'Undertow', twist: 'A second pack follows the first.',
    tips: ['Keep a charge in reserve for the second pack.'] },
  133: { name: 'Lantern Watch', twist: 'The harbour lights lead the King inland.',
    tips: ['Guard the sky while the tide holds the heavy column.'] },
  134: { name: 'Ebb Road', twist: 'The gate holds at the harbour mouth.',
    tips: ['Flood the first rush. Cover the lower bends for the second.'] },
  135: { name: 'Crown at High Water', twist: 'Two royal ships. One narrow causeway.',
    tips: ['Time the final surge to catch the escort.'] },
  125: { name: 'The Harvest Fire', twist: 'Two piles on the Pass. Assessor Grumblefoot and King Grumblemaw close the harvest.',
    tips: ['Two bosses walk in the last wave. A pile slows nothing, but it burns them too.'] },
};

/** Campaign cards and twist lines, keyed by the saved level id. */
export const LEVEL_NAMES: Readonly<Record<number, { name: string; twist: string }>> = {
  1: { name: 'First Watch', twist: 'Cover the trail with Musketeers and Longbows.' },
  2: { name: 'Pack Trail', twist: 'Use Cannon fire to thin the crowds.' },
  3: { name: 'The Switchback', twist: 'Slow the Revenue Hounds at the bends.' },
  4: { name: 'Burn Line', twist: 'Ignite the tar under Redcoat Shieldbearers.' },
  5: { name: 'Wings Over the River', twist: 'Cover the sky as Royal Harpies cross the river.' },
  6: { name: 'Heavy Feet', twist: 'Give the Mortar a clear shot at the Toll Trolls.' },
  7: { name: 'Hold the Bend', twist: 'Raise a Barricade within reach of your towers.' },
  8: { name: 'Stand Fast', twist: 'Meet the crowds with Guards and Fire Arrows.' },
  9: { name: "The King's Assessor", twist: 'Face Assessor Grumblefoot with a second upgrade.' },
  10: { name: 'Last Light', twist: 'Bring every special to face King Grumblemaw.' },
  11: { name: 'Window Money', twist: 'Spend on upgrades as new towers grow dearer.' },
  12: { name: 'The Quickstep', twist: 'Catch the collectors before they round the bend.' },
  13: { name: `${capitalized(levelTaxWord(13, 'noLoitering'))} Bells`, twist: 'Choose your next purchase before the bell.' },
  14: { name: 'Short Measure', twist: 'Cover the bends with overlapping fields of fire.' },
  15: { name: 'Pay Day', twist: 'Make each wave payment last.' },
  16: { name: `${capitalized(levelTaxWord(16, 'rationing'))} Permits`, twist: `Put all ${levelTaxWord(16, 'rationing')} permits to work.` },
  17: { name: 'Closing Time', twist: 'Find nearby targets before the next bell.' },
  18: { name: `${capitalized(levelTaxWord(18, 'rationing'))} at the Gate`, twist: `Give ${levelTaxWord(18, 'rationing')} towers time to stop a faster column.` },
  19: { name: 'The Sash Levy', twist: 'Choose the site before paying for the windows.' },
  20: { name: 'The Last Writ', twist: 'Hold the river until the King arrives.' },
  21: { name: 'Requisitioned', twist: 'Hold the Meadow without the Cannon or the Mortar.' },
  22: { name: 'The Embargo', twist: 'Nothing can be upgraded. Cover the bends with more towers.' },
  23: { name: 'Audit Season', twist: `Be ready each time ${BOSS_NAME} calls.` },
  24: { name: 'Compound Interest', twist: 'Each short wave is tougher than the last. Keep pace.' },
  25: { name: 'Permits in Triplicate', twist: `Choose ${levelTaxWord(25, 'rationing')} towers as each one grows dearer.` },
  26: { name: 'The Climb', twist: 'Cover the coil, where the road doubles back on itself.' },
  27: { name: 'The Crest', twist: `Put bows on the high ground. Ground towers cannot touch ${ENEMY_NAMES.harpy}s.` },
  28: { name: 'The Narrows', twist: 'Towers reach less far. High ground wins some of it back.' },
  29: { name: 'The Goat Track', twist: `${ENEMY_NAMES.wolf}s take the goat track past the coil. Guard the crest.` },
  30: { name: 'The Summit', twist: `Hold the pass against ${BOSS_NAME}, then the King.` },
  31: { name: 'Rent Overdue', twist: 'Hold the east road at the gate.' },
  32: { name: 'Feather Beds', twist: 'Shake out pillows over the west road.' },
  33: { name: 'Both Roads', twist: 'Defend both roads from the open wall spots.' },
  34: { name: 'Quartering', twist: 'Decide whether the wall spot is worth the gold.' },
  35: { name: ENEMY_NAMES.ram, twist: 'Send the Ram back before the King arrives.' },
  // Private road only (docs/SCOPE-v5.md, step W1). Draft words for Kyle's review.
  66: { name: 'Into the Wood', twist: 'Build on a tree to fell it, for a little more gold.' },
  // Step W2: levels 67 to 75. Draft words for Kyle's review.
  67: { name: 'Deadwood', twist: 'The clearings are smaller. Choose which trees to fell.' },
  68: { name: 'Meadow Overgrown', twist: 'The Meadow has gone wild. Clear only what you need.' },
  69: { name: 'The Charcoal Track', twist: 'A second road comes down from the north. Guard where it joins.' },
  70: { name: 'Rented Axes', twist: 'Less gold to start. Fell a tree only where it pays.' },
  71: { name: 'Under the Canopy', twist: `${ENEMY_NAMES.harpy}s fly over the treetops. Bring bows.` },
  72: { name: 'Thicket Bend', twist: 'Only the east bank has clearings. The west bank is all trees.' },
  73: { name: 'The Royal Forester', twist: 'Few clearings, and every tree costs more. Spend with care.' },
  74: { name: 'Pines on the Pass', twist: 'Pines cover the Pass. Watch the goat track too.' },
  75: { name: 'The Royal Hunt', twist: `Both roads, then ${BOSS_NAME} and the King together.` },
  // Levels 76 on: the private road's chapters, never in the release build (ROAD_WORDS).
  ...(PRIVATE_ROAD ? ROAD_WORDS : {}),
};

const endingLead = 'The King went home with empty pockets.';

export const STORY_TEXT = {
  openingTitle: 'Royal notice',
  endingTitle: 'Word from the town',
  openingNotice: 'Hear ye. By order of King Grumblemaw, all gold in this town now belongs to the Crown. Collectors are on their way.',
  openingReply: "We counted it. It's ours.",
  firstActClose: 'He will be back with new ideas.',
  secondActNotice: 'The King has thought of new taxes.',
  secondActClose: 'He will be back, and he is bringing the army.',
  thirdActNotice: 'No more notices. The King marches on your town with his whole army.',
  thirdActReply: 'Let him march. The road has a toll, and we collect it.',
  thirdActClose: 'The army is still coming. The town is moving to the Old Keep.',
  fourthActNotice: 'You cannot hide your gold from me. I will have it, and the walls around it.',
  fourthActReply: 'We moved to the Old Keep. The tea went in the moat.',
  siegeEnding: 'The King rode home in a tarred and feathered carriage, unpaid. The town kept its gold and opened a market with no stamps. Taxation is theft.',
  secondActReply: 'Fetch the ledger. We have a few deductions.',
  ending: `${endingLead} The gold stayed where it was earned. Taxation is theft.`,
  loss: 'The Crown thanks you for your contribution.',
  continue: 'Continue',
} as const;

export const OWNER_TEXT = {
  mark: 'Owner',
  title: "Owner's page",
  opening: 'Act 1 broadside',
  secondAct: 'Act 2 broadside',
  thirdAct: 'Act 3 broadside',
  fourthAct: 'Act 4 broadside',
  firstClose: 'Level 10 close',
  ending: 'Level 30 ending',
  secondClose: 'Act Two close',
  siegeEnding: 'Level 35 ending',
  reset: 'Show story screens again this session',
  back: 'Back to title',
} as const;

function actThreeLevel(id: number): LevelDef {
  return ACT_THREE_LEVELS.find(level => level.id === id)!;
}

/** The waves in which a boss walks, counted from the level's own record. */
function bossWaves(level: LevelDef): number[] {
  return level.waves.flatMap((wave, index) => wave.groups.some(group => group.type === 'boss') ? [index + 1] : []);
}

const auditVisits = (id: number) => numberWord(bossWaves(actThreeLevel(id)).length);

/** What an Act Three level changes that is not a tax, in card order, read from its record. */
export function levelBendRows(level: LevelDef): { title: string; description: string }[] {
  if (!ACT_THREE_LEVELS.some(entry => entry.id === level.id)) return [];
  const rows: { title: string; description: string }[] = [];
  const taken = allTowers.filter(type => !level.allowedTowers.includes(type));
  if (taken.length) rows.push({ title: 'Requisition', description: `no ${taken.map(type => TOWER_NAMES[type]).join(' or ')}` });
  if (level.maxTowerLevel === 1) rows.push({ title: 'Embargo', description: 'no tower can be upgraded' });
  const visits = bossWaves(level);
  if (visits.length > 1) {
    rows.push({ title: 'Audit', description: `${BOSS_NAME} comes in waves ${visits.slice(0, -1).join(', ')} and ${visits.at(-1)}` });
  }
  if (level.hpGrowthStart === 1) rows.push({ title: 'Interest', description: 'collectors grow tougher every wave' });
  const byTrack = [...new Set(level.waves.flatMap(wave => wave.groups.filter(group => group.road !== undefined).map(group => group.type)))];
  if (byTrack.length) {
    rows.push({ title: 'Goat track', description: `${byTrack.map(type => ENEMY_NAMES[type] + 's').join(' and ')} take a second road past the coil` });
  }
  return rows;
}

/** Every rule on a level's card that is not its feat: its bends, then its taxes. */
export function levelRuleRows(level: LevelDef): { kind?: TaxKind; title: string; description: string }[] {
  return [...levelBendRows(level), ...levelTaxRows(level.taxes ?? {})];
}

export function levelRuleLines(level: LevelDef): string[] {
  return levelRuleRows(level).map(({ title, description }) => `${title}: ${description}`);
}

const secondActReplies: Readonly<Record<number, string>> = {
  11: 'We put the money into the roof.',
  12: 'Quick trip home, too.',
  13: 'We built a tower before the bell stopped ringing.',
  14: 'Stand a little closer, Your Majesty.',
  15: 'Count it again. We earned every piece.',
  16: 'We added a floor. Same permit.',
  17: 'Our clock runs fine. How is yours?',
  18: `${capitalized(levelTaxWord(18, 'rationing'))} were plenty.`,
  19: 'We saved you a seat by the window.',
  20: 'You had your look. The gold stays here.',
};

export const LEVEL_STORY: Readonly<Record<number, { notice: string; reply: string }>> = {
  1: { notice: 'A tax on doors. Collectors will call at yours.', reply: 'We kept the doors. And the gold.' },
  2: { notice: 'A tax on wheels, carts and anything that rolls.', reply: 'Our cannonballs roll. Collect those.' },
  3: { notice: 'A tax on running. The Hounds will show you how.', reply: 'They ran. Slowly. Sorry about the tar.' },
  4: { notice: 'A tax on firewood, payable to the Redcoats at once.', reply: 'We burned it ourselves, thanks.' },
  5: { notice: 'A tax on the sky. The Royal Harpies own it now.', reply: 'The sky is still free. Mind the feathers.' },
  6: { notice: 'A toll on this road: one Troll per traveller.', reply: 'Toll paid. In mortar shells.' },
  7: { notice: 'A tax on standing still. Move along, all of you.', reply: 'We built a wall. It stood very still.' },
  8: { notice: 'A tax on neighbours helping neighbours.', reply: 'The neighbours say no.' },
  9: { notice: 'The Assessor will now count your gold. Personally.', reply: 'He lost count.' },
  10: { notice: 'Enough. The King is coming for the lot.', reply: endingLead },
  ...Object.fromEntries(secondAct.map(level => [
    level.id, { notice: secondActNotice(level), reply: secondActReplies[level.id] },
  ])),
  21: { notice: 'My army requires your Cannon and your Mortar. They are requisitioned. A receipt will follow.', reply: 'Keep the receipt. We kept the town.' },
  22: { notice: 'An embargo on improvements. No tower in this town is to be made better than I left it.', reply: 'We did not improve them. We built more.' },
  23: { notice: `It is audit season. ${BOSS_NAME} will call ${auditVisits(23)} times, and he brings his ledger.`, reply: `${capitalized(auditVisits(23))} visits. His ledger still says nothing.` },
  24: { notice: 'What you owe me grows with every hour. So do the collectors I send for it.', reply: 'We never borrowed it. Charge the interest to yourself.' },
  25: { notice: secondActNotice(actThreeLevel(25)), reply: `All ${levelTaxWord(25, 'rationing')} forms are filled in. Read them on the way home.` },
  26: { notice: 'My army takes the mountain road. Stand aside, or be counted among the potholes.', reply: 'The road passes our guns three times. Thank you for using it.' },
  27: { notice: `My ${ENEMY_NAMES.harpy}s do not care for roads. They will collect from above.`, reply: 'So we climbed higher. The view of them was excellent.' },
  28: { notice: secondActNotice(actThreeLevel(28)), reply: 'We measured from the top of the hill.' },
  29: { notice: `My ${ENEMY_SHORT_NAMES.wolf}s have found a goat track around your little coil. Goats pay tax too.`, reply: `The goats send their regards. The ${ENEMY_SHORT_NAMES.wolf}s stayed for dinner.` },
  30: { notice: `${BOSS_NAME} will meet you at the summit. I shall follow, to see what is left.`, reply: 'Two came up the mountain. The gold stayed at the top.' },
  31: { notice: "You hide in my grandfather's keep. The rent is overdue. So is the tax on the rent.", reply: 'We never signed the lease.' },
  32: { notice: 'I hear you sleep soundly in there. Sleep is now taxed, by the hour.', reply: 'No vote, no tax. Have some feathers.' },
  33: { notice: 'Who built those roads? I did, with your gold. My surveyor has condemned your wall.', reply: 'We paid for the roads. Walk home on them.' },
  34: { notice: 'A soldier of mine will lodge on your wall. Feed him, and thank me for it.', reply: 'No quarter without consent. He bunks with the Trolls.' },
  35: { notice: 'Final notice. Pay what you owe for the privilege of being ruled.', reply: 'Taxation is theft. Returned to sender.' },
  66: { notice: 'Every tree in this wood belongs to the Crown. Fell one and you pay for it.', reply: 'We paid for every tree we cut. Send the bill for the rest.' },
  67: { notice: 'My foresters have counted every stump. Felling now costs double.', reply: 'We counted too. Your collectors came up short.' },
  68: { notice: 'Your Meadow is now a royal forest. Mind the King\'s trees.', reply: 'We minded them. Then we built on them.' },
  69: { notice: 'My charcoal burners have cut a track through the wood. My collectors will use it.', reply: 'The burners send their regards. The collectors are still smouldering.' },
  70: { notice: 'Axes are now rented from the Crown, by the swing.', reply: 'We swung once. It was worth the rent.' },
  71: { notice: `My ${ENEMY_NAMES.harpy}s will collect from above the trees, where the view is better.`, reply: 'Our bows had a better view still.' },
  72: { notice: 'The river is mine, and both its banks. The west bank most of all.', reply: 'We left the river alone. The trees, less so.' },
  73: { notice: 'The Royal Forester has raised the price of every tree. He would like to watch you fell one.', reply: 'He watched us fell several. He left early.' },
  74: { notice: `Pines now grow on my mountain. My ${ENEMY_SHORT_NAMES.wolf}s will take the goat track past them.`, reply: `The pines stayed. The ${ENEMY_SHORT_NAMES.wolf}s went home.` },
  75: { notice: `The Royal Hunt rides through my wood by both roads. ${BOSS_NAME} leads it. I follow.`, reply: 'The hunt is over. The wood stays ours.' },
};

export const CAMPAIGN_TEXT = {
  campaign: 'Campaign',
  freePlay: 'Free play',
  levelMap: 'Level map',
  actOne: 'Act One',
  actTwo: 'Act Two',
  actThree: 'Act Three',
  actFour: 'Act Four',
  actTabs: ['Act I', 'Act II', 'Act III', 'Act IV'],
  gateRule: 'The gate holds walkers. Repair it between waves.',
  featStar: 'Third star: level feat',
  inForce: 'In force',
  thirdStar: 'Third star',
  townAnswer: "Town's answer: Tar Barrels feather crowds.",
  mapNotes: 'Map notes',
  notice: 'Notice',
  back: 'Back',
  tips: 'Tips',
  gotIt: 'Got it',
  bestStars: 'Best stars',
  newThisLevel: 'New this level',
} as const;

export const LEVEL_NEW: Readonly<Record<number, string>> = {
  1: 'Musketeer, Longbow and Powder Keg',
  2: 'Cannon',
  3: 'Tar Pit',
  4: 'Fire Pot and Redcoat Shieldbearers',
  5: 'Royal Harpies and Tar Barrel',
  6: 'Mortar and Toll Trolls',
  7: 'Barricade',
  8: 'Guards and Fire Arrows',
  9: 'Second upgrades and Assessor Grumblefoot',
  10: 'The full arsenal and King Grumblemaw',
  ...Object.fromEntries(secondAct.map(level => [level.id,
    (Object.keys(TAX_NAMES) as TaxKind[]).filter(key => level.taxes![key] !== undefined).map(key => TAX_NAMES[key]).join(' and '),
  ])),
  ...Object.fromEntries(ACT_THREE_LEVELS.map(level => [level.id, levelRuleRows(level).map(row => row.title).join(' and ')])),
  26: 'The Mountain Pass and its coil',
  27: 'High ground on the crest',
  30: `${BOSS_NAME} and ${GRUMBLEMAW_NAME}`,
  31: 'Gate, Repair, Last stand and high ground',
  32: 'Pillow windows',
  33: 'Two roads and Royal Survey',
  34: 'Quartering',
  35: 'The Final Notice',
  66: 'Trees: build on one to fell it',
  67: 'Smaller clearings',
  68: 'The Meadow, overgrown',
  69: 'The charcoal track',
  70: 'The Switchback, overgrown, and less gold',
  71: `Many ${ENEMY_NAMES.harpy}s`,
  72: 'The Riverbend, overgrown on one bank',
  73: 'Few clearings',
  74: 'The Mountain Pass, overgrown, and its goat track',
  75: `Both roads, ${BOSS_NAME} and ${GRUMBLEMAW_NAME}`,
};

export const GATE_TEXT = {
  label: 'Gate',
  countdown: (seconds: number) => `Last stand! ${seconds}s`,
  health: (hp: number, max: number) => `Gate ${Math.round(hp * 100 / max)}%`,
  /**
   * The plain sign that the gate is mending itself in a break (gate.ts isMending), in place of "Gate NN%"; the
   * bar shows the rise. No percentage: "Mending 88%" did not fit the new plate on an upright phone.
   */
  mending: 'Mending',
  mendingLabel: 'Gate mending',
  repair: (cost?: number) => cost === undefined ? 'Repair' : `Repair ${cost}`,
  repairWarning: (feat: LevelFeat | undefined, boughtRepair: boolean | undefined) =>
    feat?.kind === 'noRepairs' && !boughtRepair ? 'Costs the third star' : '',
  lastStand: 'Last stand!',
  fallen: 'Gate fallen',
};

const featNames: Record<LevelFeat['kind'], string> = {
  noLeaks: 'Not a penny', noSpecials: 'Bare hands', maxTowers: 'Few hands', unbroken: 'Unbroken', noRepairs: 'Not a nail',
};

function featMeaning(feat: LevelFeat): string {
  switch (feat.kind) {
    case 'noLeaks': return 'let no collector through.';
    case 'noSpecials': return 'win without using a special.';
    case 'maxTowers': return `build at most ${feat.limit} towers in all.`;
    case 'noRepairs': return 'win without a repair.';
    case 'unbroken': return 'win with the gate standing.';
  }
}

export function levelFeatRow(feat: LevelFeat) {
  return { title: featNames[feat.kind], description: featMeaning(feat) };
}

export function levelFeatText(feat: LevelFeat): string {
  const { title, description } = levelFeatRow(feat);
  return `${title}: ${description}`;
}

export const cardFeatText = (feat: LevelFeat): string => `${CAMPAIGN_TEXT.thirdStar}, ${levelFeatText(feat)}`;
export const featResultText = (feat: LevelFeat, earned: boolean): string =>
  earned ? `Earned: ${featNames[feat.kind]}.` : `Missed ${levelFeatText(feat)}`;

export const levelNumberText = (id: number): string => `Level ${id}`;
export const lockedLevelText = (id: number): string => `Win level ${id} first`;
export const starSlots = (earned: number, total = 3): string => `${earned} of ${total} stars`;

export const tipsHeading = (id: number): string => `Level ${id} tips`;

const manualWaveTip = `The first and last waves wait for ${START_WAVE_TEXT}.`;

function thirdStarTip(id: number): string {
  const feat = taxedLevels.find(level => level.id === id)!.feat!;
  switch (feat.kind) {
    case 'maxTowers': return `Once you build ${feat.limit} towers, upgrade them for the third star.`;
    case 'noSpecials': return 'Leave specials unused for the third star.';
    case 'noLeaks': return 'Guard every exit for the third star.';
    case 'noRepairs': return 'Win without buying a repair for the third star.';
    case 'unbroken': return 'Keep the gate standing for the third star.';
  }
}

function campaignTips(touch: boolean): Readonly<Record<number, readonly string[]>> {
  const action = touch ? 'Tap' : 'Click';
  return {
    1: [touch ? 'Tap a tower, then tap a square by the trail twice.' : 'Click a tower, then click a square by the trail.', `Press ${START_WAVE_TEXT} to let the Goblin Collectors in.`, `${action} ${SPECIAL_BUTTON_TEXT}, then ${action.toLowerCase()} the trail to hit a pack.`],
    2: ['Build a Cannon beside a bend.', 'Each blast hits Goblin Collectors that stand close together.'],
    3: ['Put a Tar Pit beside the trail to slow fast Revenue Hounds.', 'Build towers nearby to hit them as they slow down.'],
    4: ['Slow the Redcoat Shieldbearers with a Tar Pit.', 'Put a Fire Pot nearby. Tar makes the fire burn harder.'],
    5: ['Longbows and Musketeers can hit flying Royal Harpies.', 'Fire Pots can hit Royal Harpies, but the fire won’t stick.', 'Drop a Tar Barrel on a crowd to slow it down.'],
    6: ['A Mortar shoots far but takes time between shots.', 'Aim at slow Toll Trolls. Keep bows for Royal Harpies.', 'It cannot hit enemies right beside it.'],
    7: [`${action} ${SPECIAL_BUTTON_TEXT} and choose Barricade.`, `${action} the trail ahead of a pack, near your towers.`, 'The wall holds walkers still while your towers fire.'],
    8: ['Send Guards ahead of a pack of Redcoat Shieldbearers.', 'Place them on the trail where your towers can help.', 'Drop Fire Arrows on a crowd to burn it.'],
    9: [`${action} a tower you have upgraded once.`, 'Pick an upgrade before Assessor Grumblefoot arrives.', 'Feathers make tarred enemies run back. Bosses are too proud.'],
    10: ['King Grumblemaw calls Revenue Hounds. Save a Powder Keg.', 'Slow King Grumblemaw with tar, then hit him with fire.'],
    11: [
      'First tower is untaxed. Sold towers still count for tax.',
      'Drop a Tar Barrel on a crowd and they run back.',
      `After a feather barrel, specials take ${featherBarrelWait} to return.`,
    ],
    12: ['Put a Tar Pit where several towers can reach it.', 'Save a special for the pack that gets ahead.'],
    13: ['Plan your next purchase before the wave ends.', 'The clock waits while you choose a reward.', manualWaveTip],
    14: ['Check the ring before you build.', 'Keep the Mortar back. Its inner ring stays put.'],
    15: ['Kills pay nothing. Budget for the next wave.', 'Calling early still earns its bonus.'],
    16: ['Upgrades take no permit. Selling frees one.', thirdStarTip(16)],
    17: ['Pick a bend where a short shot covers nearby turns.', thirdStarTip(17), manualWaveTip],
    18: [`Place your ${levelTaxWord(18, 'rationing')} towers where their rings overlap.`, 'Upgrade them to keep up with the faster packs.'],
    19: ['Check the shorter ring before you buy.', 'An upgrade costs the usual price.'],
    20: ['Keep bows near the trail to cover Royal Harpies.', 'Save part of each payment for the King.'],
    21: ['The King took the Cannon and the Mortar. Bows open the day.', 'Tar under a Fire Pot does the heavy work now.', thirdStarTip(21)],
    22: ['No tower can be upgraded. Spend on more towers.', 'A Tar Pit helps every tower that can reach it.', thirdStarTip(22)],
    23: [`${BOSS_NAME} comes ${auditVisits(23)} times.`, 'He pays well when he falls. Spend it before he returns.', thirdStarTip(23)],
    24: ['Every wave is tougher than the one before it.', 'Upgrades keep pace better than new towers.', thirdStarTip(24)],
    25: [`${capitalized(levelTaxWord(25, 'rationing'))} permits, and each tower dearer than the last.`, 'Upgrades need no permit and pay no window tax.', thirdStarTip(25)],
    26: ['The road coils three times. One tower can cover every lane.', `${ENEMY_SHORT_NAMES.wolf}s run fast. Tar on the coil holds them under your guns.`, thirdStarTip(26)],
    27: [`Cannon, Mortar and Tar Pit cannot touch ${ENEMY_NAMES.harpy}s.`, 'Towers on the high ground along the crest reach farther.', thirdStarTip(27)],
    28: ['Towers reach less far. Check the ring before you build.', 'High ground gives back some of the reach.', thirdStarTip(28)],
    29: [`${ENEMY_SHORT_NAMES.wolf}s come by the goat track and miss the coil.`, 'Guard the crest, where the track meets the road.', thirdStarTip(29)],
    30: [`${BOSS_NAME} comes in wave ${numberWord(bossWaves(actThreeLevel(30))[0])}. Have upgrades ready.`, 'Keep gold back for the King at the end.', thirdStarTip(30)],
    31: ['High ground reaches farther. Keep bows for Royal Harpies.', 'The gate mends a little after each wave. Repair mends more.', 'Gate down? Towers fire double for a moment. Hold the yard.'],
    32: [`${action} a lit window: tar and feathers on the crowd below.`, 'One pillow per window. Make the King count them.'],
    33: ['We paid for both roads. Put towers on both.', 'The Survey closes wall spots. Use the open spots.'],
    34: ['Pay off the Redcoat in setup to build on his spot.', 'He eats for free. Pay him off only if you need the spot.'],
    35: ['Tar and feather the Ram. Return the notice to sender.', 'Keep towers in reach of the gate for the King.'],
    66: [`${action} a tree to build there. The price shown adds the tree.`, 'The clearings cost nothing extra. Inside a bend, a tree can be worth it.', 'A felled tree stays gone, even if you sell the tower.'],
    67: ['The clearings are small. Keep them for the towers that need the bends.', 'A tree inside a bend can cover two lanes at once.'],
    68: ['The road is the one you know. The trees are new.', 'The old bends are still the best places. Now they cost a tree.'],
    69: ['Collectors on the charcoal track skip most of the road.', 'Build where the track meets the road. Both roads pass there.'],
    70: ['You start with less gold. Build on open ground first.', 'One row between two lanes covers both. It costs a tree.'],
    71: [`Cannon, Mortar and Tar Pit cannot touch ${ENEMY_NAMES.harpy}s.`, `Musketeers and Longbows hit ${ENEMY_NAMES.harpy}s over the trees.`],
    72: ['The clearings are on the east bank only.', 'No tree grows on the river, and nothing is built on it.'],
    73: ['There are only two clearings. Most towers stand where a tree stood.', 'An upgrade costs no tree.'],
    74: [`${ENEMY_SHORT_NAMES.wolf}s take the goat track and miss the coil.`, 'High ground on the crest reaches farther. It has trees too.'],
    75: [`${ENEMY_SHORT_NAMES.wolf}s come down the charcoal track too. Guard where it joins.`, `${BOSS_NAME} and the King come last, both by the road.`],
    ...(PRIVATE_ROAD ? Object.fromEntries(Object.entries(ROAD_WORDS).map(([id, words]) => [id, words.tips])) : {}),
  };
}

const mouseTips = campaignTips(false);
const touchTips = campaignTips(true);
export const levelTips = (id: number, touch: boolean): readonly string[] => (touch ? touchTips : mouseTips)[id];

/** Hidden Meadow benchmark readout, ordered from lowest to highest detail. */
export const SHOWPIECE_DETAIL = ['Detail · Low', 'Detail · Medium', 'Detail · High'] as const;

// The Pass's main road has no id of its own; its goat track does.
const ROAD_NAMES: Readonly<Record<string, string>> = { east: 'East', west: 'West', '': 'Road', goat: 'Track' };

export function roadName(id: string): string {
  return ROAD_NAMES[id] ?? id;
}

export const SIEGE_TEXT = {
  next: 'Next:',
  road: (id: string) => `${roadName(id)} road`,
  roadCount: (count: number, type: EnemyType) => `${count} ${ENEMY_SHORT_NAMES[type]}`,
  window: 'Window',
  emptyWindow: 'No targets',
  spentWindow: 'Spent',
  quartering: 'Quartered',
  survey: 'Surveyed',
  condemned: 'CONDEMNED',
  pay: (gold: number) => `Pay ${gold}`,
} as const;

export function siegeRuleLines(level: Pick<LevelDef, 'wallSiteTax' | 'windows'>): string[] {
  const lines: string[] = [];
  const tax = level.wallSiteTax;
  if (tax?.kind === 'royalSurvey') {
    const count = tax.sites.length;
    lines.push(`Royal Survey: ${count === 1 ? 'one wall spot is' : `${count} wall spots are`} closed.`);
  }
  if (tax?.kind === 'quartering') lines.push(`Quartering: a Redcoat holds a wall spot until paid ${tax.price} gold.`);
  if (level.windows?.length) lines.push("Town's answer: tap a lit window for feathers.");
  return lines;
}

// Private, standalone Floating Market preview. No campaign slot or progress.
const marketPlurals: Partial<Record<EnemyType, string>> = { harpy: 'Royal Harpies' };
export const MARKET_TEXT = {
  set: 'The Floating Market',
  bothBanks: 'Hounds from the far stall first. Pick your starting bank.',
  oneBank: 'Only the near road is open. Choose your first bank.',
  act: (id: number) => `A${id}  ·  Floating Market`,
  number: (id: number) => `A${id}`,
  levels: 'Levels',
  browse: 'Choose a level',
  close: 'Close',
  next: 'Next level',
  nextTitle: (name: string) => `Next up · ${name}`,
  levelsTitle: 'Pick a landing',
  leave: 'Choosing another level ends this run.',
  enter: 'Play any level or start at First Crossing.',
  board: 'Protect the town. Sail once per wave. Deck towers cannot fire during the crossing.',
  chapters: [
    {
      title: 'First Crossing',
      setup: 'Follow the road to town. You can sail once per wave.',
      lesson: 'When they reach the bridge, tap Sail across.',
      reply: 'The toll man would like to know how you crossed without using his bridge.',
      retry: 'The dashed ring is where the Cannon can fire after sailing. Catch them on the far bend.',
    },
    {
      title: 'Pier Pressure',
      setup: 'Spend 80 gold on one Cannon or two Longbows.',
      lesson: 'Longbows have reach. The Cannon hits crowds.',
      reply: 'The ferryman accepts gold, silver and pies. The King only accepts gold.',
      retry: 'Try the other deck. Only one Longbow sails. Its partner stays on shore.',
    },
    {
      title: 'Missed the Boat',
      setup: 'Tap + to move your shore tower. Sail once per wave.',
      lesson: 'Sail at the bridge. The Cannon goes quiet in transit.',
      reply: 'The King sent a bill for the crossing. We sent him a map of the bridge.',
      retry: 'Try a different departure time or move your shore tower between waves.',
    },
    {
      title: 'Fish Market',
      setup: 'Pick your bank. You can sail either way.',
      lesson: 'Let the first pack reach your pier before you switch.',
      reply: 'The King has ordered a recount of the fish. Most have been eaten.',
      retry: 'Change your starting bank. Aim to meet the largest crowd on the second bend.',
    },
    {
      title: 'High Water',
      setup: 'High tide speeds up the ferry. Watch the countdown.',
      lesson: 'The tide when you set sail sets your crossing time.',
      reply: 'The King has claimed the high water. We’ve left him the low water too.',
      retry: 'Catch high tide. A later launch can still get you there in time.',
    },
    {
      title: 'No Wake',
      setup: 'Sail to send the Guards out. They hold the road.',
      lesson: 'Let the Guards bunch up the walkers while you cross.',
      reply: 'The Guards have requested dry socks and a longer fish ladder.',
      retry: 'The Guards only deploy when you sail. Give them time to meet the walkers.',
    },
    {
      title: 'Gull Money',
      setup: 'Put the Musketeer aboard or ashore to hit the birds.',
      lesson: 'Watch the dotted shortcut for Royal Harpies.',
      reply: 'The gulls have taken their cut. And the rest of the chips.',
      retry: 'Keep the Musketeer on the far bank or get it there before the flocks meet.',
    },
    {
      title: 'Room for Two',
      setup: 'Tow the Tar Pit or leave it ashore for a faster trip.',
      lesson: 'The Fire Pot burns the crowd that tar holds in place.',
      reply: 'Two decks, one ticket. The harbourmaster is still checking the rules.',
      retry: 'Towing takes longer. Cast off sooner or let the Tar Pit work from land.',
    },
    {
      title: 'Customs Outbound',
      setup: 'The long pier covers the late bend.',
      lesson: 'Check the dashed ring before committing to a pier.',
      reply: 'The customs house has seized an undeclared quantity of river.',
      retry: 'Check where the longer trip lands. Can the Musketeer handle the early bend?',
    },
    {
      title: 'The Royal Regatta',
      setup: 'Choose a pier. Land on the beat to light the quay.',
      lesson: 'Watch for the beat. Keep the royal escort out of town.',
      reply: 'The King made it home. His wig is taking the scenic route.',
      retry: 'The second deck takes time to dock. Watch the tide and change piers between waves.',
    },
  ],
  choice: {
    longbow: 'Longbows', cannon: 'Cannon', near: 'Near first', far: 'Far first',
    airDeck: 'Aboard', airShore: 'Ashore', coupled: 'Tow tar', ashore: 'Tar ashore',
    short: 'Short pier', long: 'Long pier',
  },
  towTime: (n: string) => `Tow the Tar Pit · ${n}s at low tide.`,
  landTime: (n: string) => `Tar Pit ashore · ${n}s at low tide.`,
  pierTime: (long: boolean, n: string) => long ? `Late bend · ${n}s at low tide.` : `Early bend · ${n}s at low tide.`,
  normalTrip: (n: string) => `${n}s crossing`,
  chooseDeck: 'Pick a deck',
  paired: 'Two Longbows · 40 gold each',
  bowPlan: 'One sails. The other covers the far bend.',
  cannonPlan: 'One deck, no shore support. Aim for the crowd.',
  single: 'Cannon · 80 gold',
  budget: '80 gold · Choose a deck',
  short: 'Short',
  long: 'Long',
  moving: 'Deck silent in transit',
  moored: 'Moored',
  arriving: (bank: string, time: string) => `${time}s to ${bank} · No shots at sea`,
  tide: (high: boolean, time: string) => `${high ? 'High' : 'Low'} tide · ${time}s left`,
  light: 'On the beat! The quay is lit.',
  beat: 'Sail now to land on the beat!',
  beatEarly: (time: string) => `Parade in ${time}s`,
  beatLate: 'This crossing would miss the beat.',
  victory: 'The regatta is yours!',
  deckScore: (lives: number, kills: number) => `Lives left · ${lives}   /   Deck kills · ${kills}`,
  tally: (n: number) => `Deck kills · ${n}`,
  group: 'Choose your plan',
  wave: 'Wave',
  lives: 'Lives',
  counter: (n: number, total: number) => `${n} / ${total}`,
  speed: (n: number) => `${n}x`,
  toggleSpeed: 'Change speed',
  pause: 'Pause',
  paused: 'Paused',
  resume: 'Resume',
  again: 'Play again',
  restart: 'Restart level',
  loading: 'Loading…',
  failed: 'The market could not load. Reload to try again.',
  start: 'Start wave',
  sail: 'Sail across',
  sailing: 'Crossing…',
  arrived: 'Docked',
  near: 'Near',
  far: 'Far',
  pier: (bank: string, n: number) => `Move support to ${bank} bank, spot ${n}`,
  support: 'Choose one shore tower',
  enemies: (count: number, type: EnemyType) => {
    const name = ENEMY_SHORT_NAMES[type];
    return `${count} ${count === 1 ? name : marketPlurals[type] ?? name + 's'}`;
  },
  separator: '  ·  ',
  ready: 'Cannon ready',
  loadingShot: 'Reloading',
  crossing: 'Cannon silent in transit',
  transit: (n: number) => `${(Math.ceil(n * 10) / 10).toFixed(1)} s to the far bank`,
  shots: (n: number) => `Cannon kills this run · ${n}`,
  lessons: [
    'Sail at the bridge. The Cannon goes quiet in transit.',
    'Watch the Hounds. They can outrun the ferry.',
    'Can you squeeze in another shot before sailing?',
  ],
  ended: 'The town is safe',
  lost: 'The collectors got through',
  score: (lives: number, kills: number) => `Lives left · ${lives}   /   Cannon kills · ${kills}`,
} as const;

// Private night fair. No campaign numbers or progress slots.
export const BONFIRE_TEXT = {
  set: 'Bonfire Night',
  number: (id: number) => `B${id}`,
  act: (id: number) => `B${id}  ·  Bonfire Night`,
  caption: 'Pick a fairground',
  pick: 'Choose before starting the wave',
  lane: (name: string, group: string) => `${name}  ·  ${group}`,
  crownTip: 'Light a tip with each hit, even on survivors.',
  leave: 'Changing levels ends this run.',
  chartNote: 'Play any level. A gold star marks a win this session.',
  choice: {
    forward: 'Forward', reverse: 'Reverse', early: 'Early', late: 'Late',
    upper: 'Upper', lower: 'Lower', left: 'Left', right: 'Right',
  },
  chapters: [
    {
      title: 'Touch Paper',
      opening: 'Catch the Collectors in the circle.',
      hint: 'One flash per wave. A hit splits the crown.',
      plan: ['Wait for the Collectors to bunch up.', 'Let the last Collector step inside.'],
      cue: ['Light the fuse while the whole knot is in.', 'Catch the whole crowd in one flash.'],
      reply: 'One flash. Sixteen forms to fill out.',
    },
    {
      title: 'The Echo',
      opening: 'Two wheels. One tap.',
      hint: 'The spark takes one beat to reach wheel 2.',
      plan: ['Wait for Redcoats at the bend.', 'Let all four Redcoats enter 1.'],
      cue: ['Light as the Collectors reach 2.', 'Fire before the Hounds reach 2.'],
      reply: 'The King asks who ordered the echo.',
    },
    {
      title: 'The Long Fuse',
      opening: 'One tap fires all three wheels.',
      hint: 'Hit a crowd at each wheel to split the crown.',
      plan: ['Let the first Hounds pass.', 'Watch the lead Redcoat approach 2.', 'Save the last burst for the Hounds.'],
      cue: ['Light when all three Redcoats reach ring 1.', 'Light as he enters. The spark takes a beat.', 'Let the front Redcoat reach ring 2.'],
      reply: 'The King demands a refund on the fireworks.',
    },
    {
      title: 'Wrong End',
      opening: 'Choose which end to light.',
      hint: 'Reverse swaps the first and last wheels.',
      plan: ['Start at the entrance.', 'Same beat. Try the other end.', 'The Hounds head for town first.'],
      cue: ['Light as four Redcoats fill 1.', 'Catch the front Hound halfway into 1.', 'Catch the lead Hound at the town end.'],
      reply: 'The King has banned reading backwards.',
    },
    {
      title: 'Half a Beat',
      opening: 'Follow the double loop.',
      hint: 'The spark takes two beats to reach 3.',
      plan: ['Count two beats over the canal.', 'The Hounds take the first bend.', 'Watch the middle wheel.'],
      cue: ['Light when three Redcoats reach 1.', 'Light as the Hounds fill 1.', 'Collectors at 1. Redcoats entering 2.'],
      reply: 'The Toll Troll would like a slower tune.',
    },
    {
      title: 'The Slow Dance',
      opening: 'Pick a bend for the Tar Pit.',
      hint: 'Slow one group to bring the two together.',
      plan: ['Slow the first group early.', 'Move the tar to the later bend.', 'Give the first group more time.'],
      cue: ['Light as the Collectors enter 2.', 'Wait for the last Redcoat to enter 1.', 'Let Redcoats fill both 1 and 2.'],
      reply: 'Nobody warned the band about the tar.',
    },
    {
      title: 'Back for the Encore',
      opening: 'Feathers send survivors back.',
      hint: 'Light from the far end to catch them twice.',
      plan: ['Start at the feather stall.', 'Catch the Hounds at the stall.', 'Let the first Hounds run past.'],
      cue: ['Wait for three Collectors at the stall.', 'Watch them run back into the next flash.', 'Light when the whole pack hits the stall.'],
      reply: 'The King would like his pillows back.',
    },
    {
      title: 'Cheap Seats',
      opening: 'Pick a stand for wheel 2.',
      hint: 'The Musketeer covers the dark branch.',
      plan: ['Watch for the late Collectors.', 'The stands have swapped crowds.', 'Wait for the second group.'],
      cue: ['Light when four Collectors bunch at 1.', 'Let four Collectors reach ring 1.', 'Catch the last four Redcoats at 1.'],
      reply: 'Best seats in town. Behind the Musketeer.',
    },
    {
      title: 'Dress Rehearsal',
      opening: 'Choose a street. Light all three tips.',
      hint: 'Each hit counts, even if they walk away.',
      plan: ['Watch the Toll Troll.', 'Both streets lead to town.', 'Two Toll Trolls. One spark.'],
      cue: ['Light as the Toll Troll enters 2.', 'Wait for the last Collector at 1.', 'Let both Toll Trolls step into 2.'],
      reply: 'The paper King is ready for his close-up.',
    },
    {
      title: 'The Crown Goes Up',
      opening: 'Three hits tip the King upside down.',
      hint: 'Pick an end. Leave the crown to the tub.',
      plan: ['Start near the entrance.', 'Try the town end first.', 'Start with the King and his escort.'],
      cue: ['Hounds catch the Collectors at 2.', 'Light as the lead Hound crosses 1.', 'Catch the King and five Redcoats in 1.'],
      reply: 'His Majesty has declared the tub a lake.',
    },
  ],
  mute: 'Mute sound',
  unmute: 'Turn sound on',
  failed: 'The fair could not load. Reload to try again.',
  light: 'Light fuse',
  spent: 'Fuse spent',
  split: 'Crown split!',
  splash: 'Crown overboard!',
  tub: 'The royal bath is ready.',
  watch: (n: number) => `Watch the spark travel to wheel ${n}.`,
  double: 'Two beats to wheel 3. Follow the loop.',
  next: (n: number) => `Wheel ${n} next`,
  burst: (n: number, count: number) => count ? `Wheel ${n} caught ${count}!` : `Wheel ${n} missed.`,
  chain: (count: number) => `${count} caught. Down with the crown!`,
  tally: (count: number, total: number) => total === 1 ? 'The wheel missed.' : `${count} of ${total} wheels hit.`,
  guard: 'The Musketeer has the last bend.',
  score: (n: number, total: number) => `Crowns  ·  ${n} / ${total}`,
  end: 'The town is safe!',
  perfect: 'Three crowns in one night!',
  two: 'Two crowns in one night!',
  finale: 'The fair is yours!',
  retry: 'Wait for the lead Redcoat to reach ring 2.',
  loss: 'The fair is over',
} as const;

/** Private Great Refund playtest. The sacks are cargo, separate from town lives. */
export const REFUND_TEXT = {
  set: 'The Great Refund',
  number: (id: number) => `C${id}`,
  act: (id: number, compact: boolean) => `C${id}  ·  ${compact ? 'Refund' : 'The Great Refund'}`,
  caption: (wins: number) => `Village deliveries  ·  ${wins} / 10`,
  chartNote: 'Pick any delivery. A gold star marks a win this session.',
  pick: 'Choose a village before the first wave',
  receipt: 'ROYAL RECEIPT',
  zero: 'ZERO',
  chapters: [
    {
      title: 'Small Change',
      setup: ['Send three sacks back to the village.', 'The cart is safe at the star.'],
      plan: ['Start the wave. Let the bell send the cart.', 'Try Send cart to leave before the bell.'],
      cues: ['Watch the dots. The bell will send your cart.', 'Tap Send cart or wait for the bell.'],
      reply: 'The village has never seen a tax go this way.',
    },
    {
      title: 'Loose Change',
      setup: ['Keep the sacks away from walkers.', 'One Collector. One narrow crossing.'],
      plan: ['A collision costs one sack at most per leg.', 'Leave early to beat him to the turn.'],
      cues: ['Let the bell send you. Watch the Hounds.', 'Send early. One sack still wins.'],
      reply: 'The Collector wants a travel allowance.',
    },
    {
      title: 'Exact Change',
      setup: ['Get at least one sack to the village.', 'Safe at the star. Let the Hounds pass.', 'Last leg. Take the gold road home.'],
      plan: ['Follow the dots. Walkers steal one sack per leg.', 'The cart leaves on its own at the bell.', 'Send early. Block on the first Cannon shot.'],
      cues: ['Send now, before the road fills up.', 'Wait for the last Hound to pass your cart.', 'Send now. Block on the first Cannon shot.'],
      reply: 'The King would like his money back. Again.',
    },
    {
      title: 'Special Delivery',
      setup: ['Four Guards at your service.', 'Hold the Hounds under the Cannon.', 'The village needs its Guards.'],
      plan: ['Tap Guards to defend the shield mark.', 'Call the Guards as the pack approaches.', 'Call Guards as the first Redcoats march in.'],
      cues: ['Call Guards early. Let the bell send you.', 'Call Guards as the Hounds turn.', 'Call Guards early. Let the bell send you.'],
      reply: 'The Guards have signed for it in triplicate.',
    },
    {
      title: 'By Air Mail',
      setup: ['Those shadows cannot take gold.', 'Flyers can pass right over the cart.', 'One last flight over the village.'],
      plan: ['Your bows cover the sky. Send under the flock.', 'Let the bell send you under the flock.', 'Beat the Hounds to the gold road.'],
      cues: ['Flyers pass right over the cart.', 'Wait for the bell. Watch the shadows.', 'Send while the approach is clear.'],
      reply: 'Royal Harpies deliver by air. We take the road.',
    },
    {
      title: 'Wrong Way Round',
      setup: ['Send the pack back in feathers.', 'Catch both colours in the circle.', 'Race them to the turn.'],
      plan: ['Tap Feather as the pack enters the ring.', 'Only forward walkers steal from the cart.', 'Tap Feather when the pack fills the ring.'],
      cues: ['Send early. Watch the feather ring.', 'Send early. Turn the pack around.', 'Leave early. Turn the first group back.'],
      reply: 'The Royal Guard is still picking feathers out.',
    },
    {
      title: 'The Split Bill',
      setup: ['Pick a village. Gold marks your road.', 'Protect the middle shelter.', 'Watch the turn for your village.'],
      plan: ['', 'Hold the crowd near the Cannon.', 'Keep them behind the fork until you turn.'],
      cues: ['The village is chosen. Send early.', 'Get the cart ahead of the pack.', 'Send before the crossing fills.'],
      reply: 'Two villages. One very confused taxman.',
    },
    {
      title: 'Last Post',
      setup: ['Listen for the bell tower.', 'Make room for the last post.', 'The Toll Troll wants his share.'],
      plan: ['Send early to beat the Redcoats.', 'Send early. Block as the Hounds turn.', 'Block the Toll Troll as the bell rings.'],
      cues: ['Leave while the patrol is far away.', 'Send early and hold the crossing.', 'Let the bell send you. Block as it rings.'],
      reply: 'The postmaster has returned the toll unpaid.',
    },
    {
      title: 'Every Penny',
      setup: ['One sack. No room for a theft.', 'Keep the last sack safe.', 'One clean crossing.'],
      plan: ['', 'Send early. Aim for a clear road.', 'Hold the rush at the stripes.'],
      cues: ['Leave ahead of the rush.', 'Send now to beat the patrol.', 'Call Guards as the first Redcoats march in.'],
      reply: 'Every penny accounted for. Even the sticky one.',
    },
    {
      title: 'The Great Refund',
      setup: ['The King has closed the market.', 'Hounds at the mint gates.', 'Make the King pay up.'],
      plan: ['Each sack you save reopens one stall.', 'Block the Hounds as they turn.', 'Send early. Save the block for the Hounds.'],
      cues: ['Send early and save those sacks.', 'Send early. Block at the first bend.', 'Send now. Let the Redcoats pass.'],
      reply: 'His Majesty owes the village nothing. At last.',
    },
  ],
  long: 'Long road. An extra Cannon covers the turn.',
  short: 'Short road. One fewer Cannon at the turn.',
  dots: 'The dotted line leads to the next safe star.',
  air: 'Royal Harpies fly right over the sacks.',
  guard: 'Guards hold the line at the shield.',
  guardCue: 'Call Guards as the pack nears the shield.',
  plume: 'Retreating walkers cannot steal.',
  featherCue: 'Tap Feather when the pack fills the ring.',
  feather: 'Feather',
  cloud: 'Tar down',
  saved: 'One sack. Not a penny missing!',
  stalls: (n: number) => n === 1 ? 'One stall reopened!' : `${n} stalls reopened!`,
  royalHold: 'Let the Redcoats pass. Wait for Hounds.',
  royalRush: 'Block the Hounds at the stripes!',
  waitLong: 'Let the bell send you. Block the first pack.',
  blocked: 'Road held. Wait for the bell.',
  shortSend: 'Send early. Block near the second bend.',
  shortHold: 'Block as they turn towards the stripes.',
  bellBlock: 'Bell ringing! Tap Barricade.',
  firstBend: 'Block as the Hounds round the first bend.',
  readyGuards: 'Guards on duty. Let the bell send you.',
  guideFork: 'The gold road leads to your village. ',
  baseGuide: 'Follow the dots to each safe star. Send early or let the bell send the cart. Keep the town standing and deliver at least one sack.',
  leg: 'Leg',
  cargo: 'Sacks',
  count: (n: number) => n === 1 ? '1 sack' : `${n} sacks`,
  time: (n: number) => `${n}s`,
  guide: 'Send the cart along the dotted line. It leaves on its own at the bell. A walker can steal one sack per leg. Stars are safe. Save the town and deliver at least one sack.',
  failed: 'The mint could not load. Reload to try again.',
  send: 'Send cart',
  moving: 'Rolling',
  safe: 'In shelter',
  delivered: 'Delivered',
  spent: 'Used',
  hold: (seconds: number) => `Held · ${seconds}s`,
  summary: (leg: number, total: number, sacks: string) => `Leg ${leg} of ${total}  ·  ${sacks}`,
  bell: (seconds: number) => `The bell sends the cart in ${seconds}s.`,
  road: 'On the road to the next star',
  spur: 'One last turn for the village',
  stop: 'Barricade holds the striped crossing.',
  firstShot: 'Tap Barricade on the first Cannon shot.',
  now: 'Tap Barricade now!',
  danger: 'A passing walker can steal one sack.',
  late: 'The Hounds are through. Send the cart.',
  crossing: 'Clear of the crossing!',
  quiet: 'The road is clear. Send the cart.',
  rolling: 'Your cart has the road to itself.',
  lastTheft: 'Get the rest to the village. Keep the town safe.',
  protect: 'Barricade blocks the striped crossing once.',
  auto: 'The bell sent the cart!',
  theft: 'One sack stolen!',
  theftHint: 'The rest are safe until the next leg.',
  shelter: 'Safe at the star',
  home: 'The village has its refund!',
  wait: 'Your towers are defending the town.',
  perfect: 'All three sacks delivered!',
  win: (n: number) => n === 1 ? 'One sack delivered!' : 'Two sacks delivered!',
  robbed: 'They took the last sack.',
  town: 'The town fell.',
  retry: 'Time your Barricade as they reach the stripes.',
} as const;

export const CHAPTER_TEXT = {
  level: levelNumberText,
  award: starSlots,
  map: CAMPAIGN_END.map,
  next: CAMPAIGN_END.next,
  market: {
    name: 'The Floating Market', tab: 'Act V', goal: 'Three stars for five lives',
    story: 'The Citadel held. So the King put a toll on the bridge. The market took to the river.',
    tip: 'Sail your tower across to cover the far bank.',
    enter: 'All aboard',
  },
  bonfire: {
    name: 'Bonfire Night', tab: 'Act VI', goal: 'Three stars for every crown',
    story: 'The King sent the market a bill for the river. Just in time. We needed kindling.',
    tip: 'Light the fuse when the crowd fills the circle.',
    enter: 'To the fair',
  },
  refund: {
    name: 'The Great Refund', tab: 'Act VII', goal: 'Three stars for all sacks and lives',
    story: 'While the King watched the fireworks, the mint opened its doors. The village wants its money back.',
    tip: 'Keep the town safe and get a sack home.',
    enter: 'Load the cart',
  },
  // Act VIII is ordinary levels (from 66), with no introduction page of its own. Its name stays out of the release.
  wood: { name: "The King's Wood", tab: 'Act VIII', goal: `Three stars for ${THREE_STAR_LIVES} lives` },
  // The ordinary chapters joined after it (docs/SCOPE-v5.md, "Joining the chapters to the road"), the same way. Draft words.
  winter: { name: 'Hard Winter', tab: 'Act IX', goal: `Three stars for ${THREE_STAR_LIVES} lives` },
  marsh: { name: 'The Marsh Causeway', tab: 'Act X', goal: `Three stars for ${THREE_STAR_LIVES} lives` },
  mud: { name: 'Mud Season', tab: 'Act XI', goal: `Three stars for ${THREE_STAR_LIVES} lives` },
  bridge: { name: 'The Toll-Bridge Town', tab: 'Act XII', goal: `Three stars for ${THREE_STAR_LIVES} lives` },
  powder: { name: 'The Powder Line', tab: 'Act XVII', goal: `Three stars for ${THREE_STAR_LIVES} lives` },
  cart: { name: 'Counterweight', tab: 'Act XVIII', goal: `Three stars for ${THREE_STAR_LIVES} lives` },
  foundry: { name: 'The Royal Foundry', tab: 'Act XIX', goal: `Three stars for ${THREE_STAR_LIVES} lives` },
  kite: { name: 'The Kite Tax', tab: 'Act XX', goal: `Three stars for ${THREE_STAR_LIVES} lives` },
  bell: { name: 'Bell Towers', tab: 'Act XXI', goal: `Three stars for ${THREE_STAR_LIVES} lives` },
  palace: { name: 'The Walking Palace', tab: 'Act XXII', goal: `Three stars for ${THREE_STAR_LIVES} lives` },
  beacon: { name: 'The Last Beacon', tab: 'Act XVI', goal: `Three stars for ${THREE_STAR_LIVES} lives` },
  wreck: { name: 'Wreckers’ Bay', tab: 'Act XV', goal: `Three stars for ${THREE_STAR_LIVES} lives` },
  salt: { name: 'The Drowned Toll', tab: 'Act XIV', goal: `Three stars for ${THREE_STAR_LIVES} lives` },
  harvest: { name: 'Harvest Fires', tab: 'Act XIII', goal: `Three stars for ${THREE_STAR_LIVES} lives` },
} as const;
