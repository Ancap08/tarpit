import { describe, expect, it } from 'vitest';
import { levelMap, MAPS, WINTER_LEVELS } from '../sim';
import { shortcutLines } from './draw/ice';
import { winterLinkLevel } from './winterLink';

describe('Hard Winter development link', () => {
  it('opens levels 76 to 85 by ?winter= and nothing else', () => {
    expect(winterLinkLevel('?winter=76')).toBe(WINTER_LEVELS[0]);
    expect(winterLinkLevel('?test=1&winter=85')?.id).toBe(85);
    expect(winterLinkLevel('?winter=75')).toBeUndefined();
    expect(winterLinkLevel('?winter=')).toBeUndefined();
    expect(winterLinkLevel('')).toBeUndefined();
  });
});

describe('the drawn shortcut', () => {
  it('follows the ice road from its entrance to the waypoint it joins, only where it is open', () => {
    expect(shortcutLines(levelMap(WINTER_LEVELS[0]))).toEqual([]);
    expect(shortcutLines(levelMap(WINTER_LEVELS[9]))).toEqual([[{ x: 0, y: 448 }, { x: 660, y: 448 }, { x: 660, y: 384 }]]);
    expect(shortcutLines(MAPS.meadow)).toEqual([]);
  });
});
