import { expect, test } from 'vitest';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, hashState } from '#rules/api.ts';
import { cityYields, foodToGrow } from '#rules/cities/economy.ts';
import { produceItems } from '#rules/cities/production.ts';
import cities from '#rules/cities/system.ts';
import { cultureIncome } from '#rules/culture/selectors.ts';
import culture from '#rules/culture/system.ts';
import { canQueueBuilding, hasBuilding } from '#rules/districts/buildings.ts';
import type { District } from '#rules/districts/slice.ts';
import { transferCity } from '#rules/engine/cities.ts';
import { transact } from '#rules/engine/transaction.ts';
import { offer, prophet } from '#rules/greatpeople/offers.ts';
import { recruit } from '#rules/greatpeople/recruitment.ts';
import { movementBreakdown } from '#rules/movement/naval.ts';
import { createCityReligion, recomputeFollowers } from '#rules/religion/followers.ts';
import type { DistrictTypeId, TechId } from '#rules/state/ids.ts';
import type { Civ } from '#rules/state/types.ts';
import { tradeCapacity } from '#rules/trade/capacity.ts';
import { routeYields } from '#rules/trade/yields.ts';
import { processRound } from '#rules/turn/order.ts';
import { createUnit } from '#rules/units/placement.ts';
import { makeState } from '#tests/support/makeState.ts';
import { loadRuleset } from '#tools/validate-data.ts';

function fixture(civType: Civ['civType'], rows: string[] = ['gAgP~HgDg.g.g.g.gBgC']) {
  const rules = loadRuleset();
  const f = makeState(rows, {
    rules,
    civs: [{ civType, human: true }, { civType: 'civ.korea' }],
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 0, type: 'unit.settler' },
      C: { owner: 1, type: 'unit.settler' },
    },
    gold: { 0: 10_000 },
  });
  const { state, ctx, units, tiles } = f;
  function found(label: 'A' | 'B' | 'C', civ = 0) {
    state.meta.activeCiv = civ;
    state.meta.phase = civ === 0 ? 'player' : 'ai';
    const result = applyCommand(state, { type: 'FoundCity', civ, unit: units[label]! }, ctx);
    if (!result.ok) throw new Error(result.reason);
    return { city: state.cities[state.map.tiles[tiles[label]!]!.city!]!, events: result.events };
  }
  function district(label: string, city: number, type: DistrictTypeId): District {
    const tile = tiles[label]!;
    Object.assign(state.map.tiles[tile]!, { owner: state.cities[city]!.owner, city });
    return (state.districts.byTile[tile] = {
      tile,
      city,
      type,
      builtAs: type,
      complete: true,
      pillaged: false,
      progress: 1,
      cost: 1,
      hp: 0,
      strikeTurn: null,
      buildings: [],
    });
  }
  function learn(...known: TechId[]) {
    state.tech.civs[0] = {
      known,
      queue: [],
      progress: {},
      boosted: {},
      overflow: 0,
      futureTechs: 0,
      lifetime: 0,
      lastScience: 0,
    };
  }
  return { ...f, rules, found, district, learn };
}

