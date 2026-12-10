import { expect, test } from 'vitest';
import {
  eraScoreBreakdown,
  eraTimeline,
  eraTurnsLeft,
  hashState,
  projectedAge,
  publicAvailableMoments,
  thresholdBreakdown,
} from '#rules/api.ts';
import { initialEra } from '#rules/eras/ages.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-127b-AC1 WP-127b-AC2 WP-127b-AC3 ERA-720: browser queries hide unknown firsts and do not change state', () => {
  const { state, ctx } = makeState(['g.'], { turn: 35 });
  state.eras.civs[0] = initialEra(ctx.rules);
  state.eras.countdown = { era: 'era.classical', startsTurn: 41 };
  state.history.moments.push({
    turn: 32,
    civ: 1,
    era: 'era.ancient',
    score: 3,
    moment: 'moment.natural_wonder_first',
    tile: 0,
    subject: null,
  });
  const before = hashState(state);
  expect(eraScoreBreakdown(state, ctx, 0)?.total).toBe(0);
  expect(thresholdBreakdown(state, ctx, 0)?.goldenAt.total).toBe(23);
  expect(eraTurnsLeft(state, ctx)).toBe(6);
  expect(projectedAge(state, ctx, 0)).toBe('dark');
  expect(eraTimeline(state, ctx, 0).civs.map(({ civ }) => civ)).toEqual([0]);
  expect(eraTimeline(state, ctx, 0).moments).toEqual([]);
  const available = publicAvailableMoments(state, ctx, 0);
  expect(available.map(({ id }) => id)).toContain('moment.village_explored');
  expect(available.some(({ limit }) => limit === 'first')).toBe(false);
  expect(publicAvailableMoments(state, ctx, 0)).toEqual(available);
  expect(hashState(state)).toBe(before);
});
