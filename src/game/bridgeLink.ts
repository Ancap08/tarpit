// The toll-bridge town's development link (docs/SCOPE-v5.md, "The Toll-Bridge
// Town", step 1): while the chapter is not on the campaign road, ?bridge=106
// to ?bridge=115 opens that level directly, for pictures and play, in the
// look the visit plays in. Only under Vite development (npm run dev): the
// built game ignores it. Nothing it plays is saved (privateLink).
import { BRIDGE_LEVELS, type LevelDef } from '../sim';

type BridgeLevel = LevelDef & { map: 'bridgetown' };

export function bridgeSelection(search: string, dev: boolean = import.meta.env.DEV): BridgeLevel | undefined {
  if (!dev) return undefined;
  const id = new URLSearchParams(search).get('bridge');
  return BRIDGE_LEVELS.find(level => String(level.id) === id);
}
