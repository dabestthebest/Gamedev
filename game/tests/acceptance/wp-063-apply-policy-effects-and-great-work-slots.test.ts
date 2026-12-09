import { expect, test } from 'vitest';
import { createBitset, encodeBitset, setBit } from '#core/bitset.ts';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import {
  applyCommand,
  cityYields,
  greatWorkSlotFor,
  greatWorksIn,
  turnsToNextPolicy,
} from '#rules/api.ts';
import { hasBuilding } from '#rules/districts/buildings.ts';
import { cultureOf } from '#rules/culture/grants.ts';
import type { District } from '#rules/districts/slice.ts';
import type { ActiveEffect } from '#rules/effects/types.ts';
import { transact } from '#rules/engine/transaction.ts';
import type { EventPayload } from '#rules/engine/types.ts';
import { processRound } from '#rules/turn/order.ts';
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

function emitFixture({ state, ctx }: ReturnType<typeof makeState>, payload: EventPayload) {
  return transact(
    state,
    ctx,
    SYSTEMS,
    (tx) => tx.emit(payload, { tiles: [], civs: [], global: false }),
    {
      logged: new Set(),
      depthMax: 8,
      deliver: true,
    },
  );
}

test('WP-063-AC3 POL-540 POL-550 POL-560: Honor rewards opposing unit kills and alerts only explored camps', () => {
  const fixture = makeState(['gAgBg.']);
  const { state, ctx, tiles } = fixture;
  const pool = cultureOf(state, 0);
  const honor = ctx.rules.records['ptree.honor']!;
  const roster = honor.policies as typeof pool.policies;
  pool.policies = [...roster];
  pool.treesCompleted = ['ptree.honor'];
  const initialGold = state.civs[0]!.gold;
  const unit = {
    kind: 'unit',
    id: 0,
    civ: 0,
    tile: tiles.A!,
    unitType: 'unit.swordsman',
    strength: 100,
    hpBefore: 100,
    damage: 0,
    hpAfter: 100,
    xp: 0,
    killed: false,
  } as const;
  const combat = {
    type: 'CombatResolved',
    kind: 'melee',
    attacker: unit,
    defender: { ...unit, civ: 1, id: 1, tile: tiles.B!, killed: true, hpAfter: 0 },
    rolls: [],
    wallsDamage: 0,
  } as const;
  emitFixture(fixture, { ...combat, rolls: [] });
  expect(pool.culture).toBe(175);
  expect(state.civs[0]!.gold - initialGold).toBe(175);
  emitFixture(fixture, { ...combat, rolls: [], defender: { ...combat.defender, civ: 3 } });
  expect(pool.culture).toBe(350);
  expect(state.civs[0]!.gold - initialGold).toBe(175);
  emitFixture(fixture, { ...combat, rolls: [], kind: 'cityStrike' });
  expect(pool.culture).toBe(350);

  const tile = tiles.B!;
  const explored = createBitset(state.map.tiles.length);
  setBit(explored, tile);
  state.civs[0]!.explored = encodeBitset(explored);
  const other = cultureOf(state, 1);
  other.policies = ['pol.honor_opener'];
  state.world.camps[tile] = { tile, created: 1, nextSpawnTurn: 2, spawns: 0, guard: null };
  const alerts = emitFixture(fixture, { type: 'CampCreated', tile });
  expect(alerts.filter(({ type }) => type === 'CampAlerted')).toMatchObject([
    { civ: 0, tile, seenBy: [0] },
  ]);
  expect(state.civs[0]!.seen[tile]?.camp).toBe(true);
  expect(state.civs[1]!.seen[tile]).toBeUndefined();
  expectInvariants(state, ctx);
});

test('WP-063-AC3 POL-570: Legalism grants existing and later-founded cities at most three Monuments', () => {
  const id = 'pol.tradition_legalism';
  const base = testRuleset();
  const row = base.records[id]!;
  const rules = {
    ...base,
    records: {
      ...base.records,
      [id]: {
        ...row,
        effects: (row.effects as { kind: string }[]).filter(({ kind }) => kind === 'special'),
      },
    },
  };
  const { state, ctx, units } = makeState(['gAg.g.g.gBg.g.g.gCg.g.g.gD'], {
    units: Object.fromEntries(
      ['A', 'B', 'C', 'D'].map((label) => [label, { owner: 0, type: 'unit.settler' }]),
    ),
    rules,
  });
  const found = (unit: number) => applyCommand(state, { type: 'FoundCity', civ: 0, unit }, ctx);
  expect(found(units.A!).ok).toBe(true);
  expect(found(units.B!).ok).toBe(true);
  const pool = cultureOf(state, 0);
  pool.policies = ['pol.tradition_opener'];
  pool.freePolicies = 1;
  const adopt = applyCommand(state, { type: 'AdoptPolicy', civ: 0, policy: id }, ctx);
  if (!adopt.ok) throw new Error(adopt.reason);
  expect(adopt.events.filter(({ type }) => type === 'BuildingCompleted')).toMatchObject(
    Object.keys(state.cities).map((city) => ({ city: Number(city), building: 'bld.monument' })),
  );
  expect(found(units.C!).ok).toBe(true);
  expect(found(units.D!).ok).toBe(true);
  expect(
    Object.values(state.cities).map((city) => hasBuilding(state, rules, city, 'bld.monument')),
  ).toEqual([true, true, true, false]);
  expect(state.stats[0]?.['abilities.legalism_monuments']).toBe(3);
  expectInvariants(state, ctx);
});

