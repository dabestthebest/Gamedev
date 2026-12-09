import { expect, test } from 'vitest';
import { applyCommand } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';
import { testRuleset, withRules } from '#tests/support/ruleset.ts';

test('WP-063-AC1 POL-500 POL-510: a policy requires a completed, active Campus', () => {
  const tree = 'ptree.fixture';
  const policies = ['opener', 'a', 'b', 'c', 'd'].map((slot) => 'pol.fixture_' + slot);
  const opener = 'pol.fixture_opener';
  const rows = (district: string) => ({
    [tree]: { era: 0, policies, finisher: { effects: [], grants: [] }, aiFocus: [] },
    ...Object.fromEntries(
      policies.map((id, i) => [
        id,
        {
          tree,
          slot: ['opener', 'A', 'B', 'C', 'D'][i],
          requires: [],
          grants: [],
          effects:
            id === opener
              ? [
                  {
                    kind: 'yield.flat',
                    scope: 'allCities',
                    params: { yield: 'science', amount: 1 },
                    when: [{ kind: 'hasDistrict', params: { district } }],
                  },
                ]
              : [],
        },
      ]),
    ),
  });
  expect(() => withRules(testRuleset(), { 'policies.json': rows('dist.unknown') })).toThrow(
    /unknown reference dist.unknown/,
  );
  const rules = withRules(testRuleset(), { 'policies.json': rows('dist.campus') });
  const { state, ctx, units } = makeState(['gAg.g.'], {
    rules,
    units: { A: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx).ok).toBe(true);
  const city = state.civs[0]!.capital!;
  const effects = () => ctx.providedEffects!(state, ctx, { kind: 'city', city });
  state.culture.civs[0] = {
    culture: 0,
    lifetime: 0,
    policies: [],
    freePolicies: 1,
    treesCompleted: [],
  };
  expect(applyCommand(state, { type: 'AdoptPolicy', civ: 0, policy: opener }, ctx).ok).toBe(true);
  expect(effects()).toEqual([]);
  const campus = {
    tile: 1,
    city,
    type: 'dist.campus' as const,
    builtAs: 'dist.campus' as const,
    complete: false,
    progress: 0,
    cost: 750,
    pillaged: false,
    hp: 100,
    strikeTurn: null,
    buildings: [],
  };
  state.districts.byTile[1] = campus;
  expect(effects()).toEqual([]);
  campus.complete = true;
  expect(effects()).toMatchObject([
    {
      effect: { kind: 'yield.flat', params: { yield: 'science', amount: 10 } },
      source: { kind: 'policy', id: opener, civ: 0 },
    },
  ]);
  campus.pillaged = true;
  expect(effects()).toEqual([]);
});
