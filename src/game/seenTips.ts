import { CHAPTERS } from '../sim/chapters';
import { KEEP_LEVELS } from '../sim/keepLevels';
import { BRIDGE_LEVELS } from '../sim/bridgeLevels';
import { POWDER_LEVELS, CART_LEVELS, FOUNDRY_LEVELS, KITE_LEVELS, BELL_LEVELS, PALACE_LEVELS } from '../sim/realmLevels';
import { BEACON_LEVELS } from '../sim/beaconLevels';
import { WRECK_LEVELS } from '../sim/wreckLevels';
import { SALT_LEVELS } from '../sim/saltLevels';
import { HARVEST_LEVELS } from '../sim/harvestLevels';
import { MARSH_LEVELS } from '../sim/marshLevels';
import { MUD_LEVELS } from '../sim/mudLevels';
import { WINTER_LEVELS } from '../sim/winterLevels';
import { WOOD_LEVELS } from '../sim/woodLevels';
import { ACT_THREE_LEVELS, LEVELS } from '../sim';
import type { StorageLike } from './highScore';

export const SEEN_TIPS_KEY = 'tarpit.seenTips';

export const SEEN_BROADSIDES_KEY = 'tarpit.seenBroadsides';
export type Broadside = 'opening' | 'secondAct' | 'thirdAct' | 'fourthAct' | 'ending' | 'siegeEnding';

class SeenStore<T extends number | string> {
  private unsaved = new Set<T>();
  private session?: Set<T>;

  constructor(
    private readonly key: string, private readonly allowed: readonly T[],
    private readonly getStorage: () => StorageLike | undefined,
  ) {}

  private read(): Set<T> {
    const seen = new Set(this.unsaved);
    try {
      const ids: unknown = JSON.parse(this.getStorage()?.getItem(this.key) ?? '[]');
      if (Array.isArray(ids)) {
        for (const id of this.allowed) if (ids.includes(id)) seen.add(id);
      }
    } catch {
      // A damaged record or blocked storage still permits play.
    }
    return seen;
  }

  has(id: T): boolean {
    return (this.session ?? this.read()).has(id);
  }

  resetForSession(): void {
    this.session = new Set<T>();
  }

  mark(id: T): void {
    if (this.session) {
      this.session.add(id);
      return;
    }
    const seen = this.read();
    seen.add(id);
    this.unsaved.add(id);
    try {
      const storage = this.getStorage();
      if (storage) {
        storage.setItem(this.key, JSON.stringify([...seen]));
        this.unsaved.clear();
      }
    } catch {
      // Keep the record for this session.
    }
  }
}

export class SeenTipsStore extends SeenStore<number> {
  constructor(storage: () => StorageLike | undefined) {
    super(SEEN_TIPS_KEY, LEVELS.map(level => level.id), storage);
  }
}

export class SeenBroadsidesStore extends SeenStore<Broadside> {
  constructor(storage: () => StorageLike | undefined) {
    super(SEEN_BROADSIDES_KEY, ['opening', 'secondAct', 'ending'], storage);
  }
}

export const seenBroadsides = new SeenBroadsidesStore(() => window.localStorage);
export const seenTips = new SeenTipsStore(() => window.localStorage);

// A switch-off visit can still update its original records byte-for-byte.
const siegeTips = new SeenStore('tarpit.seenSiegeTips', KEEP_LEVELS.map(level => level.id), () => window.localStorage);
const actThreeTips = new SeenStore('tarpit.seenActThreeTips', ACT_THREE_LEVELS.map(level => level.id), () => window.localStorage);
// The wood (levels from 66, private road): its own record, so the records above keep their ids.
const woodTips = new SeenStore('tarpit.seenWoodTips', WOOD_LEVELS.map(level => level.id), () => window.localStorage);
// Each later ordinary chapter (from 76, private road) has its own record too, as the wood does.
const roadTips = ([['tarpit.seenWinterTips', WINTER_LEVELS], ['tarpit.seenMarshTips', MARSH_LEVELS],
  ['tarpit.seenMudTips', MUD_LEVELS], ['tarpit.seenBridgeTips', BRIDGE_LEVELS],
  ['tarpit.seenHarvestTips', HARVEST_LEVELS], ['tarpit.seenSaltTips', SALT_LEVELS],
  ['tarpit.seenWreckTips', WRECK_LEVELS], ['tarpit.seenBeaconTips', BEACON_LEVELS],
  ['tarpit.seenPowderTips', POWDER_LEVELS],
  ['tarpit.seenCartTips', CART_LEVELS],
  ['tarpit.seenFoundryTips', FOUNDRY_LEVELS],
  ['tarpit.seenKiteTips', KITE_LEVELS],
  ['tarpit.seenBellTips', BELL_LEVELS],
  ['tarpit.seenPalaceTips', PALACE_LEVELS]] as const).map(([key, levels]) =>
  ({ ids: levels.map(level => level.id), store: new SeenStore(key, levels.map(level => level.id), () => window.localStorage) }));
const siegeBroadsides = new SeenStore<Broadside>('tarpit.seenSiegeBroadsides',
  ['thirdAct', 'fourthAct', 'siegeEnding'], () => window.localStorage);

const sets = CHAPTERS.map(chapter => chapter.set);
const chapters = new SeenStore('tarpit.seenChapters', sets, () => window.localStorage);
const ownerChapters = new SeenStore('tarpit.seenOwnerChapters', sets, () => window.localStorage);
export const chapterIntros = (owner: boolean) => owner ? ownerChapters : chapters;

export function resetStoryForSession(): void {
  for (const store of [seenBroadsides, siegeBroadsides, seenTips, actThreeTips, siegeTips, woodTips, ...roadTips.map(road => road.store), chapters, ownerChapters]) store.resetForSession();
}

/** The record is chosen by which list the level belongs to, not by its number. */
export const tipsFor = (level: number) => KEEP_LEVELS.some(({ id }) => id === level) ? siegeTips
  : ACT_THREE_LEVELS.some(({ id }) => id === level) ? actThreeTips : WOOD_LEVELS.some(({ id }) => id === level) ? woodTips
    : roadTips.find(road => road.ids.includes(level))?.store ?? seenTips;
export const broadsideStore = (which: Broadside) =>
  which === 'thirdAct' || which === 'fourthAct' || which === 'siegeEnding' ? siegeBroadsides : seenBroadsides;
