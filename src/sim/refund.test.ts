import { describe, expect, it } from 'vitest';
import {
  BARRICADE_TICKS, BELL_TICKS, CART_SPEED, LEG_LENGTHS, STOPS,
  canBarricade, canSendCart, cartPosition, createRefund, placeBarricade,
  sendCart, startRefundWave, tickRefund, type RefundState,
} from './refund';
import { secondsToTicks } from './time';

function advance(s: RefundState, ticks: number) {
  for (let i = 0; i < ticks; i++) tickRefund(s);
}

function leg(s: RefundState, send: number | null, block?: number) {
  expect(startRefundWave(s)).toBe(true);
  expect(s.cart.thiefId).toBeNull();
  expect(s.cart.theftPoint).toBeNull();
  while (s.phase === 'wave' && s.waveTick < secondsToTicks(35)) {
    if (send !== null && s.waveTick === secondsToTicks(send)) expect(sendCart(s)).toBe(true);
    if (block !== undefined && s.waveTick === secondsToTicks(block)) expect(placeBarricade(s)).toBe(true);
    tickRefund(s);
  }
  expect(s.phase).not.toBe('wave');
  if (s.phase !== 'lost') {
    expect(s.cart.status).toBe('safe');
    expect(cartPosition(s)).toEqual(STOPS[s.wave]);
  }
}