test('WP-152-AC1 AC2 AC3 CIV-500 CIV-510 CIV-520 CIV-530 CIV-540 CIV-550: active Dockyard bonuses', () => {
  const { state, ctx, rules, tiles, found, district, learn } = fixture('civ.england', [
    'gBg.g.~.gAgP~HgDg.' + 'g.'.repeat(30) + 'gC',
    ' g.g.g.~.' + 'g.'.repeat(36),
  ]);
  found('B');
  const { city: colony } = found('A');
  const { city: foreign } = found('C', 1);
  state.meta.activeCiv = 0;
  state.meta.phase = 'player';
  learn('tech.sailing', 'tech.shipbuilding', 'tech.the_wheel');
  const dockyard = district('H', colony.id, 'dist.royal_navy_dockyard');
  const hub = district('P', colony.id, 'dist.commercial_hub');
  const route = {
    id: 0,
    owner: 0,
    trader: -1,
    origin: colony.id,
    destination: foreign.id,
    path: [],
    started: 1,
    lockedUntil: 10,
    pathPos: 0,
    dir: 1 as const,
  };
  const routeBonus = () =>
    routeYields(state, ctx, route).gold.parts.find(({ label }) => label === 'civ.england')?.value;
  const colonyBonus = () =>
    cityYields(state, ctx, colony).gold.parts.find(
      ({ source, value }) => source?.id === dockyard.type && value === 20,
    )?.value;
  expect(routeBonus()).toBe(20);
  expect(colonyBonus()).toBe(20);
  expect(tradeCapacity(state, ctx, 0)).toBe(3);
  hub.pillaged = true;
  expect(tradeCapacity(state, ctx, 0)).toBe(2);
  hub.pillaged = false;
  const item = { kind: 'unit', id: 'unit.galley' } as const;
  expect(
    applyCommand(
      state,
      { type: 'SetQueue', civ: 0, city: colony.id, items: [item], repeat: false },
      ctx,
    ).ok,
  ).toBe(true);
  transact(
    state,
    ctx,
    SYSTEMS,
    (tx) =>
      produceItems(state, tx, {
        production: { [colony.id]: Number(rules.records[item.id]!.cost) },
      }),
    { depthMax: 8, deliver: true, logged: new Set() },
  );
  const galley = Object.values(state.units).find(({ type }) => type === item.id)!;
  expect(galley).toMatchObject({ tile: tiles.H, movesBonus: 1, maxMoves: 20 });
  expect(movementBreakdown(state, ctx, galley).parts).toContainEqual(
    expect.objectContaining({
      label: 'BD_UNIT_TRAINED_BONUS',
      value: 4,
      params: { district: dockyard.type },
    }),
  );
  dockyard.pillaged = true;
  expect(routeBonus()).toBeUndefined();
  expect(colonyBonus()).toBeUndefined();
  expect(tradeCapacity(state, ctx, 0)).toBe(2);
  expect(galley.maxMoves).toBe(20);
  expect(
    applyCommand(
      state,
      { type: 'PurchaseItem', civ: 0, city: colony.id, item, currency: 'gold' },
      ctx,
    ).ok,
  ).toBe(true);
  expect(
    Object.values(state.units)
      .filter(({ type }) => type === item.id)
      .map(({ movesBonus, maxMoves }) => [movesBonus, maxMoves]),
  ).toEqual([
    [1, 20],
    [0, 16],
  ]);
  const settler = { ...galley, type: 'unit.settler' as const, movesBonus: 0, embarked: true };
  expect(movementBreakdown(state, ctx, settler).total).toBe(12);
  learn('tech.navigation');
  expect(movementBreakdown(state, ctx, settler).total).toBe(16);
  expect(
    movementBreakdown(state, ctx, { ...settler, type: 'unit.warrior', embarked: false }).total,
  ).toBe(8);
});

test('WP-152-AC3 AC4 CIV-600 CIV-610 CIV-620: Arabia reserves the last Prophet, earns foreign majority yields and uses the Madrasa', () => {
  const { state, ctx, found, district, learn } = fixture('civ.arabia', ['gAgPgDg.g.g.g.gCg.g.gB']);
  const { city } = found('A');
  const { city: foreign } = found('C', 1);
  state.greatPeople.points[0] = { [prophet]: 100 };
  state.greatPeople.points[1] = { [prophet]: 1000 };
  const claim = transact(
    state,
    ctx,
    SYSTEMS,
    (tx) => recruit(state, tx, 1, offer(state, ctx.rules, prophet)[0]!, 'points'),
    { depthMax: 8, deliver: true, logged: new Set() },
  );
  expect(claim).toContainEqual(
    expect.objectContaining({ type: 'GreatPersonRecruited', civ: 0, method: 'free' }),
  );
  expect(state.religion.foundable).toEqual([0, 1]);
  expect(state.greatPeople.points[0]?.[prophet]).toBe(100);
  const campus = district('P', city.id, 'dist.campus');
  learn('tech.education', 'tech.chemistry');
  campus.buildings.push({ id: 'bld.library', builtAs: 'bld.library', pillaged: false, turn: 1 });
  expect(canQueueBuilding(state, ctx.rules, city, 'bld.madrasa', [])).toBe(true);
  campus.buildings.push({ id: 'bld.madrasa', builtAs: 'bld.madrasa', pillaged: false, turn: 1 });
  expect(canQueueBuilding(state, ctx.rules, city, 'bld.research_lab', [])).toBe(true);
  const local = cityYields(state, ctx, city);
  expect(local.science.parts).toContainEqual(
    expect.objectContaining({ label: 'bld.madrasa', value: 50 }),
  );
  expect(local.faith.total).toBeGreaterThan(0);
  const religion = 'religion.test';
  state.religion.religions[religion] = {
    id: religion,
    founder: 0,
    holyCity: city.id,
    customName: null,
    beliefs: [],
    enhanced: false,
    founded: 1,
  };
  for (const target of [city, foreign]) {
    const record = createCityReligion(state, ctx, target.id);
    record.pressure = { [religion]: 100 };
    transact(state, ctx, SYSTEMS, (tx) => recomputeFollowers(state, tx, target.id, 'pressure'), {
      depthMax: 8,
      deliver: true,
      logged: new Set(),
    });
  }
  const scratch: NonNullable<Parameters<typeof cities.roundSteps.yields>[2]> = {};
  cities.roundSteps.yields(state, ctx, scratch);
  const expectedCulture = local.culture.total + ctx.rules.constants.CIV!.ARABIA_CULTURE_PER_CITY!;
  expect(scratch).toMatchObject({
    science: { 0: local.science.total + 30 },
    culture: { 0: expectedCulture },
  });
  expect(cultureIncome(state, ctx, 0).income).toBe(expectedCulture);
  const before = state.culture.civs[0]?.culture ?? 0;
  transact(state, ctx, SYSTEMS, (tx) => culture.roundSteps.culture(state, tx, scratch), {
    depthMax: 8,
    deliver: true,
    logged: new Set(),
  });
  expect(state.culture.civs[0]!.culture - before).toBe(expectedCulture);
});

