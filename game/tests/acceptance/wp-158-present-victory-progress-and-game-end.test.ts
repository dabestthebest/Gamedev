import { expect, test } from 'vitest';
import { victoryProgress } from '#rules/api.ts';
import { victoryProgressFixture } from '#tests/support/victoryProgress.ts';

test('WP-158-AC1 WP-158-AC2 WP-158-AC3 WP-158-AC5 WP-158-AC6 UI-580: return visible, eliminated and warned rivals deterministically', () => {
  const read = (warned: boolean) => {
    const { state, ctx } = victoryProgressFixture(warned);
    return victoryProgress(state, ctx, 0);
  };
  const base = read(false);
  expect(base).toEqual(read(false));
  expect(base.unmetCount).toBe(1);
  expect(base.rows.map(({ civ }) => civ)).toEqual([0, 1, 3]);
  expect(base.rows[1]).toMatchObject({
    warnings: ['culture:utopia'],
    culture: {
      policies: 18,
      required: 20,
      eraMet: true,
      utopia: { progress: 1200, cost: 4500, turnsLeft: 9 },
    },
  });
  expect(base.rows[2]).toMatchObject({ alive: false, score: null, eliminatedTurn: 80 });
  const warned = read(true);
  expect(warned).toEqual(read(true));
  expect(warned.unmetCount).toBe(0);
  expect(warned.rows.map(({ civ }) => civ)).toEqual([0, 1, 2, 3]);
  expect(warned.rows[2]).toMatchObject({
    met: false,
    score: null,
    domination: null,
    culture: null,
    science: {
      components: expect.arrayContaining([expect.objectContaining({ status: 'done', city: null })]),
    },
  });
});

test('WP-158-AC4 UI-580: switched-off victories remain disabled without mutating the match', () => {
  const { state, ctx } = victoryProgressFixture();
  state.meta.setup.victories.science = false;
  const before = structuredClone(state);
  expect(victoryProgress(state, ctx, 0).rows[0]?.science?.enabled).toBe(false);
  expect(state).toEqual(before);
});
