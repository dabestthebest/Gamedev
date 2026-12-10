import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, hashState } from '#rules/api.ts';
import { cityYields } from '#rules/cities/economy.ts';
import { areaBuildingEffects } from '#rules/districts/buildings.ts';
import type { District } from '#rules/districts/slice.ts';
import { transact } from '#rules/engine/transaction.ts';
import { tileYield } from '#rules/tiles/selectors.ts';
import { makeState } from '#tests/support/makeState.ts';
import { testRuleset } from '#tests/support/ruleset.ts';

test('WP-055-AC1 WP-055-AC2 CITY-580 CITY-670 DIST-310 DIST-480 DIST-490: queue an Arena after its district, pause the district, and complete in order', () => {
  const { state, ctx, units, tiles } = makeState(['gSgDg.'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  state.tech.civs[0] = {
    known: ['tech.horseback_riding'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  const city = state.cities[state.civs[0]!.capital!]!;
  const arena = { kind: 'building', id: 'bld.arena' } as const;
  const district = { kind: 'district', id: 'dist.entertainment_complex', tile: tiles.D! } as const;
  const queue = (items: (typeof arena | typeof district)[]) =>
    applyCommand(state, { type: 'SetQueue', civ: 0, city: city.id, items, repeat: false }, ctx);
  const before = hashState(state);
  expect(queue([arena, district])).toMatchObject({ ok: false, reason: 'ERR_CITY_NOT_BUILDABLE' });
  expect(hashState(state)).toBe(before);
  expect(queue([district, arena]).ok).toBe(true);
  const round = () => {
    for (const civ of [0, 1, 2, 3])
      expect(applyCommand(state, { type: 'EndTurn', civ, force: true }, ctx).ok).toBe(true);
  };
  expect(queue([arena]).ok).toBe(true);
  city.overflow = 2000;
  round();
  expect(city.progress['building:bld.arena']).toBe(ctx.rules.records[arena.id]!.cost);
  expect(city.queue).toEqual([arena]);
  expect(state.districts.byTile[district.tile]).toMatchObject({
    complete: false,
    buildings: [],
  });
  expect(queue([district, arena]).ok).toBe(true);
  city.overflow = 2000;
  round();
  expect(city.queue).toEqual([arena]);
  city.overflow = 2000;
  round();
  expect(state.districts.byTile[district.tile]!.buildings).toMatchObject([
    { id: arena.id, builtAs: arena.id },
  ]);
  expect(city.queue).toEqual([]);
});

test('WP-055-AC3 DIST-520: training and purchase store the active buildings’ experience bonuses', () => {
  const { state, ctx, units, tiles } = makeState(['gSgEg.'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const tile = tiles.E!;
  state.map.tiles[tile]!.owner = 0;
  state.map.tiles[tile]!.city = city.id;
  const district: District = {
    tile,
    city: city.id,
    type: 'dist.encampment',
    builtAs: 'dist.encampment',
    complete: true,
    cost: 600,
    progress: 600,
    hp: 100,
    pillaged: false,
    strikeTurn: null,
    buildings: [
      { id: 'bld.barracks', builtAs: 'bld.barracks', pillaged: false, turn: 1 },
      { id: 'bld.armory', builtAs: 'bld.armory', pillaged: false, turn: 1 },
    ],
  };
  state.districts.byTile[tile] = district;
  state.civs[0]!.gold = 10000;
  const item = { kind: 'unit', id: 'unit.warrior' } as const;
  expect(
    applyCommand(
      state,
      { type: 'PurchaseItem', civ: 0, city: city.id, item, currency: 'gold' },
      ctx,
    ).ok,
  ).toBe(true);
  const first = Object.values(state.units).find(({ type }) => type === item.id)!;
  expect(first.xpBonusPct).toBe(50);
  district.buildings[1]!.pillaged = true;
  expect(
    applyCommand(
      state,
      { type: 'SetQueue', civ: 0, city: city.id, items: [item], repeat: false },
      ctx,
    ).ok,
  ).toBe(true);
  city.overflow = 1000;
  for (const { id: civ } of state.civs.filter(({ alive }) => alive))
    expect(applyCommand(state, { type: 'EndTurn', civ, force: true }, ctx).ok).toBe(true);
  const second = Object.values(state.units).find(
    ({ type, id }) => type === item.id && id !== first.id,
  );
  expect(second?.xpBonusPct).toBe(25);
  expect(first.xpBonusPct).toBe(50);
});

test('WP-055-AC3 DIST-510: Shipyard and Seaport change the yield on eligible owned Coast tiles', () => {
  const { state, ctx, units, tiles } = makeState(['gSgHgCgB'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const harbor = tiles.H!;
  const coast = tiles.C!;
  const other = tiles.B!;
  for (const tile of [harbor, coast, other]) state.map.tiles[tile]!.terrain = 'ter.coast';
  Object.assign(state.map.tiles[coast]!, { city: city.id, owner: 0 });
  Object.assign(state.map.tiles[other]!, { city: null, owner: null });
  state.districts.byTile[harbor] = {
    tile: harbor,
    city: city.id,
    type: 'dist.harbor',
    builtAs: 'dist.harbor',
    complete: true,
    cost: 750,
    progress: 750,
    hp: 0,
    pillaged: false,
    strikeTurn: null,
    buildings: [
      { id: 'bld.shipyard', builtAs: 'bld.shipyard', pillaged: false, turn: 1 },
      { id: 'bld.seaport', builtAs: 'bld.seaport', pillaged: false, turn: 1 },
    ],
  };
  const yieldFrom = (tile: number, yieldKind: 'production' | 'gold', building: string) =>
    tileYield(state, ctx, tile, 0)[yieldKind].parts.find(({ label }) => label === building)?.value;
  expect(yieldFrom(coast, 'production', 'bld.shipyard')).toBe(10);
  expect(yieldFrom(coast, 'gold', 'bld.seaport')).toBe(10);
  expect(yieldFrom(other, 'production', 'bld.shipyard')).toBeUndefined();
  state.map.tiles[coast]!.improvement = 'imp.fishing_boats';
  expect(yieldFrom(coast, 'production', 'bld.shipyard')).toBeUndefined();
  expect(yieldFrom(coast, 'gold', 'bld.seaport')).toBe(10);
  state.districts.byTile[harbor]!.pillaged = true;
  expect(yieldFrom(coast, 'gold', 'bld.seaport')).toBeUndefined();
});

test('WP-055-AC1 DIST-580 DIST-590 DIST-600 DIST-610: a Campus project produces science and restarts without a new start event', () => {
  const base = testRuleset();
  const project = { kind: 'project', id: 'proj.campus_research_grants' } as const;
  const rules = {
    ...base,
    order: { ...base.order, proj: [project.id] },
    records: {
      ...base.records,
      [project.id]: {
        kind: 'district',
        baseCost: 500,
        requiresDistrict: 'dist.campus',
        yield: 'science',
        yieldPct: 25,
        gpClass: 'gp.great_scientist',
      },
    },
  };
  const { state, ctx, units, tiles } = makeState(['gSgD'], {
    rules,
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const tile = tiles.D!;
  const district: District = {
    tile,
    city: city.id,
    type: 'dist.campus',
    builtAs: 'dist.campus',
    complete: true,
    cost: 750,
    progress: 750,
    hp: 0,
    pillaged: true,
    strikeTurn: null,
    buildings: [],
  };
  state.districts.byTile[tile] = district;
  const queue = () =>
    applyCommand(
      state,
      { type: 'SetQueue', civ: 0, city: city.id, items: [project], repeat: false },
      ctx,
    );
  expect(queue().ok).toBe(false);
  district.pillaged = false;
  expect(queue().ok).toBe(true);
  expect(
    applyCommand(
      state,
      { type: 'PurchaseItem', city: city.id, civ: 0, item: project, currency: 'gold' },
      ctx,
    ).ok,
  ).toBe(false);
  const yields = cityYields(state, ctx, city);
  expect(yields.science.parts).toContainEqual(
    expect.objectContaining({ label: project.id, value: Math.floor(yields.production.total / 4) }),
  );
  const round = () => {
    expect(applyCommand(state, { type: 'EndTurn', civ: 0, force: true }, ctx).ok).toBe(true);
    for (const civ of [1, 2])
      expect(applyCommand(state, { type: 'EndTurn', civ, force: true }, ctx)).toMatchObject({
        ok: true,
      });
    const result = applyCommand(state, { type: 'EndTurn', civ: 3, force: true }, ctx);
    if (!result.ok) throw new Error(result.reason);
    return result.events;
  };
  city.overflow = 500;
  const completed = round();
  expect(
    completed.filter(({ type }) =>
      ['ProjectStarted', 'ItemProduced', 'ProjectCompleted', 'QueueEmpty'].includes(type),
    ),
  ).toMatchObject([
    { type: 'ProjectStarted', project: project.id },
    { type: 'ItemProduced', item: project },
    { type: 'ProjectCompleted', project: project.id, civ: 0 },
  ]);
  expect(completed).toContainEqual(
    expect.objectContaining({
      type: 'EffectGranted',
      target: { kind: 'civ', civ: 0 },
      effect: expect.objectContaining({
        kind: 'gpPoints',
        params: { class: 'gp.great_scientist', amount: 50 },
      }),
    }),
  );
  expect(city.queue).toEqual([project]);
  expect(city.progress[`project:${project.id}`]).toBe(0);
  expect(city.overflow).toBe(yields.production.total);
  expect(round().some(({ type }) => type === 'ProjectStarted')).toBe(false);
});

test('WP-055-AC1 DIST-550 DIST-560: area effects use the nearest active copy without stacking', () => {
  const { state, ctx, units, tiles } = makeState(['gAg.g.g.gBg.g.'], {
    units: { A: { owner: 0, type: 'unit.settler' }, B: { owner: 0, type: 'unit.settler' } },
  });
  for (const id of [units.A!, units.B!])
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: id }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const second = Object.values(state.cities).find(({ id }) => id !== city.id)!;
  const definition = {
    ...ctx.rules.records['bld.factory'],
    aoe: {
      range: 6,
      effects: [
        {
          kind: 'yield.flat',
          scope: 'citiesInRange',
          params: { yield: 'production', amount: 30 },
          when: [],
        },
      ],
    },
  };
  const rules = { ...ctx.rules, records: { ...ctx.rules.records, 'bld.factory': definition } };
  const near = { id: 'bld.factory', builtAs: 'bld.factory', pillaged: false, turn: 1 } as const;
  const copy = { ...near, pillaged: false };
  state.districts.byTile[tiles.A!]!.buildings.push(copy);
  state.districts.byTile[tiles.B!]!.buildings.push({ ...near });
  const read = () => areaBuildingEffects(state, rules, city);
  expect(read()).toMatchObject([{ id: near.id, city: city.id }]);
  copy.pillaged = true;
  expect(read()).toMatchObject([{ id: near.id, city: second.id }]);
  expect(cityYields(state, { ...ctx, rules }, city).production.parts).toContainEqual(
    expect.objectContaining({
      label: near.id,
      value: 30,
      source: expect.objectContaining({ city: second.id }),
    }),
  );
});

test('WP-055-AC1 DIST-495: a building grant refunds stored production and pays fallback only when skipped', () => {
  const { state, ctx, units } = makeState(['gSg.'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const building = 'bld.monument' as const;
  city.progress[`building:${building}`] = 125;
  const gold = state.civs[0]!.gold;
  const grant = () =>
    transact(
      state,
      ctx,
      SYSTEMS,
      (active) => {
        active.emit(
          {
            type: 'EffectGranted',
            target: { kind: 'city', city: city.id },
            effect: {
              kind: 'building',
              scope: 'thisCity',
              params: { buildings: [building], cities: { kind: 'target' }, goldFallback: true },
              when: [],
            },
            source: { kind: 'system', id: 'fixture', civ: 0, city: city.id },
          },
          { tiles: [city.tile], civs: [0], global: false },
        );
      },
      { logged: new Set(), deliver: true, depthMax: 8 },
    );
  expect(grant()).toContainEqual(
    expect.objectContaining({ type: 'BuildingCompleted', city: city.id, building }),
  );
  expect(city.progress[`building:${building}`]).toBeUndefined();
  expect(city.overflow).toBe(125);
  expect(state.civs[0]!.gold).toBe(gold);
  expect(grant()).not.toContainEqual(expect.objectContaining({ type: 'BuildingCompleted' }));
  expect(state.civs[0]!.gold).toBe(gold + 4 * Number(ctx.rules.records[building]!.cost));
});
