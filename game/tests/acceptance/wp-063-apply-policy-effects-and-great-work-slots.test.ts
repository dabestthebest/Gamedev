import { expect, test } from 'vitest';
import { applyCommand, cityYields } from '#rules/api.ts';
import { cultureOf } from '#rules/culture/grants.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';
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

test('WP-063-AC2 POL-500 POL-510 CITY-540: derived policy yields read current population and completed city wonders', () => {
  const tree = 'ptree.fixture';
  const opener = 'pol.fixture_opener';
  const slots = ['opener', 'A', 'B', 'C', 'D'];
  const policies = slots.map((slot) => 'pol.fixture_' + slot.toLowerCase());
  const rules = withRules(testRuleset(), {
    'policies.json': {
      [tree]: { era: 0, policies, finisher: { effects: [], grants: [] }, aiFocus: [] },
      ...Object.fromEntries(
        policies.map((id, i) => [
          id,
          {
            tree,
            slot: slots[i],
            requires: [],
            grants: [],
            effects:
              id === opener
                ? [
                    {
                      kind: 'yield.perPopulation',
                      scope: 'capital',
                      params: { yield: 'gold', amount: 1, per: 2 },
                      when: [],
                    },
                    {
                      kind: 'yield.perWonder',
                      scope: 'allCities',
                      params: { yield: 'culture', amount: 1 },
                      when: [],
                    },
                  ]
                : [],
          },
        ]),
      ),
    },
  });
  const { state, ctx, units } = makeState(['gAg.g.g.gB'], {
    rules,
    units: { A: { owner: 0, type: 'unit.settler' }, B: { owner: 0, type: 'unit.settler' } },
  });
  for (const unit of [units.A!, units.B!])
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit }, ctx).ok).toBe(true);
  const [capital, other] = Object.values(state.cities);
  capital!.population = 5;
  other!.population = 4;
  state.wonders.built['won.pyramids'] = { civ: 0, city: capital!.id, tile: 1, turn: 1 };
  state.wonders.built['won.oracle'] = { civ: 0, city: capital!.id, tile: 2, turn: 1 };
  state.wonders.sites[3] = { city: other!.id, wonder: 'won.colosseum', progress: 10, placed: 1 };
  cultureOf(state, 0).freePolicies = 1;
  expect(applyCommand(state, { type: 'AdoptPolicy', civ: 0, policy: opener }, ctx).ok).toBe(true);
  const bonus = (city: typeof capital, kind: 'gold' | 'culture') =>
    cityYields(state, ctx, city!)[kind].parts.find(({ source }) => source?.id === opener)?.value;
  expect(bonus(capital, 'gold')).toBe(20);
  expect(bonus(capital, 'culture')).toBe(20);
  expect(bonus(other, 'gold')).toBeUndefined();
  expect(bonus(other, 'culture') ?? 0).toBe(0);
  capital!.population = 6;
  delete state.wonders.built['won.oracle'];
  expect(bonus(capital, 'gold')).toBe(30);
  expect(bonus(capital, 'culture')).toBe(10);
  expectInvariants(state, ctx);
});