test('WP-152-AC3 CIV-610: science and culture use the same foreign following cities when growth changes a majority', () => {
  const { state, ctx, found, learn } = fixture('civ.arabia', ['gAg.g.g.g.g.g.gCg.g.gB']);
  const { city } = found('A');
  const { city: foreign } = found('C', 1);
  const religion = 'religion.test';
  state.religion.religions[religion] = {
    id: religion,
    founder: 0,
    holyCity: city.id,
    customName: null,
    beliefs: [],
    enhanced: false,
    founded: 1,
  };
  const record = createCityReligion(state, ctx, foreign.id);
  record.pressure = { [religion]: 200, none: 199 };
  transact(state, ctx, SYSTEMS, (tx) => recomputeFollowers(state, tx, foreign.id, 'pressure'), {
    depthMax: 8,
    deliver: true,
    logged: new Set(),
  });
  expect(record.majority).toBe(religion);
  foreign.food = foodToGrow(ctx, foreign.population) - 1;
  const yields = cityYields(state, ctx, city);
  const before = state.culture.civs[0]?.culture ?? 0;
  learn();
  const events = processRound(state, ctx, SYSTEMS, ROUND_STEPS, {});
  expect(events).toContainEqual(
    expect.objectContaining({
      type: 'CityConverted',
      city: foreign.id,
      from: religion,
      to: null,
      cause: 'population',
    }),
  );
  expect(state.tech.civs[0]?.lastScience).toBe(
    yields.science.total + ctx.rules.constants.CIV!.ARABIA_SCIENCE_PER_CITY!,
  );
  expect(state.culture.civs[0]!.culture - before).toBe(
    yields.culture.total + ctx.rules.constants.CIV!.ARABIA_CULTURE_PER_CITY!,
  );
});

test('WP-152-AC4 AC5 AC6 CIV-700 CIV-710 CIV-720 CIV-730: Roman founding and Legion creation are deterministic', () => {
  function play() {
    const { state, ctx, tiles, found } = fixture('civ.rome', ['gAg.g.g.gBg.g.g.g.gC']);
    const { city: capital, events: first } = found('A');
    const { city, events } = found('B');
    expect(first).toContainEqual(
      expect.objectContaining({
        type: 'BuildingCompleted',
        city: capital.id,
        building: 'bld.monument',
      }),
    );
    expect(hasBuilding(state, ctx.rules, city, 'bld.monument')).toBe(true);
    expect(state.trade.posts).toMatchObject({ [capital.id]: [0], [city.id]: [0] });
    expect(events.flatMap((event) => (event.type === 'RoadBuilt' ? [event.tile] : []))).toEqual([
      4, 1, 2, 3,
    ]);
    const { city: rival } = found('C', 1);
    expect(hasBuilding(state, ctx.rules, rival, 'bld.monument')).toBe(false);
    transact(state, ctx, SYSTEMS, (tx) => transferCity(state, tx, rival, 0, 'ceded'), {
      depthMax: 8,
      logged: new Set(),
      deliver: true,
    });
    expect(state.trade.posts[rival.id]).toEqual([0]);
    expect(hasBuilding(state, ctx.rules, rival, 'bld.monument')).toBe(false);
    transact(
      state,
      ctx,
      SYSTEMS,
      (tx) => {
        const legion = createUnit(state, tx, {
          owner: 0,
          type: 'unit.legion',
          tile: tiles.A!,
          cause: 'ability',
          charges: 0,
          movesBonus: 0,
          xpBonusPct: 0,
          homeCity: null,
        });
        expect(state.units[legion!]!.charges).toBe(1);
      },
      { depthMax: 8, logged: new Set(), deliver: true },
    );
    return hashState(state);
  }
  expect(play()).toBe(play());
});
