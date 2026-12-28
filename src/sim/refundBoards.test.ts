import { describe, expect, it } from 'vitest';
import {
  canBarricade, cartPosition, chooseRefund, createRefund, placeBarricade, refundChoices,
  sendCart, startRefundWave, tickRefund, type RefundState,
} from './refund';
import { secondsToTicks } from './time';

type Timing = [send: number | null, special?: number];
interface Route {
  id: number;
  lower?: boolean;
  legs: Timing[];
}

const routes: Route[] = [
  { id: 1, legs: [[null], [null]] },
  { id: 2, legs: [[null], [1]] },
  { id: 3, legs: [[1], [null], [1, 2.6]] },
  { id: 4, legs: [[null, 2.5], [null, 2.5], [null, 2.5]] },
  { id: 5, legs: [[1], [null], [1]] },
  { id: 6, legs: [[1.5, 3.5], [1.5, 3.5], [1.5, 3.5]] },
  { id: 7, legs: [[1], [1], [null, 4.5]] },
  { id: 7, lower: true, legs: [[1], [1], [1, 6.5]] },
  { id: 8, legs: [[1], [1, 3.5], [null, 8.5]] },
  { id: 9, legs: [[1, 6], [1], [1, 6]] },
  { id: 9, lower: true, legs: [[1], [1], [null, 4.5]] },
  { id: 10, legs: [[1], [1, 4], [1, 12.5]] },
];

function playLeg(s: RefundState, [at, special]: Timing, observe?: (s: RefundState) => void) {
  expect(startRefundWave(s)).toBe(true);
  while (s.phase === 'wave' && s.waveTick < secondsToTicks(40)) {
    if (at !== null && s.waveTick === secondsToTicks(at)) expect(sendCart(s)).toBe(true);
    if (special !== undefined && s.waveTick === secondsToTicks(special)) {
      expect(placeBarricade(s)).toBe(true);
      expect(canBarricade(s)).toBe(false);
    }
    tickRefund(s);
    observe?.(s);
  }
  expect(s.phase).not.toBe('wave');
}

function play({ id, lower, legs }: Route, sendOffset = 0, specialOffset = 0) {
  const s = createRefund(id);
  if (lower) expect(chooseRefund(s, 'lower')).toBe(true);
  for (const [at, special] of legs) {
    playLeg(s, [at === null ? null : at + sendOffset, special === undefined ? undefined : special + specialOffset]);
    if (s.phase === 'lost') break;
    expect(cartPosition(s)).toEqual(s.board.stops[s.wave]);
  }
  return s;
}

function unattended(id: number) {
  return play({ id, legs: createRefund(id).fixedWaves.map(() => [null]) });
}

