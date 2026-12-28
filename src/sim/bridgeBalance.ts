// The toll-bridge town's difficulty line (docs/SCOPE-v5.md, "The Toll-Bridge
// Town"): Good three stars on every level; Person at least two stars on
// every level, its lives left never rising by more than 2 from one level to
// the next; Beginner wins the first four levels. npm run sim prints these
// rows and bridge.test.ts pins them.
import { BRIDGE_LEVELS } from './bridgeLevels';
import { botBeginner, botGood, botPerson, runBot } from './bots';
import { levelStars } from './campaignProgress';
import { createGame } from './game';
import type { LevelDef } from './levelTypes';

export interface BridgeScore { stars: number; lives: number }
export interface BridgeRow { id: number; good: BridgeScore; person: BridgeScore; beginner: BridgeScore; refused: number }

/** Beginner must win this many of the first levels. */
export const BRIDGE_BEGINNER_WINS = 4;
/** Person's lives left may rise by at most this many from one level to the next. */
export const BRIDGE_PERSON_RISE = 2;

export function bridgeRow(level: LevelDef): BridgeRow {
  let refused = 0;
  const [good, person, beginner] = [botGood, botPerson, botBeginner].map(bot => {
    const run = runBot(createGame({ level }), bot);
    refused += run.refused;
    return { stars: levelStars(run.state), lives: Math.max(0, run.state.lives) };
  });
  return { id: level.id, good, person, beginner, refused };
}

export function bridgeRows(levels: readonly LevelDef[] = BRIDGE_LEVELS): BridgeRow[] {
  return levels.map(bridgeRow);
}

/** The rule each row misses, empty when the difficulty line holds. */
export function bridgeLineMisses(rows: readonly BridgeRow[]): string[] {
  const misses: string[] = [];
  rows.forEach((row, index) => {
    if (row.refused) misses.push(`${row.id}: ${row.refused} refused actions`);
    if (row.good.stars !== 3) misses.push(`${row.id}: Good ${row.good.stars} stars`);
    if (row.person.stars < 2) misses.push(`${row.id}: Person ${row.person.stars} stars`);
    const before = rows[index - 1];
    if (before && row.person.lives > before.person.lives + BRIDGE_PERSON_RISE) {
      misses.push(`${row.id}: Person lives rise ${before.person.lives} to ${row.person.lives}`);
    }
    if (index < BRIDGE_BEGINNER_WINS && row.beginner.stars < 1) misses.push(`${row.id}: Beginner loses`);
  });
  return misses;
}

/** One printed row: id, then stars/lives for Good, Person and Beginner. */
export function bridgeRowText(row: BridgeRow): string {
  return `${row.id}  ${[row.good, row.person, row.beginner].map(r => `${r.stars}/${r.lives}`).join('  ')}`;
}
