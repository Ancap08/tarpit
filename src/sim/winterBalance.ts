// Hard Winter's balance rows (docs/SCOPE-v5.md "Hard Winter", the difficulty
// line): each level played by the Good, Person and Beginner bots. Used by
// `npm run sim` and pinned in winter.test.ts.
import { botBeginner, botGood, botPerson, runBot, type BotPolicy } from './bots';
import { levelStars } from './campaignProgress';
import { createGame } from './game';
import type { LevelDef } from './levelTypes';
import { onIce } from './winter';
import { WINTER_LEVELS } from './winterLevels';

export interface WinterScore {
  stars: number;
  lives: number;
  /** Towers standing on the ice at the end. */
  onIce: number;
  refused: number;
}

export interface WinterRow {
  id: number;
  good: WinterScore;
  person: WinterScore;
  beginner: WinterScore;
}

function score(level: LevelDef, bot: BotPolicy): WinterScore {
  const { state, refused } = runBot(createGame({ level }), bot);
  return {
    stars: levelStars(state), lives: Math.max(0, state.lives),
    onIce: state.towers.filter(tower => onIce(tower.cell, state.map)).length, refused,
  };
}

export function winterRow(level: LevelDef): WinterRow {
  return { id: level.id, good: score(level, botGood), person: score(level, botPerson), beginner: score(level, botBeginner) };
}

/** How many of the chapter's first levels the Beginner bot must win. */
export const WINTER_BEGINNER_WINS = 5;
/** The most the Person bot's lives may rise from one level to the next. */
export const WINTER_PERSON_RISE = 2;

/**
 * The scope's difficulty line, as the misses it finds (empty when it
 * holds): Good three stars on every level; Person at least two stars, its
 * lives never rising by more than 2 from one level to the next; Beginner
 * wins the first five. No bot is refused an action.
 */
export function winterMisses(rows: readonly WinterRow[]): string[] {
  const misses: string[] = [];
  rows.forEach((row, i) => {
    if (row.good.stars !== 3) misses.push(`${row.id} Good ${row.good.stars} stars`);
    if (row.person.stars < 2) misses.push(`${row.id} Person ${row.person.stars} stars`);
    if (i > 0 && row.person.lives > rows[i - 1].person.lives + WINTER_PERSON_RISE) misses.push(`${row.id} Person lives rise ${rows[i - 1].person.lives} to ${row.person.lives}`);
    if (i < WINTER_BEGINNER_WINS && row.beginner.stars < 1) misses.push(`${row.id} Beginner loses`);
    for (const [name, run] of [['Good', row.good], ['Person', row.person], ['Beginner', row.beginner]] as const) {
      if (run.refused) misses.push(`${row.id} ${name} refused ${run.refused}`);
    }
  });
  return misses;
}

export function winterRows(levels: readonly LevelDef[] = WINTER_LEVELS): WinterRow[] {
  return levels.map(winterRow);
}

/** One `npm run sim` line: id, board, then Good, Person and Beginner as stars/lives,towers on ice. */
export function winterLine(row: WinterRow, level: LevelDef): string {
  const cell = (s: WinterScore) => `${s.stars}/${s.lives},${s.onIce}`;
  return `${row.id}  ${level.map}  ${cell(row.good)}  ${cell(row.person)}  ${cell(row.beginner)}`;
}
