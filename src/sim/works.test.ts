import { expect, it } from 'vitest';
import { botGood, runBot } from './bots';
import { levelStars } from './campaignProgress';
import { isFlying } from './enemies';
import { createGame, startWave, tick } from './game';
import { REALM_LEVELS } from './realmLevels';
import { available, operate, runWorks, shellFactor } from './works';

const open = (id: number) => {
  const s = createGame({ level: REALM_LEVELS[id - 156] });
  expect(operate(s, 0)).toBe(false);
  expect(startWave(s).ok).toBe(true);
  tick(s);
  return { s, e: s.enemies[0], m: s.map.works!.marks };
};

it('pays a mine kill once, then exposes the shaft again on a new wave', () => {
  const { s, e, m } = open(156);
  e.distance = m[1];
  expect(operate(s, 0)).toBe(false);
  expect(operate(s, 1)).toBe(true);
  expect(operate(s, 1)).toBe(false);
  const before = s.gold;
  tick(s);
  expect(s.enemies).not.toContain(e);
  expect(s.gold).toBeGreaterThan(before);
  expect(available(s, 1)).toBe(false);
  s.wave++;
  expect(available(s, 1)).toBe(true);
});

it('chains a powder blast to the middle shaft exactly 36 ticks later', () => {
  const { s, e, m } = open(160);
  e.distance = m[1];
  const hp = e.hp;
  expect(operate(s, 0)).toBe(true);
  for (let i = 0; i < 36; i++, s.tick++) expect(runWorks(s)).toBe(false);
  expect(e.hp).toBe(hp);
  runWorks(s);
  expect(e.hp).toBe(hp - 450);
});

it('picks a single cart route and hits each ground target only once', () => {
  const { s, e, m } = open(166);
  e.distance = m[2] + 90;
  const air = { ...e, id: 123, type: 'harpy' as const };
  s.enemies.push(air);
  expect(operate(s, 2)).toBe(true);
  expect(operate(s, 0)).toBe(false);
  for (let i = 0; i < 10; i++, s.tick++) runWorks(s);
  expect(air.hp - e.hp).toBe(218);
});

it('quenches one furnace for six seconds without retroactively adding plates', () => {
  const { s, e, m } = open(176);
  e.distance = m[0];
  expect(operate(s, 0)).toBe(true);
  runWorks(s);
  s.tick += 359;
  expect(available(s, 2)).toBe(false);
  s.tick++;
  expect(available(s, 2)).toBe(true);
  runWorks(s);
  expect(shellFactor(s, e)).toBe(1);
  e.distance = m[2];
  runWorks(s);
  runWorks(s);
  expect(e.plates).toBe(1);
  expect(shellFactor(s, e)).toBeCloseTo(1 / 1.32);
});

it('grounds a harpy for five seconds and restores its airborne targeting', () => {
  const { s, e } = open(186);
  e.type = 'harpy';
  expect(isFlying(e)).toBe(true);
  expect(operate(s, 1)).toBe(true);
  s.tick += 299;
  runWorks(s);
  expect(isFlying(e)).toBe(false);
  s.tick++;
  runWorks(s);
  expect(isFlying(e)).toBe(true);
});

it('rings the near bell once, with less recoil for heavy bosses', () => {
  const { s, e, m } = open(196);
  e.type = 'wolf';
  e.distance = m[0];
  const boss = { ...e, type: 'boss' as const, id: 123 };
  s.enemies.push(boss);
  expect(operate(s, 0)).toBe(true);
  runWorks(s);
  s.tick++;
  runWorks(s);
  expect(e.distance).toBe(m[0] - 185);
  expect(boss.distance).toBe(m[0] - 70);
});

it('requires a king in reach and cuts all three palace anchors independently', () => {
  const { s, e, m } = open(215);
  e.distance = m[0];
  expect(operate(s, 0)).toBe(false);
  e.type = 'grumblemaw';
  e.maxHp = e.hp = 10000;
  expect(operate(s, 2)).toBe(false);
  expect(shellFactor(s, e)).toBeCloseTo(0.52);
  for (const [i, pos] of m.entries()) {
    e.distance = pos;
    expect(operate(s, i)).toBe(true);
    expect(operate(s, i)).toBe(false);
    runWorks(s);
    s.tick++;
  }
  expect(shellFactor(s, e)).toBe(1);
  expect(e.hp).toBe(5200);
});

it.each(REALM_LEVELS)('has a three-star route on $id without mechanism assists', level => {
  const { state, refused } = runBot(createGame({ level }), botGood);
  expect(refused).toBe(0);
  expect(state.cheated).toBeFalsy();
  expect(state.phase).toBe('won');
  expect(levelStars(state)).toBe(3);
  expect(state.lives).toBeGreaterThanOrEqual(18);
});
