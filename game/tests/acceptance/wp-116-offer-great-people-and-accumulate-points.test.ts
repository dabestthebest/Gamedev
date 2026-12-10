import { expect, test } from 'vitest';
import type { Ruleset } from '#data/ruleset.ts';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, checkInvariants, createGame } from '#rules/api.ts';
import { cityGreatPersonPoints } from '#rules/cities/gpp.ts';
import { transact } from '#rules/engine/transaction.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { classes, greatPersonCost, recomputeOffers } from '#rules/greatpeople/offers.ts';
import type { BuildingId, DistrictTypeId, GreatPersonId } from '#rules/state/ids.ts';
import { processRound } from '#rules/turn/order.ts';
import { completeWonder } from '#rules/wonders/sites.ts';
import { makeState } from '#tests/support/makeState.ts';
import { testRuleset, withRules } from '#tests/support/ruleset.ts';

const scientist = 'gp.great_scientist';
const artist = 'gp.great_artist';
const prophet = 'gp.great_prophet';

function fixture() {
  const f = makeState(['gSgAgBgCgD'], { units: { S: { owner: 0, type: 'unit.settler' } } });
  const { state, ctx, units } = f;
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const run = (fn: (active: RulesContext<Ruleset>) => void) =>
    transact(state, ctx, SYSTEMS, fn, { logged: new Set(), depthMax: 8, deliver: true });
  recomputeOffers(state, ctx, false);
  return { ...f, city, run };
}

test('WP-116-AC1 WP-116-AC2 WP-116-AC5 GP-010 GP-020 GP-030 GP-040 GP-100 GP-160 GP-200 GP-210 GP-220: the roster initializes without events and claims advance offers', () => {
  const { state: seed, ctx } = makeState(['g.']);
  const { state } = createGame(seed.meta.setup, ctx);
  const gp = state.greatPeople;
  expect(classes(ctx.rules)).toEqual([
    scientist,
    'gp.great_engineer',
    'gp.great_merchant',
    'gp.great_general',
    'gp.great_admiral',
    prophet,
    artist,
  ]);
  expect(ctx.rules.order.person).toHaveLength(64);
  expect(gp.points[0]).toEqual(Object.fromEntries(classes(ctx.rules).map((cls) => [cls, 0])));
  expect(gp.points[state.civs.find(({ kind }) => kind !== 'major')!.id]).toBeUndefined();
  expect(gp.offers[scientist]).toEqual(['person.euclid', 'person.hypatia']);
  expect(gp.offers[prophet]).toEqual(['person.confucius']);
  expect(state.log.entries.map(({ type }) => type)).toEqual(['GameCreated']);
  gp.passed[0] = ['person.euclid', gp.offers[artist]![0]!];
  const events = transact(
    state,
    ctx,
    SYSTEMS,
    (active) => {
      for (const person of ['person.euclid', 'person.hypatia'] as const)
        gp.claimed[person] = { civ: 0, turn: 1, city: null };
      active.emit(
        {
          type: 'GreatPersonRecruited',
          person: 'person.hypatia',
          civ: 0,
          method: 'points',
          unit: null,
        },
        { civs: [0], tiles: [], global: true },
      );
    },
    { logged: new Set(), depthMax: 8, deliver: true },
  );
  expect(events).toContainEqual(
    expect.objectContaining({
      type: 'GreatPersonOffered',
      cls: scientist,
      people: ['person.aryabhata', 'person.omar_khayyam'],
    }),
  );
  expect(gp.passed[0]).toEqual([gp.offers[artist]![0]]);
  expect(checkInvariants(state, ctx)).toEqual([]);
});

test('WP-116-AC3 GP-050: a named eureka grant cannot duplicate a recruitment trigger', () => {
  for (const tech of ['tech.education', 'tech.rocketry']) {
    expect(() =>
      withRules(testRuleset(), {
        'great-people.json': { 'person.euclid': { grants: [{ eureka: { tech } }] } },
      }),
    ).toThrow(`${tech} has a Great Person trigger`);
  }
});

