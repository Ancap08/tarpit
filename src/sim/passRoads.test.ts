// The Mountain Pass's goat track (milestone 68): a second road that skips
// the coil. Where it runs, how its distances line up with the main road, and
// which levels may send a group along it.
import { describe, expect, it } from 'vitest';
import { ACT_THREE_LEVELS } from './actThreeLevels';
import { checkLevel } from './checkLevel';
import { TICKS_PER_SECOND, createGame, startWave, tick } from './game';
import { buildableCells, terrainBlock } from './grid';
import { LEVELS } from './levels';
import { MAPS, PASS, PASS_CRAGS, PASS_GOAT_ROAD, PASS_GOAT_TRACK, levelMap, pathLength, positionAlongPath, resolveMap } from './map';
import { commonRoadStart, distanceOnRoad, roadIds, roadLength, roadPath, roadProgress } from './roads';

const late = { band: 'late', introduces: null } as const;
const goatTrack = ACT_THREE_LEVELS.find(level => level.id === 29)!;
const wave = (road?: string) => ({ groups: [{ type: 'wolf' as const, count: 6, interval: 1, delay: 0, ...(road ? { road } : {}) }] });
const sixWaves = (road?: string) => Array.from({ length: 6 }, () => wave(road));
const base = { ...LEVELS[9], id: 99, startGold: 300, hpScale: 1, hpGrowthStart: null, rewardWaves: [] };
const inCrag = (x: number, y: number) => PASS_CRAGS.some(r => x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height);

describe('the goat track on the Mountain Pass', () => {
  it('is a variant of the Pass: the same board with one named road more', () => {
    const { otherRoads, ...rest } = PASS_GOAT_TRACK;
    expect(rest).toEqual(PASS);
    expect(otherRoads).toEqual([{ id: PASS_GOAT_ROAD, approach: [{ x: 0, y: 160 }, { x: 160, y: 160 }, { x: 160, y: 96 }], joinIndex: 6 }]);
    expect(PASS.otherRoads).toBeUndefined();
    expect(roadIds(PASS)).toEqual([undefined]);
    expect(roadIds(PASS_GOAT_TRACK)).toEqual([undefined, PASS_GOAT_ROAD]);
  });

  it('enters at the west edge, crosses crag only, and joins the road where the crest begins', () => {
    const { approach, joinIndex } = PASS_GOAT_TRACK.otherRoads![0];
    expect(approach[0].x).toBe(0);
    expect(PASS.path[joinIndex]).toEqual({ x: 320, y: 96 });
    // Every 16 px of the approach, short of the join, lies on a crag or on the road's own cells.
    const track = roadPath(PASS_GOAT_TRACK, PASS_GOAT_ROAD);
    for (let d = 0; d < 384; d += 16) {
      const { x, y } = positionAlongPath(track, d);
      const col = Math.min(29, Math.floor(x / 32));
      const row = Math.floor(y / 32);
      expect(inCrag(x, y) || terrainBlock({ col, row }, PASS) === 'path', `at ${d} px (${x}, ${y})`).toBe(true);
    }
  });

  it('takes no build site: the mask is the Pass mask', () => {
    expect(buildableCells(PASS_GOAT_TRACK)).toEqual(buildableCells(PASS));
    expect(buildableCells(PASS).filter(Boolean)).toHaveLength(109);
  });

  it('is 1248 px against 2016 px by the road, and skips the 1152 px of the coil and the climb', () => {
    expect(pathLength(PASS)).toBe(2016);
    expect(roadLength(PASS_GOAT_TRACK)).toBe(2016);
    expect(roadLength(PASS_GOAT_TRACK, PASS_GOAT_ROAD)).toBe(1248);
    expect(commonRoadStart(PASS_GOAT_TRACK, undefined, PASS_GOAT_ROAD)).toBe(1152);
    expect(commonRoadStart(PASS_GOAT_TRACK, PASS_GOAT_ROAD, PASS_GOAT_ROAD)).toBe(-Infinity);
  });

  it('lines the two roads up from the join on, and nowhere before it', () => {
    const map = PASS_GOAT_TRACK;
    // 384 px along the track is the join, 1152 px along the road.
    expect(roadProgress(map, { road: PASS_GOAT_ROAD, distance: 384 })).toBe(1152);
    expect(positionAlongPath(roadPath(map, PASS_GOAT_ROAD), 384)).toEqual(positionAlongPath(map, 1152));
    expect(positionAlongPath(roadPath(map, PASS_GOAT_ROAD), 1248)).toEqual(positionAlongPath(map, 2016));
    expect(distanceOnRoad(map, undefined, { road: PASS_GOAT_ROAD, distance: 500 })).toBe(1268);
    expect(distanceOnRoad(map, PASS_GOAT_ROAD, { distance: 1268 })).toBe(500);
    // On the approach, or down on the coil, a point has no place on the other road.
    expect(distanceOnRoad(map, undefined, { road: PASS_GOAT_ROAD, distance: 300 })).toBeUndefined();
    expect(distanceOnRoad(map, PASS_GOAT_ROAD, { distance: 900 })).toBeUndefined();
  });
});

