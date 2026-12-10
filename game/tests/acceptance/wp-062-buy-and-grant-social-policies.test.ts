import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { buildRuleset } from '#data/ruleset.ts';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, legalCommands } from '#rules/api.ts';
import { cityYields } from '#rules/cities/economy.ts';
import { cultureOf } from '#rules/culture/grants.ts';
import { policyCost, policyDeferredOwners } from '#rules/culture/policies.ts';
import { transact } from '#rules/engine/transaction.ts';
import { recomputeOffers } from '#rules/greatpeople/offers.ts';
import type { PolicyId } from '#rules/state/ids.ts';
import { tradeCapacity } from '#rules/trade/capacity.ts';
import { processRound } from '#rules/turn/order.ts';
import { makeState } from '#tests/support/makeState.ts';
import { testRuleset } from '#tests/support/ruleset.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-062-AC1 POL-300: the canonical roster exposes deferred policies and applies wired policies', () => {
  const rules = loadRuleset();
  const { state, ctx, units } = makeState(['gAg.g.g.gB'], {
    rules,
    units: { A: { owner: 0, type: 'unit.settler' }, B: { owner: 0, type: 'unit.settler' } },
  });
  expect(rules.order.ptree).toEqual(
    ['tradition', 'liberty', 'honor', 'piety', 'commerce', 'rationalism'].map(
      (tree) => `ptree.${tree}`,
    ),
  );
  expect(rules.order.pol).toHaveLength(30);
  for (const unit of [units.A!, units.B!])
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit }, ctx).ok).toBe(true);
  const [capital, other] = Object.values(state.cities);
  const baseline = [capital!, other!].map((city) => cityYields(state, ctx, city));
  const culture = cultureOf(state, 0);
  culture.freePolicies = 3;
  for (const policy of [
    'pol.tradition_opener',
    'pol.tradition_landed_elite',
    'pol.liberty_opener',
  ] as const) {
    const command = { type: 'AdoptPolicy', civ: 0, policy } as const;
    expect(legalCommands(state, 0, ctx)).toContainEqual(command);
    expect(applyCommand(state, command, ctx)).toMatchObject({ ok: true });
  }
  expect(cityYields(state, ctx, capital!).culture.total).toBe(baseline[0]!.culture.total + 30);
  expect(cityYields(state, ctx, other!).culture.total).toBe(baseline[1]!.culture.total + 10);
  expect(cityYields(state, ctx, capital!).food.total).toBe(baseline[0]!.food.total + 20);
  expect(cityYields(state, ctx, other!).food.total).toBe(baseline[1]!.food.total);

  state.tech.civs[0] = {
    known: ['tech.the_wheel', 'tech.printing_press'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    lastScience: 0,
    lifetime: 0,
    futureTechs: 0,
  };
  culture.freePolicies = 2;
  for (const policy of ['pol.rationalism_opener', 'pol.rationalism_secularism'] as const) {
    const command = { type: 'AdoptPolicy', civ: 0, policy } as const;
    expect(legalCommands(state, 0, ctx)).toContainEqual(command);
    expect(applyCommand(state, command, ctx)).toMatchObject({ ok: true });
  }
  culture.freePolicies = 3;
  const commerce = { type: 'AdoptPolicy', civ: 0, policy: 'pol.commerce_opener' } as const;
  expect(policyDeferredOwners(state, rules, 0, commerce.policy)).toEqual([]);
  expect(legalCommands(state, 0, ctx)).toContainEqual(commerce);
  expect(applyCommand(state, commerce, ctx)).toMatchObject({ ok: true });
  expect(tradeCapacity(state, ctx, 0)).toBe(2);
  const freeThought = {
    type: 'AdoptPolicy',
    civ: 0,
    policy: 'pol.rationalism_free_thought',
  } as const;
  expect(policyDeferredOwners(state, rules, 0, freeThought.policy)).toEqual([]);
  expect(legalCommands(state, 0, ctx)).toContainEqual(freeThought);
  expect(applyCommand(state, freeThought, ctx)).toMatchObject({ ok: true });
  for (const [tile, city, type] of [
    [1, capital!, 'dist.campus'],
    [3, other!, 'dist.industrial_zone'],
  ] as const) {
    state.districts.byTile[tile] = {
      tile,
      city: city.id,
      type,
      builtAs: type,
      complete: true,
      cost: 0,
      progress: 0,
      hp: 0,
      strikeTurn: null,
      pillaged: false,
      buildings: [],
    };
  }
  const humanism = { type: 'AdoptPolicy', civ: 0, policy: 'pol.rationalism_humanism' } as const;
  expect(rules.order.pol).toContain(humanism.policy);
  expect(policyDeferredOwners(state, rules, 0, humanism.policy)).toEqual([]);
  expect(legalCommands(state, 0, ctx)).toContainEqual(humanism);
  expect(applyCommand(state, humanism, ctx)).toMatchObject({ ok: true });
  processRound(
    state,
    ctx,
    SYSTEMS,
    { yields: ROUND_STEPS.yields, greatPeople: ROUND_STEPS.greatPeople },
    {},
  );
  expect(state.greatPeople.points[0]).toMatchObject({
    'gp.great_scientist': 12,
    'gp.great_engineer': 12,
  });
  expect(culture.freePolicies).toBe(0);

  culture.freePolicies = 1;
  culture.policies.push('pol.honor_opener');
  const unwired = { type: 'AdoptPolicy', civ: 0, policy: 'pol.honor_warrior_code' } as const;
  const owners = policyDeferredOwners(state, rules, 0, unwired.policy);
  expect(owners).toEqual(['deferred-to-WP-017']);
  expect(legalCommands(state, 0, ctx)).not.toContainEqual(unwired);
  expect(applyCommand(state, unwired, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_POL_DEFERRED',
    params: { owners: owners.join(', ') },
  });
  expect(culture.freePolicies).toBe(1);
});