test('WP-116-AC3 GP-100 GP-110 GP-120: Oracle and additive city percentages yield 62 scientist and 40 artist tenths before civilization flats', () => {
  const { state, ctx, city, tiles } = fixture();
  const addDistrict = (at: number, type: DistrictTypeId, ids: BuildingId[]) => {
    state.districts.byTile[at] = {
      tile: at,
      city: city.id,
      type,
      builtAs: type,
      complete: true,
      cost: 0,
      progress: 0,
      hp: 0,
      strikeTurn: null,
      pillaged: false,
      buildings: ids.map((id) => ({ id, builtAs: id, pillaged: false, turn: 1 })),
    };
  };
  addDistrict(tiles.A!, 'dist.campus', ['bld.library', 'bld.university']);
  addDistrict(tiles.B!, 'dist.theater_square', ['bld.amphitheater']);
  state.wonders.built['won.oracle'] = { city: city.id, civ: 0, tile: tiles.C!, turn: 1 };
  state.greatPeople.points[0] = { [scientist]: 180 };
  const withEffects = {
    ...ctx,
    providedEffects: (...args: Parameters<NonNullable<typeof ctx.providedEffects>>) =>
      args[2].kind === 'civ' && args[2].civ === 0
        ? [
            {
              source: { kind: 'policy' as const, id: 'test', civ: 0, city: null },
              effect: {
                kind: 'gpp.pct',
                scope: 'civ' as const,
                params: { class: scientist, pct: 25 },
                when: [],
              },
            },
          ]
        : [],
  };
  const points = cityGreatPersonPoints(state, withEffects, city);
  expect(points[scientist]?.total).toBe(62);
  expect(points[artist]?.total).toBe(40);
  processRound(
    state,
    withEffects,
    SYSTEMS,
    { yields: ROUND_STEPS.yields, greatPeople: ROUND_STEPS.greatPeople },
    {},
  );
  expect(state.greatPeople.points[0]?.[scientist]).toBe(242);
  expect(state.greatPeople.points[0]?.[artist]).toBe(40);
});

test('WP-116-AC4 GP-130 GP-140 GP-150 GP-155 DIST-610 DIST-880: Stonehenge claims immediately and exhausted project points convert without sweeping', () => {
  const { state, ctx, city, run, tiles } = fixture();
  const gp = state.greatPeople;
  gp.claimed['person.confucius'] = { civ: 1, turn: 1, city: null };
  gp.prophetsClaimed = 1;
  gp.points[0] = { [prophet]: 80, [scientist]: 100 };
  recomputeOffers(state, ctx, false);
  state.wonders.sites[tiles.A!] = {
    city: city.id,
    wonder: 'won.stonehenge',
    placed: 1,
    progress: 1500,
  };
  const events = run((active) => completeWonder(state, active, tiles.A!));
  expect(events).toContainEqual(
    expect.objectContaining({
      type: 'GreatPersonRecruited',
      person: 'person.zoroaster',
      civ: 0,
      method: 'points',
    }),
  );
  expect(gp.points[0]?.[prophet]).toBe(0);
  expect(state.religion.foundable).toContain(0);
  const project = () =>
    run((active) =>
      active.emit(
        { type: 'ProjectCompleted', civ: 0, city: city.id, project: 'proj.campus_research_grants' },
        { civs: [0], tiles: [], global: false },
      ),
    );
  project();
  expect(gp.points[0]?.[scientist]).toBe(150);
  for (const id of ctx.rules.order.person ?? [])
    if (ctx.rules.records[id]?.class === scientist)
      gp.claimed[id as GreatPersonId] = { civ: 1, turn: 1, city: null };
  recomputeOffers(state, ctx, false);
  const faith = state.civs[0]!.faith;
  project();
  expect(state.civs[0]!.faith).toBe(faith + 50);
  expect(gp.points[0]?.[scientist]).toBe(150);
  processRound(state, ctx, SYSTEMS, { greatPeople: ROUND_STEPS.greatPeople }, {});
  expect(state.civs[0]!.faith).toBe(faith + 200);
  expect(gp.points[0]?.[scientist]).toBe(0);
});

test('WP-116-AC6 GP-230 GP-240 GP-250: costs use world era and the shared Prophet ladder', () => {
  const { state, ctx } = fixture();
  const cost = (person: GreatPersonId) => greatPersonCost(state, ctx.rules, person);
  expect((['person.euclid', 'person.hypatia'] as const).map(cost)).toEqual([25, 25]);
  state.eras.world = 'era.classical';
  expect((['person.aryabhata', 'person.omar_khayyam'] as const).map(cost)).toEqual([65, 65]);
  state.eras.world = 'era.medieval';
  const modern = (ctx.rules.order.person ?? []).filter(
    (id) =>
      ctx.rules.records[id]?.era === 'era.modern' && ctx.rules.records[id]?.class === scientist,
  );
  expect((modern as GreatPersonId[]).map(cost)).toEqual([1817, 1817]);
  expect(
    [0, 1, 2, 3].map((n) => {
      state.greatPeople.prophetsClaimed = n;
      return cost('person.confucius');
    }),
  ).toEqual([20, 45, 60, 75]);
});
