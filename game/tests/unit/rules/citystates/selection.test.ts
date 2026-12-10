import { expect, test } from 'vitest';
import { int, rngFor } from '#core/rng.ts';
import { selectCityStates } from '#rules/citystates/setup.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-104-AC3 CS-060: roster follows the prescribed shuffle and picks, including singleton draws', () => {
  const { state, ctx } = makeState(['g.']);
  const setup = { ...state.meta.setup, seed: 'citystate-1989', cityStateCount: 8 };
  const rng = rngFor(setup.seed, 'setup', 'citystates');
  expect([5, 4, 3, 2, 1, 1, 1, 0, 0, 0, 0, 1].map((hi) => int(rng, 0, hi))).toEqual([
    2, 4, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0,
  ]);
  const expected = [
    'cs.brussels',
    'cs.mogadishu',
    'cs.antananarivo',
    'cs.geneva',
    'cs.kabul',
    'cs.jerusalem',
    'cs.auckland',
    'cs.zanzibar',
  ];
  expect(selectCityStates(setup, ctx.rules, 8)).toEqual(expected);
  expect(selectCityStates(setup, ctx.rules, 7)).toEqual(expected.slice(0, 7));
  expect(selectCityStates({ ...setup, cityStateCount: 3 }, ctx.rules, 8)).toEqual(
    expected.slice(0, 3),
  );
});