const policies = ['opener', 'a', 'b', 'c', 'd'].map((slot): PolicyId => `pol.fixture_${slot}`);
const tree = 'ptree.fixture';
const scope = { civs: [0], tiles: [], global: false };
const schema = JSON.parse(
  readFileSync(new URL('../../data/schema/policies.schema.json', import.meta.url), 'utf8'),
);

function fixture(era = 0, finisher = { freeTech: 1 } as Record<string, unknown>) {
  const file = 'policies.json';
  const grant = { kind: 'grant', scope: 'civ', params: finisher, when: [] };
  const registered = buildRuleset(
    {
      'manifest.json': { version: '0.1.0', files: [file] },
      [file]: [
        { id: tree, era, policies, finisher: { effects: [], grants: [grant] }, aiFocus: [] },
        ...policies.map((id, index) => ({
          id,
          tree,
          slot: ['opener', 'A', 'B', 'C', 'D'][index],
          requires: index ? [policies[index > 2 ? index - 2 : 0]] : [],
          effects: [],
          grants: [],
        })),
      ],
    },
    { 'policies.schema.json': schema },
  );
  const live = testRuleset();
  const { state, ctx, units } = makeState(['gAg.g.g.gB'], {
    rules: {
      ...live,
      records: { ...live.records, ...registered.records },
      order: { ...live.order, ...registered.order },
    },
    units: { A: { owner: 0, type: 'unit.settler' }, B: { owner: 0, type: 'unit.settler' } },
  });
  const culture = (state.culture.civs[0] = {
    culture: 0,
    lifetime: 0,
    policies: [] as PolicyId[],
    freePolicies: 0,
    treesCompleted: [],
  });
  state.tech.civs[0] = {
    known: [],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    lastScience: 0,
    lifetime: 0,
    futureTechs: 0,
  };
  const adopt = (policy: PolicyId) =>
    applyCommand(state, { type: 'AdoptPolicy', civ: 0, policy }, ctx);
  const found = (unit: number) => applyCommand(state, { type: 'FoundCity', civ: 0, unit }, ctx);
  return { state, ctx, units, culture, adopt, found };
}

test('WP-062-AC4 POL-320 POL-520: a free person finisher fires only on the final adoption', () => {
  const { state, ctx, culture, adopt } = fixture(0, { greatPerson: { class: 'highestPoints' } });
  recomputeOffers(state, ctx, false);
  culture.freePolicies = 5;
  for (const id of policies.slice(0, -1)) expect(adopt(id).ok).toBe(true);
  const last = policies[4]!;
  expect(state.greatPeople.claimed).toEqual({});
  expect(policyDeferredOwners(state, ctx.rules, 0, last)).toEqual([]);
  expect(legalCommands(state, 0, ctx)).toContainEqual({
    type: 'AdoptPolicy',
    civ: 0,
    policy: last,
  });
  expect(adopt(last)).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({ type: 'GreatPersonRecruited', method: 'free' }),
    ]),
  });
  expect(culture).toMatchObject({
    policies,
    treesCompleted: [tree],
    freePolicies: 0,
  });
});