describe('Exact Change C3', () => {
  it('starts each leg at rest and releases automatically on the last bell', () => {
    const s = createRefund();
    expect(sendCart(s)).toBe(false);
    expect(cartPosition(s)).toEqual({ x: 864, y: 304 });
    expect(LEG_LENGTHS).toEqual([320, 464, 400]);
    startRefundWave(s);
    advance(s, BELL_TICKS[0] - 1);
    expect(canSendCart(s)).toBe(true);
    expect(s.cart).toMatchObject({ status: 'waiting', bellTicks: 1, automatic: false });
    tickRefund(s);
    expect(s.cart).toMatchObject({ status: 'moving', bellTicks: 0, automatic: true });
    expect(sendCart(s)).toBe(false);
    advance(s, secondsToTicks(1));
    expect(cartPosition(s)).toEqual({ x: STOPS[0].x - CART_SPEED, y: 304 });
  });

  it('allows a single destructible roadblock per wave, for at most four seconds', () => {
    const s = createRefund();
    expect(placeBarricade(s)).toBe(false);
    startRefundWave(s);
    expect(placeBarricade(s)).toBe(true);
    expect(s.blockers[0]).toMatchObject({ kind: 'barricade', x: 240, y: 256, hp: 324 });
    advance(s, BARRICADE_TICKS - 1);
    expect(s.barricadeTicks).toBe(1);
    expect(s.blockers[0].hp).toBeLessThan(324);
    const weak = structuredClone(s);
    weak.blockers[0].hp = 0.01;
    weak.barricadeTicks = 100;
    tickRefund(weak);
    expect(weak.barricadeTicks).toBe(0);
    expect(weak.blockers).toEqual([]);
    tickRefund(s);
    expect(s.blockers).toEqual([]);
    expect(placeBarricade(s)).toBe(false);
  });

  it('awards only the first crossing to a forward ground walker, even between ticks', () => {
    const s = createRefund();
    startRefundWave(s);
    s.towers = [];
    tickRefund(s);
    sendCart(s);
    const wolf = s.enemies[0];
    // Road distance at departure is 1424. All of these pass the cart in one tick.
    s.enemies = [
      { ...wolf, id: 1, distance: 1423.9, type: 'harpy' },
      { ...wolf, id: 2, distance: 1423.9, flinchTicksLeft: 1 },
      { ...wolf, id: 3, distance: 1424.1, runTicksLeft: 1 },
      { ...wolf, id: 4, distance: 1422 },
      { ...wolf, id: 5, distance: 1423 },
      { ...wolf, id: 6, distance: 1420 },
    ];
    tickRefund(s);
    expect(s.cart.thiefId).toBe(5);
    expect(s.cart.theftPoint?.x).toBeCloseTo(864 - 0.75 / 2.75);
    const point = s.cart.theftPoint;
    advance(s, 5);
    expect(s.cart).toMatchObject({ sacks: 2, stolen: true, thiefId: 5, theftPoint: point });
  });

  it('protects the cart at a star, including a walker reaching it on the arrival tick', () => {
    const s = createRefund();
    startRefundWave(s);
    s.towers = [];
    tickRefund(s);
    sendCart(s);
    s.cart.travelled = LEG_LENGTHS[0] - 0.5;
    s.enemies[0].distance = 1102;
    tickRefund(s);
    expect(s.cart.status).toBe('safe');
    expect(cartPosition(s)).toEqual(STOPS[1]);
    advance(s, 5);
    expect(s.cart.sacks).toBe(3);
  });

  it('keeps the cart off the enemy road beyond the village fork', () => {
    const s = createRefund();
    s.wave = 2;
    startRefundWave(s);
    s.towers = [];
    tickRefund(s);
    sendCart(s);
    s.cart.travelled = 225;
    s.enemies[0].distance = 414;
    advance(s, 5);
    expect(cartPosition(s)).toEqual({ x: 235.25, y: 336 });
    expect(s.cart.stolen).toBe(false);
  });

  it('defers wave clear until arrival without paying twice or dropping the last bell', () => {
    const s = createRefund();
    s.fixedWaves = [{ groups: [{ type: 'wolf', count: 1, interval: 0, delay: 0 }] }];
    startRefundWave(s);
    advance(s, BELL_TICKS[0] - 1);
    expect(s.phase).toBe('wave');
    expect(s.pendingClear?.phase).toBe('won');
    expect(canBarricade(s)).toBe(false);
    expect(s.events).toEqual([]);
    const gold = s.gold;
    advance(s, 1 + Math.ceil(secondsToTicks(1) * LEG_LENGTHS[0] / CART_SPEED));
    expect(s.phase).toBe('won');
    expect(s.events.map(e => e.kind)).toEqual(['waveClear', 'won']);
    expect(s.gold).toBe(gold);
    expect(cartPosition(s)).toEqual(STOPS[1]);
  });

  it('saves every sack and life with an early send, the last bell, then a block on the first Cannon shot', () => {
    for (const response of [0, 0.5, 1]) {
      const s = createRefund();
      leg(s, 1 + response);
      leg(s, null);
      expect(s.cart.automatic).toBe(true);
      leg(s, 1 + response, 2.35 + response);
      expect(s.phase).toBe('won');
      expect(s.cart.sacks).toBe(3);
      expect(s.lives).toBe(3);
      expect(s.towers.every(tower => tower.kills > 0)).toBe(true);
    }
  });

  it('can bring the middle leg forward by holding the rush under the Cannon', () => {
    const s = createRefund();
    leg(s, 1);
    leg(s, 1, 2.6);
    leg(s, 1, 2.6);
    expect(s.phase).toBe('won');
    expect(s.cart.sacks).toBe(3);
    expect(s.lives).toBe(3);
  });

  it('wins with the last sack if the third leg is protected', () => {
    const s = createRefund();
    leg(s, null);
    expect(s.cart.sacks).toBe(2);
    leg(s, 0);
    expect(s.cart.sacks).toBe(1);
    leg(s, 1, 2.6);
    expect(s.phase).toBe('won');
    expect(s.cart.sacks).toBe(1);
  });

  it('loses immediately on the third theft, even with all town lives', () => {
    const s = createRefund();
    leg(s, null);
    leg(s, 0);
    leg(s, null);
    expect(s.phase).toBe('lost');
    expect(s.loss).toBe('theft');
    expect(s.lives).toBe(3);
    expect(s.cart.sacks).toBe(0);
    expect(s.events).toContainEqual({ kind: 'lost' });
  });

  it('loses the town if both buttons are used immediately or never used', () => {
    for (const send of [0, null]) {
      const s = createRefund();
      for (let i = 0; i < 3; i++) leg(s, send, send ?? undefined);
      expect(s.phase).toBe('lost');
      expect(s.loss).toBe('town');
      expect(s.lives).toBe(0);
      expect(s.cart.sacks).toBeGreaterThan(0);
    }
  });
});
