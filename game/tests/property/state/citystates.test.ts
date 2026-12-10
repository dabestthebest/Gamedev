import fc from 'fast-check';
import { expect, test } from 'vitest';
import { selectCityStates } from '#rules/citystates/setup.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-104-AC3 CS-060 CS-070: every seed exhausts the kinds before repeating and truncates by sites', () => {
  const { state, ctx } = makeState(['g.']);
  const count = fc.integer({ min: 0, max: 8 });
  fc.assert(
    fc.property(fc.string(), count, count, (seed, requested, available) => {
      const setup = { ...state.meta.setup, seed, cityStateCount: 8 };
      const full = selectCityStates(setup, ctx.rules, 8);
      expect(new Set(full).size).toBe(8);
      expect(new Set(full.slice(0, 6).map((id) => ctx.rules.cityStates![id]!.type)).size).toBe(6);
      expect(
        selectCityStates({ ...setup, cityStateCount: requested }, ctx.rules, available),
      ).toEqual(full.slice(0, Math.min(requested, available)));
    }),
    { seed: 104, numRuns: 100 },
  );
});