test('WP-062-AC1 WP-062-AC5 WP-062-AC6 POL-200 POL-210 POL-230 POL-300 POL-310 POL-330: policy costs follow the current city and adoption counts', () => {
  const { state, ctx, units, culture, adopt, found } = fixture();
  expect(found(units.A!).ok).toBe(true);
  expect(found(units.B!).ok).toBe(true);
  expect(adopt('pol.missing')).toMatchObject({ ok: false, reason: 'ERR_POL_UNKNOWN' });
  expect(adopt(policies[1]!)).toMatchObject({
    ok: false,
    reason: 'ERR_POL_REQUIRES',
    params: { policy: policies[0] },
  });
  expect(adopt(policies[0]!)).toMatchObject({
    ok: false,
    reason: 'ERR_POL_CULTURE',
    params: { cost: 200, culture: 0 },
  });
  culture.culture = culture.lifetime = 1000;
  expect(adopt(policies[0]!)).toMatchObject({ ok: true });
  expect(adopt(policies[0]!)).toMatchObject({ ok: false, reason: 'ERR_POL_ADOPTED' });
  const one = policyCost(state, ctx, 0, 1);
  const two = policyCost(state, ctx, 0);
  expect([one.total, two.total]).toEqual([300, 350]);
  expect(two.parts.reduce((sum, part) => sum + part.value, 0)).toBe(two.total);
  expect(adopt(policies[1]!)).toMatchObject({ ok: true });
  expect(culture).toMatchObject({ culture: 450, lifetime: 1000, policies: policies.slice(0, 2) });
});

test.each([
  [25, 11, 20950, [200, 13750, 6975, 25]],
  [9, 6, 3950, [200, 2970, 792, -12]],
  [6, 11, 2750, [200, 1616, 908, 26]],
])(
  'WP-062-AC5 POL-200 POL-230: integer policy price after %i adoptions with %i cities',
  (k, cities, total, parts) => {
    const { state, ctx, culture } = fixture();
    culture.policies = Array.from({ length: k }, (_, i): PolicyId => `pol.fixture_${i}`);
    const result = policyCost(state, ctx, 0, cities);
    expect(result.total).toBe(total);
    expect(result.parts.map(({ value }) => value)).toEqual(parts);
  },
);

test('WP-062-AC4 WP-062-AC6 POL-120 POL-150 POL-320: unlock, free adoption and finisher dispatch in order', () => {
  const { state, ctx, culture, adopt } = fixture(3);
  culture.freePolicies = 5;
  expect(adopt(policies[0]!)).toMatchObject({
    ok: false,
    reason: 'ERR_POL_TREE_LOCKED',
    params: { era: 3 },
  });
  state.tech.civs[0]!.known = ['tech.printing_press'];
  expect(ctx.rules.records['tech.printing_press']?.era).toBe('era.renaissance');
  for (const id of policies.slice(0, -1)) expect(adopt(id).ok).toBe(true);
  const result = adopt(policies[4]!);
  if (!result.ok) throw new Error(result.reason);
  expect(
    result.events.filter(
      ({ type }) =>
        type === 'PolicyAdopted' ||
        type === 'PolicyTreeCompleted' ||
        type === 'EffectGranted' ||
        type === 'TechResearched',
    ),
  ).toMatchObject([
    { type: 'PolicyAdopted', policy: policies[4], free: true },
    { type: 'PolicyTreeCompleted', tree },
    { type: 'EffectGranted', source: { kind: 'policyTree', id: tree } },
    { type: 'TechResearched', tech: 'tech.sailing', cause: 'free' },
  ]);
  expect(culture).toMatchObject({
    policies,
    treesCompleted: [tree],
    freePolicies: 0,
    culture: 0,
    lifetime: 0,
  });
});

test('WP-062-AC2 WP-062-AC3 WP-062-AC7 POL-020 POL-030 POL-050 POL-060 POL-350: round culture and a grant announce affordability only on a crossing', () => {
  const run = () => {
    const { state, ctx, units, culture, found } = fixture();
    expect(found(units.A!).ok).toBe(true);
    culture.culture = culture.lifetime = 180;
    const round = processRound(
      state,
      ctx,
      SYSTEMS,
      { yields: ROUND_STEPS.yields, culture: ROUND_STEPS.culture },
      {},
    );
    expect(round.filter(({ type }) => type === 'PolicyAffordable')).toEqual([]);
    expect(culture).toMatchObject({ culture: 190, lifetime: 190 });
    const grant = (amount: number) =>
      transact(
        state,
        ctx,
        SYSTEMS,
        (tx) => {
          tx.emit(
            {
              type: 'EffectGranted',
              target: { kind: 'civ', civ: 0 },
              effect: { kind: 'culture', scope: 'civ', params: { amount }, when: [] },
              source: { kind: 'system', id: 'reward.culture', civ: 0, city: null },
            },
            scope,
          );
        },
        { logged: new Set(), depthMax: 4, deliver: true },
      );
    expect(grant(10).filter(({ type }) => type === 'PolicyAffordable')).toHaveLength(1);
    expect(grant(10).filter(({ type }) => type === 'PolicyAffordable')).toHaveLength(0);
    expect(culture).toMatchObject({ culture: 210, lifetime: 210 });
    return culture;
  };
  expect(run()).toEqual(run());
});
