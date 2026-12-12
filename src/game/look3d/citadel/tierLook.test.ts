// Citadel finishing batch, step F2 and F3: each upper tier's look (tierLook.ts). The four palettes differ from
// each other where a player sees them (turf, road, castle stone, sky); every road outside the wall stands clear of
// the turf beside it by its colours alone (WCAG 2 contrast ratio of the road's packed earth against each of the
// turf's three tones); and the moving things are planned where the board has them: water only down a ravine of the
// tier's own board, fire on the wall's walk clear of the gate's passage. The drawn result is measured in the
// browser (e2e/look3d-citadel-finish.spec.ts, e2e/look3d-citadel-two-yard.spec.ts).
import { describe, expect, it } from 'vitest';
import { TIER_BOARDS, type TierMapId } from '../../../sim';
import { deltaE } from '../contrast';
import { contrastRatio, luminance, TIER_BRAZIERS, TIER_LOOKS, TIER_STREAMS } from './tierLook';
import { kindAt } from './tierPaint';
import { tierView } from './tiers';
import { SPOT_MARK, TIER_SPOT_MARK } from '../../ui/spotMarks';

const IDS: readonly TierMapId[] = ['citadel2', 'citadel3', 'citadel4', 'citadel5'];
/**
 * The least WCAG contrast ratio of a road's packed earth against the turf's base tone (most of the ground beside it)
 * and against its lightest patches. In drawn pixels the roads measure 43 to 57 CIE76 against the ground beside them
 * (e2e/look3d-citadel-finish.spec.ts; the grey tiers before F2: 25.6).
 */
const ROAD_RATIO = 2.2, PATCH_RATIO = 1.6;
/** The least CIE76 difference between two colours meant to be told apart by hue as well as lightness. */
const APART = 20;
const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16)) as [number, number, number];

describe('step F2: the tiers\' looks', () => {
  it('each tier has its own palette: turf, road, stone, roof and sky all differ from every other tier\'s', () => {
    for (const [i, a] of IDS.entries()) {
      for (const b of IDS.slice(i + 1)) {
        const la = TIER_LOOKS[a], lb = TIER_LOOKS[b];
        expect(la.name, `${a} ${b}`).not.toBe(lb.name);
        expect(la.turf[0], `${a} ${b} turf`).not.toBe(lb.turf[0]);
        expect(la.road.earth, `${a} ${b} road`).not.toBe(lb.road.earth);
        expect(la.stone, `${a} ${b} stone`).not.toBe(lb.stone);
        expect(la.roof, `${a} ${b} roof`).not.toBe(lb.roof);
        // The sky: its haze, the colour the whole picture fades into.
        expect(la.sky.haze, `${a} ${b} sky haze`).not.toBe(lb.sky.haze);
        // The palette as a whole: the summed difference of the turf's base tone is visible (over 12 of 255 in some channel).
        const [p, q] = [rgb(la.turf[0]), rgb(lb.turf[0])];
        expect(Math.max(...p.map((v, k) => Math.abs(v - q[k]))), `${a} ${b} turf apart`).toBeGreaterThan(12);
      }
    }
  });

  for (const id of IDS) {
    const look = TIER_LOOKS[id];
    it(`${id} (${look.name}): every road's earth stands ${ROAD_RATIO}:1 from the turf (${PATCH_RATIO}:1 from its patches), and its verge edges it`, () => {
      for (const road of [look.road, look.otherRoad]) {
        for (const turf of look.turf.slice(0, 2)) expect(contrastRatio(road.earth, turf), `${road.earth} on ${turf}`).toBeGreaterThanOrEqual(ROAD_RATIO);
        expect(contrastRatio(road.earth, look.turf[2]), `${road.earth} on ${look.turf[2]}`).toBeGreaterThanOrEqual(PATCH_RATIO);
        expect(deltaE(rgb(road.earth), rgb(look.turf[0])), `${road.earth} on ${look.turf[0]}`).toBeGreaterThanOrEqual(APART);
        // The verge is on the other side of the turf from the earth: darker than the turf where the road is light,
        // lighter where the road is dark (the snowfield's), so the road has an edge either way.
        const lightRoad = luminance(road.earth) > luminance(look.turf[0]);
        if (lightRoad) expect(luminance(road.verge)).toBeLessThan(luminance(look.turf[1]));
        else expect(luminance(road.verge)).toBeGreaterThan(luminance(look.turf[2]));
      }
      // The yard's road stands out from the paving and the lawn inside the wall.
      expect(contrastRatio(look.yard, look.paving)).toBeGreaterThanOrEqual(ROAD_RATIO);
      expect(deltaE(rgb(look.yard), rgb(look.lawn ?? look.turf[0]))).toBeGreaterThanOrEqual(APART);
    });
  }

  it('level 35\'s two roads are told apart where they run side by side: the east road is drawn in its own earth', () => {
    const look = TIER_LOOKS.citadel5;
    // Greyer than the west road's tan (the strip of turf between them is drawn too: tierPaint.ts TIER_ROAD_STRIPS).
    expect(deltaE(rgb(look.otherRoad.earth), rgb(look.road.earth))).toBeGreaterThanOrEqual(12);
  });
});

describe('step F3: what moves on each tier', () => {
  for (const id of IDS) {
    const look = TIER_LOOKS[id], stream = TIER_STREAMS[id], tier = tierView(id), board = TIER_BOARDS[id];
    it(`${id}: ${look.water ? 'a stream down its own ravine' : 'no water'}; ${look.fire ? 'braziers on the walk' : 'no fire'}`, () => {
      expect(!!stream).toBe(look.water);
      if (stream) {
        // Down the middle of the stream, from its lip south, the board's ground is a ravine (the paint's own reading).
        for (let y = stream.lip + 40; y < 1000; y += 80) expect(kindAt(tier, (stream.x0 + stream.x1) / 2, y, 0), `y ${y}`).toBe('ravine');
      }
      expect(look.fire).toBe(true);
      const braziers = TIER_BRAZIERS[id];
      expect(braziers.length).toBeGreaterThanOrEqual(4);
      for (const x of braziers) expect(x < tier.wall.passage[0] - 16 || x > tier.wall.passage[1] + 16, `brazier at ${x} beside the passage`).toBe(true);
      // None on a wall spot (where a tower stands).
      for (const x of braziers) for (const spot of board.wallSpots) expect(Math.abs(x - (spot.col + 0.5) * 32), `brazier at ${x}`).toBeGreaterThan(24);
    });
  }

  // F4: the tower-spot marks on the tiers in 3D are solid: their dark edge or their light line stands at least 3:1 from
  // every tone of the turf and the yard's paving on every tier (the snow of level 34, the dark terraces of 33).
  it('F4: the tiers\' tower-spot marks are solid and one of their two tones stands 3:1 from every ground', () => {
    const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
    expect([TIER_SPOT_MARK.edge.alpha, TIER_SPOT_MARK.line.alpha]).toEqual([1, 1]);
    expect(TIER_SPOT_MARK.edge.width).toBeGreaterThan(SPOT_MARK.edge.width);
    for (const id of IDS) {
      const look = TIER_LOOKS[id];
      for (const ground of [...look.turf, look.paving]) {
        const best = Math.max(contrastRatio(hex(TIER_SPOT_MARK.edge.color), ground), contrastRatio(hex(TIER_SPOT_MARK.line.color), ground));
        expect(best, `${id} on ${ground}`).toBeGreaterThanOrEqual(3);
      }
    }
  });
});
