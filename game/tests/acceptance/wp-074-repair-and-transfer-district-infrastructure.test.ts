import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import {
  adjacencyDelta,
  applyCommand,
  chopBase,
  districtCapacity,
  districtCost,
  districtPlacements,
  hashState,
  legalCommands,
  siteScore,
  tileLoss,
} from '#rules/api.ts';
import { addLumpProduction, produceItems } from '#rules/cities/production.ts';
import { appendBuilding } from '#rules/districts/buildings.ts';
import { completeDistrict, setSiteProgress } from '#rules/districts/sites.ts';
import { adjacency, districtActive } from '#rules/districts/selectors.ts';
import { processRound } from '#rules/turn/order.ts';
import { makeState } from '#tests/support/makeState.ts';
import { testRuleset } from '#tests/support/ruleset.ts';

test('WP-074-AC4 DIST-900 DIST-910: chop follows the era table, caps at Modern, and enters district progress without modification', () => {
  const { state, ctx, units, tiles } = makeState(['gSgA'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  expect([0, 1, 2, 3, 4, 5, 6].map((era) => chopBase(ctx, era))).toEqual([
    200, 350, 450, 600, 700, 850, 850,
  ]);
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const tile = tiles.A!;
  city.queue = [{ kind: 'district', id: 'dist.campus', tile }];
  state.districts.byTile[tile] = {
    tile,
    city: city.id,
    type: 'dist.campus',
    builtAs: 'dist.campus',
    complete: false,
    progress: 700,
    cost: 750,
    pillaged: false,
    hp: 0,
    strikeTurn: null,
    buildings: [],
  };
  addLumpProduction(state, ctx, city, chopBase(ctx, 0));
  expect(state.districts.byTile[tile]).toMatchObject({ complete: false, progress: 900 });
  processRound(
    state,
    ctx,
    SYSTEMS,
    { production: (game, active) => produceItems(game, active, {}) },
    {},
  );
  expect(state.districts.byTile[tile]).toMatchObject({ complete: true, progress: 750 });
  expect(city.overflow).toBe(150);
});

test('WP-074-AC4 DIST-970 DIST-980: free append and site completion do not mutate the city production records', () => {
  const { state, ctx, units, tiles } = makeState(['gSgA'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const tile = tiles.A!;
  city.queue = [{ kind: 'district', id: 'dist.campus', tile }];
  city.overflow = 25;
  state.districts.byTile[tile] = {
    tile,
    city: city.id,
    type: 'dist.campus',
    builtAs: 'dist.campus',
    complete: false,
    progress: 700,
    cost: 750,
    pillaged: false,
    hp: 0,
    strikeTurn: null,
    buildings: [],
  };
  const center = state.districts.byTile[city.tile]!;
  center.buildings = [];
  processRound(
    state,
    ctx,
    SYSTEMS,
    {
      production(game, active) {
        const before = structuredClone(city);
        const emit = active.emit;
        const events: string[] = [];
        const checked = {
          ...active,
          emit: (...args: Parameters<typeof emit>) => {
            events.push(args[0].type);
            emit(...args);
          },
        };
        appendBuilding(game, checked, city, 'bld.ancient_walls');
        setSiteProgress(game, tile, 750);
        expect(game.districts.byTile[tile]).toMatchObject({ complete: false, progress: 750 });
        expect(events).toEqual([]);
        completeDistrict(game, checked, tile);
        expect(events).toEqual(['DistrictCompleted']);
        expect(city).toEqual(before);
      },
    },
    {},
  );
  expect(center.buildings).toEqual([
    { id: 'bld.ancient_walls', builtAs: 'bld.ancient_walls', pillaged: false, turn: 1 },
  ]);
});

test('WP-074-AC4 DIST-930: planning prices an unowned frontier tile without permitting a real placement', () => {
  const { state, ctx, units, tiles } = makeState(['gSgAgXg.'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  state.tech.civs[0] = {
    known: ['tech.writing'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  const city = state.cities[state.civs[0]!.capital!]!;
  const tile = tiles.X!;
  const type = 'dist.campus';
  expect(districtCapacity(state, ctx, city)).toEqual({ used: 0, max: 1, nextAtPop: 4 });
  expect(districtCost(state, ctx, city, type)).toMatchObject({ total: 750, discounted: false });
  const before = hashState(state);
  expect(districtPlacements(state, ctx, city, type)).toContainEqual({
    tile,
    valid: false,
    reason: 'ERR_DIST_NOT_OWNED',
  });
  expect(districtPlacements(state, ctx, city, type, { assumeOwned: true })).toContainEqual({
    tile,
    valid: true,
  });
  expect(
    applyCommand(
      state,
      {
        type: 'SetQueue',
        civ: 0,
        city: city.id,
        repeat: false,
        items: [{ kind: 'district', id: type, tile }],
      },
      ctx,
    ),
  ).toMatchObject({ ok: false, reason: 'ERR_DIST_NOT_OWNED' });
  const assumed = [{ tile: tiles.A!, kind: type }] as const;
  expect(adjacencyDelta(state, ctx, 0, type, tile, assumed)).toEqual([
    { tile: tiles.A, kind: type, before: 5, after: 10 },
  ]);
  expect(tileLoss(state, ctx, 0, tile, assumed)).toBe(30);
  expect(siteScore(state, ctx, 0, type, tile, assumed, 500)).toBe(4);
  expect(hashState(state)).toBe(before);
});

test('WP-074-AC2 DIST-660: a captured Encampment and its buildings are pillaged without changing ownership', () => {
  const { state, ctx, units, tiles } = makeState(['gSg.gE'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.civs[0]!.capital!;
  const tile = tiles.E!;
  state.map.tiles[tile]!.owner = 0;
  state.districts.byTile[tile] = {
    tile,
    city,
    type: 'dist.encampment',
    builtAs: 'dist.encampment',
    complete: true,
    progress: 750,
    cost: 750,
    hp: 0,
    pillaged: false,
    strikeTurn: null,
    buildings: [{ id: 'bld.barracks', builtAs: 'bld.barracks', pillaged: false, turn: 1 }],
  };
  processRound(
    state,
    ctx,
    SYSTEMS,
    {
      production: (_state, active) =>
        active.emit(
          { type: 'DistrictCaptured', tile, by: 3 },
          { tiles: [tile], civs: [0, 3], global: false },
        ),
    },
    {},
  );
  expect(state.districts.byTile[tile]).toMatchObject({
    city,
    hp: 0,
    pillaged: true,
    buildings: [{ id: 'bld.barracks', pillaged: true }],
  });
  expect(state.cities[city]!.owner).toBe(0);
  expect(state.map.tiles[tile]!.owner).toBe(0);
});

test('WP-074-AC2 DIST-630 UNIT-970 TILE-900 TILE-920: improvement pillage requires war, heals, and leaves the road', () => {
  const { state, ctx, units, tiles } = makeState(['gWgS'], {
    units: { W: { owner: 0, type: 'unit.warrior' }, S: { owner: 1, type: 'unit.settler' } },
  });
  state.meta.activeCiv = 1;
  expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit: units.S! }, ctx).ok).toBe(true);
  state.meta.activeCiv = 0;
  const tile = state.map.tiles[tiles.W!]!;
  Object.assign(tile, { improvement: 'imp.farm', road: true });
  const unit = state.units[units.W!]!;
  Object.assign(unit, { hp: 60, moves: 8, fortifyTurns: 1 });
  const cmd = { type: 'Pillage', unit: unit.id, tile: unit.tile, civ: 0 } as const;
  const before = hashState(state);
  expect(applyCommand(state, cmd, ctx)).toMatchObject({ ok: false, reason: 'ERR_DIST_NOT_AT_WAR' });
  expect(hashState(state)).toBe(before);
  state.diplomacy.pairs['0:1'] = {
    met: 1,
    status: 'war',
    war: null,
    peaceTreatyUntil: null,
    lastPeaceTurn: null,
    friendship: null,
    defensivePact: null,
    alliance: null,
    treatyEndedTurn: null,
    treatyEndedBy: null,
  };
  expect(legalCommands(state, 0, ctx)).toContainEqual(cmd);
  const gold = state.civs[0]!.gold;
  const result = applyCommand(state, cmd, ctx);
  if (!result.ok) throw new Error(result.reason);
  expect(result.events.find(({ type }) => type === 'Pillaged')).toMatchObject({
    target: 'improvement',
    id: 'imp.farm',
    healed: 25,
    loot: { gold: 200 },
  });
  expect(unit).toMatchObject({ hp: 85, moves: 0, fortifyTurns: 0, pillagedTurn: state.meta.turn });
  expect(state.civs[0]!.gold).toBe(gold + 200);
  expect(tile).toMatchObject({ improvement: 'imp.farm', road: true, pillaged: true });
  unit.moves = 8;
  expect(applyCommand(state, cmd, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_DIST_NOTHING_TO_PILLAGE',
  });
});

test('WP-074-AC2/AC3 DIST-630 DIST-640 DIST-650 DIST-670 DIST-680: sack a Holy Site from the last building down and repair in order', () => {
  const { state, ctx, units, tiles } = makeState(['gWgS'], {
    units: { W: { owner: 0, type: 'unit.warrior' }, S: { owner: 1, type: 'unit.settler' } },
  });
  state.meta.activeCiv = 1;
  expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit: units.S! }, ctx).ok).toBe(true);
  state.meta.activeCiv = 0;
  const city = state.cities[state.civs[1]!.capital!]!;
  const tile = tiles.W!;
  const district = (state.districts.byTile[tile] = {
    tile,
    city: city.id,
    type: 'dist.holy_site',
    builtAs: 'dist.holy_site',
    complete: true,
    progress: 750,
    cost: 750,
    hp: 0,
    pillaged: false,
    strikeTurn: null,
    buildings: [
      { id: 'bld.shrine', builtAs: 'bld.shrine', pillaged: false, turn: 1 },
      { id: 'bld.temple', builtAs: 'bld.temple', pillaged: false, turn: 1 },
    ],
  });
  state.diplomacy.pairs['0:1'] = {
    met: 1,
    status: 'war',
    war: null,
    peaceTreatyUntil: null,
    lastPeaceTurn: null,
    friendship: null,
    defensivePact: null,
    alliance: null,
    treatyEndedTurn: null,
    treatyEndedBy: null,
  };
  const warrior = state.units[units.W!]!;
  const initialFaith = state.civs[0]!.faith;
  for (const [target, id, faith] of [
    ['building', 'bld.temple', 100],
    ['building', 'bld.shrine', 100],
    ['district', 'dist.holy_site', 200],
  ] as const) {
    warrior.moves = 8;
    const result = applyCommand(state, { type: 'Pillage', civ: 0, tile, unit: warrior.id }, ctx);
    if (!result.ok) throw new Error(result.reason);
    expect(result.events.find(({ type }) => type === 'Pillaged')).toMatchObject({
      target,
      id,
      loot: { faith },
    });
  }
  expect(state.civs[0]!.faith - initialFaith).toBe(400);
  expect(district.pillaged).toBe(true);
  expect(district.buildings.every(({ pillaged }) => pillaged)).toBe(true);
  state.meta.activeCiv = 1;
  const repair = { kind: 'repair', tile, building: null } as const;
  const shrine = { kind: 'repair', tile, building: 'bld.shrine' } as const;
  const queue = { type: 'SetQueue', civ: 1, city: city.id, repeat: false } as const;
  expect(applyCommand(state, { ...queue, items: [repair] }, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_CITY_NOT_BUILDABLE',
  });
  warrior.tile = city.tile;
  expect(districtActive(state, ctx.rules, district)).toBe(false);
  expect(applyCommand(state, { ...queue, items: [shrine] }, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_CITY_NOT_BUILDABLE',
  });
  expect(applyCommand(state, { ...queue, items: [repair, shrine] }, ctx).ok).toBe(true);
  const purchase = { type: 'PurchaseItem', civ: 1, city: city.id, item: repair } as const;
  expect(applyCommand(state, { ...purchase, currency: 'faith' }, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_CITY_PURCHASE_CURRENCY',
  });
  state.civs[1]!.gold = 1000;
  const bought = applyCommand(state, { ...purchase, currency: 'gold' }, ctx);
  if (!bought.ok) throw new Error(bought.reason);
  expect(bought.events.find(({ type }) => type === 'ItemPurchased')).toMatchObject({ cost: 800 });
  expect(district.pillaged).toBe(false);
  expect(districtActive(state, ctx.rules, district)).toBe(true);
  expect(city.queue).toEqual([shrine]);
  processRound(
    state,
    ctx,
    SYSTEMS,
    {
      production: (game, rules) => produceItems(game, rules, { production: { [city.id]: 250 } }),
    },
    {},
  );
  expect(district.buildings.map(({ pillaged }) => pillaged)).toEqual([false, true]);
  expect(city.queue).toEqual([]);
});

test('WP-074-AC3/AC4 DIST-710 DIST-730: transfer converts a Seowon without changing locked cost, and razing clears the site but keeps its road', () => {
  const rules = testRuleset();
  const fixture = makeState(['gSgD'], {
    units: { S: { owner: 1, type: 'unit.settler' } },
    activeCiv: 1,
    rules: {
      ...rules,
      records: {
        ...rules.records,
        'dist.seowon': {
          ...rules.records['dist.campus']!,
          id: 'dist.seowon',
          replaces: 'dist.campus',
          civ: 'civ.korea',
          adjacency: [{ match: 'ownFlat', value: 40, ownTile: true }],
        },
      },
    },
  });
  const { state, ctx, units, tiles } = fixture;
  expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[1]!.capital!]!;
  const tile = tiles.D!;
  const district = (state.districts.byTile[tile] = {
    tile,
    city: city.id,
    type: 'dist.seowon',
    builtAs: 'dist.seowon',
    complete: true,
    cost: 350,
    progress: 350,
    hp: 0,
    pillaged: true,
    strikeTurn: null,
    buildings: [{ id: 'bld.library', builtAs: 'bld.library', pillaged: false, turn: 1 }],
  });
  for (const [from, to, type] of [
    [1, 0, 'dist.campus'],
    [0, 1, 'dist.seowon'],
  ] as const) {
    city.owner = to;
    for (const owned of state.map.tiles) if (owned.city === city.id) owned.owner = to;
    processRound(
      state,
      ctx,
      SYSTEMS,
      {
        production: (_state, active) =>
          active.emit(
            {
              type: 'CityTransferred',
              city: city.id,
              from,
              to,
              how: 'captured',
              originalCapital: true,
            },
            { tiles: [city.tile], civs: [from, to], global: false },
          ),
      },
      {},
    );
    expect(district).toMatchObject({
      type,
      builtAs: 'dist.seowon',
      cost: 350,
      progress: 350,
      pillaged: true,
      buildings: [{ id: 'bld.library' }],
    });
    expect(adjacency(state, ctx, to, type, tile).total).toBe(to === 1 ? 40 : 5);
  }
  const ground = state.map.tiles[tile]!;
  Object.assign(ground, {
    road: true,
    feature: 'feat.woods',
    resource: 'res.iron',
    improvement: 'imp.mine',
  });
  state.civs[1]!.capital = null;
  delete state.cities[city.id];
  for (const owned of state.map.tiles)
    if (owned.city === city.id) Object.assign(owned, { city: null, owner: null });
  processRound(
    state,
    ctx,
    SYSTEMS,
    {
      production: (_state, active) =>
        active.emit(
          { type: 'CityRemoved', city: city.id, owner: 1, tile: city.tile },
          { tiles: [city.tile], civs: [1], global: false },
        ),
    },
    {},
  );
  expect(state.districts.byTile[tile]).toBeUndefined();
  expect(state.districts.byTile[city.tile]).toBeUndefined();
  expect(ground).toMatchObject({
    terrain: 'ter.grassland',
    road: true,
    feature: null,
    resource: null,
    improvement: null,
  });
});