describe('The Great Refund', () => {
  for (const route of routes) {
    const { id, lower } = route;
    it(`keeps every sack and town life on C${id}${lower ? ' lower' : ''} with half a second of leeway`, () => {
      for (const [send, special] of [[0, 0], [-0.5, -0.5], [-0.5, 0.5], [0.5, -0.5], [0.5, 0.5]]) {
        const s = play(route, send, special);
        expect(s.phase).toBe('won');
        expect(s.lives).toBe(3);
        expect(s.cart.sacks).toBe(id === 9 ? 1 : 3);
        expect(s.tick).toBeLessThan(secondsToTicks(60));
        expect(cartPosition(s)).toEqual(s.board.spur[1]);
      }
    });
  }

  it('teaches safe automatic departures before the lone Collector takes a sack', () => {
    expect(unattended(1).cart.sacks).toBe(3);
    const s = unattended(2);
    expect(s.phase).toBe('won');
    expect(s.cart).toMatchObject({ automatic: true, stolen: true, sacks: 2 });
    expect(s.fixedWaves[1].groups).toMatchObject([{ type: 'goblin', count: 1 }]);
  });

  it('keeps each chosen village and its defenders for the whole run', () => {
    for (const id of [7, 9]) {
      const s = createRefund(id);
      expect(refundChoices(s)).toEqual(['upper', 'lower']);
      const upper = s.board;
      expect(chooseRefund(s, 'lower')).toBe(true);
      expect(s.board.spur).toEqual(upper.otherSpur);
      expect(s.board.otherSpur).toEqual(upper.spur);
      expect(s.board.legs[2]).not.toEqual(upper.legs[2]);
      expect(s.board.legLengths[2]).not.toBe(upper.legLengths[2]);
      expect(s.board.specialPoint).not.toEqual(upper.specialPoint);
      expect(s.towers.length).not.toBe(upper.towerTypes.length);
      playLeg(s, [1]);
      expect(chooseRefund(s, 'upper')).toBe(false);
      expect(s.choice).toBe('lower');
    }
    expect(chooseRefund(createRefund(3), 'upper')).toBe(false);
  });

  it('uses real Guard strikes on C4 and loses the town without them', () => {
    const s = createRefund(4);
    let struck = false;
    playLeg(s, [null, 2.5], state => {
      if (state.events.some(e => e.kind === 'guardStrike')) struck = true;
    });
    expect(struck).toBe(true);
    expect(s.blockers).toHaveLength(0);
    expect(unattended(4).loss).toBe('town');
  });

  it('lets an actual C5 Harpy cross the moving cart without theft', () => {
    const s = createRefund(5);
    expect(s.towers.every(t => t.type === 'longbow')).toBe(true);
    playLeg(s, [1]);
    let crossed = false;
    playLeg(s, [null], state => {
      const distance = state.board.departureDistances[1] - state.cart.travelled;
      if (state.cart.status === 'moving' && distance > state.board.forkDistance &&
        state.enemies.some(e => e.type === 'harpy' && Math.abs(e.distance - distance) < 1.35)) crossed = true;
    });
    expect(crossed).toBe(true);
    expect(s.cart.sacks).toBe(3);
    expect(unattended(5).cart.sacks).toBe(2);
  });

  it('turns the pack backwards on barrel impact and expires the tar in two seconds', () => {
    const s = createRefund(6);
    startRefundWave(s);
    for (let i = 0; i < secondsToTicks(3.5); i++) tickRefund(s);
    expect(placeBarricade(s)).toBe(true);
    const runner = s.enemies.find(e => e.feathered)!;
    const before = runner.distance;
    tickRefund(s);
    expect(runner.distance).toBeLessThan(before);
    expect(s.zones[0].ticksLeft).toBe(secondsToTicks(2) - 1);
    for (let i = 1; i < secondsToTicks(2); i++) tickRefund(s);
    expect(s.barricadeTicks).toBe(0);
    expect(s.zones).toHaveLength(0);
    expect(unattended(6).loss).toBe('town');
    expect(play({ id: 6, legs: [[0, 0], [0, 0], [0, 0]] }).loss).toBe('town');
  });

  it('holds the C8 Troll for the bell and sees him take a sack if left free', () => {
    const s = play({ id: 8, legs: [[1], [1, 3.5]] });
    const free = structuredClone(s);
    let held = false;
    playLeg(s, [null, 8.5], state => {
      if (state.enemies.some(e => e.type === 'troll' && e.distance === state.blockers[0]?.distance)) held = true;
    });
    expect(held).toBe(true);
    expect(s.cart.sacks).toBe(3);
    const firstId = free.nextEnemyId;
    playLeg(free, [null]);
    expect(free.cart.thiefId).toBe(firstId);
    expect(free.cart.sacks).toBe(2);
    expect(unattended(8).loss).toBe('theft');
  });

  it('punishes a missed choice at both forks and protects the C9 one-sack rule', () => {
    expect(unattended(7).cart.sacks).toBe(2);
    expect(play({ id: 7, lower: true, legs: [[null], [null], [null]] }).loss).toBe('town');
    for (const lower of [false, true]) {
      const s = play({ id: 9, lower, legs: [[null], [null], [null]] });
      expect(s.loss).toBe('theft');
      expect(s.cart.sacks).toBe(0);
      expect(s.lives).toBeGreaterThan(0);
    }
  });

  it('defeats the real King with his fixed escort and loses town if the Hounds run free', () => {
    const s = play({ id: 10, legs: [[1], [1, 4]] });
    const before = s.nextEnemyId;
    let sawKing = false;
    playLeg(s, [1, 12.5], state => {
      if (state.enemies.some(e => e.type === 'grumblemaw' && e.maxHp === 120)) sawKing = true;
    });
    expect(sawKing).toBe(true);
    expect(s.nextEnemyId - before).toBe(22);
    expect(s.phase).toBe('won');
    expect(unattended(10).loss).toBe('town');
    expect(play({ id: 10, legs: [[0, 0], [0, 0], [0, 0]] }).loss).toBe('town');
  });
});