describe('which levels open the goat track', () => {
  it('is opened by a Pass level that names a road, and by nothing else', () => {
    expect(levelMap({ ...base, map: 'pass', waves: sixWaves() })).toBe(PASS);
    expect(levelMap({ ...base, map: 'pass', waves: sixWaves(PASS_GOAT_ROAD) })).toBe(PASS_GOAT_TRACK);
    expect(levelMap({ ...base, map: 'meadow', waves: sixWaves() })).toBe(MAPS.meadow);
    for (const level of [...LEVELS, ...ACT_THREE_LEVELS]) {
      expect(levelMap(level), `level ${level.id}`).toBe(level === goatTrack ? PASS_GOAT_TRACK : resolveMap(level.map));
      expect(createGame({ level }).map).toBe(levelMap(level));
    }
  });

  it('the gate refuses a named road the board does not have', () => {
    expect(checkLevel({ ...base, map: 'pass', waves: sixWaves('north') }, late).failed).toEqual(['L7']);
    expect(checkLevel({ ...base, map: 'meadow', waves: sixWaves(PASS_GOAT_ROAD) }, late).failed).toEqual(['L7']);
    expect(checkLevel({ ...base, map: 'pass', waves: sixWaves(PASS_GOAT_ROAD) }, late).failed).not.toContain('L7');
    expect(checkLevel({ ...base, map: 'pass', waves: sixWaves() }, late).failed).not.toContain('L7');
  });

  it('on level 29 the wolves come by the track and reach the crest without setting foot on the coil', () => {
    const state = createGame({ level: goatTrack });
    state.wave = 1;
    startWave(state);
    const seen = new Map<number, { road?: string; lowest: number }>();
    for (let i = 0; i < 40 * TICKS_PER_SECOND && state.phase === 'wave'; i++) {
      tick(state);
      for (const enemy of state.enemies) {
        const { y } = positionAlongPath(roadPath(state.map, enemy.road), enemy.distance);
        const entry = seen.get(enemy.id) ?? { road: enemy.road, lowest: 0 };
        entry.lowest = Math.max(entry.lowest, y);
        seen.set(enemy.id, entry);
        expect(enemy.road, `${enemy.type} ${enemy.id}`).toBe(enemy.type === 'wolf' ? PASS_GOAT_ROAD : undefined);
      }
    }
    const wolves = [...seen.values()].filter(entry => entry.road === PASS_GOAT_ROAD);
    const walkers = [...seen.values()].filter(entry => entry.road === undefined);
    expect(wolves.length).toBeGreaterThan(10);
    expect(walkers.length).toBeGreaterThan(10);
    // The coil's lanes run at y 288 to 416; the track never drops below y 160.
    expect(Math.max(...wolves.map(entry => entry.lowest))).toBeLessThanOrEqual(320);
    expect(Math.min(...walkers.map(entry => entry.lowest))).toBeGreaterThanOrEqual(416);
    // An undefended track costs lives: wolves reach the exit within forty seconds.
    expect(state.lives).toBeLessThan(20);
  });
});
