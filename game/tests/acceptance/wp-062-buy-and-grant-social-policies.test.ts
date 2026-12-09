import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { buildRuleset } from '#data/ruleset.ts';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand } from '#rules/api.ts';
import { policyCost } from '#rules/culture/policies.ts';
import { transact } from '#rules/engine/transaction.ts';
import type { PolicyId } from '#rules/state/ids.ts';
import { processRound } from '#rules/turn/order.ts';
import { makeState } from '#tests/support/makeState.ts';
import { testRuleset } from '#tests/support/ruleset.ts';

const policies = ['opener', 'a', 'b', 'c', 'd'].map((slot): PolicyId => `pol.fixture_${slot}`);
const tree = 'ptree.fixture';
const scope = { civs: [0], tiles: [], global: false };
const schema = JSON.parse(
  readFileSync(new URL('../../data/schema/policies.schema.json', import.meta.url), 'utf8'),
);

function fixture(era = 0) {
  const file = 'policies.json';
  const grant = { kind: 'grant', scope: 'civ', params: { freeTech: 1 }, when: [] };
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