test('WP-063-AC2 POL-530: round accrual and forecasts convert the same completed empire faith', () => {
  const { state, ctx, units } = makeState(['gAg.g.'], {
    units: { A: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx).ok).toBe(true);
  const pool = cultureOf(state, 0);
  pool.policies = ['pol.piety_opener', 'pol.piety_mandate_of_heaven'];
  state.tech.civs[0] = {
    known: ['tech.iron_working'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  const fixtureContext: typeof ctx = {
    ...ctx,
    providedEffects: (state, context, target) => [
      ...ctx.providedEffects!(state, context, target),
      ...(target.kind === 'city' || (target.kind === 'civ' && target.civ === 0)
        ? [
            {
              effect: {
                kind: 'yield.flat',
                scope: target.kind === 'city' ? 'thisCity' : 'civ',
                params: { yield: 'faith', amount: target.kind === 'city' ? 76 : 8 },
                when: [],
              },
              source: { kind: 'system', id: 'faith-fixture', civ: 0, city: null },
            } satisfies ActiveEffect,
          ]
        : []),
    ],
  };
  pool.culture = pool.lifetime = 480;
  const city = state.cities[state.civs[0]!.capital!]!;
  const cityIncome = cityYields(state, fixtureContext, city);
  const expected = 480 + cityIncome.culture.total + Math.floor((cityIncome.faith.total + 8) / 4);
  expect(turnsToNextPolicy(state, fixtureContext, 0)).toBe(1);
  processRound(
    state,
    fixtureContext,
    SYSTEMS,
    { yields: ROUND_STEPS.yields, culture: ROUND_STEPS.culture },
    {},
  );
  expect(pool.culture).toBe(expected);
  expectInvariants(state, fixtureContext);
});

test('WP-063-AC5 WP-063-AC6 POL-630 POL-640 POL-660 POL-670: works fill tier order, pause when inactive and follow their city', () => {
  const base = testRuleset();
  const rules = {
    ...base,
    records: {
      ...base.records,
      'bld.amphitheater': { id: 'bld.amphitheater', tier: 1, greatWorkSlots: ['art', 'art'] },
      'bld.art_museum': { id: 'bld.art_museum', tier: 2, greatWorkSlots: ['art', 'art', 'art'] },
      'person.valmiki': { id: 'person.valmiki', greatWorkCulture: 30 },
      'person.homer': { id: 'person.homer', greatWorkCulture: 20 },
      'person.michelangelo': { id: 'person.michelangelo', greatWorkCulture: 40 },
    },
  };
  const fixture = makeState(['gAgTg.'], {
    rules,
    units: { A: { owner: 0, type: 'unit.settler' } },
  });
  const { state, ctx, units, tiles } = fixture;
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const tile = tiles.T!;
  const district: District = (state.districts.byTile[tile] = {
    tile,
    city: city.id,
    type: 'dist.theater_square',
    builtAs: 'dist.theater_square',
    complete: true,
    progress: 0,
    cost: 1000,
    pillaged: false,
    hp: 100,
    strikeTurn: null,
    buildings: [
      { id: 'bld.art_museum', builtAs: 'bld.art_museum', pillaged: false, turn: 1 },
      { id: 'bld.amphitheater', builtAs: 'bld.amphitheater', pillaged: false, turn: 1 },
    ],
  });
  expectInvariants(state, ctx);
  const grant = (person: string) =>
    emitFixture(fixture, {
      type: 'EffectGranted',
      target: { kind: 'city', city: city.id },
      effect: { kind: 'greatWork', scope: 'thisCity', params: {}, when: [] },
      source: { kind: 'greatPerson', id: person, civ: 0, city: city.id },
    });
  expect(grant('person.valmiki').map(({ type }) => type)).toEqual([
    'EffectGranted',
    'GreatWorkCreated',
  ]);
  grant('person.homer');
  expect(greatWorkSlotFor(state, rules, city.id)).toBe('bld.art_museum');
  grant('person.michelangelo');
  expect(greatWorksIn(state, city.id).map(({ building }) => building)).toEqual([
    'bld.amphitheater',
    'bld.amphitheater',
    'bld.art_museum',
  ]);
  const bonus = () =>
    cityYields(state, ctx, city)
      .culture.parts.filter(({ source }) => source?.kind === 'greatWork')
      .map(({ value }) => value);
  expect(bonus()).toEqual([30, 20, 40]);
  district.buildings[1]!.pillaged = true;
  expect(bonus()).toEqual([40]);
  district.pillaged = true;
  expect(bonus()).toEqual([]);
  district.pillaged = false;
  district.buildings[1]!.pillaged = false;
  city.owner = 1;
  emitFixture(fixture, {
    type: 'CityTransferred',
    city: city.id,
    from: 0,
    to: 1,
    how: 'captured',
    originalCapital: true,
  });
  expect(greatWorksIn(state, city.id).map(({ owner }) => owner)).toEqual([1, 1, 1]);
  expect(bonus()).toEqual([30, 20, 40]);
  emitFixture(fixture, { type: 'CityRemoved', city: city.id, owner: 1, tile: city.tile });
  expect(greatWorksIn(state, city.id)).toEqual([]);
  expect(bonus()).toEqual([]);
});
