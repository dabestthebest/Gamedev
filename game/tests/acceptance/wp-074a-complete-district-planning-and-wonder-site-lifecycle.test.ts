import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { adjacency, applyCommand, buildValue, wonderPlacements } from '#rules/api.ts';
import { processRound } from '#rules/turn/order.ts';
import { revealTiles } from '#rules/visibility/memory.ts';
import { wonderPlacement } from '#rules/wonders/selectors.ts';
import { completeWonder, placeWonderSite, setWonderProgress } from '#rules/wonders/sites.ts';
import { makeState } from '#tests/support/makeState.ts';
import { testRuleset } from '#tests/support/ruleset.ts';

test('WP-074a-AC2 WP-074a-AC5 DIST-940: out-of-turn explored pins obey the cap and clear on placement', () => {
  const base = testRuleset();
  const rules = {
    ...base,
    constants: { ...base.constants, DIST: { ...base.constants.DIST, PIN_MAX: 1 } },
  };
  const { state, ctx, tiles, units } = makeState(['gSgAgBgC'], {
    rules,
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  processRound(
    state,
    ctx,
    SYSTEMS,
    {
      production: (game, active) => revealTiles(game, active, 1, [tiles.S!, tiles.A!]),
    },
    {},
  );
  const pin = (tile: number, kind: 'dist.campus' | 'won.pyramids' | null) =>
    applyCommand(state, { type: 'SetPin', civ: 1, tile, kind }, ctx);
  expect(pin(tiles.B!, 'dist.campus')).toMatchObject({ ok: false });
  expect(pin(tiles.S!, 'dist.campus')).toEqual({ ok: true, events: [] });
  expect(pin(tiles.A!, 'dist.campus')).toMatchObject({ ok: false, reason: 'ERR_DIST_PIN_LIMIT' });
  expect(pin(tiles.S!, 'won.pyramids')).toEqual({ ok: true, events: [] });
  expect(state.districts.pins[1]).toEqual({ [tiles.S!]: 'won.pyramids' });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  expect(state.districts.pins[1]).toEqual({});
  expect(pin(tiles.A!, 'dist.campus').ok).toBe(true);
  expect(pin(tiles.A!, null).ok).toBe(true);
  expect(state.districts.pins[1]).toEqual({});
});

test('WP-074a-AC2 DIST-930: build value uses weight, amenity deficit, frontier, and existing Harbor sites', () => {
  const { state, ctx, tiles, units } = makeState(['gS~AgBgC'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  city.population = 7;
  const value = (
    type: 'dist.entertainment_complex' | 'dist.encampment' | 'dist.harbor',
    tile: number,
  ) =>
    buildValue(state, ctx, city, type, tile, [], 150) -
    Math.floor((adjacency(state, ctx, 0, type, tile).total + 20) * 1.5);
  expect(value('dist.entertainment_complex', tiles.B!)).toBe(60);
  expect(value('dist.encampment', tiles.B!)).toBe(0);
  state.map.tiles[tiles.C!]!.owner = 1;
  state.map.tiles[tiles.B!]!.city = city.id;
  expect(value('dist.encampment', tiles.B!)).toBe(40);
  expect(value('dist.harbor', tiles.A!)).toBe(40);
  state.districts.byTile[tiles.A!] = {
    ...state.districts.byTile[city.tile]!,
    tile: tiles.A!,
    type: 'dist.harbor',
    builtAs: 'dist.harbor',
    complete: false,
  };
  expect(value('dist.harbor', tiles.A!)).toBe(0);
});

test('WP-074a-AC1 WP-074a-AC2 WP-074a-AC3 WP-074a-AC4 DIST-720 DIST-730 DIST-930 DIST-990: wonder exports and reactions agree on site ownership and refunds', () => {
  const base = testRuleset();
  const wonder = 'won.pyramids';
  const rules = {
    ...base,
    records: {
      ...base.records,
      [wonder]: {
        tech: 'tech.masonry',
        cost: 1700,
        placement: [{ kind: 'flat' }, { kind: 'terrain', terrains: ['ter.desert'] }],
        onComplete: [{ kind: 'freePolicy', scope: 'civ', params: { amount: 1 }, when: [] }],
      },
    },
  };
  const { state, ctx, units, tiles } = makeState(['gSdAdBgCgDgEdFgT'], {
    rules,
    units: { S: { owner: 0, type: 'unit.settler' }, T: { owner: 1, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  state.meta.activeCiv = 1;
  expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit: units.T! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const rival = state.cities[state.civs[1]!.capital!]!;
  const a = tiles.A!;
  const b = tiles.B!;
  const f = tiles.F!;
  expect(wonderPlacement(state, ctx, city, wonder, a)).toMatchObject({
    reason: 'ERR_DIST_NOT_UNLOCKED',
  });
  state.tech.civs[0] = {
    known: ['tech.masonry'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  expect(wonderPlacement(state, ctx, city, wonder, b)).toMatchObject({
    reason: 'ERR_DIST_NOT_OWNED',
  });
  const preview = () => wonderPlacements(state, ctx, city, wonder, { assumeOwned: true });
  expect(preview()).toEqual(preview());
  expect(preview()).toContainEqual({ tile: b, valid: true });
  expect(wonderPlacement(state, ctx, city, wonder, tiles.C!, { assumeOwned: true })).toMatchObject({
    reason: 'ERR_DIST_NOT_OWNED',
  });
  Object.assign(state.map.tiles[b]!, { owner: 0, city: city.id });
  Object.assign(state.map.tiles[tiles.C!]!, { owner: 0, city: city.id });
  expect(wonderPlacement(state, ctx, city, wonder, tiles.C!)).toMatchObject({
    reason: 'ERR_DIST_WONDER_PLACEMENT',
    params: { term: 'terrain' },
  });
  state.districts.pins[1] = { [b]: wonder };
  const step = <T>(run: (active: typeof ctx) => T) =>
    processRound(
      state,
      ctx,
      SYSTEMS,
      {
        production: (_state, active) => {
          run(active);
        },
      },
      {},
    );
  const events = step((active) => {
    expect(placeWonderSite(state, active, city, wonder, a)).toBeNull();
    expect(placeWonderSite(state, active, rival, wonder, f)).toBeNull();
    setWonderProgress(state, a, 125);
    expect(placeWonderSite(state, active, city, wonder, b)).toBe(a);
    expect(state.wonders.sites[a]).toBeUndefined();
    expect(state.wonders.sites[b]?.progress).toBe(0);
    expect(state.districts.pins[1]).toEqual({});
    setWonderProgress(state, b, 1750);
    setWonderProgress(state, f, 1200);
    expect(completeWonder(state, active, b)).toEqual({
      excess: 50,
      losses: [{ city: rival.id, wonder, refund: 600 }],
    });
  });
  expect(
    events
      .filter(({ type }) => ['WonderCompleted', 'EffectGranted', 'WonderLost'].includes(type))
      .map(({ type }) => type),
  ).toEqual(['WonderCompleted', 'EffectGranted', 'WonderLost']);
  expect(state.wonders.sites).toEqual({});
  expect(state.wonders.built[wonder]).toMatchObject({ city: city.id, civ: 0, tile: b });
  expect(state.map.tiles[a]?.road).toBe(true);
  expect(state.map.tiles[f]?.road).toBe(true);
  expect(wonderPlacement(state, ctx, city, wonder, a)).toMatchObject({
    reason: 'ERR_DIST_WONDER_BUILT',
  });

  step((active) => placeWonderSite(state, active, city, 'won.oracle', a));
  const from = city.owner;
  city.owner = 1;
  step((active) =>
    active.emit(
      {
        type: 'CityTransferred',
        city: city.id,
        from,
        to: 1,
        how: 'captured',
        originalCapital: true,
      },
      { tiles: [city.tile], civs: [from, 1], global: false },
    ),
  );
  expect(state.wonders.sites[a]).toBeUndefined();
  expect(state.wonders.built[wonder]?.civ).toBe(1);
  expect(state.map.tiles[a]?.road).toBe(true);

  step((active) => placeWonderSite(state, active, rival, 'won.oracle', f));
  Object.assign(state.map.tiles[f]!, { feature: 'feat.floodplains', resource: 'res.iron' });
  step((active) =>
    active.emit(
      { type: 'CityRemoved', city: rival.id, owner: 1, tile: rival.tile },
      { tiles: [rival.tile], civs: [1], global: false },
    ),
  );
  expect(state.wonders.sites[f]).toBeUndefined();
  expect(state.map.tiles[f]).toMatchObject({
    terrain: 'ter.desert',
    road: true,
    feature: null,
    resource: null,
    improvement: null,
  });
});
