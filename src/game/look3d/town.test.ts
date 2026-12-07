import { describe, expect, it } from 'vitest';
import { isBuildableTerrain, MAP_IDS, MAP_WIDTH, MAPS } from '../../sim';
import { TOWN_CONDITIONS } from '../decor/townCondition';
import { TOWN_KIND } from './tables';
import { sackFlight, sackScale, townShow } from './town';

describe('what the 3D town shows (milestone 63, part c)', () => {
  it('untouched: the town flag at the top, people out, no damage', () => {
    expect(townShow('untouched', null)).toEqual({ flag: 'town', height: TOWN_KIND.flagTop, folk: true, cheer: false, debris: 0, smoke: 0 });
  });

  it('scuffed: a first heap of damage and a little smoke; the flag still flies high', () => {
    expect(townShow('scuffed', null)).toMatchObject({ flag: 'town', height: TOWN_KIND.flagTop, folk: true, debris: 1, smoke: 1 });
  });

  it('battered: more damage and smoke, the flag at half height, people indoors', () => {
    const show = townShow('battered', null);
    expect(show).toMatchObject({ flag: 'town', height: TOWN_KIND.flagHalf, folk: false, debris: 2, smoke: 3 });
    expect(TOWN_KIND.flagHalf).toBeLessThan(TOWN_KIND.flagTop - 0.8);
  });

  it('taken, or a loss: the King\'s banner at the top and nobody about', () => {
    for (const show of [townShow('taken', null), townShow('taken', 'lost'), townShow('battered', 'lost')]) {
      expect(show).toMatchObject({ flag: 'king', height: TOWN_KIND.flagTop, folk: false, cheer: false });
    }
  });

  it('a win brings the people out to cheer, whatever the town\'s state short of taken', () => {
    for (const condition of TOWN_CONDITIONS.slice(0, 3)) expect(townShow(condition, 'won')).toMatchObject({ flag: 'town', folk: true, cheer: true });
    expect(townShow('taken', 'won')).toMatchObject({ flag: 'king', folk: false, cheer: false });
  });

  it('damage and smoke never lessen as the town is worn down', () => {
    const shows = TOWN_CONDITIONS.map((condition) => townShow(condition, null));
    for (let i = 1; i < shows.length; i++) {
      expect(shows[i].debris).toBeGreaterThanOrEqual(shows[i - 1].debris);
      expect(shows[i].smoke).toBeGreaterThanOrEqual(shows[i - 1].smoke);
    }
  });
});

describe('a sack of coin leaving the town', () => {
  const out = { along: 0, up: 0, across: 0, size: 0 };

  it('leaves the road\'s end, rises, moves east and is gone when its time is up', () => {
    const start = { ...sackFlight(0, 1, out)! }, middle = { ...sackFlight(TOWN_KIND.sackTicks / 2, 1, out)! }, late = { ...sackFlight(TOWN_KIND.sackTicks - 1, 1, out)! };
    expect(start.along).toBe(TOWN_KIND.sackFrom);
    expect(middle.up).toBeGreaterThan(start.up + TOWN_KIND.sackRise * 0.9);
    expect(late.along).toBeGreaterThan(middle.along);
    expect(middle.size).toBe(1);
    expect(late.size).toBeLessThan(0.2);
    expect(sackFlight(TOWN_KIND.sackTicks, 1, out)).toBeNull();
    expect(sackFlight(-1, 1, out)).toBeNull();
  });

  it('three lanes keep sacks that leave together apart', () => {
    const lanes = [0, 1, 2].map((lane) => sackFlight(10, lane, out)!.across);
    expect(new Set(lanes).size).toBe(3);
  });

  it('a boss carries off a larger sack', () => {
    expect(sackScale(1)).toBe(1);
    expect(sackScale(10)).toBeGreaterThan(sackScale(5));
    expect(sackScale(5)).toBeGreaterThan(sackScale(1));
  });
});

describe('where the town\'s pieces stand', () => {
  it.each(MAP_IDS)('on %s every piece is on the board, on a cell where nothing can be built', (id) => {
    const map = MAPS[id], exit = map.path[map.path.length - 1];
    const spots = [TOWN_KIND.poleAt, ...TOWN_KIND.folkAt, ...TOWN_KIND.debrisAt];
    for (const spot of spots) {
      const x = MAP_WIDTH + spot.x, y = exit.y + spot.y;
      expect(x, JSON.stringify(spot)).toBeLessThan(MAP_WIDTH);
      expect(isBuildableTerrain({ col: Math.floor(x / 32), row: Math.floor(y / 32) }, map), JSON.stringify(spot)).toBe(false);
    }
  });
});
