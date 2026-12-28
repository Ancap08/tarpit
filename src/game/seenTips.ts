import { CHAPTERS } from '../sim/chapters';
import { KEEP_LEVELS } from '../sim/keepLevels';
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
const siegeBroadsides = new SeenStore<Broadside>('tarpit.seenSiegeBroadsides',
  ['thirdAct', 'fourthAct', 'siegeEnding'], () => window.localStorage);

const sets = CHAPTERS.map(chapter => chapter.set);
const chapters = new SeenStore('tarpit.seenChapters', sets, () => window.localStorage);
const ownerChapters = new SeenStore('tarpit.seenOwnerChapters', sets, () => window.localStorage);
export const chapterIntros = (owner: boolean) => owner ? ownerChapters : chapters;

export function resetStoryForSession(): void {
  for (const store of [seenBroadsides, siegeBroadsides, seenTips, actThreeTips, siegeTips, chapters, ownerChapters]) store.resetForSession();
}

/** The record is chosen by which list the level belongs to, not by its number. */
export const tipsFor = (level: number) => KEEP_LEVELS.some(({ id }) => id === level) ? siegeTips
  : ACT_THREE_LEVELS.some(({ id }) => id === level) ? actThreeTips : seenTips;
export const broadsideStore = (which: Broadside) =>
  which === 'thirdAct' || which === 'fourthAct' || which === 'siegeEnding' ? siegeBroadsides : seenBroadsides;
