import { expect, test } from 'vitest';
import { applyCommand, hashState, legalCommands } from '#rules/api.ts';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import { processRound } from '#rules/turn/order.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

function capital() {
  const fixture = makeState(['gAg.gBg.gC'], {
    units: { B: { owner: 0, type: 'unit.settler' } },
  });
  const { state, ctx, units } = fixture;
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.B! }, ctx).ok).toBe(true);
  return { ...fixture, city: state.cities[state.civs[0]!.capital!]! };
}

test('WP-050-AC1 AC2 AC4 CITY-140 CITY-160 CITY-170: repeatable culture claim pays the next price and caps a closed frontier', () => {
  function run() {
    const { state, ctx, city, tiles } = capital();
    city.border = { store: 200, claimed: 3 };
    const round = () =>
      processRound(
        state,
        ctx,
        SYSTEMS,
        { yields: ROUND_STEPS.yields, borders: ROUND_STEPS.borders },
        {},
      );
    expect(round().filter(({ type }) => type === 'TileClaimed')).toMatchObject([
      { city: city.id, tile: tiles.A, cause: 'culture' },
    ]);
    expect(state.map.tiles[tiles.A!]!).toMatchObject({ owner: 0, city: city.id });
    expect(city.border).toEqual({ store: 10, claimed: 4 });
    city.border.store = 2000;
    round();
    expect(city.border).toEqual({ store: 560, claimed: 5 });
    expect(state.map.tiles[tiles.C!]!).toMatchObject({ owner: 0, city: city.id });
    expectInvariants(state, ctx);
    return hashState(state);
  }
  expect(run()).toBe(run());
});

test('WP-050-AC1 AC3 AC5 AC6 CITY-190: purchase uses whole-gold price and rejects invalid claims without mutation', () => {
  const { state, ctx, city, tiles } = capital();
  city.border = { store: 12, claimed: 1 };
  const command = { type: 'PurchaseTile', civ: 0, city: city.id, tile: tiles.C! } as const;
  state.civs[0]!.gold = 249;
  const hash = hashState(state);
  expect(applyCommand(state, command, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_CITY_NOT_ENOUGH_GOLD',
  });
  expect(applyCommand(state, { ...command, tile: tiles.B! }, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_CITY_TILE_NOT_PURCHASABLE',
  });
  expect(hashState(state)).toBe(hash);
  state.civs[0]!.gold = 250;
  expect(legalCommands(state, 0, ctx)).toContainEqual(command);
  expect(applyCommand(state, command, ctx)).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({ type: 'TileClaimed', tile: tiles.C, cause: 'purchase' }),
    ]),
  });
  expect(state.civs[0]!.gold).toBe(0);
  expect(city.border).toEqual({ store: 12, claimed: 1 });
  expectInvariants(state, ctx);
});

test('WP-050 CITY-170 CITY-530 CITY-560: a Monument contributes to border culture starting next round', () => {
  const { state, ctx, city, tiles } = capital();
  city.border.store = 65;
  const item = { kind: 'building', id: 'bld.monument' } as const;
  expect(
    applyCommand(
      state,
      { type: 'SetQueue', civ: 0, city: city.id, items: [item], repeat: false },
      ctx,
    ).ok,
  ).toBe(true);
  city.progress['building:bld.monument'] = 490;
  const round = () =>
    processRound(
      state,
      ctx,
      SYSTEMS,
      {
        yields: ROUND_STEPS.yields,
        production: ROUND_STEPS.production,
        borders: ROUND_STEPS.borders,
      },
      {},
    );
  const first = round();
  expect(first).toContainEqual(
    expect.objectContaining({ type: 'BuildingCompleted', building: item.id }),
  );
  expect(first.filter(({ type }) => type === 'TileClaimed')).toEqual([]);
  expect(city.border).toMatchObject({ store: 75, claimed: 0 });
  expect(round()).toContainEqual(
    expect.objectContaining({ type: 'TileClaimed', tile: tiles.A, cause: 'culture' }),
  );
  expect(city.border).toMatchObject({ store: 25, claimed: 1 });
});

test('WP-050-AC3 CITY-200: wonder and reward claims leave culture and paid claims unchanged', () => {
  const { state, ctx, tiles, city } = capital();
  city.border = { store: 15, claimed: 2 };
  const reward = processRound(
    state,
    ctx,
    SYSTEMS,
    {
      production: (_, active) =>
        active.emit(
          {
            type: 'EffectGranted',
            target: { kind: 'city', city: city.id },
            effect: { kind: 'tiles', scope: 'thisCity', params: { count: 1 }, when: [] },
            source: { kind: 'greatPerson', id: 'test', city: city.id, civ: city.owner },
          },
          { tiles: [city.tile], civs: [city.owner], global: false },
        ),
    },
    {},
  );
  expect(reward).toContainEqual(
    expect.objectContaining({ type: 'TileClaimed', tile: tiles.A, cause: 'reward' }),
  );
  const wonder = processRound(
    state,
    ctx,
    SYSTEMS,
    {
      production: (_, active) =>
        active.emit(
          {
            type: 'WonderCompleted',
            city: city.id,
            wonder: 'won.pyramids',
            tile: city.tile,
            civ: city.owner,
          },
          { tiles: [city.tile], civs: [city.owner], global: false },
        ),
    },
    {},
  );
  expect(wonder).toContainEqual(
    expect.objectContaining({ type: 'TileClaimed', tile: tiles.C, cause: 'wonder' }),
  );
  expect(city.border).toEqual({ store: 15, claimed: 2 });
  expectInvariants(state, ctx);
});

test('WP-050-AC3 CITY-210: transfer a touching tile to a nearby city and clear its old lock', () => {
  const { state, ctx, units, tiles } = makeState(['gAg.gCgDgEgF'], {
    units: {
      A: { owner: 0, type: 'unit.settler' },
      E: { owner: 0, type: 'unit.settler' },
    },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx).ok).toBe(true);
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.E! }, ctx).ok).toBe(true);
  const [from, to] = Object.values(state.cities);
  state.civs[0]!.gold = 200;
  expect(
    applyCommand(state, { type: 'PurchaseTile', civ: 0, city: from!.id, tile: tiles.C! }, ctx).ok,
  ).toBe(true);
  from!.locked = [tiles.C!];
  expect(
    applyCommand(state, { type: 'SwapTile', civ: 0, tile: tiles.C!, toCity: to!.id }, ctx),
  ).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({ type: 'TileSwapped', from: from!.id, to: to!.id, tile: tiles.C }),
    ]),
  });
  expect(from!.locked).toEqual([]);
  expect(state.map.tiles[tiles.C!]!).toMatchObject({ owner: 0, city: to!.id });
  expectInvariants(state, ctx);
});
